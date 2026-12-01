import type { Comment, CommentJson } from "./commentService";
import type { Gem } from "./gemService";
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

/**
 * The live feed of comments: pushes every new comment, on any Gem, to the clients near that Gem.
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
}

export default CommentFeedService
