import { type Gem } from "../domain/gem";
import { isValidCommentBody, isValidCommentId, type Comment } from "../domain/comment";
import express, { type Request, type Response } from "express";
import CommentService, { COMMENT_LIST_DEFAULT, COMMENT_LIST_MAX } from "../services/commentService";
import { currentUser } from "../services/userService";
import GemService, { GEM_NEARBY_RADIUS_DEFAULT_M, GEM_NEARBY_RADIUS_MAX_M } from "../services/gemService";
import type CommentFeedService from "../services/commentFeedService";
import type { ParamsDictionary } from "express-serve-static-core";
import { BadRequestError, InvalidCommentError } from "../errors";
import { asyncHandler, methodNotAllowed } from "../utils/http";
import { logError } from "../utils/log";
import { userService } from "./userController";
import { commentFeedService, publishSafely } from "./feedController";
import { bodyOf, gemNameParam, optionalNear, requireInt, type IntRange } from "./requestParams";

/** `limit` of the newest comments, and `radius` of the area around the user in metres. */
const NEWEST_LIMIT: IntRange = { fallback: COMMENT_LIST_DEFAULT, min: 1, max: COMMENT_LIST_MAX };
const NEAR_RADIUS_M: IntRange = { fallback: GEM_NEARBY_RADIUS_DEFAULT_M, min: 1, max: GEM_NEARBY_RADIUS_MAX_M };

interface GemParams extends ParamsDictionary {
  pk: string;
}

/** Route parameters of `/gem/:pk/comments/:commentId`. */
interface CommentParams extends GemParams {
  commentId: string;
}

/**
 * Pushes a change to the live comment feed. The change is stored either way, so a failure here is
 * logged and never fails the request.
 *
 * @param gemService used to look up where the Gem is.
 * @param gemName the Gem the comment is on, `places/<place ID>`.
 * @param publish sends the message, given the Gem.
 */
async function publishToFeed(gemService: GemService, gemName: string, publish: (gem: Gem) => void): Promise<void> {
  let gem: Gem | undefined;
  try {
    gem = await gemService.getGem(gemName);
  } catch (err) {
    logError('Live comment feed publish failed, Gem lookup', err);
    return;
  }
  if (gem) {
    const found = gem;
    publishSafely(() => { publish(found); });
  }
}

/**
 * Makes the router for a Gem's comments, to be nested in the Gem router at `/:pk/comments`.
 * Takes the Gem service rather than importing it, so the two controllers don't import each other.
 * Every route requires login: `Authorization: Bearer <token>`.
 *
 * @param gemService the app's Gem service, used to check the Gem exists.
 * @param feed where new and deleted comments are pushed live; defaults to the app's comment feed.
 * @returns a router with `mergeParams`, so its handlers see the parent's `:pk`.
 */
