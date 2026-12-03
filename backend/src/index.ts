import { createApp } from './app';
import { env } from './config/env';
import { connectDB, disconnectDB } from './config/db';
import { logError, logInfo } from './utils/log';
import { attachCommentFeed, attachFeed, closeFeed } from './controllers/feedController';
import { gemService } from './controllers/gemController';
import RatingService from './services/ratingService';

const app = createApp();

const server = app.listen(env.port, () => {
  logInfo(`Server listening on port ${env.port}: http://localhost:${env.port}`);
});

// Live feeds on the same port: new Gems at ws://<server>/feed, new comments at ws://<server>/feed/comments.
const feed = attachFeed(server);
const commentFeed = attachCommentFeed(server);

// Routes that don't touch the DB (e.g. /health) keep working if MongoDB is down.
// Raters' credibility: recomputed once connected, then periodically (see domain/credibility.ts).
const ratingService = new RatingService(gemService);
let credibilityTimer: ReturnType<typeof setInterval> | undefined;

function updateCredibility(): void {
  ratingService.updateCredibility(new Date())
    .then(({ users, gems, iterations, converged }) => {
      logInfo(`Credibility: ${users} raters, ${gems} gems rescored, ${iterations} iterations${converged ? '' : ' (not converged)'}.`);
    })
    .catch((err: unknown) => {
      logError('Credibility update failed', err);
    });
}

connectDB()
  .then(() => {
    logInfo('Connected to MongoDB.');
    updateCredibility();
    credibilityTimer = setInterval(updateCredibility, env.credibility_interval_ms);
  })
  .catch((err: unknown) => {
    logError('MongoDB connection failed', err);
  });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    clearInterval(credibilityTimer);
    // Clients first: the HTTP server won't finish closing while a feed connection is open.
    Promise.all([closeFeed(feed), closeFeed(commentFeed)])
      .then(() => new Promise<void>(resolve => {
        server.close(() => {
          resolve();
        });
      }))
      .then(() => disconnectDB())
      .catch((err: unknown) => {
        logError('Shutdown failed', err);
      })
      .finally(() => {
        // Re-send the signal: with this one-time handler gone, Node's default handler ends the process.
        process.kill(process.pid, signal);
      });
  });
}
