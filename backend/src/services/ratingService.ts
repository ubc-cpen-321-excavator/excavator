import { type Gem } from "../domain/gem";
import { isValidStars } from "../domain/rating";
import { RatingRepository } from "../repositories/ratingRepository";
import { computeCredibility, weightedRating } from "../domain/credibility";
import { mapInBatches } from "../utils/async";
import { InvalidStarsError, NoSuchGemError } from "../errors";
import GemService from "./gemService";

/** Most Gems `updateCredibility` rescores at once. */
const RESCORE_CONCURRENCY = 10;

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
  private repo: RatingRepository = new RatingRepository();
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
      throw new InvalidStarsError();
    }
    if (!(await this.gemService.hasGem(gem))) {
      throw new NoSuchGemError();
    }

    await this.repo.set(gem, userId, stars);
    return this.rescore(gem, new Date());
  }

  /**
   * Recounts a Gem's ratings and stores its new totals and GemScore. The GemScore counts each rating by
   * its rater's stored credibility and its age (see `domain/credibility.ts`); the totals it stores for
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
   * Recomputes every rater's credibility from all ratings (see `domain/credibility.ts`), stores it, then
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

    // Rescored a batch at a time, in parallel, without flooding the database.
    const rescored = await mapInBatches([...new Set(ratings.map(r => r.gem))], RESCORE_CONCURRENCY, async gem => {
      try {
        await this.rescore(gem, now);
        return true;
      } catch (err) {
        // A Gem deleted since its ratings were read has nothing to rescore.
        if (!(err instanceof NoSuchGemError)) throw err;
        return false;
      }
    });

    return { users: credibility.size, gems: rescored.filter(Boolean).length, iterations, converged };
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
      throw new NoSuchGemError();
    }
    return this.repo.get(gem, userId);
  }
}

export default RatingService
