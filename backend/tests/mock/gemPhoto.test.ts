import request from 'supertest';

import { createApp } from '../../src/app';
import { GemModel } from '../../src/models/gemModel';

// GET /gem/:pk/photo, split out of gem.test.ts to keep each test file a manageable size.

jest.mock('../../src/models/gemModel', () => ({
  GemModel: { findOne: jest.fn(), find: jest.fn(), exists: jest.fn(), updateOne: jest.fn(), create: jest.fn() },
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

const mockedGemModel = GemModel as unknown as { findOne: jest.Mock; updateOne: jest.Mock };

function mockFindOne(result: unknown): void {
  mockedGemModel.findOne.mockReturnValue({ lean: () => result });
}

/** A Google Places error, as thrown by the Places client. */
function placesError(code: number): Error & { code: number } {
  return Object.assign(new Error(`places error ${code}`), { code });
}

/** One stored gem document, as in gem.test.ts. */
const STORED_DOC = {
  name: 'places/abc',
  place: { name: 'places/abc', displayName: 'Mitakihara Cafe', location: { type: 'Point', coordinates: [-123.25, 49.26] } },
  score: 82.2,
};

/** A Google Places photo name, and the short-lived image URL Google gives for it. */
const PHOTO = 'places/abc/photos/p1';
const IMAGE = 'https://lh3.googleusercontent.com/image';

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
});

// Interface GET /gem/:pk/photo
describe('Mocked: GET /gem/:pk/photo', () => {
  /** GemModel.findOne: the Gem, read once, with its stored photo name (if any). */
  function mockGemAndPhoto(photoName?: string): void {
    const place = photoName ? { ...STORED_DOC.place, photoName } : STORED_DOC.place;
    mockedGemModel.findOne.mockReturnValueOnce({ lean: () => Promise.resolve({ ...STORED_DOC, place }) });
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
