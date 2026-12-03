import { Comment, isValidCommentBody, type CommentAuthor, type GemComment } from "../domain/comment";
import { CommentRepository } from "../repositories/commentRepository";
import type { LatLng } from "../utils/geo";
import { InvalidCommentError, NoSuchCommentError, NoSuchGemError, NotCommentAuthorError } from "../errors";
import type GemService from "./gemService";

/** Default and largest number of comments `GET /comments/newest` returns. */
export const COMMENT_LIST_DEFAULT = 20;
export const COMMENT_LIST_MAX = 50;

/**
 * Adds and lists the comments of Gems.
 */
class CommentService {
  private repo: CommentRepository = new CommentRepository();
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
      throw new NoSuchGemError();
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
    // The Gem is checked first, so a missing Gem is always a 404 and costs no comment query.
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
      throw new InvalidCommentError();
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
      throw new NoSuchCommentError();
    }
    if (!comment.isWrittenBy(userId)) {
      throw new NotCommentAuthorError();
    }

    // Two deletes at once: only one removes it; the other gets 404, as if it came second.
    if (!(await this.repo.delete(gem, commentId, userId))) {
      throw new NoSuchCommentError();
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

export default CommentService
