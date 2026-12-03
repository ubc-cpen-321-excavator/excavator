import request from 'supertest';

import { createApp } from '../../src/app';
import { env } from '../../src/config/env';
import { GemModel } from '../../src/models/gemModel';
import {
  DB_START_TIMEOUT_MS, DOWNTOWN, NEAR_UBC, SEED_SCORE_TIME, UBC,
  clearDb, seedGem, seedUser, startDb, stopDb,
} from '../helpers/db';
import { TEST_USER_ID, bearer } from '../helpers/auth';

beforeAll(startDb, DB_START_TIMEOUT_MS);
afterAll(stopDb);
beforeEach(async () => {
  await clearDb();
  await seedUser();
});

/** Place IDs of the Gems in a list response, in order. */
function names(body: { name: string }[]): string[] {
  return body.map(g => g.name);
}

/** Checks every Gem in a list response has `imageUrl: null` (Google is off for the fake test Gems). */
function expectNoImageUrls(body: { imageUrl?: unknown }[]): void {
  for (const gem of body) {
    expect(gem).toHaveProperty('imageUrl', null);
  }
}

// Interface GET /gem
describe('Unmocked: GET /gem', () => {
  // Input: GET /gem?name=places/cafe, a Gem stored with score 82.2
  // Expected status code: 200
  // Expected behavior: the Gem is read from the database; nothing changes
  // Expected output: the Gem, with its location as latitude / longitude
  test('Existing Gem', async () => {
    await seedGem('cafe', UBC, 82.2);

    const response = await request(createApp()).get('/gem').query({ name: 'places/cafe' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      name: 'places/cafe',
      place: { name: 'places/cafe', displayName: 'cafe', ...UBC },
      photoUrl: '/gem/cafe/photo',
      score: 82.2,
      scoreTime: SEED_SCORE_TIME,
    });
  });

  // Input: GET /gem?name=places/unknown with an empty database
  // Expected status code: 404
  // Expected behavior: nothing changes
  // Expected output: { message: "No such Gem." }
  test('Unknown Gem', async () => {
    const response = await request(createApp()).get('/gem').query({ name: 'places/unknown' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
  });

  // Input: GET /gem with a name that is not places/<place ID>
  // Expected status code: 400
  // Expected behavior: nothing changes
  // Expected output: { message: "Invalid Gem name." }
  test('Invalid name', async () => {
    const response = await request(createApp()).get('/gem').query({ name: 'cafe' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid Gem name.' });
  });
});

// Interface POST /gem
describe('Unmocked: POST /gem', () => {
  // Input: POST /gem with a name that is not places/<place ID>, or without the user's location
  // Expected status code: 400
  // Expected behavior: nothing is stored
  // Expected output: { message: "Invalid place name." } or { message: "Invalid location." }
  test.each([
    [{ name: 'cafe', ...UBC }, 'Invalid place name.'],
    [{ name: 'places/cafe' }, 'Invalid location.'],
  ])('Invalid request %p', async (body, message) => {
    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message });
    expect(await GemModel.countDocuments()).toBe(0);
  });

  // Input: POST /gem with a valid body but no token
  // Expected status code: 401
  // Expected behavior: nothing is stored
  // Expected output: { message: "Unauthorized request." }
  test('Not signed in', async () => {
    const response = await request(createApp()).post('/gem').send({ name: 'places/cafe', ...UBC });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: 'Unauthorized request.' });
    expect(await GemModel.countDocuments()).toBe(0);
  });

  // Input: POST /gem for a place that is already a Gem
  // Expected status code: 409
  // Expected behavior: the stored Gem is unchanged and no second one is created
  // Expected output: { message: "Gem already exists." }
  test('Existing Gem', async () => {
    await seedGem('cafe', UBC, 82.2);

    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: 'places/cafe', ...UBC });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ message: 'Gem already exists.' });
    expect(await GemModel.countDocuments()).toBe(1);
    expect(await GemModel.findOne({ name: 'places/cafe' }).lean()).toMatchObject({ score: 82.2 });
  });
});

