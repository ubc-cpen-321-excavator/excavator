import express, { type Express, type NextFunction, type Request, type Response } from 'express';

import { gemRouter, gemService } from './controllers/gemController';
import { createCommentsRouter } from './controllers/commentController';
import { placeRouter } from './controllers/placeController';
import { authRouter } from './controllers/authController';
import { favoriteRouter } from './controllers/favoriteController';
import { HttpError } from "./errors";
import { logError } from "./utils/log";

export function createApp(): Express {
  const app = express();

  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/gem', gemRouter);

  app.use('/comments', createCommentsRouter(gemService));

  app.use('/place', placeRouter);

  app.use('/user/favorites', favoriteRouter);

  app.use('/user', authRouter);

  app.use((_req, res) => {
    res.status(404).json({ message: 'Not Found' });
  });

  app.use(errorHandler);

  return app;
}

/**
 * The one place errors become responses. Routes throw (see `asyncHandler` and `errors.ts`) instead of
 * answering errors themselves; express.json() also lands here with malformed or rejected bodies.
 * Without this, Express answers with its default HTML error page.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction): void {
  // Too late to answer with JSON: Express closes the connection.
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof HttpError) {
    // The server's own failures are logged with what caused them; the client's mistakes are not.
    if (err.status >= 500) {
      logError(err.logMessage, err.cause ?? err);
    }
    res.status(err.status).json({ message: err.message });
    return;
  }

  const { status, type } = (err ?? {}) as { status?: unknown; type?: unknown };
  if (type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Invalid JSON.' });
    return;
  }
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ message: 'Invalid request.' });
    return;
  }

  logError('Unhandled error', err);
  res.status(500).json({ message: 'Internal error.' });
}
