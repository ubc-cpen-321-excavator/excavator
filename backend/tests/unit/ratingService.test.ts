import { Gem, Place } from '../../src/domain/gem';
import { isValidStars } from '../../src/domain/rating';
import { InvalidStarsError, NoSuchGemError } from '../../src/errors';
import RatingService from '../../src/services/ratingService';
import { RatingModel } from '../../src/models/ratingModel';
import { UserModel } from '../../src/models/userModel';
import GemService from '../../src/services/gemService';

jest.mock('../../src/models/ratingModel', () => ({
  ...jest.requireActual<Record<string, unknown>>('../../src/models/ratingModel'),
  RatingModel: {
    updateOne: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
  },
}));
jest.mock('../../src/models/userModel', () => ({
  UserModel: { find: jest.fn(), bulkWrite: jest.fn() },
}));

const mockedRatingModel = RatingModel as unknown as { updateOne: jest.Mock; findOne: jest.Mock; find: jest.Mock };
const mockedUserModel = UserModel as unknown as { find: jest.Mock; bulkWrite: jest.Mock };

/** RatingModel.find gives these ratings, as stored documents. */
function storedRatings(ratings: { gem?: string; user: string; stars: number; updatedAt?: Date }[]): void {
  mockedRatingModel.find.mockReturnValue({ lean: () => Promise.resolve(ratings.map(r => ({ gem: 'places/abc', ...r }))) });
}

/** UserModel.find gives these users' stored credibilities. */
function storedCredibility(credibility: Record<string, number>): void {
  const docs = Object.entries(credibility).map(([googleId, value]) => ({ googleId, credibility: value }));
  mockedUserModel.find.mockReturnValue({ lean: () => Promise.resolve(docs) });
}

/**
 * A RatingService whose Gem service is a stub: `hasGem` answers `exists`; `nextRatingSeq` gives 7;
 * `applyAppRatings` returns a Gem with the totals.
 */
function serviceWithGem(exists: boolean): {
  service: RatingService;
  gemService: { hasGem: jest.Mock; nextRatingSeq: jest.Mock; applyAppRatings: jest.Mock };
} {
  const gemService = {
    hasGem: jest.fn().mockResolvedValue(exists),
    nextRatingSeq: jest.fn().mockResolvedValue(7),
    applyAppRatings: jest.fn((name: string, count: number, average: number | undefined) => {
      if (name === 'places/deleted') return Promise.reject(new NoSuchGemError());
      if (name === 'places/broken') return Promise.reject(new Error('DB down'));
      const gem = new Gem(name, new Place(name, 0, 0));
      gem.setAppRatings(count, average);
      return Promise.resolve(gem);
    }),
  };
  return { service: new RatingService(gemService as unknown as GemService), gemService };
}

beforeEach(() => {
  jest.clearAllMocks();
});

// Interface isValidStars
describe('isValidStars', () => {
  // Input: multiples of 0.5 from 1 to 5
  // Expected output: true
  test.each([1, 1.5, 2, 3, 3.5, 4, 4.5, 5])('Valid: %p', (stars) => {
    expect(isValidStars(stars)).toBe(true);
  });

  // Input: out of range, not a multiple of 0.5, non-numbers
  // Expected output: false
  test.each([0, 0.5, 6, 5.5, 3.3, 3.25, -1, NaN, '4', null, undefined, [4]])('Invalid: %p', (stars) => {
    expect(isValidStars(stars)).toBe(false);
  });
});

