import request from 'supertest';

import { createApp } from '../../src/app';
import { env } from '../../src/config/env';
import { GemModel } from '../../src/models/gemModel';
import { UserModel } from '../../src/models/userModel';
import { TEST_USER_DOC, bearer } from '../helpers/auth';
import { requestWith } from '../helpers/http';

// The login check (AuthService.reqJwt) looks the signed-in user up.
jest.mock('../../src/models/userModel', () => ({
  UserModel: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), updateOne: jest.fn() },
}));

jest.mock('../../src/models/gemModel', () => ({
  GemModel: {
    findOne: jest.fn(),
    find: jest.fn(),
    exists: jest.fn(),
    replaceOne: jest.fn(),
    updateOne: jest.fn(),
    create: jest.fn(),
  },
}));

// Called lazily, so it is initialized by the time GemService builds its PlacesClient.
const mockGetPlace = jest.fn();
const mockSearchText = jest.fn();
const mockGetPhotoMedia = jest.fn();
jest.mock('@googlemaps/places', () => ({
  PlacesClient: jest.fn().mockImplementation(() => ({
    getPlace: (...args: unknown[]): unknown => mockGetPlace(...args),
    searchText: (...args: unknown[]): unknown => mockSearchText(...args),
    getPhotoMedia: (...args: unknown[]): unknown => mockGetPhotoMedia(...args),
  })),
}));

const mockedGemModel = GemModel as unknown as {
  findOne: jest.Mock;
  find: jest.Mock;
  create: jest.Mock;
  exists: jest.Mock;
  replaceOne: jest.Mock;
  updateOne: jest.Mock;
};

/** The user's location, at the place the POST tests add. */
const USER = { latitude: 49.26, longitude: -123.25 };

function mockFindOne(result: unknown): void {
  mockedGemModel.findOne.mockReturnValue({ lean: () => result });
}

/** A Google Places error, as thrown by the Places client. */
function placesError(code: number): Error & { code: number } {
  return Object.assign(new Error(`places error ${code}`), { code });
}

beforeEach(() => {
  jest.clearAllMocks();
  (UserModel as unknown as { findOne: jest.Mock }).findOne.mockReturnValue({ lean: () => Promise.resolve(TEST_USER_DOC) });
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
});

