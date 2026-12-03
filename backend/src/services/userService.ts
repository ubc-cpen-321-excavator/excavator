import { OAuth2Client, type LoginTicket } from "google-auth-library";
import type { NextFunction, Request, Response } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env'
import { InvalidDisplayNameError, InvalidTokenError, ServerError, UnauthorizedError } from "../errors";
import { User, isValidDisplayName } from "../domain/user";
import { UserRepository } from "../repositories/userRepository";
import { nonEmpty } from "../utils/defined";
import { logError } from "../utils/log";

const BEARER_PREFIX = 'Bearer ';

/** How long a login token stays valid. jsonwebtoken reads strings like '7d'; a bare number would mean seconds. */
export const TOKEN_LIFETIME = '7d';

/** Used when a Google account has no name at all. */
const FALLBACK_FULL_NAME = 'Excavator user';

// Adds `req.user`, set by `reqJwt` for routes that require login.
declare module 'express-serve-static-core' {
  interface Request {
    user?: User;
  }
}

/**
 * Gets the signed-in user in a route handler that runs after `reqJwt`.
 *
 * @param req the request.
 * @returns `req.user`.
 * @throws if `reqJwt` did not run first (a programming error; the app's error handler answers 500).
 */
export function currentUser(req: Request): User {
  if (!req.user) {
    throw new Error('reqJwt must run before this handler.');
  }
  return req.user;
}

/** What jsonwebtoken accepts as a token lifetime. */
type TokenLifetime = NonNullable<SignOptions['expiresIn']>;

/**
 * Signs users in with Google, issues their login tokens (JWTs) and checks them, and keeps their profiles.
 */
class UserService {
  private tokenLifetime: TokenLifetime;
  private repo: UserRepository = new UserRepository();
  private ggClient = new OAuth2Client({
    clientId: env.google_client_id,
    clientSecret: env.google_client_secret,
  });

  /**
   * @param [tokenLifetime='7d'] how long a token stays valid, as jsonwebtoken reads it ('7d', '1h', or seconds).
   */
  constructor(tokenLifetime: TokenLifetime = TOKEN_LIFETIME) {
    this.tokenLifetime = tokenLifetime;
  }

  /**
   * @returns the JWT signing secret.
   * @throws if `JWT_SECRET` is not set, so a missing secret fails loudly instead of signing with nothing.
   */
  private secret(): string {
    if (!env.jwt_secret) {
      throw new Error('JWT_SECRET is not set.');
    }
    return env.jwt_secret;
  }

  /**
   * @param userId the user's Google account ID; stored as the token's subject (`sub`).
   * @returns a signed JWT that expires after the token lifetime.
   */
  private genJwt(userId: string): string {
    // The payload must be an object: jsonwebtoken refuses `expiresIn` with a string payload.
    return jwt.sign({}, this.secret(), {
      subject: userId,
      expiresIn: this.tokenLifetime,
    });
  }

  /**
   * Verifies a Google ID token and reads the account from it.
   *
   * @param idToken from Google Sign-In on the client.
   * @returns the account as a User (not stored).
   * @throws `InvalidTokenError` if Google rejects the token or it has no account ID.
   */
  private async getUserFromGoogle(idToken: string): Promise<User> {
    let ticket: LoginTicket;
    try {
      ticket = await this.ggClient.verifyIdToken({
        idToken,
        audience: env.google_client_id
      });
    } catch (err) {
      // verifyIdToken only fails because of the token (or Google's certificates), so the login fails as a 401.
      logError('idToken rejected', err);
      throw new InvalidTokenError({ cause: err });
    }

    // Every field comes from Google, so each is read as `unknown` and kept only if it is a non-empty string.
    const payload: unknown = ticket.getPayload();
    const fields = (payload ?? {}) as { sub?: unknown; given_name?: unknown; family_name?: unknown; name?: unknown };
    // The account ID needs 'openid' in the app's sign-in scope; the names need 'profile'.
    const id = nonEmpty(fields.sub);
    if (id === undefined) {
      throw new InvalidTokenError();
    }

    const given = nonEmpty(fields.given_name);
    const family = nonEmpty(fields.family_name);
    const full = nonEmpty(fields.name) ?? nonEmpty([given, family].filter(Boolean).join(' ')) ?? FALLBACK_FULL_NAME;

    return new User(id, { full, family, given });
  }

  /**
   * Logs a user in with Google, storing them on their first login.
   *
   * @param idToken from Google.
   * @returns a JWT for the `Authorization: Bearer` header.
   * @throws `InvalidTokenError` if the Google token is bad; nothing is stored.
   * @throws the database error, or an error if `JWT_SECRET` is not set.
   */
  async login(idToken: string): Promise<string> {
    const ggUser = await this.getUserFromGoogle(idToken);
    const user = await this.repo.getOrCreate(ggUser.id, ggUser.name);

    return this.genJwt(user.id);
  }

  /**
   * Express middleware that requires a valid login token.
   * If the token is valid, populates `req.user` with the stored user.
   * An arrow function, so it keeps `this` when passed to a router as `userService.reqJwt`.
   *
   * @requires request header to include
   * ```http
   * Authorization: Bearer <token>
   * ```
   * Passes a 401 `UnauthorizedError` to the app's error handler if the header is missing, the token is
   * invalid or expired, or the user no longer exists, and a 500 `ServerError` if the database fails.
   */
  reqJwt = (req: Request, _res: Response, next: NextFunction): void => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith(BEARER_PREFIX)) {
      next(new UnauthorizedError('Unauthorized request.'));
      return;
    }

    let userId: string | undefined;
    try {
      const payload = jwt.verify(auth.slice(BEARER_PREFIX.length).trim(), this.secret());
      userId = typeof payload === 'object' ? payload.sub : undefined;
    } catch (err) {
      // Bad, expired or not-yet-valid tokens; anything else (e.g. no JWT_SECRET) is the server's fault.
      next(err instanceof jwt.JsonWebTokenError ? new UnauthorizedError('Invalid token.') : new ServerError('Login check failed.', { cause: err }));
      return;
    }

    if (!userId) {
      next(new UnauthorizedError('Invalid user ID.'));
      return;
    }

    this.repo.get(userId)
      .then(user => {
        if (!user) {
          next(new UnauthorizedError('Nonexistent user.'));
          return;
        }

        req.user = user;
        next();
      })
      .catch((err: unknown) => {
        next(new ServerError('Login check failed.', { cause: err }));
      });
  }

  /**
   * Sets and stores a user's display name.
   *
   * @param userId Google account ID.
   * @param displayName the new name; stored trimmed.
   * @returns `true` if stored, `false` if there is no such user.
   * @throws `InvalidDisplayNameError` if `displayName` fails `isValidDisplayName`; nothing is stored.
   * @throws the database error if the write fails.
   */
  async setDisplayName(userId: string, displayName: string): Promise<boolean> {
    if (!isValidDisplayName(displayName)) {
      throw new InvalidDisplayNameError();
    }

    const user = await this.repo.get(userId);
    if (!user) {
      return false;
    }

    user.setDisplayName(displayName.trim());
    return this.repo.set(user);
  }
}

export default UserService
