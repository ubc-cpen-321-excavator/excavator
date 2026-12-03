import { CommentModel, type CommentDoc, type CommentInput } from "../models/commentModel";
import { Comment } from "../domain/comment";
import { definedOnly } from "../utils/defined";
import type { LatLng } from "../utils/geo";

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
export class CommentRepository {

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