// These call the real Google Places API, so they run only when GOOGLE_API_KEY is set.
const describeWithPlaces = process.env.GOOGLE_API_KEY ? describe : describe.skip;

/** Google's own example place (Google Sydney), and a point next to it. */
const GOOGLE_SYDNEY = 'places/ChIJN1t_tDeuEmsRUsoyG83frY4';
const AT_GOOGLE_SYDNEY = { latitude: -33.866971, longitude: 151.195875 };

// Interface POST /gem (with Google Places)
describeWithPlaces('Unmocked: POST /gem with Google Places', () => {
  // Input: POST /gem for Google Sydney, from next to it
  // Expected status code: 201
  // Expected behavior: Google Places is asked for the place; the scored Gem is stored once, added by the signed-in user
  // Expected output: the new Gem, with Google's display name, a score from 0 to 100, and addedBy
  test('New Gem', async () => {
    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: GOOGLE_SYDNEY, ...AT_GOOGLE_SYDNEY });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ name: GOOGLE_SYDNEY, place: { name: GOOGLE_SYDNEY }, addedBy: TEST_USER_ID });
    expect(response.body.place.displayName).toEqual(expect.any(String));
    expect(response.body.score).toBeGreaterThanOrEqual(0);
    expect(response.body.score).toBeLessThanOrEqual(100);
    expect(await GemModel.countDocuments({ name: GOOGLE_SYDNEY })).toBe(1);
  }, 20_000);

  // Input: POST /gem for Google Sydney, from UBC (~12,500 km away)
  // Expected status code: 422
  // Expected behavior: nothing is stored
  // Expected output: { message: "Too far from place." }
  test('Too far from place', async () => {
    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: GOOGLE_SYDNEY, ...UBC });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({ message: 'Too far from place.' });
    expect(await GemModel.countDocuments()).toBe(0);
  }, 20_000);

  // Input: POST /gem for a well-formed place ID that doesn't exist
  // Expected status code: 422
  // Expected behavior: nothing is stored
  // Expected output: { message: "Place does not exist." }
  test('Place does not exist', async () => {
    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: 'places/doesNotExist000', ...UBC });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({ message: 'Place does not exist.' });
    expect(await GemModel.countDocuments()).toBe(0);
  }, 20_000);
});

