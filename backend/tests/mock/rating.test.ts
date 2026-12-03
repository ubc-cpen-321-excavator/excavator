import request from 'supertest';

import { createApp } from '../../src/app';
import { feedService } from '../../src/controllers/feedController';
import { GemModel } from '../../src/models/gemModel';
import { RatingModel } from '../../src/models/ratingModel';
import { UserModel } from '../../src/models/userModel';
import { TEST_USER_DOC, TEST_USER_ID, bearer } from '../helpers/auth';

jest.mock('../../src/models/ratingModel', () => ({
  ...jest.requireActual<Record<string, unknown>>('../../src/models/ratingModel'),
  RatingModel: { updateOne: jest.fn(), findOne: jest.fn(), find: jest.fn() },
}));
jest.mock('../../src/models/gemModel', () => ({
  GemModel: { findOne: jest.fn(), find: jest.fn(), exists: jest.fn(), create: jest.fn(), updateOne: jest.fn(), findOneAndUpdate: jest.fn() },
}));
// The login check (AuthService.reqJwt) looks the signed-in user up.
jest.mock('../../src/models/userModel', () => ({
  UserModel: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), updateOne: jest.fn(), find: jest.fn() },
}));
// The app builds a PlacesClient at load; ratings never call Google.
jest.mock('@googlemaps/places', () => ({
  PlacesClient: jest.fn().mockImplementation(() => ({ getPlace: jest.fn() })),
}));

const mockedRatingModel = RatingModel as unknown as { updateOne: jest.Mock; findOne: jest.Mock; find: jest.Mock };
const mockedUserModel = UserModel as unknown as { findOne: jest.Mock; find: jest.Mock };
const mockedGemModel = GemModel as unknown as { findOne: jest.Mock; exists: jest.Mock; updateOne: jest.Mock; findOneAndUpdate: jest.Mock };

/** The stored Gem the tests rate: 20 Google reviews at 4.0. */
const STORED = {
  name: 'places/abc',
  place: { name: 'places/abc', displayName: 'Mitakihara Cafe', location: { type: 'Point', coordinates: [-123.25, 49.26] } },
  quality: 4.0,
  reviewCount: 20,
};

/**
 * The Gem exists, and the rating store and Gem update succeed; the Gem's ratings are `stars`, given just now
 * by users u0, u1, …, whose stored credibilities are `credibility` (none stored: all count as 1).
 */
function mockRatingFlow(stars: number[], credibility: Record<string, number> = {}): void {
  mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
  mockedGemModel.findOne.mockReturnValue({ lean: () => Promise.resolve(STORED) });
  mockedGemModel.findOneAndUpdate.mockReturnValue({ lean: () => Promise.resolve({ ratingSeq: 1 }) });
  mockedGemModel.updateOne.mockResolvedValue({ acknowledged: true, matchedCount: 1 });
  mockedRatingModel.updateOne.mockResolvedValue({ acknowledged: true });
  const ratings = stars.map((value, i) => ({ gem: 'places/abc', user: `u${i}`, stars: value, updatedAt: new Date() }));
  mockedRatingModel.find.mockReturnValue({ lean: () => Promise.resolve(ratings) });
  const stored = Object.entries(credibility).map(([googleId, value]) => ({ googleId, credibility: value }));
  mockedUserModel.find.mockReturnValue({ lean: () => Promise.resolve(stored) });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  mockedUserModel.findOne.mockReturnValue({ lean: () => Promise.resolve(TEST_USER_DOC) });
});

