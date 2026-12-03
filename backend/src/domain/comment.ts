import type { Gem } from "./gem";
import { definedOnly } from "../utils/defined";

/** Length of the date part, `YYYY-MM-DD`, at the start of an ISO 8601 date and time. */
const ISO_DATE_LENGTH = 'YYYY-MM-DD'.length;

/** Longest comment body accepted, in characters (after trimming). */
export const COMMENT_BODY_MAX_LENGTH = 256;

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
export class Comment {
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
      dateAdded: this.createdAt.toISOString().slice(0, ISO_DATE_LENGTH),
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
