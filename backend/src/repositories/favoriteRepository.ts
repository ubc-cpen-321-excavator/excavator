import { FavoriteModel, type FavoriteDoc } from "../models/favoriteModel";
import { isDuplicateKeyError } from "./mongoErrors";

/**
 * Stores favorites in the `favorites` collection. Does no validation; `FavoriteService` does that.
 */
export class FavoriteRepository {

  /**
   * @param userId the user's ID.
   * @param limit most favorites to return.
   * @returns the names of the user's favorite Gems, most recently added first.
   */
  async listByUser(userId: string, limit: number): Promise<string[]> {
    const docs = await FavoriteModel.find({ user: userId }).sort({ createdAt: -1, _id: -1 }).limit(limit)
      .lean<FavoriteDoc[]>();
    return docs.map(d => d.gem);
  }

  /**
   * @returns `true` if the user has that Gem as a favorite.
   */
  async has(userId: string, gem: string): Promise<boolean> {
    return (await FavoriteModel.exists({ user: userId, gem })) !== null;
  }

  /**
   * @returns how many favorites the user has.
   */
  async countByUser(userId: string): Promise<number> {
    return FavoriteModel.countDocuments({ user: userId });
  }

  /**
   * Stores a favorite.
   *
   * @returns `true` if stored, `false` if it already existed (also when added twice at once).
   */
  async insert(userId: string, gem: string): Promise<boolean> {
    try {
      await FavoriteModel.create({ user: userId, gem });
      return true;
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        return false;
      }
      throw err;
    }
  }

  /**
   * @returns `true` if a favorite was deleted.
   */
  async remove(userId: string, gem: string): Promise<boolean> {
    const res = await FavoriteModel.deleteOne({ user: userId, gem });
    return res.deletedCount > 0;
  }
}
