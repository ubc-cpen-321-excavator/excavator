import { CommentModel, COMMENT_BODY_MAX_LENGTH, type CommentDoc, type CommentInput } from "../models/commentModel";
import { definedOnly } from "../utils/defined";
import type { LatLng } from "../utils/geo";
import { NoSuchGemError } from "./gemService";
import type GemService from "./gemService";
import type { Gem } from "./gemService";

/** Default and largest number of comments `GET /comments/newest` returns. */
export const COMMENT_LIST_DEFAULT = 20;
export const COMMENT_LIST_MAX = 50;

/** Comment IDs: UUIDs for new comments, `seed-comment-01` style for demo data. */
const COMMENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;

/**
 * @param id value to check, usually taken straight from a route parameter.
 * @returns `true` if it is shaped like a comment ID.
 */
export function isValidCommentId(id: unknown): id is string {
  return typeof id === 'string' && COMMENT_ID_PATTERN.test(id);
}

/** Control characters other than tab, line feed and carriage return; newlines are fine in a comment. */
const DISALLOWED_CONTROL_CHARS = /[^\P{Cc}\t\n\r]/u;

/**
 * Checks a comment body a user wants to post.
 *
 * @param body value to check, usually taken straight from a request.
 * @returns `true` if it is a string that, once trimmed, is 1–256 characters with no control
 *          characters other than tabs and newlines.
 */
export function isValidCommentBody(body: unknown): body is string {
  if (typeof body !== 'string') {
    return false;
  }

  const trimmed = body.trim();
  return trimmed.length > 0
    && trimmed.length <= COMMENT_BODY_MAX_LENGTH
    && !DISALLOWED_CONTROL_CHARS.test(trimmed);
}

/** Thrown when a comment body fails `isValidCommentBody`. The client's fault (400). */
export class InvalidCommentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidCommentError';
  }
}

/** Thrown when a Gem has no comment with the given ID. The client's fault (404). */
export class NoSuchCommentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NoSuchCommentError';
  }
}

/** Thrown when a user tries to delete a comment someone else wrote. The client's fault (403). */
export class NotCommentAuthorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotCommentAuthorError';
  }
}

// Re-exported so comment code can keep importing it from here.
export { NoSuchGemError };

/** Who wrote a comment. */
export interface CommentAuthor {
  /** User ID (Google `sub`). */
  id: string;
  /** Their display name when they wrote it. */
  name: string;
}

/** A comment as the API returns it. The Gem is already in the URL, so it is left out. */
export interface CommentJson {
  id: string;
  body: string;
  /** Absent on comments written before authors were recorded. */
  author?: string;
  authorName?: string;
  /** The date it was posted, `YYYY-MM-DD` in UTC, e.g. `2026-12-01`. */
  dateAdded: string;
}

/** A comment as the REST API returns it to a signed-in user. */
export interface CommentJsonForUser extends CommentJson {
  /** Whether the user asking wrote it, i.e. may delete it. */
  isCreator: boolean;
}

/** A recent comment with the Gem it is on, as `GET /comments/newest` and the comment feed return it. */
export interface GemComment {
  gem: Gem;
  comment: Comment;
}

/**
 * A comment on a Gem. A weak entity: identified by `gem` and `id` together.
 */
class Comment {
  /** Owning Gem's name, `places/<place ID>`. */
  readonly gem: string;
  /** Comment ID, unique within its Gem. */
  readonly id: string;
  readonly body: string;
  readonly author?: CommentAuthor | undefined;
  /** When it was posted. */
  readonly createdAt: Date;

  /**
   * Does not validate the comment! Use `CommentService.addComment` to add a validated comment.
   *
   * @param gem owning Gem's name.
   * @param id comment ID, unique within the Gem.
   * @param body the comment text.
   * @param author who wrote it.
   * @param createdAt when it was posted; defaults to now.
   */
  constructor(gem: string, id: string, body: string, author?: CommentAuthor, createdAt: Date = new Date()) {
    this.gem = gem;
    this.id = id;
    this.body = body;
    this.author = author;
    this.createdAt = createdAt;
  }