// Interface RatingService.rate
describe('Mocked: RatingService.rate', () => {
  // Mocked behavior: the Gem exists; the rating is stored; the Gem's ratings are now 5, 4 and 3 stars, given just
  //                  now by u1, u2 and u3; u2's stored credibility is 2, the others have none (count as 1)
  // Input: user u1 gives places/abc 5 stars
  // Expected behavior: the rating is upserted by (gem, user); the totals are recounted from all the Gem's ratings
  //                    and handed to the Gem service with their credibility-weighted version
  // Expected output: plain totals 3 and 4; weighted (1·5 + 2·4 + 1·3) / 4 = 4 over a weight of 4
  test('New rating', async () => {
    const { service, gemService } = serviceWithGem(true);
    mockedRatingModel.updateOne.mockResolvedValue({ acknowledged: true });
    storedRatings([{ user: 'u1', stars: 5 }, { user: 'u2', stars: 4 }, { user: 'u3', stars: 3 }]);
    storedCredibility({ u2: 2 });

    const gem = await service.rate('u1', 'places/abc', 5);

    expect(mockedRatingModel.updateOne).toHaveBeenCalledWith(
      { gem: 'places/abc', user: 'u1' }, { $set: { stars: 5 } }, { upsert: true },
    );
    expect(mockedRatingModel.find.mock.calls[0][0]).toEqual({ gem: 'places/abc' });
    expect(mockedUserModel.find.mock.calls[0][0]).toMatchObject({ googleId: { $in: ['u1', 'u2', 'u3'] } });
    // The sequence number is taken after the rating is stored and before the recount.
    const firstCall = (mock: jest.Mock): number => mock.mock.invocationCallOrder[0] ?? Number.NaN;
    expect(firstCall(mockedRatingModel.updateOne)).toBeLessThan(firstCall(gemService.nextRatingSeq));
    expect(firstCall(gemService.nextRatingSeq)).toBeLessThan(firstCall(mockedRatingModel.find));
    const [name, count, average, seq, credible] = gemService.applyAppRatings.mock.calls[0] as [string, number, number, number, { average: number; weight: number }];
    expect([name, count, average, seq]).toEqual(['places/abc', 3, 4, 7]);
    expect(credible.average).toBeCloseTo(4, 6);
    expect(credible.weight).toBeCloseTo(4, 6);
    expect(gem.getRatingCount()).toBe(3);
    expect(gem.getRatingAverage()).toBe(4);
  });

  // Mocked behavior: the Gem exists; no ratings are found (e.g. the rating was deleted meanwhile)
  // Input: a valid rating
  // Expected behavior: no credibilities are looked up
  // Expected output: the Gem service gets totals of 0, no average, and a weight of 0
  test('No ratings found', async () => {
    const { service, gemService } = serviceWithGem(true);
    mockedRatingModel.updateOne.mockResolvedValue({ acknowledged: true });
    storedRatings([]);

    await service.rate('u1', 'places/abc', 4);

    expect(mockedUserModel.find).not.toHaveBeenCalled();
    expect(gemService.applyAppRatings).toHaveBeenCalledWith('places/abc', 0, undefined, 7, { average: undefined, weight: 0 });
  });

  // Mocked behavior: none
  // Input: 6 stars
  // Expected behavior: the Gem is not looked up; nothing is stored
  // Expected output: rejects with InvalidStarsError
  test('Invalid stars', async () => {
    const { service, gemService } = serviceWithGem(true);

    await expect(service.rate('u1', 'places/abc', 6)).rejects.toBeInstanceOf(InvalidStarsError);

    expect(gemService.hasGem).not.toHaveBeenCalled();
    expect(mockedRatingModel.updateOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem does not exist
  // Input: a valid rating of an unknown Gem
  // Expected behavior: nothing is stored
  // Expected output: rejects with NoSuchGemError
  test('No such Gem', async () => {
    const { service } = serviceWithGem(false);

    await expect(service.rate('u1', 'places/unknown', 3)).rejects.toBeInstanceOf(NoSuchGemError);

    expect(mockedRatingModel.updateOne).not.toHaveBeenCalled();
  });
});

// Interface RatingService.updateCredibility
describe('Mocked: RatingService.updateCredibility', () => {
  const NOW = new Date('2026-12-01T12:00:00.000Z');

  // Mocked behavior: the stored ratings are A and B giving places/abc 4 stars each, and A giving places/solo 2
  //                  stars, all just now; the users' new credibilities are stored; every Gem can be rescored
  // Input: now
  // Expected behavior: A and B agree on places/abc (and places/solo has one rater), so both get credibility
  //                    (0 + 4) / (1 + 4) → 1.25; both are stored; both Gems are rescored
  // Expected output: 2 users, 2 Gems, converged
  test('Recomputes, stores and rescores', async () => {
    const { service, gemService } = serviceWithGem(true);
    storedRatings([
      { user: 'a', stars: 4, updatedAt: NOW }, { user: 'b', stars: 4, updatedAt: NOW },
      { gem: 'places/solo', user: 'a', stars: 2, updatedAt: NOW },
    ]);
    storedCredibility({ a: 1.25, b: 1.25 });
    mockedUserModel.bulkWrite.mockResolvedValue({});

    const result = await service.updateCredibility(NOW);

    expect(result).toEqual({ users: 2, gems: 2, iterations: 2, converged: true });
    const writes = mockedUserModel.bulkWrite.mock.calls[0][0] as { updateOne: { filter: { googleId: string }; update: { $set: { credibility: number } } } }[];
    expect(writes.map(w => w.updateOne.filter.googleId)).toEqual(['a', 'b']);
    for (const w of writes) expect(w.updateOne.update.$set.credibility).toBeCloseTo(1.25, 10);
    expect(gemService.applyAppRatings.mock.calls.map(call => call[0] as string).sort()).toEqual(['places/abc', 'places/solo']);
  });

  // Mocked behavior: no ratings are stored
  // Input: now
  // Expected behavior: nothing is written and nothing rescored
  // Expected output: 0 users, 0 Gems
  test('No ratings', async () => {
    const { service, gemService } = serviceWithGem(true);
    storedRatings([]);

    expect(await service.updateCredibility(NOW)).toMatchObject({ users: 0, gems: 0 });
    expect(mockedUserModel.bulkWrite).not.toHaveBeenCalled();
    expect(gemService.applyAppRatings).not.toHaveBeenCalled();
  });

  // Mocked behavior: one rated Gem was deleted since its ratings were read
  // Input: now
  // Expected behavior: that Gem is skipped; the others are rescored
  // Expected output: 1 Gem rescored
  test('Deleted Gem skipped', async () => {
    const { service } = serviceWithGem(true);
    storedRatings([{ user: 'a', stars: 4 }, { gem: 'places/deleted', user: 'a', stars: 3 }]);
    storedCredibility({});
    mockedUserModel.bulkWrite.mockResolvedValue({});

    expect(await service.updateCredibility(NOW)).toMatchObject({ users: 1, gems: 1 });
  });

  // Mocked behavior: rescoring one Gem fails with a database error
  // Input: now
  // Expected output: rejects with that error
  test('Database error', async () => {
    const { service } = serviceWithGem(true);
    storedRatings([{ gem: 'places/broken', user: 'a', stars: 4 }]);
    storedCredibility({});
    mockedUserModel.bulkWrite.mockResolvedValue({});

    await expect(service.updateCredibility(NOW)).rejects.toThrow('DB down');
  });
});

// Interface RatingService.getRating
describe('Mocked: RatingService.getRating', () => {
  // Mocked behavior: the Gem exists; RatingModel.findOne returns 4 stars, then nothing
  // Input: user u1 and places/abc, twice
  // Expected output: 4, then undefined
  test('Rated and not rated', async () => {
    const { service } = serviceWithGem(true);
    mockedRatingModel.findOne
      .mockReturnValueOnce({ lean: () => Promise.resolve({ stars: 4 }) })
      .mockReturnValueOnce({ lean: () => Promise.resolve(null) });

    await expect(service.getRating('u1', 'places/abc')).resolves.toBe(4);
    await expect(service.getRating('u1', 'places/abc')).resolves.toBeUndefined();

    expect(mockedRatingModel.findOne).toHaveBeenCalledWith({ gem: 'places/abc', user: 'u1' });
  });

  // Mocked behavior: the Gem does not exist
  // Input: an unknown Gem
  // Expected output: rejects with NoSuchGemError
  test('No such Gem', async () => {
    const { service } = serviceWithGem(false);

    await expect(service.getRating('u1', 'places/unknown')).rejects.toBeInstanceOf(NoSuchGemError);
  });
});