export function createCommentRouter(gemService: GemService, feed: CommentFeedService = commentFeedService): express.Router {
  const commentRouter = express.Router({ mergeParams: true });
  const commentService = new CommentService(gemService);

  /**
   * GET /gem/:pk/comments
   * Requires login: `Authorization: Bearer <token>`.
   *
   * Gets every comment on the Gem whose place ID is `pk`, newest first.
   * - 200 `[{ id, body, author, authorName, dateAdded, isCreator }, ...]`: the comments; `[]` if there are none.
   *   `dateAdded` is the date it was posted, `YYYY-MM-DD` in UTC; `isCreator` is whether the signed-in user wrote it (so may delete it).
   *   `author` / `authorName` are absent on comments written before authors were recorded.
   * - 400 `{ message: 'Invalid Gem ID.' }`: `pk` is not a place ID; the DB is not queried.
   * - 401 `{ message }`: not signed in (see `UserService.reqJwt`).
   * - 404 `{ message: 'No such Gem.' }`: no Gem has that place ID.
   * - 500 `{ message: 'Get comments failed.' }`: database error.
   */
  commentRouter.get('/', userService.reqJwt, asyncHandler(async (req: Request<GemParams>, res: Response) => {
    const gem = gemNameParam(req.params.pk);
    const userId = currentUser(req).id;
    const comments = await commentService.getComments(gem);
    res.json(comments.map(comment => comment.toJsonFor(userId)));
  }, 'Get comments failed.'));

  /**
   * POST /gem/:pk/comments with JSON body `{ body: '<comment text>' }`
   * Requires login: `Authorization: Bearer <token>`. The comment's author is the signed-in user.
   *
   * Adds a comment to the Gem whose place ID is `pk`.
   * - 201 `{ id, body, author, authorName, dateAdded, isCreator: true }`: the new comment (body trimmed). It is also
   *   pushed to clients of the `/feed/comments` WebSocket near the Gem, as `{ type: 'comment.added', gem, comment }`
   *   (without `isCreator`, since the feed doesn't know who is listening).
   * - 400 `{ message: 'Invalid Gem ID.' }`: `pk` is not a place ID.
   * - 400 `{ message: 'Invalid comment body.' }`: `body` is missing, not a string, blank, over 256 characters, or has control characters.
   * - 401 `{ message }`: not signed in (see `UserService.reqJwt`).
   * - 404 `{ message: 'No such Gem.' }`: no Gem has that place ID; nothing is stored.
   * - 500 `{ message: 'Add comment failed.' }`: database error.
   */
  commentRouter.post('/', userService.reqJwt, asyncHandler(async (req: Request<GemParams>, res: Response) => {
    const gem = gemNameParam(req.params.pk);
    const { body } = bodyOf(req);
    if (!isValidCommentBody(body)) throw new InvalidCommentError();

    const user = currentUser(req);
    const comment = await commentService.addComment(gem, body, { id: user.id, name: user.getDisplayName() });
    await publishToFeed(gemService, gem, g => { feed.publishCommentAdded(g, comment); });
    res.status(201).json(comment.toJsonFor(user.id));
  }, 'Add comment failed.'));

  /**
   * DELETE /gem/:pk/comments/:commentId
   * Requires login: `Authorization: Bearer <token>`. Only the comment's author may delete it.
   *
   * Deletes the comment `commentId` from the Gem whose place ID is `pk`, and tells clients of the
   * `/feed/comments` WebSocket near the Gem, as `{ type: 'comment.deleted', gem, commentId }`.
   * - 204: deleted.
   * - 400 `{ message: 'Invalid Gem ID.' }` / `{ message: 'Invalid comment ID.' }`: malformed `pk` / `commentId`.
   * - 401 `{ message }`: not signed in (see `UserService.reqJwt`).
   * - 403 `{ message: 'Not your comment.' }`: someone else wrote it; nothing is deleted.
   * - 404 `{ message: 'No such Gem.' }` / `{ message: 'No such comment.' }`: no Gem has that place ID, or it has no such comment.
   * - 500 `{ message: 'Delete comment failed.' }`: database error.
   */
  commentRouter.delete('/:commentId', userService.reqJwt, asyncHandler(async (req: Request<CommentParams>, res: Response) => {
    const gem = gemNameParam(req.params.pk);
    const { commentId } = req.params;
    if (!isValidCommentId(commentId)) throw new BadRequestError('Invalid comment ID.');

    await commentService.deleteComment(gem, commentId, currentUser(req).id);
    await publishToFeed(gemService, gem, g => { feed.publishCommentDeleted(g, commentId); });
    res.status(204).end();
  }, 'Delete comment failed.'));

  commentRouter.all('/', methodNotAllowed(['GET', 'POST']));
  commentRouter.all('/:commentId', methodNotAllowed(['DELETE']));

  return commentRouter;
}

/**
 * Makes the router for comments across Gems, mounted at `/comments`.
 *
 * @param gemService the app's Gem service, used to find the Gems near the user.
 * @returns the router.
 */
export function createCommentsRouter(gemService: GemService): express.Router {
  const commentsRouter = express.Router();
  const commentService = new CommentService(gemService);

  /**
   * GET /comments/newest[?lat=…&lng=…[&radius=metres]][&limit=n]
   * Requires login: `Authorization: Bearer <token>`.
   *
   * Gets the most recent comments on any Gem, newest first, each with its Gem. For the dashboard: load
   * this first, then apply the `/feed/comments` WebSocket's messages on top. With `lat` / `lng`, only
   * comments on Gems within `radius` of that point; without them, comments anywhere.
   * `radius` defaults to 5000 (max 50000) and is ignored without `lat` / `lng`; `limit` defaults to 20 (max 50).
   * - 200 `[{ gem, comment }, ...]`: `gem` is the Gem JSON, `comment` is as `GET /gem/:pk/comments` returns it.
   * - 400 `{ message: 'Invalid location.' }`: only one of `lat` / `lng` given, or either out of range.
   * - 400 `{ message: 'Invalid radius.' }` / `{ message: 'Invalid limit.' }`: not a whole number in range.
   * - 401 `{ message }`: not signed in (see `UserService.reqJwt`).
   * - 500 `{ message: 'Get comments failed.' }`: database error.
   */
  commentsRouter.get('/newest', userService.reqJwt, asyncHandler(async (req, res) => {
    const near = optionalNear(req.query, NEAR_RADIUS_M);
    const limit = requireInt(req.query.limit, NEWEST_LIMIT, 'Invalid limit.');

    const userId = currentUser(req).id;
    const newest = await commentService.getNewestComments(limit, near);
    res.json(newest.map(({ gem, comment }: { gem: Gem; comment: Comment }) => ({ gem, comment: comment.toJsonFor(userId) })));
  }, 'Get comments failed.'));

  commentsRouter.all('/newest', methodNotAllowed(['GET']));

  return commentsRouter;
}
