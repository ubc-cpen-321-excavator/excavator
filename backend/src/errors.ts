/**
 * Every error the API answers with. Each one carries its HTTP status and the message the client sees, so
 * services throw them and the app's one error handler (`app.ts`) answers for all routes; no route maps
 * errors to responses itself.
 */

/** An error the API answers with `status` and `{ message }`. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.status = status;
    this.name = new.target.name;
  }

  /** What the server logs for it: the client's message, unless the error has more detail for the log. */
  get logMessage(): string {
    return this.message;
  }
}

/** 400: the request is malformed. */
export class BadRequestError extends HttpError {
  constructor(message: string) {
    super(400, message);
  }
}

/** 401: not signed in, or the login is not valid. */
export class UnauthorizedError extends HttpError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(401, message, options);
  }
}

/** 403: signed in, but not allowed to do this. */
export class ForbiddenError extends HttpError {
  constructor(message: string) {
    super(403, message);
  }
}

/** 404: what the request is about doesn't exist. */
export class NotFoundError extends HttpError {
  constructor(message: string) {
    super(404, message);
  }
}

/** 409: the request conflicts with what is stored. */
export class ConflictError extends HttpError {
  constructor(message: string) {
    super(409, message);
  }
}

/** 422: a well-formed request whose content can't be accepted. */
export class UnprocessableError extends HttpError {
  constructor(message: string) {
    super(422, message);
  }
}

/** 500: the server failed (e.g. the database); `message` says what failed, `cause` why. */
export class ServerError extends HttpError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(500, message, options);
  }
}

/** 502: a service the server depends on failed. */
export class BadGatewayError extends HttpError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(502, message, options);
  }
}

// ---- Gems and places ----

export class NoSuchGemError extends NotFoundError {
  constructor() {
    super('No such Gem.');
  }
}

export class GemExistsError extends ConflictError {
  constructor() {
    super('Gem already exists.');
  }
}

/** Google Places has no such place (or gave no usable answer for it). */
export class NoSuchPlaceError extends UnprocessableError {
  constructor() {
    super('Place does not exist.');
  }
}

/** The user is more than the allowed distance from the place they add. */
export class TooFarError extends UnprocessableError {
  constructor() {
    super('Too far from place.');
  }
}

export class InvalidPlaceTypeError extends BadRequestError {
  constructor() {
    super('Invalid place type.');
  }
}

/** Google Places failed (network, quota, credentials or outage). `detail` says which call, for the log. */
export class PlacesUnavailableError extends BadGatewayError {
  readonly detail: string;

  constructor(detail: string, options?: { cause?: unknown }) {
    super('Google Places unavailable.', options);
    this.detail = detail;
  }

  override get logMessage(): string {
    return `Google Places unavailable: ${this.detail}`;
  }
}

// ---- Users ----

/** Google rejected the sign-in token. */
export class InvalidTokenError extends UnauthorizedError {
  constructor(options?: { cause?: unknown }) {
    super('Login failed.', options);
  }
}

export class InvalidDisplayNameError extends BadRequestError {
  constructor() {
    super('Invalid display name.');
  }
}

// ---- Ratings, comments and favorites ----

export class InvalidStarsError extends BadRequestError {
  constructor() {
    super('Invalid stars.');
  }
}

export class InvalidCommentError extends BadRequestError {
  constructor() {
    super('Invalid comment body.');
  }
}

export class NoSuchCommentError extends NotFoundError {
  constructor() {
    super('No such comment.');
  }
}

export class NotCommentAuthorError extends ForbiddenError {
  constructor() {
    super('Not your comment.');
  }
}

export class TooManyFavoritesError extends ConflictError {
  constructor() {
    super('Too many favorites.');
  }
}