// Interface GET /gem
describe('Mocked: GET /gem', () => {
  // Mocked behavior: none
  // Input: GET request to /gem with no name
  // Expected status code: 400
  // Expected behavior: request is rejected; DB is not queried
  // Expected output: { message: "Invalid Gem name." }
  test('Missing name', async () => {
    const response = await request(createApp()).get('/gem');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid Gem name.' });
    expect(mockedGemModel.findOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: GET request to /gem with a name that is not `places/<place ID>` (incl. a repeated query param, which Express parses as an array)
  // Expected status code: 400
  // Expected behavior: request is rejected; DB is not queried
  // Expected output: { message: "Invalid Gem name." }
  test.each(['?name=abc', '?name=places/a%20b', '?name=places/abc&name=places/def'])('Malformed name: %s', async (query) => {
    const response = await request(createApp()).get(`/gem${query}`);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid Gem name.' });
    expect(mockedGemModel.findOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.findOne finds no document
  // Input: GET request to /gem?name=places/unknown
  // Expected status code: 404
  // Expected behavior: DB is queried by name; no state is changed
  // Expected output: { message: "No such Gem." }
  test('Unknown gem', async () => {
    mockFindOne(Promise.resolve(null));

    const response = await request(createApp()).get('/gem').query({ name: 'places/unknown' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
    expect(mockedGemModel.findOne).toHaveBeenCalledWith({ name: 'places/unknown' });
  });

  // Mocked behavior: GemModel.findOne returns a stored gem document with all fields
  // Input: GET request to /gem?name=places/abc
  // Expected status code: 200
  // Expected behavior: document is mapped back to a Gem ([lng, lat] -> latitude / longitude)
  // Expected output: the Gem with its place (incl. type, description), addedBy, score, scoreTime, nicheness and quality
  test('Existing gem', async () => {
    mockFindOne(Promise.resolve({
      name: 'places/abc',
      place: {
        name: 'places/abc',
        displayName: 'Mitakihara Cafe',
        location: { type: 'Point', coordinates: [-123.25, 49.26] },
      },
      description: 'Quiet cafe behind the library.',
      type: 'cafe',
      score: 87,
      scoreTime: 1761000000000,
      nicheness: 0.9,
      quality: 0.8,
      addedBy: 'google-sub-123',
    }));

    const response = await request(createApp()).get('/gem').query({ name: 'places/abc' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      name: 'places/abc',
      place: {
        name: 'places/abc',
        displayName: 'Mitakihara Cafe',
        latitude: 49.26,
        longitude: -123.25,
        type: 'cafe',
        description: 'Quiet cafe behind the library.',
      },
      addedBy: 'google-sub-123',
      photoUrl: '/gem/abc/photo',
      score: 87,
      scoreTime: 1761000000000,
      nicheness: 0.9,
      quality: 0.8,
    });
  });

  // Mocked behavior: GemModel.findOne returns a stored gem with only required fields
  // Input: GET request to /gem?name=places/bare
  // Expected status code: 200
  // Expected behavior: missing optional fields are left out
  // Expected output: { name, place: { name, latitude, longitude } }
  test('Existing gem without optional fields', async () => {
    mockFindOne(Promise.resolve({
      name: 'places/bare',
      place: {
        name: 'places/bare',
        location: { type: 'Point', coordinates: [10, 20] },
      },
    }));

    const response = await request(createApp()).get('/gem').query({ name: 'places/bare' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      name: 'places/bare',
      place: {
        name: 'places/bare',
        latitude: 20,
        longitude: 10,
      },
      photoUrl: '/gem/bare/photo',
    });
  });

  // Mocked behavior: GemModel.findOne rejects (e.g. DB unreachable)
  // Input: GET request to /gem?name=places/abc
  // Expected status code: 500
  // Expected behavior: error is logged; no state is changed
  // Expected output: { message: "Get Gem failed." }
  test('Database error', async () => {
    mockFindOne(Promise.reject(new Error('connection refused')));

    const response = await request(createApp()).get('/gem').query({ name: 'places/abc' });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Get Gem failed.' });
  });
});

// Interface POST /gem
describe('Mocked: POST /gem', () => {
  // Mocked behavior: none
  // Input: POST request to /gem with no body, an empty body, or a name that is not a `places/<place ID>` string
  // Expected status code: 400
  // Expected behavior: request is rejected; neither the DB nor Google Places is called
  // Expected output: { message: "Invalid place name." }
  test.each([
    ['no body', undefined],
    ['empty body', {}],
    ['malformed name', { name: 'abc' }],
    ['non-string name', { name: 37 }],
    ['query operator as name', { name: { $ne: null } }],
  ])('Invalid name: %s', async (_label, body) => {
    const req = request(createApp()).post('/gem').set('Authorization', bearer());
    const response = body === undefined ? await req : await req.send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid place name.' });
    expect(mockedGemModel.exists).not.toHaveBeenCalled();
    expect(mockGetPlace).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places returns the place; GemModel.create succeeds
  // Input: POST request to /gem with { name: "places/abc", latitude, longitude } at the place
  // Expected status code: 201
  // Expected behavior: the gem is inserted once, with addedBy set and scored; Location points at it
  // Expected output: the new Gem
  test('New gem', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockedGemModel.create.mockResolvedValue({});
    mockGetPlace.mockResolvedValue([{
      name: 'places/abc',
      displayName: { text: 'Mitakihara Cafe' },
      location: { latitude: 49.26, longitude: -123.25 },
      primaryType: 'cafe',
    }]);

    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: 'places/abc', ...USER });

    expect(response.status).toBe(201);
    expect(response.headers.location).toBe('/gem?name=places%2Fabc');
    expect(response.body).toMatchObject({
      name: 'places/abc',
      place: { name: 'places/abc', displayName: 'Mitakihara Cafe', latitude: 49.26, longitude: -123.25, type: 'cafe' },
      score: expect.any(Number),
    });
    expect(mockedGemModel.create).toHaveBeenCalledTimes(1);
    expect(mockedGemModel.create.mock.calls[0][0]).toMatchObject({ name: 'places/abc', type: 'cafe', addedBy: expect.any(String) });
    expect(mockedGemModel.replaceOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds a gem with the same name
  // Input: POST request to /gem with { name: "places/abc", latitude, longitude } at the place
  // Expected status code: 409
  // Expected behavior: Google Places is not called; nothing is written
  // Expected output: { message: "Gem already exists." }
  test('Existing gem', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'existing' });

    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: 'places/abc', ...USER });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ message: 'Gem already exists.' });
    expect(mockGetPlace).not.toHaveBeenCalled();
    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places rejects with NOT_FOUND (5)
  // Input: POST request to /gem with { name: "places/unknown", latitude, longitude }
  // Expected status code: 422
  // Expected behavior: nothing is written
  // Expected output: { message: "Place does not exist." }
  test('Place does not exist', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockGetPlace.mockRejectedValue(placesError(5));

    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: 'places/unknown', ...USER });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({ message: 'Place does not exist.' });
    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places rejects with UNAVAILABLE (14)
  // Input: POST request to /gem with { name: "places/abc", latitude, longitude } at the place
  // Expected status code: 502
  // Expected behavior: error is logged; nothing is written
  // Expected output: { message: "Google Places unavailable." }
  test('Google Places error', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockGetPlace.mockRejectedValue(placesError(14));

    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: 'places/abc', ...USER });

    expect(response.status).toBe(502);
    expect(response.body).toEqual({ message: 'Google Places unavailable.' });
    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists rejects (e.g. DB unreachable)
  // Input: POST request to /gem with { name: "places/abc", latitude, longitude } at the place
  // Expected status code: 500
  // Expected behavior: error is logged; Google Places is not called
  // Expected output: { message: "Add Gem failed." }
  test('Database error', async () => {
    mockedGemModel.exists.mockRejectedValue(new Error('connection refused'));

    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: 'places/abc', ...USER });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Add Gem failed.' });
    expect(mockGetPlace).not.toHaveBeenCalled();
  });
});

// Interface POST /gem: login
describe('Mocked: POST /gem login', () => {
  // Mocked behavior: none
  // Input: POST request to /gem with a valid body but no Authorization header, or an invalid token
  // Expected status code: 401
  // Expected behavior: neither the DB nor Google Places is called
  // Expected output: { message } from the login check
  test.each([
    ['no token', undefined, 'Unauthorized request.'],
    ['bad token', 'Bearer not-a-jwt', 'Invalid token.'],
  ])('Rejected: %s', async (_label, header, message) => {
    const req = request(createApp()).post('/gem');
    const response = await (header === undefined ? req : req.set('Authorization', header)).send({ name: 'places/abc', ...USER });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message });
    expect(mockedGemModel.exists).not.toHaveBeenCalled();
    expect(mockGetPlace).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places returns the place; GemModel.create succeeds
  // Input: POST request to /gem signed in as TEST_USER
  // Expected status code: 201
  // Expected behavior: the Gem is stored with addedBy = the signed-in user's ID
  // Expected output: the new Gem, with that addedBy
  test('addedBy is the signed-in user', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockedGemModel.create.mockResolvedValue({});
    mockGetPlace.mockResolvedValue([{ name: 'places/abc', location: { latitude: 49.26, longitude: -123.25 } }]);

    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: 'places/abc', ...USER });

    expect(response.status).toBe(201);
    expect(response.body.addedBy).toBe(TEST_USER_DOC.googleId);
    expect(mockedGemModel.create.mock.calls[0][0]).toMatchObject({ addedBy: TEST_USER_DOC.googleId });
  });
});