// Interface GET /gem/nearby
describe('Unmocked: GET /gem/nearby', () => {
  beforeEach(async () => {
    await seedGem('downtown', DOWNTOWN);
    await seedGem('near', NEAR_UBC);
    await seedGem('ubc', UBC);
  });

  // Input: GET /gem/nearby at UBC with radius 2000, 10000, and the default (5000)
  // Expected status code: 200
  // Expected behavior: only Gems within the radius, nearest first, using the 2dsphere index
  // Expected output: [ubc, near], [ubc, near, downtown], [ubc, near]
  test.each([
    ['2000', ['places/ubc', 'places/near']],
    ['10000', ['places/ubc', 'places/near', 'places/downtown']],
    [undefined, ['places/ubc', 'places/near']],
  ])('Radius %p', async (radius, expected) => {
    const query = { lat: String(UBC.latitude), lng: String(UBC.longitude), ...(radius ? { radius } : {}) };

    const response = await request(createApp()).get('/gem/nearby').query(query);

    expect(response.status).toBe(200);
    expect(names(response.body as { name: string }[])).toEqual(expected);
  });

  // Input: GET /gem/nearby at UBC, radius 10000, limit 1
  // Expected status code: 200
  // Expected output: only the nearest Gem
  test('Limit', async () => {
    const response = await request(createApp()).get('/gem/nearby')
      .query({ lat: String(UBC.latitude), lng: String(UBC.longitude), radius: '10000', limit: '1' });

    expect(response.status).toBe(200);
    expect(names(response.body as { name: string }[])).toEqual(['places/ubc']);
  });

  // Input: GET /gem/nearby at UBC without a limit, with 60 more Gems there
  // Expected status code: 200
  // Expected output: every Gem within 5 km (62)
  test('No limit by default', async () => {
    await Promise.all(Array.from({ length: 60 }, (_v, i) => seedGem(`many${i}`, UBC)));

    const response = await request(createApp()).get('/gem/nearby')
      .query({ lat: String(UBC.latitude), lng: String(UBC.longitude) });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(62);
  });

  // Input: GET /gem/nearby in Toronto
  // Expected status code: 200
  // Expected output: []
  test('No Gems nearby', async () => {
    const response = await request(createApp()).get('/gem/nearby').query({ lat: '43.65', lng: '-79.38' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  // Input: GET /gem/nearby without a longitude
  // Expected status code: 400
  // Expected output: { message: "Invalid location." }
  test('Invalid location', async () => {
    const response = await request(createApp()).get('/gem/nearby').query({ lat: '49.26' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid location.' });
  });
});

// Interface GET /gem/within
describe('Unmocked: GET /gem/within', () => {
  beforeEach(async () => {
    await seedGem('low', UBC, 40);
    await seedGem('high', NEAR_UBC, 90);
    await seedGem('downtown', DOWNTOWN, 99);
  });

  /** A viewport around UBC that excludes downtown. */
  const AROUND_UBC = { south: '49.25', west: '-123.26', north: '49.28', east: '-123.23' };

  // Input: GET /gem/within a viewport around UBC (downtown is outside it)
  // Expected status code: 200
  // Expected behavior: only Gems inside the viewport, highest GemScore first
  // Expected output: [high, low]
  test('Gems inside the viewport', async () => {
    const response = await request(createApp()).get('/gem/within').query(AROUND_UBC);

    expect(response.status).toBe(200);
    expect(names(response.body as { name: string }[])).toEqual(['places/high', 'places/low']);
  });

  // Input: the same viewport with limit 1
  // Expected status code: 200
  // Expected output: [high]
  test('Limit', async () => {
    const response = await request(createApp()).get('/gem/within').query({ ...AROUND_UBC, limit: '1' });

    expect(response.status).toBe(200);
    expect(names(response.body as { name: string }[])).toEqual(['places/high']);
  });

  // Input: a viewport with south above north
  // Expected status code: 400
  // Expected output: { message: "Invalid bounds." }
  test('Invalid bounds', async () => {
    const response = await request(createApp()).get('/gem/within').query({ ...AROUND_UBC, south: '49.3' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid bounds.' });
  });
});

// Interface GET /gem/newest
describe('Unmocked: GET /gem/newest', () => {
  // These Gems are fake, so Google can't find them and its text-search fallback is slow and costs quota.
  // Turn the Google API key off so thumbnails are skipped (imageUrl: null); real photos are tested with Google Sydney.
  beforeEach(() => {
    jest.replaceProperty(env, 'google_api_key', undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Input: three Gems added one after another; GET /gem/newest, then with limit 2
  // Expected status code: 200
  // Expected behavior: newest first
  // Expected output: [third, second, first], then [third, second]
  test('Newest first', async () => {
    await seedGem('first', UBC);
    await seedGem('second', UBC);
    await seedGem('third', UBC);

    const all = await request(createApp()).get('/gem/newest');
    const two = await request(createApp()).get('/gem/newest').query({ limit: '2' });

    expect(all.status).toBe(200);
    expect(names(all.body as { name: string }[])).toEqual(['places/third', 'places/second', 'places/first']);
    expect(names(two.body as { name: string }[])).toEqual(['places/third', 'places/second']);
    expect(all.headers['cache-control']).toBe('no-store');
    expectNoImageUrls(all.body as { imageUrl?: unknown }[]);
  });

  // Input: GET /gem/newest with an empty database
  // Expected status code: 200
  // Expected output: []
  test('No Gems', async () => {
    const response = await request(createApp()).get('/gem/newest');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  // Input: Gems at UBC (older) and downtown (newer); GET /gem/newest near UBC with a 5 km radius
  // Expected status code: 200
  // Expected behavior: Gems further than the radius are left out; newest first
  // Expected output: [ubc-new, ubc-old]
  test('Newest near a point', async () => {
    await seedGem('ubc-old', UBC);
    await seedGem('downtown', DOWNTOWN);
    await seedGem('ubc-new', NEAR_UBC);

    const response = await request(createApp()).get('/gem/newest')
      .query({ lat: String(UBC.latitude), lng: String(UBC.longitude), radius: '5000' });

    expect(response.status).toBe(200);
    expect(names(response.body as { name: string }[])).toEqual(['places/ubc-new', 'places/ubc-old']);
    expectNoImageUrls(response.body as { imageUrl?: unknown }[]);
  });

  // Input: GET /gem/newest?limit=0
  // Expected status code: 400
  // Expected output: { message: "Invalid limit." }
  test('Invalid limit', async () => {
    const response = await request(createApp()).get('/gem/newest').query({ limit: '0' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid limit.' });
  });
});

// Interface GET /gem/:pk/photo
describe('Unmocked: GET /gem/:pk/photo', () => {
  // Input: GET /gem/unknown/photo with an empty database
  // Expected status code: 404
  // Expected behavior: Google is not called; nothing changes
  // Expected output: { message: "No such Gem." }
  test('No such Gem', async () => {
    const response = await request(createApp()).get('/gem/unknown/photo');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
  });

  // Input: GET with a malformed place ID, or with maxWidth=0, for a stored Gem
  // Expected status code: 400
  // Expected behavior: nothing changes
  // Expected output: { message }
  test.each([
    ['/gem/a%20b/photo', 'Invalid Gem ID.'],
    ['/gem/cafe/photo?maxWidth=0', 'Invalid width.'],
  ])('Invalid request %s', async (path, message) => {
    await seedGem('cafe', UBC);

    const response = await request(createApp()).get(path);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message });
  });
});

// Interface GET /gem/:pk/photo (with Google Places)
describeWithPlaces('Unmocked: GET /gem/:pk/photo with Google Places', () => {
  // Input: Google Sydney stored as a Gem with no photo name; GET its photo
  // Expected status code: 200
  // Expected behavior: the place's first photo is looked up on Google Places and its name stored on the Gem; no redirect
  // Expected output: { imageUrl } with an https URL on Google's photo host
  test('Photo of a real place', async () => {
    await seedGem(GOOGLE_SYDNEY.slice('places/'.length), AT_GOOGLE_SYDNEY);

    const response = await request(createApp()).get(`/gem/${GOOGLE_SYDNEY.slice('places/'.length)}/photo`);

    expect(response.status).toBe(200);
    expect(response.headers.location).toBeUndefined();
    expect((response.body as { imageUrl: string }).imageUrl).toMatch(/^https:\/\/[^/]+\.googleusercontent\.com\//);
    const stored = await GemModel.findOne({ name: GOOGLE_SYDNEY }).lean();
    expect(stored?.place.photoName?.startsWith(`${GOOGLE_SYDNEY}/photos/`)).toBe(true);
  }, 20_000);

  // Input: Google Sydney stored as a Gem with no photo name; GET /gem/newest
  // Expected status code: 200
  // Expected behavior: the thumbnail is looked up on Google Places
  // Expected output: [Gem] with imageUrl an https URL on Google's photo host
  test('Newest Gems with thumbnails', async () => {
    await seedGem(GOOGLE_SYDNEY.slice('places/'.length), AT_GOOGLE_SYDNEY);

    const response = await request(createApp()).get('/gem/newest');

    expect(response.status).toBe(200);
    expect((response.body as { imageUrl: string }[])[0]?.imageUrl).toMatch(/^https:\/\/[^/]+\.googleusercontent\.com\//);
  }, 20_000);
});