  /**
   * @param userId a user's ID.
   * @returns `true` if that user wrote the comment. Comments with no recorded author have no creator.
   */
  isWrittenBy(userId: string): boolean {
    return this.author !== undefined && this.author.id === userId;
  }

  /**
   * @returns what the API returns for a comment to anyone: its `id`, `body`, author's ID and name,
   *   and `dateAdded` (the UTC date it was posted, `YYYY-MM-DD`). Used by the live comment feed, which doesn't know who is listening.
   */
  toJSON(): CommentJson {
    return {
      id: this.id,
      body: this.body,
      ...definedOnly({ author: this.author?.id, authorName: this.author?.name }),
      // Only the day it was posted, in UTC (YYYY-MM-DD). createdAt keeps the full time, for ordering.
      dateAdded: this.createdAt.toISOString().slice(0, 10),
    };
  }

  /**
   * @param userId the signed-in user asking.
   * @returns `toJSON()` plus `isCreator`: whether that user wrote the comment.
   */
  toJsonFor(userId: string): CommentJsonForUser {
    return { ...this.toJSON(), isCreator: this.isWrittenBy(userId) };
  }
}

/**
 * Adds and lists the comments of Gems.
 */
class CommentService {
  private repo: CommentRepo = new CommentRepo();
  private gemService: GemService;

  /**
   * @param gemService used to check that a Gem exists before reading or adding its comments.
   */
  constructor(gemService: GemService) {
    this.gemService = gemService;
  }

  /**
   * Check-then-act: a Gem deleted between this check and the comment's insert would leave an
   * orphan comment. Gems cannot be deleted yet; when they can (admin "Remove place"), deleting a
   * Gem must also delete its comments.
   *
   * @param gem Gem name, `places/<place ID>`.
   * @throws `NoSuchGemError` if no Gem has that name.
   */
  private async requireGem(gem: string): Promise<void> {
    if (!(await this.gemService.hasGem(gem))) {
      throw new NoSuchGemError('No such Gem.');
    }
  }

  /**
   * Gets every comment on a Gem, newest first.
   *
   * @param gem Gem name, `places/<place ID>`.
   * @returns the comments; empty if the Gem has none.
   * @throws `NoSuchGemError` if no Gem has that name.
   * @throws the database error for anything else.
   */
  async getComments(gem: string): Promise<Comment[]> {
    await this.requireGem(gem);

    return this.repo.listByGem(gem);
  }

  /**
   * Validates and adds a comment to a Gem.
   *
   * @param gem Gem name, `places/<place ID>`.
   * @param body the comment text; stored trimmed.
   * @param author who is writing it.
   * @returns the new comment, with its new ID.
   * @throws `InvalidCommentError` if `body` fails `isValidCommentBody`; nothing is stored.
   * @throws `NoSuchGemError` if no Gem has that name; nothing is stored.
   * @throws the database error for anything else.
   * @constructs `Comment`
   */
  async addComment(gem: string, body: string, author?: CommentAuthor): Promise<Comment> {
    if (!isValidCommentBody(body)) {
      throw new InvalidCommentError('Invalid comment body.');
    }

    await this.requireGem(gem);

    const comment = new Comment(gem, crypto.randomUUID(), body.trim(), author);
    await this.repo.create(comment);

    return comment;
  }

  /**
   * Deletes a comment. Only the user who wrote it may.
   *
   * @param gem Gem name, `places/<place ID>`.
   * @param commentId the comment's ID within the Gem.
   * @param userId the signed-in user asking.
   * @returns the deleted comment.
   * @throws `NoSuchGemError` if no Gem has that name.
   * @throws `NoSuchCommentError` if the Gem has no such comment (including one deleted meanwhile).
   * @throws `NotCommentAuthorError` if someone else wrote it (or no author was recorded); nothing is deleted.
   * @throws the database error for anything else.
   */
  async deleteComment(gem: string, commentId: string, userId: string): Promise<Comment> {
    await this.requireGem(gem);

    const comment = await this.repo.get(gem, commentId);
    if (!comment) {
      throw new NoSuchCommentError('No such comment.');
    }
    if (!comment.isWrittenBy(userId)) {
      throw new NotCommentAuthorError('Not your comment.');
    }

    // Two deletes at once: only one removes it; the other gets 404, as if it came second.
    if (!(await this.repo.delete(gem, commentId, userId))) {
      throw new NoSuchCommentError('No such comment.');
    }

    return comment;
  }

