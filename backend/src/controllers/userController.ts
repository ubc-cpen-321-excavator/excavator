import { isValidDisplayName } from "../domain/user";
import express from "express";
import UserService, { currentUser } from "../services/userService";
import { BadRequestError, InvalidDisplayNameError } from "../errors";
import { asyncHandler, methodNotAllowed } from "../utils/http";
import { logError } from "../utils/log";
import { bodyOf } from "./requestParams";

/** Routes mounted at `/user`. */
export const userRouter = express.Router();

export const userService = new UserService();

/**
 * POST /user/auth/google with JSON body `{ idToken: '<Google ID token>' }`
 *
 * Logs in with Google Sign-In, storing the user on their first login.
 * The response field is still called `sessionId`, so the app needs no change: it now holds a JWT,
 * which the app sends back as `Authorization: Bearer <sessionId>`. It expires after 7 days.
 * - 200 `{ sessionId }`: logged in.
 * - 400 `{ message: 'Invalid request.' }`: no JSON body.
 * - 400 `{ message: 'Wrong OAuth idToken.' }`: `idToken` is missing or not a string.
 * - 401 `{ message: 'Login failed.' }`: Google rejected the token.
 * - 500 `{ message: 'Login failed.' }`: database error, or `JWT_SECRET` not set.
 */
userRouter.post('/auth/google', asyncHandler(async (req, res) => {
  if (!req.body) throw new BadRequestError('Invalid request.');

  const { idToken } = bodyOf(req);
  if (typeof idToken !== 'string' || idToken === '') {
    // Not logged: the value may be a credential.
    logError('Wrong OAuth idToken: missing or not a string');
    throw new BadRequestError('Wrong OAuth idToken.');
  }

  res.json({ sessionId: await userService.login(idToken) });
}, 'Login failed.'));

userRouter.all('/auth/google', methodNotAllowed(['POST']));

/**
 * GET /user/me
 * Requires login: `Authorization: Bearer <token>`.
 *
 * Gets the signed-in user's profile.
 * - 200 `{ id, name: { full, given?, family? }, displayName }`: `displayName` is the one they chose,
 *   or their Google name.
 * - 401 `{ message }`: not signed in (see `UserService.reqJwt`).
 */
userRouter.get('/me', userService.reqJwt, (req, res) => {
  res.json(currentUser(req));
});

/**
 * PATCH /user/me with JSON body `{ displayName }`
 * Requires login: `Authorization: Bearer <token>`.
 *
 * Sets the signed-in user's display name, shown to other users (e.g. on their comments).
 * - 200 the updated profile, as `GET /user/me` returns it.
 * - 400 `{ message: 'Invalid display name.' }`: missing, not a string, blank, over 50 characters
 *   after trimming, or with control characters.
 * - 401 `{ message }`: not signed in (see `UserService.reqJwt`).
 * - 500 `{ message: 'Update profile failed.' }`: database error.
 */
userRouter.patch('/me', userService.reqJwt, asyncHandler(async (req, res) => {
  const { displayName } = bodyOf(req);
  if (!isValidDisplayName(displayName)) throw new InvalidDisplayNameError();

  const user = currentUser(req);
  await userService.setDisplayName(user.id, displayName);
  user.setDisplayName(displayName.trim());
  res.json(user);
}, 'Update profile failed.'));

userRouter.all('/me', methodNotAllowed(['GET', 'PATCH']));
