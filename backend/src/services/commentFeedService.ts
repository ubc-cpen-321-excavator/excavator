import type { Comment, CommentJson } from "../domain/comment";
import type { Gem } from "../domain/gem";
import { AreaFeed, gemLocation } from "./feedService";

/**
 * Pushed to a client when a comment is posted on a Gem within its subscription.
 * `gem` says which Gem (and where); `comment` is what `POST /gem/:pk/comments` returns.
 */
export interface CommentMessage {
  type: 'comment.added';
  gem: Gem;
  comment: CommentJson;
}

/** Pushed to a client when a comment on a Gem within its subscription is deleted. */
export interface CommentDeletedMessage {
  type: 'comment.deleted';
  gem: Gem;
  /** The deleted comment's ID; unique within `gem`. */
  commentId: string;
}

/**
 * The live feed of comments: pushes every new and deleted comment, on any Gem, to the clients near that Gem.
 */
class CommentFeedService extends AreaFeed {
  /**
   * Pushes a new comment to every client whose subscription contains the Gem it was posted on.
   * A client that fails to receive it is unsubscribed; the others still get it.
   *
   * @param gem the Gem the comment is on; its location decides who gets it.
   * @param comment the comment that was just added.
   * @returns how many clients it was sent to.
   */
  publishCommentAdded(gem: Gem, comment: Comment): number {
    const message: CommentMessage = { type: 'comment.added', gem, comment: comment.toJSON() };
    return this.publishAt(gemLocation(gem), message);
  }

  /**
   * Tells every client whose subscription contains the Gem that one of its comments was deleted.
   * A client that fails to receive it is unsubscribed; the others still get it.
   *
   * @param gem the Gem the comment was on; its location decides who gets it.
   * @param commentId the deleted comment's ID.
   * @returns how many clients it was sent to.
   */
  publishCommentDeleted(gem: Gem, commentId: string): number {
    const message: CommentDeletedMessage = { type: 'comment.deleted', gem, commentId };
    return this.publishAt(gemLocation(gem), message);
  }
}

export default CommentFeedService
