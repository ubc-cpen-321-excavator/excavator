import {
  HALF_LIFE_DAYS,
  MAX_CREDIBILITY,
  MAX_ITERATIONS,
  MIN_CREDIBILITY,
  computeCredibility,
  decay,
  weightedRating,
  type RatingInput,
} from '../../src/utils/credibility';

const NOW = new Date('2026-12-01T12:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;

/** A rating given `daysAgo` days before NOW. */
function rating(user: string, gem: string, stars: number, daysAgo = 0): RatingInput {
  return { user, gem, stars, ratedAt: new Date(NOW.getTime() - daysAgo * DAY_MS) };
}

// Interface decay
describe('decay', () => {
  // Input: a rating given now, HALF_LIFE_DAYS ago, twice that, and in the future
  // Expected output: 1, 0.5, 0.25 and 1
  test('Halves every half-life', () => {
    expect(decay(NOW, NOW)).toBe(1);
    expect(decay(rating('u', 'g', 3, HALF_LIFE_DAYS).ratedAt, NOW)).toBeCloseTo(0.5, 10);
    expect(decay(rating('u', 'g', 3, 2 * HALF_LIFE_DAYS).ratedAt, NOW)).toBeCloseTo(0.25, 10);
    expect(decay(new Date(NOW.getTime() + DAY_MS), NOW)).toBe(1);
  });
});

// Interface computeCredibility
describe('computeCredibility', () => {
  // Input: no ratings
  // Expected output: no credibilities; settles at once
  test('No ratings', () => {
    const result = computeCredibility([], NOW);

    expect(result.credibility.size).toBe(0);
    expect(result).toMatchObject({ iterations: 1, converged: true });
  });

  // Input: one user, the only rater of their Gem
  // Expected behavior: there is nobody to compare them with, so their error is the prior σ² = 1
  // Expected output: credibility 1
  test('A Gem with one rater says nothing', () => {
    const result = computeCredibility([rating('a', 'g1', 5)], NOW);

    expect(result.credibility.get('a')).toBe(1);
    expect(result.converged).toBe(true);
  });

  // Input: A and B both give g1 4 stars
  // Expected behavior: each is compared with the other: error 0 over 1 rating, so
  //                    e = (0 + λσ²) / (1 + λ) = 4/5 and credibility σ²/e = 1.25; the second round changes nothing
  // Expected output: both 1.25, after 2 iterations
  test('Two raters who agree', () => {
    const result = computeCredibility([rating('a', 'g1', 4), rating('b', 'g1', 4)], NOW);

    expect(result.credibility.get('a')).toBeCloseTo(1.25, 10);
    expect(result.credibility.get('b')).toBeCloseTo(1.25, 10);
    expect(result).toMatchObject({ iterations: 2, converged: true });
  });

  // Input: A gives g1 5 stars and B gives it 1
  // Expected behavior: each is 4 stars from the other: e = (16 + 4) / 5 = 4, so credibility 1/4
  // Expected output: both 1/4; neither can tell which of them is right
  test('Two raters who disagree', () => {
    const result = computeCredibility([rating('a', 'g1', 5), rating('b', 'g1', 1)], NOW);

    expect(result.credibility.get('a')).toBeCloseTo(1 / 4, 10);
    expect(result.credibility.get('b')).toBeCloseTo(1 / 4, 10);
  });

  // Input: A and B give g1 4 stars, C gives it 1
  // Expected behavior: C is always compared with A and B, whose consensus is 4: e = (9 + 4) / 5, so
  //                    C's credibility is 5/13 in every round. A is compared with B and C weighted by
  //                    credibility, which moves toward B as C's weight drops, so A's credibility a rises
  //                    until it is a fixed point of a = 5 / (4 + (4 − c)²), with c = (4a + 1·5/13) / (a + 5/13)
  // Expected output: C = 5/13; A = B > 1, at that fixed point (≈ 1.0826, solved by hand)
  test('An outlier loses credibility', () => {
    const result = computeCredibility([rating('a', 'g1', 4), rating('b', 'g1', 4), rating('c', 'g1', 1)], NOW);
    const a = result.credibility.get('a') ?? Number.NaN;
    const c = result.credibility.get('c') ?? Number.NaN;

    expect(result.converged).toBe(true);
    expect(c).toBeCloseTo(5 / 13, 10);
    expect(result.credibility.get('b')).toBeCloseTo(a, 10);
    expect(a).toBeGreaterThan(1);
    const consensus = (4 * a + 1 * c) / (a + c);
    expect(a).toBeCloseTo(5 / (4 + (4 - consensus) ** 2), 3);
    expect(a).toBeCloseTo(1.0826, 3);
  });

  // Input: A and B agree on 10 Gems; C and D are 4 stars apart on 10 Gems
  // Expected behavior: A and B would get (10 + 4) / 4 = 3.5, C and D 14 / (160 + 4) ≈ 0.085
  // Expected output: clamped to MAX_CREDIBILITY and MIN_CREDIBILITY
  test('Clamped to the limits', () => {
    const ratings: RatingInput[] = [];
    for (let i = 0; i < 10; i++) {
      ratings.push(rating('a', `ag${i}`, 4), rating('b', `ag${i}`, 4), rating('c', `cg${i}`, 5), rating('d', `cg${i}`, 1));
    }

    const { credibility } = computeCredibility(ratings, NOW);

    expect(credibility.get('a')).toBe(MAX_CREDIBILITY);
    expect(credibility.get('b')).toBe(MAX_CREDIBILITY);
    expect(credibility.get('c')).toBe(MIN_CREDIBILITY);
    expect(credibility.get('d')).toBe(MIN_CREDIBILITY);
  });

  // Input: A and B disagree by 4 stars on g1, but A's rating is two half-lives old
  // Expected behavior: A's squared error counts 1/4, over a count of 1/4: e_A = (4 + 4) / (0.25 + 4) = 32/17,
  //                    so A gets 17/32; B's rating is new: e_B = (16 + 4) / 5 = 4, credibility 1/4
  // Expected output: A 17/32, B 1/4: an old disagreement hurts less
  test('Old ratings count less', () => {
    const { credibility } = computeCredibility([rating('a', 'g1', 5, 2 * HALF_LIFE_DAYS), rating('b', 'g1', 1)], NOW);

    expect(credibility.get('a')).toBeCloseTo(17 / 32, 6);
    expect(credibility.get('b')).toBeCloseTo(1 / 4, 6);
  });

  // Input: 20 raters in three equal groups that disagree with each other, on 5 Gems
  // Expected behavior: no group is the majority, so agreement within a group could reinforce itself and
  //                    drift for hundreds of rounds (it did with λ = 2); the prior keeps it stable
  // Expected output: settles within MAX_ITERATIONS, every credibility within the limits
  test('Three disagreeing groups settle', () => {
    const ratings: RatingInput[] = [];
    for (let u = 0; u < 20; u++) {
      for (let g = 0; g < 5; g++) {
        ratings.push(rating(`u${u}`, `g${g}`, 1 + ((u * 3 + g * 7) % 9) / 2, u));
      }
    }

    const result = computeCredibility(ratings, NOW);

    expect(result.converged).toBe(true);
    expect(result.iterations).toBeLessThanOrEqual(MAX_ITERATIONS);
    for (const value of result.credibility.values()) {
      expect(value).toBeGreaterThanOrEqual(MIN_CREDIBILITY);
      expect(value).toBeLessThanOrEqual(MAX_CREDIBILITY);
    }
  });

  // Input: 500 random sets of ratings (seeded, so always the same), of 2–61 users and 1–40 Gems, a third each of:
  //        random opinions; honest raters (the Gem's true rating ± 1 star); and honest raters where every fifth user
  //        rates the opposite of the truth on purpose
  // Expected behavior: settles every time, quickly; the users who rate against the truth end up far less credible
  // Expected output: every set converges within 9 iterations; on average, honest raters' credibility is over
  //                  4 times that of the dishonest ones (about 1.68 against 0.36)
  test('Random sets settle quickly and catch dishonest raters', () => {
    let seed = 42;
    const random = (): number => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let worstIterations = 0;
    const honest: number[] = [];
    const dishonest: number[] = [];

    for (let set = 0; set < 500; set++) {
      const users = 2 + Math.floor(random() * 60);
      const gems = 1 + Math.floor(random() * 40);
      const density = 0.1 + random() * 0.8;
      const truth = Array.from({ length: gems }, () => 1 + Math.round(random() * 8) / 2);
      const kind = set % 3;
      const ratings: RatingInput[] = [];
      for (let u = 0; u < users; u++) {
        for (let g = 0; g < gems; g++) {
          if (random() >= density) continue;
          const real = truth[g] ?? 3;
          let stars = kind === 0 ? 1 + Math.round(random() * 8) / 2 : real + (random() - 0.5) * 2;
          if (kind === 2 && u % 5 === 0) stars = 6 - real;
          stars = Math.min(5, Math.max(1, Math.round(stars * 2) / 2));
          ratings.push(rating(`u${u}`, `g${g}`, stars, random() * 400));
        }
      }

      const result = computeCredibility(ratings, NOW);

      expect(result.converged).toBe(true);
      worstIterations = Math.max(worstIterations, result.iterations);
      if (kind === 2) {
        for (const [user, value] of result.credibility) (Number(user.slice(1)) % 5 === 0 ? dishonest : honest).push(value);
      }
    }

    const average = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;
    expect(worstIterations).toBeLessThanOrEqual(9);
    expect(average(honest)).toBeCloseTo(1.68, 2);
    expect(average(dishonest)).toBeCloseTo(0.36, 2);
    expect(average(honest) / average(dishonest)).toBeGreaterThan(4);
  });
});

// Interface weightedRating
describe('weightedRating', () => {
  // Input: A (credibility 3) gives 5 stars, B (credibility 1) gives 1, both now
  // Expected output: average (3·5 + 1·1) / 4 = 4, weight 4
  test('Weighted by credibility', () => {
    expect(weightedRating([rating('a', 'g', 5), rating('b', 'g', 1)], new Map([['a', 3], ['b', 1]]), NOW))
      .toEqual({ average: 4, weight: 4 });
  });

  // Input: a rater with no stored credibility, rating one half-life ago
  // Expected output: counts as credibility 1, halved by age: average 2, weight 0.5
  test('Unknown rater, old rating', () => {
    const result = weightedRating([rating('x', 'g', 2, HALF_LIFE_DAYS)], new Map(), NOW);

    expect(result.average).toBeCloseTo(2, 10);
    expect(result.weight).toBeCloseTo(0.5, 10);
  });

  // Input: no ratings
  // Expected output: no average, weight 0
  test('No ratings', () => {
    expect(weightedRating([], new Map(), NOW)).toEqual({ average: undefined, weight: 0 });
  });
});
