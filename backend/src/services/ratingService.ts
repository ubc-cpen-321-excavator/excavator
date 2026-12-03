import { MAX_STARS, MIN_STARS, RatingModel } from "../models/ratingModel";
import { UserModel } from "../models/userModel";
import { computeCredibility, weightedRating, type RatingInput } from "../utils/credibility";
import GemService, { NoSuchGemError, type Gem } from "./gemService";

/**
 * Checks a rating a user wants to give.
 *
 * @param stars value to check, usually taken straight from a request.
 * @returns `true` if it is a whole number from 1 to 5.
 */
export function isValidStars(stars: unknown): stars is number {
  return typeof stars === 'number' && (stars % 0.5 == 0) && stars >= MIN_STARS && stars <= MAX_STARS;
}

/** Thrown when `stars` fails `isValidStars`. The client's fault (400). */
export class InvalidStarsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidStarsError';
  }
}

/** What `RatingService.updateCredibility` did. */
export interface CredibilityUpdate {
  /** Raters whose credibility was computed. */
  users: number;
  /** Gems rescored. */
  gems: number;
  /** Iterations the credibility computation took. */
  iterations: number;
  /** `false` if it stopped at the iteration limit before settling. */
  converged: boolean;
}

/**
 * Gives and reads users' ratings of Gems, and keeps each Gem's GemScore up to date with them.
 */
class RatingService {
  private repo: RatingRepo = new RatingRepo();
  private gemService: GemService;

  /**
   * @param gemService used to check that a Gem exists, and to rescore it.
   */
  constructor(gemService: GemService) {
    this.gemService = gemService;
  }

  /**
   * Gives a Gem a rating, or changes the user's earlier one, then rescores the Gem.
   *
   * The Gem's totals are recounted from all its ratings rather than adjusted. When two users rate at
   * once, each rating takes a sequence number after it is stored and before the recount, and only the
   * totals of the latest one are kept: its recount is the only one sure to include both ratings.
   *
   * @param userId the user's ID (Google `sub`).
   * @param gem Gem name, `places/<place ID>`.
   * @param stars 1 to 5.
   * @returns the Gem with its new rating totals and GemScore.
   * @throws `InvalidStarsError` if `stars` fails `isValidStars`; nothing is stored.
   * @throws `NoSuchGemError` if there is no such Gem; nothing is stored.
   * @throws the database error.
   */
  async rate(userId: string, gem: string, stars: number): Promise<Gem> {
    if (!isValidStars(stars)) {
      throw new InvalidStarsError('Invalid stars.');
    }
    if (!(await this.gemService.hasGem(gem))) {
      throw new NoSuchGemError('No such Gem.');
    }

    await this.repo.set(gem, userId, stars);
    return this.rescore(gem, new Date());
  }

  /**
   * Recounts a Gem's ratings and stores its new totals and GemScore. The GemScore counts each rating by
   * its rater's stored credibility and its age (see `utils/credibility.ts`); the totals it stores for
   * display (`ratingCount`, `ratingAverage`) are plain.
   *
   * @param gem Gem name, `places/<place ID>`.
   * @param now the current time, for the ratings' time decay.
   * @returns the Gem as stored.
   * @throws `NoSuchGemError` if there is no such Gem.
   * @throws the database error.
   */
  async rescore(gem: string, now: Date): Promise<Gem> {
    // Must come before the recount; see GemService.applyAppRatings.
    const ratingSeq = await this.gemService.nextRatingSeq(gem);
    const ratings = await this.repo.ratingsOf(gem);
    const credibility = await this.repo.credibilityOf(ratings.map(r => r.user));

    const count = ratings.length;
    const average = count > 0 ? ratings.reduce((sum, r) => sum + r.stars, 0) / count : undefined;
    const credible = weightedRating(ratings, credibility, now);

    return this.gemService.applyAppRatings(gem, count, average, ratingSeq, credible);
  }

  /**
   * Recomputes every rater's credibility from all ratings (see `utils/credibility.ts`), stores it, then
   * rescores every rated Gem with the new credibilities. Run periodically: a rating changes the credibility
   * of everyone who rated the same Gems, so it isn't recomputed on each rating.
   *
   * @param now the current time, for the ratings' time decay.
   * @returns how many users and Gems were updated, and how the iteration went.
   * @throws the database error.
   */
  async updateCredibility(now: Date): Promise<CredibilityUpdate> {
    const ratings = await this.repo.allRatings();
    const { credibility, iterations, converged } = computeCredibility(ratings, now);
    await this.repo.saveCredibility(credibility);

    let gems = 0;
    for (const gem of new Set(ratings.map(r => r.gem))) {
      try {
        await this.rescore(gem, now);
        gems++;
      } catch (err) {
        // A Gem deleted since its ratings were read has nothing to rescore.
        if (!(err instanceof NoSuchGemError)) throw err;
      }
    }

    return { users: credibility.size, gems, iterations, converged };
  }

  /**
   * Gets the rating a user gave a Gem.
   *
   * @param userId the user's ID (Google `sub`).
   * @param gem Gem name, `places/<place ID>`.
   * @returns the stars, or `undefined` if the user hasn't rated it.
   * @throws `NoSuchGemError` if there is no such Gem.
   * @throws the database error.
   */
  async getRating(userId: string, gem: string): Promise<number | undefined> {
    if (!(await this.gemService.hasGem(gem))) {
      throw new NoSuchGemError('No such Gem.');
    }

    return this.repo.get(gem, userId);
  }
}

/**
 * Stores ratings in the `ratings` collection. Does no validation; `RatingService` does that.
 */
class RatingRepo {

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

export default RatingService
