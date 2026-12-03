/**
 * Rater credibility: how much each user's ratings count towards a Gem's GemScore.
 *
 * A user whose ratings agree with what other users think of the same Gems is credible; one who rates
 * far from everyone else (e.g. 5 stars for everything, or ratings meant to push a Gem up or down) is
 * not. Credibility and consensus depend on each other: a Gem's consensus is the credibility-weighted
 * average of its ratings, and a user's credibility comes from how far they are from the consensus. So
 * both are computed together by iterating until the credibilities stop changing (a fixed point), as in
 * truth-discovery algorithms:
 *
 *   start with w_u = 1 for every user u
 *   repeat (at most MAX_ITERATIONS times):
 *     for each Gem g:   S_g = Σ_u w_u·d_ug·s_ug,  W_g = Σ_u w_u·d_ug                 (sums over g's ratings)
 *     for each rating of u on a Gem g with at least 2 raters:
 *       c = (S_g − w_u·d_ug·s_ug) / (W_g − w_u·d_ug)        consensus of the OTHER raters (leave-one-out)
 *       E_u += d_ug·(s_ug − c)²,  n_u += d_ug                (decayed squared error, decayed count)
 *     e_u  = (E_u + λ·σ²) / (n_u + λ)                        error, shrunk toward σ² for little history
 *     w_u' = clamp(σ² / e_u, MIN_CREDIBILITY, MAX_CREDIBILITY)
 *   until max_u |w_u' − w_u| < TOLERANCE
 *
 * where s_ug is u's stars for g and d_ug = 0.5^(age / HALF_LIFE) is the rating's time decay, so a user's
 * recent ratings matter more. Leave-one-out stops a user from agreeing with themselves; with only two
 * raters, each is compared with the other. A user with no comparable ratings gets e_u = σ², so w_u = 1.
 *
 * Each iteration is O(R) for R ratings (two passes over them), so the whole computation is O(K·R) for at
 * most K = MAX_ITERATIONS iterations, with O(U + G) memory for U users and G Gems.
 * See Requirements_and_Design.md section 4.8.
 */

/** How far back a rating still counts fully: its weight halves every HALF_LIFE_DAYS days. */
export const HALF_LIFE_DAYS = 180;
/** σ²: the squared error, in stars², expected from an ordinary rater; it gives credibility 1. */
export const PRIOR_VARIANCE = 1;
/**
 * λ: how many ratings' worth of σ² a user's error starts from, so a few lucky (or unlucky) ratings don't make a
 * user very credible (or not at all). With a weaker prior (e.g. 2), raters with few ratings who agree with each
 * other reinforce one another enough that the iteration can drift for hundreds of rounds before settling.
 */
export const PRIOR_RATINGS = 4;
/** Lowest credibility: even a very unreliable rater still counts a little. */
export const MIN_CREDIBILITY = 0.1;
/** Highest credibility: no single rater can outweigh more than 3 ordinary ones. */
export const MAX_CREDIBILITY = 3;
/** A user is only compared on Gems with at least this many raters: with fewer, there is nobody to compare with. */
const MIN_RATERS_TO_COMPARE = 2;
/** The iteration stops once no credibility changes by more than this. */
export const TOLERANCE = 1e-4;
/** The iteration stops after this many rounds even if it hasn't settled. */
export const MAX_ITERATIONS = 25;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** One user's rating of one Gem, as stored. */
export interface RatingInput {
  /** Gem name, `places/<place ID>`. */
  gem: string;
  /** User ID (Google `sub`). */
  user: string;
  /** 1–5. */
  stars: number;
  /** When the rating was last given or changed. */
  ratedAt: Date;
}

/** The result of `computeCredibility`. */
export interface CredibilityResult {
  /** Each user who rated something, with their credibility, MIN_CREDIBILITY–MAX_CREDIBILITY. */
  credibility: Map<string, number>;
  /** How many iterations ran. */
  iterations: number;
  /** `true` if the credibilities settled within TOLERANCE before MAX_ITERATIONS. */
  converged: boolean;
}

/** A Gem's ratings weighted by credibility and time decay, for its GemScore. */
export interface WeightedRating {
  /** Weighted average of the stars, 1–5; `undefined` if there are no ratings. */
  average: number | undefined;
  /** Total weight: the number of ratings, each counted by its credibility and decay. 0 if none. */
  weight: number;
}

