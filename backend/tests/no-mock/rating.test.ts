import request from 'supertest';

import { createApp } from '../../src/app';
import { gemService } from '../../src/controllers/gemController';
import { GemModel } from '../../src/models/gemModel';
import { RatingModel } from '../../src/models/ratingModel';
import { UserModel } from '../../src/models/userModel';
import RatingService from '../../src/services/ratingService';
import { TEST_USER_ID, bearer } from '../helpers/auth';
import { DB_START_TIMEOUT_MS, UBC, clearDb, seedGem, seedUser, startDb, stopDb } from '../helpers/db';

/**
 * GemScore of a Gem with no Google reviews and 2 Excavator ratings averaging 3, computed by hand:
 * R_adj = (2·3 + 15·3) / (2 + 15) = 3, Q = (3 − 1) / 4 = 0.5, N = 1 / (1 + 0/200) = 1,
 * score = 100 · 0.5^0.6 · 1^0.4 = 65.98 → 66.
 */
const SCORE_TWO_RATINGS_AVERAGING_3 = 66;

beforeAll(startDb, DB_START_TIMEOUT_MS);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  await seedUser();
  await seedUser('google-sub-other', 'kyoko');
  await seedGem('cafe', UBC);
});

// Interface PUT /gem/:pk/rating
describe('Unmocked: PUT /gem/:pk/rating', () => {
  // Input: the user and kyoko rate cafe 4 and a third user rates it 1; then raters' credibility is recomputed
  //        (as the server does every hour); then the user rates cafe 4 again
  // Expected status code: 200 for each rating
  // Expected behavior: the third user is the outlier: compared with the other two (consensus 4), their error is
  //                    (3² + 4) / 5 = 13/5, so their credibility is 5/13 = 0.3846; the user and kyoko settle at
  //                    1.0826 (see tests/unit/credibility.test.ts). The credibilities are stored on the users; cafe
  //                    is rescored with them, and so is every later rating
  // Expected output: plain totals stay (3, 3) throughout; the GemScore goes from 66 (all raters equal: like two
  //                  ratings averaging 3, three give R_adj = 3) to 67.5,
  //                  computed by hand: weighted average (2·1.0826·4 + 0.3846·1) / 2.5498 = 3.5475 over a weight of
  //                  2.5498, R_adj = (2.5498·3.5475 + 15·3) / (2.5498 + 15) = 3.0795, Q = 0.5199, score = 100 · 0.5199^0.6 = 67.5
  test('Credibility weighs down an outlier', async () => {
    await seedUser('google-sub-third', 'madoka');
    const put = (stars: number, userId = TEST_USER_ID): request.Test =>
      request(createApp()).put('/gem/cafe/rating').set('Authorization', bearer(userId)).send({ stars });

    await put(4);
    await put(4, 'google-sub-other');
    const before = await put(1, 'google-sub-third');
    const update = await new RatingService(gemService).updateCredibility(new Date());
    const after = await put(4);

    expect(before.body.gem).toMatchObject({ ratingCount: 3, ratingAverage: 3, score: SCORE_TWO_RATINGS_AVERAGING_3 });
    expect(update).toMatchObject({ users: 3, gems: 1, converged: true });
    const users = await UserModel.find({}, { googleId: 1, credibility: 1 }).lean<{ googleId: string; credibility: number }[]>();
    const credibility = new Map(users.map(u => [u.googleId, u.credibility]));
    expect(credibility.get('google-sub-third')).toBeCloseTo(5 / 13, 6);
    expect(credibility.get(TEST_USER_ID)).toBeCloseTo(1.0826, 3);
    expect(credibility.get('google-sub-other')).toBeCloseTo(1.0826, 3);
    expect(after.status).toBe(200);
    expect(after.body.gem).toMatchObject({ ratingCount: 3, ratingAverage: 3, score: 67.5 });
    expect(await GemModel.findOne({ name: 'places/cafe' }).lean()).toMatchObject({ score: 67.5, credibleRatingWeight: expect.closeTo(2.5498, 3) as unknown });
  });

  // Input: the user rates cafe 5, another user rates it 2, then the user changes theirs to 4
  // Expected status code: 200 each time
  // Expected behavior: one rating per user is stored; the Gem's totals are recounted by MongoDB after each,
  //                    and its GemScore is recomputed from them and stored
  // Expected output: totals (1, 5), (2, 3.5), then (2, 3); the stored Gem matches the last response
  test('Ratings update the Gem', async () => {
    const put = (stars: number, userId = TEST_USER_ID): request.Test =>
      request(createApp()).put('/gem/cafe/rating').set('Authorization', bearer(userId)).send({ stars });

    const first = await put(5);
    const second = await put(2, 'google-sub-other');
    const third = await put(4);

    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ stars: 5, gem: { ratingCount: 1, ratingAverage: 5 } });
    expect(second.body.gem).toMatchObject({ ratingCount: 2, ratingAverage: 3.5 });
    expect(third.body.gem).toMatchObject({ ratingCount: 2, ratingAverage: 3 });
    expect(third.body.gem.score).toBe(SCORE_TWO_RATINGS_AVERAGING_3);

    expect(await RatingModel.countDocuments({ gem: 'places/cafe' })).toBe(2);
    expect(await GemModel.findOne({ name: 'places/cafe' }).lean())
      .toMatchObject({ ratingCount: 2, ratingAverage: 3, score: third.body.gem.score });
  });

  // Input: the user rates cafe 5 and is paused just before their totals (1 rating of 5) are saved;
  //        another user rates it 1 meanwhile; then the first request carries on
  // Expected status code: 200 for both
  // Expected behavior: the first request's older totals do not overwrite the second's, which counted both ratings
  // Expected output: both responses and the stored Gem have 2 ratings averaging 3, and the GemScore for them
  test('Concurrent ratings', async () => {
    const applyAppRatings = gemService.applyAppRatings.bind(gemService);
    let resume: () => void = () => undefined;
    const resumed = new Promise<void>(resolve => { resume = resolve; });
    let paused: () => void = () => undefined;
    const isPaused = new Promise<void>(resolve => { paused = resolve; });
    const spy = jest.spyOn(gemService, 'applyAppRatings').mockImplementationOnce(async (...args) => {
      paused();
      await resumed;
      return applyAppRatings(...args);
    });

    try {
      const app = createApp();
      const first = request(app).put('/gem/cafe/rating').set('Authorization', bearer()).send({ stars: 5 })
        .then(response => response);
      await isPaused;
      const second = await request(app).put('/gem/cafe/rating').set('Authorization', bearer('google-sub-other')).send({ stars: 1 });
      resume();
      const firstResponse = await first;

      const expectedScore = SCORE_TWO_RATINGS_AVERAGING_3;
      expect(firstResponse.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body.gem).toMatchObject({ ratingCount: 2, ratingAverage: 3, score: expectedScore });
      expect(firstResponse.body).toMatchObject({ stars: 5, gem: { ratingCount: 2, ratingAverage: 3, score: expectedScore } });
      expect(await GemModel.findOne({ name: 'places/cafe' }).lean())
        .toMatchObject({ ratingCount: 2, ratingAverage: 3, score: expectedScore });
    } finally {
      resume();
      spy.mockRestore();
    }
  });

  // Input: PUT { stars: 6 } signed in
  // Expected status code: 400
  // Expected behavior: nothing is stored
  // Expected output: { message: "Invalid stars." }
  test('Invalid stars', async () => {
    const response = await request(createApp()).put('/gem/cafe/rating').set('Authorization', bearer()).send({ stars: 6 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid stars.' });
    expect(await RatingModel.countDocuments()).toBe(0);
  });

  // Input: PUT /gem/unknown/rating signed in
  // Expected status code: 404
  // Expected behavior: nothing is stored
  // Expected output: { message: "No such Gem." }
  test('No such Gem', async () => {
    const response = await request(createApp()).put('/gem/unknown/rating').set('Authorization', bearer()).send({ stars: 4 });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
    expect(await RatingModel.countDocuments()).toBe(0);
  });

  // Input: PUT { stars: 4 } without a token
  // Expected status code: 401
  // Expected behavior: nothing is stored
  test('Not signed in', async () => {
    const response = await request(createApp()).put('/gem/cafe/rating').send({ stars: 4 });

    expect(response.status).toBe(401);
    expect(await RatingModel.countDocuments()).toBe(0);
  });
});

// Interface GET /gem/:pk/rating
describe('Unmocked: GET /gem/:pk/rating', () => {
  // Input: GET before and after the user rates cafe 4; another user's rating doesn't count
  // Expected status code: 404, then 200
  // Expected output: { message: "No rating." }, then { stars: 4 }
  test('Own rating', async () => {
    await request(createApp()).put('/gem/cafe/rating').set('Authorization', bearer('google-sub-other')).send({ stars: 1 });

    const before = await request(createApp()).get('/gem/cafe/rating').set('Authorization', bearer());
    await request(createApp()).put('/gem/cafe/rating').set('Authorization', bearer()).send({ stars: 4 });
    const after = await request(createApp()).get('/gem/cafe/rating').set('Authorization', bearer());

    expect(before.status).toBe(404);
    expect(before.body).toEqual({ message: 'No rating.' });
    expect(after.status).toBe(200);
    expect(after.body).toEqual({ stars: 4 });
  });
});