// Interface PUT /gem/:pk/rating
describe('Mocked: PUT /gem/:pk/rating', () => {
  // Mocked behavior: the Gem exists; the rating is stored; the Gem now has 2 ratings (5 and 4), by users with no
  //                  stored credibility
  // Input: PUT /gem/abc/rating { stars: 5 } signed in
  // Expected status code: 200
  // Expected behavior: the rating is upserted for (places/abc, signed-in user); the Gem's totals and new GemScore
  //                    are stored; the updated Gem is pushed to the live feed as gem.updated
  // Expected output: { stars: 5, gem } with ratingCount 2, ratingAverage 4.5 and the recomputed score
  test('Rate a Gem', async () => {
    mockRatingFlow([5, 4]);
    const publish = jest.spyOn(feedService, 'publishGemUpdated');
    // Google 4.0 from 20 reviews, Excavator 4.5 from 2 ratings (both raters count as 1), computed by hand:
    // R_adj = (20·4 + 2·4.5 + 15·3) / (20 + 2 + 15) = 134/37 = 3.6216, Q = 0.6554, N = 1 / (1 + 20/200) = 0.9091,
    // score = 100 · 0.6554^0.6 · 0.9091^0.4 = 74.71 → 74.7
    const expected = { score: 74.7 };

    const response = await request(createApp()).put('/gem/abc/rating').set('Authorization', bearer()).send({ stars: 5 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ stars: 5, gem: { name: 'places/abc', ratingCount: 2, ratingAverage: 4.5, score: expected.score } });
    expect(mockedRatingModel.updateOne).toHaveBeenCalledWith(
      { gem: 'places/abc', user: TEST_USER_ID }, { $set: { stars: 5 } }, { upsert: true },
    );
    expect(mockedGemModel.updateOne.mock.calls[0][1].$set).toMatchObject({ ratingCount: 2, ratingAverage: 4.5, score: expected.score });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith(expect.objectContaining({ name: 'places/abc' }));
  });

  // Mocked behavior: the Gem exists; its ratings are 5 stars by u0, whose stored credibility is 3, and 1 star by
  //                  u1, whose credibility is 0.1
  // Input: PUT /gem/abc/rating { stars: 1 } signed in
  // Expected status code: 200
  // Expected behavior: the GemScore counts each rating by its rater's credibility; the displayed totals stay plain
  // Expected output: ratingCount 2 and ratingAverage 3, but the score of the weighted ratings, 75.7 (73.3 unweighted)
  test('Credibility weights the GemScore', async () => {
    mockRatingFlow([5, 1], { u0: 3, u1: 0.1 });
    // Weighted: average (3·5 + 0.1·1) / 3.1 = 4.871 over a weight of 3.1, computed by hand:
    // R_adj = (20·4 + 3.1·4.871 + 15·3) / (20 + 3.1 + 15) = 140.1/38.1 = 3.6772, Q = 0.6693, N = 0.9091,
    // score = 100 · 0.6693^0.6 · 0.9091^0.4 = 75.65 → 75.7. Plain (3 from 2 ratings) would give 73.3.
    const expected = { score: 75.7 };

    const response = await request(createApp()).put('/gem/abc/rating').set('Authorization', bearer()).send({ stars: 1 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ gem: { ratingCount: 2, ratingAverage: 3, score: expected.score } });
    expect(mockedUserModel.find.mock.calls[0][0]).toMatchObject({ googleId: { $in: ['u0', 'u1'] } });
    const saved = mockedGemModel.updateOne.mock.calls[0][1].$set as Record<string, number>;
    expect(saved).toMatchObject({ ratingCount: 2, ratingAverage: 3, score: expected.score });
    expect(saved.credibleRatingAverage).toBeCloseTo(15.1 / 3.1, 3);
    expect(saved.credibleRatingWeight).toBeCloseTo(3.1, 3);
  });

  // Mocked behavior: none
  // Input: PUT with missing, out-of-range, string, or not-a-multiple-of-0.5 stars, signed in
  // Expected status code: 400
  // Expected behavior: nothing is read or stored
  // Expected output: { message: "Invalid stars." }
  test.each([[{}], [{ stars: 0 }], [{ stars: 6 }], [{ stars: 3.25 }], [{ stars: '4' }]])('Invalid stars %p', async (body) => {
    const response = await request(createApp()).put('/gem/abc/rating').set('Authorization', bearer()).send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid stars.' });
    expect(mockedRatingModel.updateOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: PUT /gem/a.b/rating
  // Expected status code: 400
  // Expected output: { message: "Invalid Gem ID." }
  test('Invalid pk', async () => {
    const response = await request(createApp()).put('/gem/a.b/rating').set('Authorization', bearer()).send({ stars: 4 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid Gem ID.' });
  });

  // Mocked behavior: none
  // Input: PUT /gem/abc/rating without a token
  // Expected status code: 401
  // Expected behavior: nothing is stored
  // Expected output: { message: "Unauthorized request." }
  test('Not signed in', async () => {
    const response = await request(createApp()).put('/gem/abc/rating').send({ stars: 4 });

    expect(response.status).toBe(401);
    expect(mockedRatingModel.updateOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem does not exist
  // Input: PUT /gem/unknown/rating { stars: 4 } signed in
  // Expected status code: 404
  // Expected behavior: nothing is stored
  // Expected output: { message: "No such Gem." }
  test('No such Gem', async () => {
    mockedGemModel.exists.mockResolvedValue(null);

    const response = await request(createApp()).put('/gem/unknown/rating').set('Authorization', bearer()).send({ stars: 4 });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
    expect(mockedRatingModel.updateOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: the rating flow succeeds; feedService.publishGemUpdated throws
  // Input: PUT /gem/abc/rating { stars: 4 } signed in
  // Expected status code: 200
  // Expected behavior: the feed failure is logged; the rating is still stored and returned
  // Expected output: { stars: 4, gem }
  test('Feed failure does not fail the rating', async () => {
    mockRatingFlow([4]);
    jest.spyOn(feedService, 'publishGemUpdated').mockImplementation(() => { throw new Error('feed down'); });

    const response = await request(createApp()).put('/gem/abc/rating').set('Authorization', bearer()).send({ stars: 4 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ stars: 4 });
  });

  // Mocked behavior: the Gem exists; RatingModel.updateOne rejects (e.g. DB unreachable)
  // Input: PUT /gem/abc/rating { stars: 4 } signed in
  // Expected status code: 500
  // Expected output: { message: "Rate Gem failed." }
  test('Database error', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedRatingModel.updateOne.mockRejectedValue(new Error('connection refused'));

    const response = await request(createApp()).put('/gem/abc/rating').set('Authorization', bearer()).send({ stars: 4 });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Rate Gem failed.' });
  });
});

// Interface GET /gem/:pk/rating
describe('Mocked: GET /gem/:pk/rating', () => {
  // Mocked behavior: the Gem exists; the user rated it 4
  // Input: GET /gem/abc/rating signed in
  // Expected status code: 200
  // Expected output: { stars: 4 }
  test('Rated', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedRatingModel.findOne.mockReturnValue({ lean: () => Promise.resolve({ stars: 4 }) });

    const response = await request(createApp()).get('/gem/abc/rating').set('Authorization', bearer());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ stars: 4 });
    expect(mockedRatingModel.findOne).toHaveBeenCalledWith({ gem: 'places/abc', user: TEST_USER_ID });
  });

  // Mocked behavior: the Gem exists; the user hasn't rated it
  // Input: GET /gem/abc/rating signed in
  // Expected status code: 404
  // Expected output: { message: "No rating." }
  test('Not rated', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedRatingModel.findOne.mockReturnValue({ lean: () => Promise.resolve(null) });

    const response = await request(createApp()).get('/gem/abc/rating').set('Authorization', bearer());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No rating.' });
  });

  // Mocked behavior: the Gem does not exist
  // Input: GET /gem/unknown/rating signed in
  // Expected status code: 404
  // Expected output: { message: "No such Gem." }
  test('No such Gem', async () => {
    mockedGemModel.exists.mockResolvedValue(null);

    const response = await request(createApp()).get('/gem/unknown/rating').set('Authorization', bearer());

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
  });

  // Mocked behavior: none
  // Input: GET /gem/a.b/rating signed in
  // Expected status code: 400
  // Expected output: { message: "Invalid Gem ID." }
  test('Invalid pk', async () => {
    const response = await request(createApp()).get('/gem/a.b/rating').set('Authorization', bearer());

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid Gem ID.' });
  });

  // Mocked behavior: the Gem exists; RatingModel.findOne rejects (e.g. DB unreachable)
  // Input: GET /gem/abc/rating signed in
  // Expected status code: 500
  // Expected output: { message: "Get rating failed." }
  test('Database error', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'gem' });
    mockedRatingModel.findOne.mockReturnValue({ lean: () => Promise.reject(new Error('connection refused')) });

    const response = await request(createApp()).get('/gem/abc/rating').set('Authorization', bearer());

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Get rating failed.' });
  });

  // Mocked behavior: none
  // Input: DELETE /gem/abc/rating signed in
  // Expected status code: 405
  // Expected output: Allow is "GET, PUT"
  test('Unsupported method', async () => {
    const response = await request(createApp()).delete('/gem/abc/rating').set('Authorization', bearer());

    expect(response.status).toBe(405);
    expect(response.headers.allow).toBe('GET, PUT');
  });
});