/**
 * @param ratedAt when the rating was given.
 * @param now the current time.
 * @returns its time decay, 1 for a rating given now, halving every HALF_LIFE_DAYS days (1 if in the future).
 */
export function decay(ratedAt: Date, now: Date): number {
  const ageDays = Math.max(0, now.getTime() - ratedAt.getTime()) / MS_PER_DAY;
  return 0.5 ** (ageDays / HALF_LIFE_DAYS);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes every rater's credibility from all ratings, iterating to a fixed point (see the file comment).
 *
 * @param ratings every stored rating; at most one per user and Gem.
 * @param now the current time, for the time decay.
 * @returns each rater's credibility, and how the iteration went.
 */
export function computeCredibility(ratings: readonly RatingInput[], now: Date): CredibilityResult {
  // Each rating with its time decay, computed once.
  const decayed = ratings.map(r => ({ ...r, d: decay(r.ratedAt, now) }));
  const raterCount = new Map<string, number>();
  const credibility = new Map<string, number>();
  for (const r of ratings) {
    raterCount.set(r.gem, (raterCount.get(r.gem) ?? 0) + 1);
    credibility.set(r.user, 1);
  }

  let iterations = 0;
  let converged = false;
  while (!converged && iterations < MAX_ITERATIONS) {
    iterations++;

    // Pass 1: each Gem's weighted sum of stars and total weight, with the current credibilities.
    const starSum = new Map<string, number>();
    const weightSum = new Map<string, number>();
    for (const r of decayed) {
      const w = (credibility.get(r.user) ?? 1) * r.d;
      starSum.set(r.gem, (starSum.get(r.gem) ?? 0) + w * r.stars);
      weightSum.set(r.gem, (weightSum.get(r.gem) ?? 0) + w);
    }

    // Pass 2: each user's decayed squared error against the other raters' consensus.
    const errorSum = new Map<string, number>();
    const comparedCount = new Map<string, number>();
    for (const r of decayed) {
      if ((raterCount.get(r.gem) ?? 0) < MIN_RATERS_TO_COMPARE) continue;
      const own = (credibility.get(r.user) ?? 1) * r.d;
      const othersWeight = (weightSum.get(r.gem) ?? 0) - own;
      if (othersWeight <= 0) continue;
      const consensus = ((starSum.get(r.gem) ?? 0) - own * r.stars) / othersWeight;
      errorSum.set(r.user, (errorSum.get(r.user) ?? 0) + r.d * (r.stars - consensus) ** 2);
      comparedCount.set(r.user, (comparedCount.get(r.user) ?? 0) + r.d);
    }

    // New credibilities from the errors; stop once none moves by more than TOLERANCE.
    let largestChange = 0;
    for (const [user, old] of credibility) {
      const error = ((errorSum.get(user) ?? 0) + PRIOR_RATINGS * PRIOR_VARIANCE)
        / ((comparedCount.get(user) ?? 0) + PRIOR_RATINGS);
      const updated = clamp(PRIOR_VARIANCE / error, MIN_CREDIBILITY, MAX_CREDIBILITY);
      largestChange = Math.max(largestChange, Math.abs(updated - old));
      credibility.set(user, updated);
    }
    converged = largestChange < TOLERANCE;
  }

  return { credibility, iterations, converged };
}

/**
 * Averages one Gem's ratings, each weighted by its rater's credibility and its time decay.
 *
 * @param ratings the Gem's ratings.
 * @param credibility raters' credibilities; a rater missing from it counts as 1.
 * @param now the current time, for the time decay.
 * @returns the weighted average and total weight.
 */
export function weightedRating(
  ratings: readonly Pick<RatingInput, 'user' | 'stars' | 'ratedAt'>[],
  credibility: ReadonlyMap<string, number>,
  now: Date,
): WeightedRating {
  let starSum = 0;
  let weight = 0;
  for (const r of ratings) {
    const w = (credibility.get(r.user) ?? 1) * decay(r.ratedAt, now);
    starSum += w * r.stars;
    weight += w;
  }

  return weight > 0 ? { average: starSum / weight, weight } : { average: undefined, weight: 0 };
}