// Interface POST /gem: user location
describe('Mocked: POST /gem location', () => {
  // Mocked behavior: none
  // Input: POST request with a valid name but a missing, non-numeric or out-of-range location
  // Expected status code: 400
  // Expected behavior: neither the DB nor Google Places is called
  // Expected output: { message: "Invalid location." }
  test.each([
    ['missing', {}],
    ['latitude only', { latitude: 49.26 }],
    ['strings', { latitude: 'north', longitude: 'west' }],
    ['out of range', { latitude: 91, longitude: 0 }],
  ])('Invalid location: %s', async (_label, location) => {
    const response = await request(createApp()).post('/gem').set('Authorization', bearer()).send({ name: 'places/abc', ...location });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid location.' });
    expect(mockedGemModel.exists).not.toHaveBeenCalled();
    expect(mockGetPlace).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places returns the place at USER
  // Input: POST request from about 1.1 km away (0.01° latitude)
  // Expected status code: 422
  // Expected behavior: nothing is written
  // Expected output: { message: "Too far from place." }
  test('Too far from place', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockGetPlace.mockResolvedValue([{ name: 'places/abc', location: USER }]);

    const response = await request(createApp()).post('/gem').set('Authorization', bearer())
      .send({ name: 'places/abc', latitude: USER.latitude + 0.01, longitude: USER.longitude });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({ message: 'Too far from place.' });
    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });
});

/** One stored gem document, and its JSON as the API returns it. */
const STORED_DOC = {
  name: 'places/abc',
  place: { name: 'places/abc', displayName: 'Mitakihara Cafe', location: { type: 'Point', coordinates: [-123.25, 49.26] } },
  score: 82.2,
};
const STORED_JSON = {
  name: 'places/abc',
  place: { name: 'places/abc', displayName: 'Mitakihara Cafe', latitude: 49.26, longitude: -123.25 },
  photoUrl: '/gem/abc/photo',
  score: 82.2,
  scoreTime: expect.any(Number),
};

/** A Google Places photo name, and the short-lived image URL Google gives for it. */
const PHOTO = 'places/abc/photos/p1';
const IMAGE = 'https://lh3.googleusercontent.com/image';

/** @returns a stored gem document like STORED_DOC, with the given name and stored photo name. */
function docWithPhoto(name: string, photoName: string): typeof STORED_DOC & { place: { photoName: string } } {
  return { ...STORED_DOC, name, place: { ...STORED_DOC.place, name, photoName } };
}

/** Makes GemModel.find(...)[.sort(...)].limit(...).lean() resolve or reject with `docs`; returns the chain's mocks. */
function mockFindChain(docs: Promise<unknown>): { sort: jest.Mock; limit: jest.Mock } {
  const chain = { sort: jest.fn(), limit: jest.fn(), lean: () => docs };
  chain.sort.mockReturnValue(chain);
  chain.limit.mockReturnValue(chain);
  mockedGemModel.find.mockReturnValue(chain);
  return chain;
}

// Interface GET /gem/nearby
describe('Mocked: GET /gem/nearby', () => {
  // Mocked behavior: GemModel.find returns one gem
  // Input: GET request with lat, lng, radius 1000 and limit 5
  // Expected status code: 200
  // Expected behavior: a $nearSphere query around [lng, lat] within 1000 m, limited to 5
  // Expected output: [Gem]
  test('Gems found', async () => {
    const { limit } = mockFindChain(Promise.resolve([STORED_DOC]));

    const response = await request(createApp()).get('/gem/nearby')
      .query({ lat: '49.26', lng: '-123.25', radius: '1000', limit: '5' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([STORED_JSON]);
    expect(mockedGemModel.find.mock.calls[0][0]['place.location'].$nearSphere).toEqual({
      $geometry: { type: 'Point', coordinates: [-123.25, 49.26] },
      $maxDistance: 1000,
    });
    expect(limit).toHaveBeenCalledWith(5);
  });

  // Mocked behavior: GemModel.find returns nothing
  // Input: GET request with only lat and lng
  // Expected status code: 200
  // Expected behavior: default radius 5000 m and limit 20
  // Expected output: []
  test('Defaults', async () => {
    const { limit } = mockFindChain(Promise.resolve([]));

    const response = await request(createApp()).get('/gem/nearby').query({ lat: '49.26', lng: '-123.25' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
    expect(mockedGemModel.find.mock.calls[0][0]['place.location'].$nearSphere.$maxDistance).toBe(5000);
    expect(limit).toHaveBeenCalledWith(20);
  });

  // Mocked behavior: none
  // Input: GET requests with a bad location, radius or limit
  // Expected status code: 400
  // Expected behavior: the DB is not queried
  // Expected output: the matching message
  test.each([
    [{ lng: '-123.25' }, 'Invalid location.'],
    [{ lat: '95', lng: '0' }, 'Invalid location.'],
    [{ lat: '49', lng: '-123', radius: '0' }, 'Invalid radius.'],
    [{ lat: '49', lng: '-123', radius: '50001' }, 'Invalid radius.'],
    [{ lat: '49', lng: '-123', limit: '51' }, 'Invalid limit.'],
    [{ lat: '49', lng: '-123', limit: '2.5' }, 'Invalid limit.'],
  ])('Invalid query %p', async (query, message) => {
    const response = await request(createApp()).get('/gem/nearby').query(query);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message });
    expect(mockedGemModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.find rejects (e.g. DB unreachable)
  // Input: GET request with lat and lng
  // Expected status code: 500
  // Expected output: { message: "Get Gems failed." }
  test('Database error', async () => {
    mockFindChain(Promise.reject(new Error('connection refused')));

    const response = await request(createApp()).get('/gem/nearby').query({ lat: '49.26', lng: '-123.25' });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Get Gems failed.' });
  });
});

// Interface GET /gem/within
describe('Mocked: GET /gem/within', () => {
  // Mocked behavior: GemModel.find returns one gem
  // Input: GET request with south, west, north, east
  // Expected status code: 200
  // Expected behavior: a $geoWithin polygon query, best GemScore first, default limit 20
  // Expected output: [Gem]
  test('Gems found', async () => {
    const { sort, limit } = mockFindChain(Promise.resolve([STORED_DOC]));

    const response = await request(createApp()).get('/gem/within')
      .query({ south: '49', west: '-124', north: '50', east: '-123' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([STORED_JSON]);
    expect(mockedGemModel.find.mock.calls[0][0]['place.location'].$geoWithin.$geometry.type).toBe('Polygon');
    expect(sort).toHaveBeenCalledWith({ score: -1, _id: 1 });
    expect(limit).toHaveBeenCalledWith(20);
  });

  // Mocked behavior: none
  // Input: GET requests with missing, inverted or antimeridian-crossing bounds, or a bad limit
  // Expected status code: 400
  // Expected behavior: the DB is not queried
  // Expected output: the matching message
  test.each([
    [{ south: '49', west: '-124', north: '50' }, 'Invalid bounds.'],
    [{ south: '50', west: '-124', north: '49', east: '-123' }, 'Invalid bounds.'],
    [{ south: '-10', west: '170', north: '10', east: '-170' }, 'Invalid bounds.'],
    [{ south: '49', west: '-124', north: '50', east: '-123', limit: '0' }, 'Invalid limit.'],
  ])('Invalid query %p', async (query, message) => {
    const response = await request(createApp()).get('/gem/within').query(query);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message });
    expect(mockedGemModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.find rejects
  // Input: GET request with valid bounds
  // Expected status code: 500
  // Expected output: { message: "Get Gems failed." }
  test('Database error', async () => {
    mockFindChain(Promise.reject(new Error('connection refused')));

    const response = await request(createApp()).get('/gem/within')
      .query({ south: '49', west: '-124', north: '50', east: '-123' });

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Get Gems failed.' });
  });
});

// Interface GET /gem/newest
describe('Mocked: GET /gem/newest', () => {
  // Thumbnails are only fetched from Google when an API key is configured.
  beforeEach(() => {
    jest.replaceProperty(env, 'google_api_key', 'test-key');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Mocked behavior: GemModel.find returns one gem with a stored photo name; Google returns its image URL
  // Input: GET request with limit 3
  // Expected status code: 200
  // Expected behavior: all gems sorted newest first, limited to 3; the thumbnail is fetched at 400 px as JSON
  //   (skipHttpRedirect), from the stored photo name, with no extra lookup; the response is not cacheable
  // Expected output: [Gem with imageUrl]
  test('Gems found', async () => {
    const { sort, limit } = mockFindChain(Promise.resolve([docWithPhoto('places/abc', PHOTO)]));
    mockGetPhotoMedia.mockResolvedValue([{ photoUri: IMAGE }]);

    const response = await request(createApp()).get('/gem/newest').query({ limit: '3' });

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual([{ ...STORED_JSON, imageUrl: IMAGE }]);
    expect(response.body[0]).not.toHaveProperty('photoName');
    expect(mockedGemModel.find).toHaveBeenCalledWith({});
    expect(sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
    expect(limit).toHaveBeenCalledWith(3);
    expect(mockGetPhotoMedia).toHaveBeenCalledWith({ name: `${PHOTO}/media`, maxWidthPx: 400, skipHttpRedirect: true });
    expect(mockedGemModel.findOne).not.toHaveBeenCalled();
    expect(mockGetPlace).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.find returns three gems with photos; Google answers only once all are requested
  // Input: GET request
  // Expected status code: 200
  // Expected behavior: the thumbnails are fetched in parallel, not one after another; order is kept
  // Expected output: three Gems, each with its own imageUrl
  test('Thumbnails fetched in parallel', async () => {
    const names = ['places/a', 'places/b', 'places/c'];
    mockFindChain(Promise.resolve(names.map(n => docWithPhoto(n, `${n}/photos/p`))));
    const pending: (() => void)[] = [];
    mockGetPhotoMedia.mockImplementation(({ name }: { name: string }) => new Promise((resolve) => {
      pending.push(() => resolve([{ photoUri: `${IMAGE}/${name.split('/')[1] ?? ''}` }]));
      if (pending.length === names.length) {
        // Answer in reverse, to check the results still come back in the Gems' order.
        pending.reverse().forEach(answer => answer());
      }
    }));

    const response = await request(createApp()).get('/gem/newest');

    expect(response.status).toBe(200);
    expect((response.body as { imageUrl: string }[]).map(g => g.imageUrl)).toEqual([`${IMAGE}/a`, `${IMAGE}/b`, `${IMAGE}/c`]);
    expect(mockGetPhotoMedia).toHaveBeenCalledTimes(3);
  });

  // Mocked behavior: two gems with photos; Google fails (quota) for the first; gives a non-Google URL for a third
  // Input: GET request
  // Expected status code: 200
  // Expected behavior: a failed thumbnail does not fail the list
  // Expected output: imageUrl null for the failed ones, the URL for the other
  test('Failed thumbnails are null', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    mockFindChain(Promise.resolve([
      docWithPhoto('places/a', 'places/a/photos/p'),
      docWithPhoto('places/b', 'places/b/photos/p'),
      docWithPhoto('places/c', 'places/c/photos/p'),
    ]));
    mockGetPhotoMedia.mockImplementation(({ name }: { name: string }) => {
      if (name.startsWith('places/a/')) {
        return Promise.reject(placesError(8));
      }
      return Promise.resolve([{ photoUri: name.startsWith('places/b/') ? IMAGE : 'https://evil.example.com/x' }]);
    });

    const response = await request(createApp()).get('/gem/newest');

    expect(response.status).toBe(200);
    expect((response.body as { imageUrl: unknown }[]).map(g => g.imageUrl)).toEqual([null, IMAGE, null]);
  });

  // Mocked behavior: GemModel.find returns one gem with no stored photo name; Google has no photo of it
  // Input: GET request with lat, lng, radius 1000
  // Expected status code: 200
  // Expected behavior: only gems within 1000 m of [lng, lat] ($centerSphere, radius in radians), newest first
  // Expected output: [Gem with imageUrl null]
  test('Gems near a point', async () => {
    const { sort } = mockFindChain(Promise.resolve([STORED_DOC]));
    mockGetPlace.mockResolvedValue([{}]);

    const response = await request(createApp()).get('/gem/newest')
      .query({ lat: '49.26', lng: '-123.25', radius: '1000' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ ...STORED_JSON, imageUrl: null }]);
    const [center, radians] = mockedGemModel.find.mock.calls[0][0]['place.location'].$geoWithin.$centerSphere as [number[], number];
    expect(center).toEqual([-123.25, 49.26]);
    expect(radians).toBeCloseTo(1000 / 6_378_100);
    expect(sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
  });

  // Mocked behavior: no Google API key is configured; GemModel.find returns one gem with a stored photo name
  // Input: GET request
  // Expected status code: 200
  // Expected behavior: Google is not called
  // Expected output: [Gem with imageUrl null]
  test('No API key', async () => {
    jest.replaceProperty(env, 'google_api_key', undefined);
    mockFindChain(Promise.resolve([docWithPhoto('places/abc', PHOTO)]));

    const response = await request(createApp()).get('/gem/newest');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ ...STORED_JSON, imageUrl: null }]);
    expect(mockGetPhotoMedia).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: GET request with only lat, an out-of-range lat, or an invalid radius
  // Expected status code: 400
  // Expected behavior: request is rejected; DB is not queried
  // Expected output: { message }
  test.each([
    [{ lat: '49.26' }, 'Invalid location.'],
    [{ lat: '91', lng: '0' }, 'Invalid location.'],
    [{ lat: '49.26', lng: '-123.25', radius: '0' }, 'Invalid radius.'],
  ])('Invalid query %o', async (query, message) => {
    const response = await request(createApp()).get('/gem/newest').query(query);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message });
    expect(mockedGemModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: GET request with an invalid limit
  // Expected status code: 400
  // Expected output: { message: "Invalid limit." }
  test('Invalid limit', async () => {
    const response = await request(createApp()).get('/gem/newest').query({ limit: 'all' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: 'Invalid limit.' });
    expect(mockedGemModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.find rejects
  // Input: GET request
  // Expected status code: 500
  // Expected output: { message: "Get Gems failed." }
  test('Database error', async () => {
    mockFindChain(Promise.reject(new Error('connection refused')));

    const response = await request(createApp()).get('/gem/newest');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Get Gems failed.' });
  });
});

// Interface GET /gem/:pk/photo
describe('Mocked: GET /gem/:pk/photo', () => {
  /** GemModel.findOne: first the Gem, then its stored photo name. */
  function mockGemAndPhoto(photoName?: string): void {
    mockedGemModel.findOne
      .mockReturnValueOnce({ lean: () => Promise.resolve(STORED_DOC) })
      .mockReturnValueOnce({ lean: () => Promise.resolve({ place: photoName ? { photoName } : {} }) });
  }

  // Mocked behavior: the Gem has a stored photo name; Google returns its image URL
  // Input: GET /gem/abc/photo?maxWidth=400
  // Expected status code: 200
  // Expected behavior: Google is asked for the stored photo at width 400 as JSON (skipHttpRedirect); nothing else
  //   is looked up or stored; no redirect is sent and the response is not cacheable
  // Expected output: { imageUrl }
  test('Stored photo', async () => {
    mockGemAndPhoto(PHOTO);
    mockGetPhotoMedia.mockResolvedValue([{ photoUri: IMAGE }]);

    const response = await request(createApp()).get('/gem/abc/photo').query({ maxWidth: '400' });

    expect(response.status).toBe(200);
    expect(response.headers.location).toBeUndefined();
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual({ imageUrl: IMAGE });
    expect(mockGetPhotoMedia).toHaveBeenCalledWith({ name: `${PHOTO}/media`, maxWidthPx: 400, skipHttpRedirect: true });
    expect(mockGetPlace).not.toHaveBeenCalled();
    expect(mockedGemModel.updateOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: no stored photo name; Google Places has a photo of the place
  // Input: GET /gem/abc/photo
  // Expected status code: 200
  // Expected behavior: the photo name is looked up on Google, stored, and fetched at the default width 800
  // Expected output: { imageUrl }
  test('Photo looked up and stored', async () => {
    mockGemAndPhoto();
    mockGetPlace.mockResolvedValue([{ photos: [{ name: PHOTO }] }]);
    mockGetPhotoMedia.mockResolvedValue([{ photoUri: IMAGE }]);

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ imageUrl: IMAGE });
    expect(mockGetPlace.mock.calls[0][0]).toEqual({ name: 'places/abc' });
    expect(mockedGemModel.updateOne).toHaveBeenCalledWith({ name: 'places/abc' }, { $set: { 'place.photoName': PHOTO } });
    expect(mockGetPhotoMedia).toHaveBeenCalledWith({ name: `${PHOTO}/media`, maxWidthPx: 800, skipHttpRedirect: true });
  });

  // Mocked behavior: the stored photo name has expired (Google: NOT_FOUND); the place has a new photo
  // Input: GET /gem/abc/photo
  // Expected status code: 200
  // Expected behavior: the new photo name is looked up and stored
  // Expected output: { imageUrl } of the new image
  test('Expired photo name', async () => {
    mockGemAndPhoto('places/abc/photos/old');
    mockGetPhotoMedia.mockRejectedValueOnce(placesError(5)).mockResolvedValueOnce([{ photoUri: IMAGE }]);
    mockGetPlace.mockResolvedValue([{ photos: [{ name: PHOTO }] }]);

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ imageUrl: IMAGE });
    expect(mockedGemModel.updateOne).toHaveBeenCalledWith({ name: 'places/abc' }, { $set: { 'place.photoName': PHOTO } });
  });

  // Mocked behavior: Google does not know the Gem's place ID (e.g. a seeded demo Gem); a text search finds the place
  // Input: GET /gem/abc/photo
  // Expected status code: 200
  // Expected behavior: searches for the display name around the Gem's location; stores the photo name found
  // Expected output: { imageUrl }
  test('Place found by text search', async () => {
    mockGemAndPhoto();
    mockGetPlace.mockRejectedValue(placesError(3));
    mockSearchText.mockResolvedValue([{ places: [{ photos: [{ name: PHOTO }] }] }]);
    mockGetPhotoMedia.mockResolvedValue([{ photoUri: IMAGE }]);

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ imageUrl: IMAGE });
    expect(mockSearchText.mock.calls[0][0]).toEqual({
      textQuery: 'Mitakihara Cafe',
      locationBias: { circle: { center: { latitude: 49.26, longitude: -123.25 }, radius: 500 } },
      maxResultCount: 1,
    });
    expect(mockedGemModel.updateOne).toHaveBeenCalledWith({ name: 'places/abc' }, { $set: { 'place.photoName': PHOTO } });
  });

  // Mocked behavior: Google Places has no photo of the place
  // Input: GET /gem/abc/photo
  // Expected status code: 200
  // Expected behavior: nothing is stored
  // Expected output: { imageUrl: null }
  test('No photo', async () => {
    mockGemAndPhoto();
    mockGetPlace.mockResolvedValue([{}]);

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ imageUrl: null });
    expect(mockedGemModel.updateOne).not.toHaveBeenCalled();
    expect(mockGetPhotoMedia).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.findOne finds no Gem
  // Input: GET /gem/abc/photo
  // Expected status code: 404
  // Expected behavior: Google is not called
  // Expected output: { message: "No such Gem." }
  test('No such Gem', async () => {
    mockFindOne(Promise.resolve(null));

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'No such Gem.' });
    expect(mockGetPlace).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: a malformed place ID, or an invalid maxWidth
  // Expected status code: 400
  // Expected behavior: DB is not queried
  // Expected output: { message }
  test.each([
    ['/gem/a%20b/photo', 'Invalid Gem ID.'],
    ['/gem/abc/photo?maxWidth=0', 'Invalid width.'],
    ['/gem/abc/photo?maxWidth=5000', 'Invalid width.'],
  ])('Invalid request %s', async (path, message) => {
    const response = await request(createApp()).get(path);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message });
    expect(mockedGemModel.findOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: Google Places fails (e.g. quota)
  // Input: GET /gem/abc/photo
  // Expected status code: 502
  // Expected output: { message: "Google Places unavailable." }
  test('Google Places unavailable', async () => {
    mockGemAndPhoto(PHOTO);
    mockGetPhotoMedia.mockRejectedValue(placesError(8));

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(502);
    expect(response.body).toEqual({ message: 'Google Places unavailable.' });
  });

  // Mocked behavior: no stored photo name; looking the place up on Google fails (e.g. quota)
  // Input: GET /gem/abc/photo
  // Expected status code: 502
  // Expected behavior: no text search is made; nothing is stored
  // Expected output: { message: "Google Places unavailable." }
  test('Google Places unavailable while looking up the photo', async () => {
    mockGemAndPhoto();
    mockGetPlace.mockRejectedValue(placesError(8));

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(502);
    expect(response.body).toEqual({ message: 'Google Places unavailable.' });
    expect(mockSearchText).not.toHaveBeenCalled();
    expect(mockedGemModel.updateOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: Google does not know the Gem's place ID, and the text search for it fails (e.g. quota)
  // Input: GET /gem/abc/photo
  // Expected status code: 502
  // Expected behavior: nothing is stored
  // Expected output: { message: "Google Places unavailable." }
  test('Google Places unavailable while searching for the photo', async () => {
    mockGemAndPhoto();
    mockGetPlace.mockRejectedValue(placesError(3));
    mockSearchText.mockRejectedValue(placesError(8));

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(502);
    expect(response.body).toEqual({ message: 'Google Places unavailable.' });
    expect(mockedGemModel.updateOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: Google returns an image URL that is not https on a Google photo host
  // Input: GET /gem/abc/photo
  // Expected status code: 502
  // Expected behavior: the URL is not passed on
  // Expected output: { message: "Google Places unavailable." }
  test.each([
    'https://evil.example.com/image',
    'http://lh3.googleusercontent.com/image',
    'https://googleusercontent.com.evil.example/image',
    'not a url',
  ])('Unexpected photo URL %s', async (photoUri) => {
    mockGemAndPhoto(PHOTO);
    mockGetPhotoMedia.mockResolvedValue([{ photoUri }]);

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(502);
    expect(response.headers.location).toBeUndefined();
    expect(response.body).toEqual({ message: 'Google Places unavailable.' });
  });

  // Mocked behavior: GemModel.findOne rejects
  // Input: GET /gem/abc/photo
  // Expected status code: 500
  // Expected output: { message: "Get photo failed." }
  test('Database error', async () => {
    mockFindOne(Promise.reject(new Error('connection refused')));

    const response = await request(createApp()).get('/gem/abc/photo');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Get photo failed.' });
  });
});

// Interface: unsupported methods
describe('Mocked: unsupported methods on gem paths', () => {
  // Mocked behavior: none
  // Input: a method a path doesn't support
  // Expected status code: 405
  // Expected behavior: no state is changed; Allow lists the supported methods
  // Expected output: { message: "Method not allowed." }
  test.each([
    ['delete', '/gem', 'GET, POST'],
    ['put', '/gem', 'GET, POST'],
    ['post', '/gem/nearby', 'GET'],
    ['delete', '/gem/within', 'GET'],
    ['patch', '/gem/newest', 'GET'],
    ['post', '/gem/abc/photo', 'GET'],
    ['delete', '/gem/abc/comments', 'GET, POST'],
  ] as const)('%s %s', async (method, path, allow) => {
    const response = await requestWith(createApp(), method, path);

    expect(response.status).toBe(405);
    expect(response.headers.allow).toBe(allow);
    expect(response.body).toEqual({ message: 'Method not allowed.' });
    expect(mockedGemModel.exists).not.toHaveBeenCalled();
    expect(mockedGemModel.find).not.toHaveBeenCalled();
  });
});
