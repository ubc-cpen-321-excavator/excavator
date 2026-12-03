import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import { HttpError, ServerError } from "../errors";

/**
 * Makes a handler that answers 405 Method Not Allowed, with the `Allow` header listing the methods the path supports.
 * Register it with `router.all(path, ...)` after the path's real handlers, so it only runs for other methods.
 *
 * @param allowed the methods the path supports, e.g. `['GET', 'POST']`.
 * @returns the handler.
 */
export function methodNotAllowed(allowed: string[]): RequestHandler {
  const allow = allowed.join(', ');

  return (_req, res) => {
    res.set('Allow', allow).status(405).json({ message: 'Method not allowed.' });
  };
}

/**
 * Wraps an `async` route handler so its errors reach the app's error handler (`app.ts`): an `HttpError` as
 * it is, and anything else as a 500 `ServerError` with `failure` as its message (e.g. "Add Gem failed.").
 *
 * @param handler the `async` handler; it throws instead of answering errors itself.
 * @param failure the 500 message for this route.
 * @returns the handler to register on the router.
 */
export function asyncHandler<P = ParamsDictionary>(
  handler: (req: Request<P>, res: Response) => Promise<void>,
  failure: string,
): RequestHandler<P> {
  return (req: Request<P>, res: Response, next: NextFunction) => {
    handler(req, res).catch((err: unknown) => {
      next(err instanceof HttpError ? err : new ServerError(failure, { cause: err }));
    });
  };
}