  /**
   * Gets the most recent comments, on any Gem, each with its Gem. For the dashboard.
   *
   * @param limit most comments to return.
   * @param near if given, only comments on Gems within `near.radius` metres of `near.center`.
   * @returns the comments, newest first. Comments whose Gem is gone are left out.
   * @throws the database error.
   */
  async getNewestComments(limit: number, near?: { center: LatLng; radius: number }): Promise<GemComment[]> {
    let gemNames: string[] | undefined;
    if (near) {
      gemNames = await this.gemService.getGemNamesNear(near.center, near.radius);
      if (gemNames.length === 0) {
        return [];
      }
    }

    const comments = await this.repo.newest(limit, gemNames);
    const gems = await this.gemService.getGems([...new Set(comments.map(c => c.gem))]);
    const gemsByName = new Map(gems.map(g => [g.name, g]));

    return comments.flatMap(comment => {
      const gem = gemsByName.get(comment.gem);
      return gem ? [{ gem, comment }] : [];
    });
  }
}

/**
 * Maps a Comment to the document stored in Mongo.
 *
 * @param comment the Comment to store.
 * @returns the document; the comment ID goes in `commentId`.
 */
function toDoc(comment: Comment): CommentInput {
  return {
    gem: comment.gem,
    commentId: comment.id,
    body: comment.body,
    ...definedOnly({ author: comment.author?.id, authorName: comment.author?.name }),
    createdAt: comment.createdAt,
  };
}

/**
 * Maps a stored Mongo document back to a Comment.
 *
 * @param doc the stored document.
 * @returns the Comment.
 */
function fromDoc(doc: CommentDoc): Comment {
  const author = doc.author ? { id: doc.author, name: doc.authorName ?? '' } : undefined;
  return new Comment(doc.gem, doc.commentId, doc.body, author, new Date(doc.createdAt));
}

/**
 * Stores Comments in the `comments` collection. Does no validation; `CommentService` does that.
 */
class CommentRepo {

  /**
   * Stores a new comment. Fails if its Gem already has a comment with the same ID (unique index).
   *
   * @param comment the Comment to store.
   */
  async create(comment: Comment): Promise<void> {
    await CommentModel.create(toDoc(comment));
  }

  /**
   * @param gem Gem name, `places/<place ID>`.
   * @returns the Gem's comments, newest first (ties broken by insertion order, latest first).
   */
  async listByGem(gem: string): Promise<Comment[]> {
    const docs = await CommentModel.find({ gem }).sort({ createdAt: -1, _id: -1 }).lean<CommentDoc[]>();
    return docs.map(fromDoc);
  }

  /**
   * @param gem Gem name.
   * @param commentId the comment's ID within the Gem.
   * @returns the comment, or `undefined` if there is none.
   */
  async get(gem: string, commentId: string): Promise<Comment | undefined> {
    const doc = await CommentModel.findOne({ gem, commentId }).lean<CommentDoc>();
    return doc ? fromDoc(doc) : undefined;
  }

  /**
   * Deletes a comment, only if `author` wrote it.
   *
   * @param gem Gem name.
   * @param commentId the comment's ID within the Gem.
   * @param author the user ID it must have been written by.
   * @returns `true` if a comment was deleted.
   */
  async delete(gem: string, commentId: string, author: string): Promise<boolean> {
    const { deletedCount } = await CommentModel.deleteOne({ gem, commentId, author });
    return deletedCount === 1;
  }

  /**
   * @param limit most comments to return.
   * @param gems if given, only comments on these Gems.
   * @returns the most recent comments, newest first.
   */
  async newest(limit: number, gems?: string[]): Promise<Comment[]> {
    const filter = gems ? { gem: { $in: gems } } : {};
    const docs = await CommentModel.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit).lean<CommentDoc[]>();
    return docs.map(fromDoc);
  }

}

export { Comment };

export default CommentService
