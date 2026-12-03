import { RatingModel } from "../models/ratingModel";
import { UserModel } from "../models/userModel";
import type { RatingInput } from "../domain/credibility";

/**
 * Stores ratings in the `ratings` collection. Does no validation; `RatingService` does that.
 */
export class RatingRepository {

  /**
   * Stores a user's rating of a Gem, replacing their earlier one. Atomic, so it never makes two.
   */
  async set(gem: string, userId: string, stars: number): Promise<void> {
    await RatingModel.updateOne({ gem, user: userId }, { $set: { stars } }, { upsert: true });
  }

  /**
   * @returns the user's stars for the Gem, or `undefined` if they haven't rated it.
   */
  async get(gem: string, userId: string): Promise<number | undefined> {
    const doc = await RatingModel.findOne({ gem, user: userId }).lean<{ stars: number }>();
    return doc?.stars;
  }

  /**
   * @returns every rating of the Gem, with when it was last given or changed.
   */
  async ratingsOf(gem: string): Promise<RatingInput[]> {
    const docs = await RatingModel.find({ gem }, { gem: 1, user: 1, stars: 1, updatedAt: 1 })
      .lean<{ gem: string; user: string; stars: number; updatedAt?: Date | null }[]>();
    return docs.map(toRatingInput);
  }

  /**
   * @returns every stored rating, of every Gem.
   */
  async allRatings(): Promise<RatingInput[]> {
    const docs = await RatingModel.find({}, { gem: 1, user: 1, stars: 1, updatedAt: 1 })
      .lean<{ gem: string; user: string; stars: number; updatedAt?: Date | null }[]>();
    return docs.map(toRatingInput);
  }

  /**
   * @param users user IDs (Google `sub`).
   * @returns the stored credibility of each of them that has one; the others count as 1.
   */
  async credibilityOf(users: string[]): Promise<Map<string, number>> {
    if (users.length === 0) return new Map();
    const docs = await UserModel.find({ googleId: { $in: users }, credibility: { $exists: true } }, { googleId: 1, credibility: 1 })
      .lean<{ googleId: string; credibility: number }[]>();
    return new Map(docs.map(doc => [doc.googleId, doc.credibility]));
  }

  /**
   * Stores each user's credibility on their user document; users without one (e.g. deleted) are skipped.
   */
  async saveCredibility(credibility: ReadonlyMap<string, number>): Promise<void> {
    if (credibility.size === 0) return;
    await UserModel.bulkWrite([...credibility].map(([googleId, value]) => ({
      updateOne: { filter: { googleId }, update: { $set: { credibility: value } } },
    })));
  }
}

/** A stored rating as the credibility computation takes it; a rating with no timestamp counts as new. */
function toRatingInput(doc: { gem: string; user: string; stars: number; updatedAt?: Date | null }): RatingInput {
  return { gem: doc.gem, user: doc.user, stars: doc.stars, ratedAt: doc.updatedAt ?? new Date() };
}
