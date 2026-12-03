import { MAX_PLACE_TYPES, gemNameFromPlaceId, isValidGemName, parsePlaceTypes } from '../../src/domain/gem';
import { BadRequestError, GemExistsError, InvalidPlaceTypeError, NoSuchPlaceError, NoSuchGemError, PlacesUnavailableError, TooFarError } from '../../src/errors';
import GemService, { MAX_ADD_DISTANCE_M } from '../../src/services/gemService';
import { GemModel } from '../../src/models/gemModel';

jest.mock('../../src/models/gemModel', () => ({
  GemModel: {
    findOne: jest.fn(),
    find: jest.fn(),
    exists: jest.fn(),
    replaceOne: jest.fn(),
    updateOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    create: jest.fn(),
  },
}));

// Called lazily, so it is initialized by the time GemService builds its PlacesClient.
const mockGetPlace = jest.fn();
const mockSearchNearby = jest.fn();
jest.mock('@googlemaps/places', () => ({
  PlacesClient: jest.fn().mockImplementation(() => ({
    getPlace: (...args: unknown[]): unknown => mockGetPlace(...args),
    searchNearby: (...args: unknown[]): unknown => mockSearchNearby(...args),
  })),
}));

const mockedGemModel = GemModel as unknown as {
  findOne: jest.Mock;
  find: jest.Mock;
  exists: jest.Mock;
  replaceOne: jest.Mock;
  updateOne: jest.Mock;
  findOneAndUpdate: jest.Mock;
  create: jest.Mock;
};

/** The user, standing at the place most tests look up. */
const AT_PLACE = { latitude: 49.26, longitude: -123.25 };

/** A Google Places error, as thrown by the Places client. */
function placesError(code: number): Error & { code: number } {
  return Object.assign(new Error(`places error ${code}`), { code });
}

beforeEach(() => {
  jest.clearAllMocks();
});

// Interface isValidGemName
describe('isValidGemName', () => {
  // Input: Google Places resource names
  // Expected output: true
  test.each(['places/abc', 'places/ChIJN1t_tDeuEmsRUsoyG83frY4', 'places/a-b_c'])('Valid: %s', (name) => {
    expect(isValidGemName(name)).toBe(true);
  });

  // Input: values that are not `places/<place ID>` strings
  // Expected output: false
  test.each([
    undefined, null, 37, {}, ['places/abc'], { $ne: null },
    '', 'abc', 'places/', 'place/abc', 'places/abc/def', 'places/a b', 'places/abc;drop', `places/${'a'.repeat(256)}`,
  ])('Invalid: %p', (name) => {
    expect(isValidGemName(name)).toBe(false);
  });
});

// Interface GemService.addGem
describe('Mocked: GemService.addGem', () => {
  // Mocked behavior: GemModel.exists finds no gem; Google Places returns the place with every field; GemModel.create succeeds
  // Input: a valid place name and user ID
  // Expected behavior: place is looked up with a field mask; gem is inserted once, keyed by name, with [lng, lat], type, description, rating, review count, GemScore and addedBy
  // Expected output: the new Gem, scored
  test('New gem with all fields', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockedGemModel.create.mockResolvedValue({});
    mockGetPlace.mockResolvedValue([{
      name: 'places/abc',
      displayName: { text: 'Mitakihara Cafe' },
      location: { latitude: 49.26, longitude: -123.25 },
      primaryType: 'cafe',
      editorialSummary: { text: 'Quiet cafe behind the library.' },
      rating: 4.6,
      userRatingCount: 120,
    }]);

    const gem = await new GemService().addGem('places/abc', 'google-sub-123', AT_PLACE);
    // Computed by hand: R_adj = (120·4.6 + 15·3) / (120 + 15) = 4.4222, Q = 0.8556, N = 1 / (1 + 120/200) = 0.625,
    // score = 100 · 0.8556^0.6 · 0.625^0.4 = 75.46 → 75.5
    const expected = { score: 75.5, nicheness: 0.625 };

    expect(gem.name).toBe('places/abc');
    expect(gem.getScore()).toBe(expected.score);
    expect(mockGetPlace).toHaveBeenCalledTimes(1);
    expect(mockGetPlace).toHaveBeenCalledWith(
      { name: 'places/abc' },
      { otherArgs: { headers: { 'X-Goog-FieldMask': expect.stringContaining('location') } } },
    );
    expect(mockedGemModel.replaceOne).not.toHaveBeenCalled();
    expect(mockedGemModel.create).toHaveBeenCalledTimes(1);
    expect(mockedGemModel.create).toHaveBeenCalledWith(
      {
        name: 'places/abc',
        place: {
          name: 'places/abc',
          displayName: 'Mitakihara Cafe',
          location: { type: 'Point', coordinates: [-123.25, 49.26] },
        },
        description: 'Quiet cafe behind the library.',
        type: 'cafe',
        quality: 4.6,
        reviewCount: 120,
        nicheness: expected.nicheness,
        score: expected.score,
        scoreTime: expect.any(Number),
        addedBy: 'google-sub-123',
      },
    );
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places returns only name and location (unset fields as '' / 0); GemModel.create succeeds
  // Input: a valid place name and user ID
  // Expected behavior: unset optional fields are not written (no undefined values in the doc); display name falls back to the place name; still scored from the prior
  // Expected output: true
  test('New gem without optional fields', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockedGemModel.create.mockResolvedValue({});
    mockGetPlace.mockResolvedValue([{
      name: 'places/bare',
      location: { latitude: 20, longitude: 10 },
      primaryType: '',
      rating: 0,
    }]);

    await new GemService().addGem('places/bare', 'google-sub-123', { latitude: 20, longitude: 10 });

    const doc = mockedGemModel.create.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.values(doc)).not.toContain(undefined);
    expect(Object.keys(doc).sort()).toEqual(['addedBy', 'name', 'nicheness', 'place', 'score', 'scoreTime']);
    // No reviews: R_adj = C = 3, Q = 0.5, N = 1, score = 100 · 0.5^0.6 = 65.98 → 66
    expect(doc.score).toBe(66);
    expect(doc.place).toEqual({
      name: 'places/bare',
      displayName: 'places/bare',
      location: { type: 'Point', coordinates: [10, 20] },
    });
  });

  // Mocked behavior: GemModel.exists finds a gem with the same name
  // Input: a place name that is already stored
  // Expected behavior: Google Places is not called; nothing is written
  // Expected output: rejects with GemExistsError
  test('Existing gem', async () => {
    mockedGemModel.exists.mockResolvedValue({ _id: 'existing' });

    await expect(new GemService().addGem('places/abc', 'google-sub-123', AT_PLACE)).rejects.toBeInstanceOf(GemExistsError);

    expect(mockGetPlace).not.toHaveBeenCalled();
    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places returns the place; GemModel.create rejects with a duplicate-key error (11000)
  // Input: a place another user adds at the same moment
  // Expected behavior: the existing gem is not overwritten
  // Expected output: rejects with GemExistsError
  test('Gem added concurrently', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockGetPlace.mockResolvedValue([{ name: 'places/abc', location: AT_PLACE }]);
    mockedGemModel.create.mockRejectedValue(Object.assign(new Error('E11000 duplicate key'), { code: 11000 }));

    await expect(new GemService().addGem('places/abc', 'google-sub-123', AT_PLACE)).rejects.toBeInstanceOf(GemExistsError);

    expect(mockedGemModel.replaceOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places returns the place; GemModel.create rejects (e.g. DB unreachable)
  // Input: a valid place name
  // Expected output: rejects with the DB error, not GemExistsError
  test('Database error on insert', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockGetPlace.mockResolvedValue([{ name: 'places/abc', location: AT_PLACE }]);
    const err = new Error('connection refused');
    mockedGemModel.create.mockRejectedValue(err);

    await expect(new GemService().addGem('places/abc', 'google-sub-123', AT_PLACE)).rejects.toBe(err);
  });

  // Mocked behavior: none
  // Input: a name that is not `places/<place ID>`
  // Expected behavior: neither the DB nor Google Places is called
  // Expected output: rejects with BadRequestError
  test('Malformed name', async () => {
    await expect(new GemService().addGem('not a place', 'google-sub-123', AT_PLACE)).rejects.toBeInstanceOf(BadRequestError);

    expect(mockedGemModel.exists).not.toHaveBeenCalled();
    expect(mockGetPlace).not.toHaveBeenCalled();
    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places rejects with NOT_FOUND (5) or INVALID_ARGUMENT (3)
  // Input: a well-formed name of a place that does not exist
  // Expected behavior: nothing is written
  // Expected output: rejects with NoSuchPlaceError
  test.each([5, 3])('Place does not exist (gRPC code %i)', async (code) => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockGetPlace.mockRejectedValue(placesError(code));

    await expect(new GemService().addGem('places/unknown', 'google-sub-123', AT_PLACE)).rejects.toBeInstanceOf(NoSuchPlaceError);

    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places returns a place with no location
  // Input: a valid place name
  // Expected behavior: nothing is written
  // Expected output: rejects with NoSuchPlaceError
  test('Google Places returns no location', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockGetPlace.mockResolvedValue([{ name: 'places/abc', location: null }]);

    await expect(new GemService().addGem('places/abc', 'google-sub-123', AT_PLACE)).rejects.toBeInstanceOf(NoSuchPlaceError);

    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places rejects with UNAVAILABLE (14)
  // Input: a valid place name
  // Expected behavior: nothing is written; the error is not mistaken for a missing place
  // Expected output: rejects with PlacesUnavailableError carrying the Places error, not NoSuchPlaceError
  test('Google Places unavailable', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    const err = placesError(14);
    mockGetPlace.mockRejectedValue(err);

    const result = new GemService().addGem('places/abc', 'google-sub-123', AT_PLACE);

    await expect(result).rejects.toBeInstanceOf(PlacesUnavailableError);
    await expect(result).rejects.toMatchObject({ cause: err });
    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });
});

// Interface GemService.getGem
describe('Mocked: GemService.getGem', () => {
  // Mocked behavior: none
  // Input: a name that is not `places/<place ID>`
  // Expected behavior: the DB is not queried
  // Expected output: undefined
  test('Malformed name', async () => {
    await expect(new GemService().getGem('not a place')).resolves.toBeUndefined();

    expect(mockedGemModel.findOne).not.toHaveBeenCalled();
  });
});

// Interface gemNameFromPlaceId
describe('gemNameFromPlaceId', () => {
  // Input: a place ID
  // Expected output: places/<place ID>
  test('Valid place ID', () => {
    expect(gemNameFromPlaceId('ChIJN1t_tDeuEmsR')).toBe('places/ChIJN1t_tDeuEmsR');
  });

  // Input: values that are not place IDs
  // Expected output: undefined
  test.each([undefined, 37, '', 'a b', 'places/abc', 'a.b'])('Invalid: %p', (pk) => {
    expect(gemNameFromPlaceId(pk)).toBeUndefined();
  });
});

// Interface GemService.addGem: distance check
describe('Mocked: GemService.addGem distance check', () => {
  // Mocked behavior: GemModel.exists finds no gem; Google Places returns the place at AT_PLACE
  // Input: a user about 330 m north of the place (0.003° latitude), beyond MAX_ADD_DISTANCE_M
  // Expected behavior: nothing is written
  // Expected output: rejects with TooFarError
  test('User too far from place', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockGetPlace.mockResolvedValue([{ name: 'places/abc', location: AT_PLACE }]);
    const user = { latitude: AT_PLACE.latitude + 0.003, longitude: AT_PLACE.longitude };

    await expect(new GemService().addGem('places/abc', 'google-sub-123', user)).rejects.toBeInstanceOf(TooFarError);

    expect(mockedGemModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.exists finds no gem; Google Places returns the place at AT_PLACE; GemModel.create succeeds
  // Input: a user about 110 m from the place (0.001° latitude), within MAX_ADD_DISTANCE_M
  // Expected behavior: the gem is inserted
  // Expected output: the new Gem
  test('User near place', async () => {
    mockedGemModel.exists.mockResolvedValue(null);
    mockedGemModel.create.mockResolvedValue({});
    mockGetPlace.mockResolvedValue([{ name: 'places/abc', location: AT_PLACE }]);
    const user = { latitude: AT_PLACE.latitude + 0.001, longitude: AT_PLACE.longitude };

    await expect(new GemService().addGem('places/abc', 'google-sub-123', user)).resolves.toMatchObject({ name: 'places/abc' });
    expect(mockedGemModel.create).toHaveBeenCalledTimes(1);
  });
});

/** @returns MAX_PLACE_TYPES + 1 distinct, well-formed place types, e.g. `type_aa`, `type_ab`, ... */
function tooManyTypes(): string[] {
  return Array.from({ length: MAX_PLACE_TYPES + 1 }, (_, i) =>
    `type_${String.fromCharCode(97 + Math.floor(i / 26))}${String.fromCharCode(97 + (i % 26))}`);
}

// Interface GemService.findNearbyPlaces
describe('Mocked: GemService.findNearbyPlaces', () => {
  // Mocked behavior: Google returns three places (one without a location); one of the valid two is already a gem
  // Input: the user's location and types ["cafe", "park"]
  // Expected behavior: Google is asked for up to 20 places within MAX_ADD_DISTANCE_M, nearest first, of those types, with a field mask;
  //                    the place without a location is skipped; stored gems are looked up by name in one query
  // Expected output: only the candidate that isn't a gem, with its name as display name, location and rounded distance
  test('Places found', async () => {
    mockSearchNearby.mockResolvedValue([{
      places: [
        { name: 'places/near', displayName: { text: 'Near Cafe' }, location: AT_PLACE, primaryType: 'cafe', formattedAddress: '1 Main St' },
        { name: 'places/noloc', displayName: { text: 'Nowhere' } },
        { name: 'places/next', location: { latitude: AT_PLACE.latitude + 0.001, longitude: AT_PLACE.longitude } },
      ],
    }]);
    mockedGemModel.find.mockReturnValue({ lean: () => Promise.resolve([{ name: 'places/near' }]) });

    const places = await new GemService().findNearbyPlaces(AT_PLACE, ['cafe', 'park']);

    expect(mockSearchNearby).toHaveBeenCalledWith(
      {
        maxResultCount: 20,
        rankPreference: 'DISTANCE',
        locationRestriction: { circle: { center: AT_PLACE, radius: MAX_ADD_DISTANCE_M } },
        includedTypes: ['cafe', 'park'],
      },
      { otherArgs: { headers: { 'X-Goog-FieldMask': expect.stringContaining('places.location') } } },
    );
    expect(mockedGemModel.find).toHaveBeenCalledWith({ name: { $in: ['places/near', 'places/next'] } }, { name: 1 });
    expect(places).toEqual([
      {
        name: 'places/next', displayName: 'places/next', type: undefined, address: undefined,
        latitude: AT_PLACE.latitude + 0.001, longitude: AT_PLACE.longitude, distance: 111,
      },
    ]);
  });

  // Mocked behavior: Google returns no places
  // Input: the user's location, no type
  // Expected behavior: no includedTypes is sent; the DB is not queried
  // Expected output: []
  test('No places', async () => {
    mockSearchNearby.mockResolvedValue([{}]);

    await expect(new GemService().findNearbyPlaces(AT_PLACE)).resolves.toEqual([]);

    expect(mockSearchNearby.mock.calls[0][0]).not.toHaveProperty('includedTypes');
    expect(mockedGemModel.find).not.toHaveBeenCalled();
  });

  // Mocked behavior: none
  // Input: a list with a malformed type, or more than MAX_PLACE_TYPES types
  // Expected behavior: Google is not called
  // Expected output: rejects with InvalidPlaceTypeError
  test.each([
    [['cafe', 'Cafe!']],
    [tooManyTypes()],
  ])('Malformed types %#', async (types) => {
    await expect(new GemService().findNearbyPlaces(AT_PLACE, types)).rejects.toBeInstanceOf(InvalidPlaceTypeError);

    expect(mockSearchNearby).not.toHaveBeenCalled();
  });

  // Mocked behavior: Google rejects with INVALID_ARGUMENT (3), as for a type it doesn't know
  // Input: a well-formed but unknown type
  // Expected output: rejects with InvalidPlaceTypeError
  test('Unknown type', async () => {
    mockSearchNearby.mockRejectedValue(placesError(3));

    await expect(new GemService().findNearbyPlaces(AT_PLACE, ['not_a_type'])).rejects.toBeInstanceOf(InvalidPlaceTypeError);
  });

  // Mocked behavior: Google rejects with UNAVAILABLE (14)
  // Input: the user's location
  // Expected output: rejects with PlacesUnavailableError carrying the Places error, not InvalidPlaceTypeError
  test('Google Places unavailable', async () => {
    const err = placesError(14);
    mockSearchNearby.mockRejectedValue(err);

    await expect(new GemService().findNearbyPlaces(AT_PLACE)).rejects.toMatchObject({ name: 'PlacesUnavailableError', cause: err });
  });
});

// Function parsePlaceTypes, the `type` query parameter of GET /place/nearby
describe('parsePlaceTypes', () => {
  // Input: the parameter missing, one type, comma-separated types with spaces and a duplicate,
  //        a repeated parameter (an array), and both combined
  // Expected output: the list of distinct types, [] when missing
  test.each([
    [undefined, []],
    ['cafe', ['cafe']],
    ['cafe, park,cafe', ['cafe', 'park']],
    [['cafe', 'park'], ['cafe', 'park']],
    [['cafe,bar', 'park'], ['cafe', 'bar', 'park']],
  ])('%p', (value, expected) => {
    expect(parsePlaceTypes(value)).toEqual(expected);
  });

  // Input: an empty value or empty entry, a malformed type, a non-string, or more than MAX_PLACE_TYPES types
  // Expected output: undefined
  test.each([
    [''],
    ['cafe,'],
    ['cafe,,park'],
    ['Cafe!'],
    [['cafe', 3]],
    [{ type: 'cafe' }],
    [tooManyTypes().join(',')],
  ])('Invalid %#', (value) => {
    expect(parsePlaceTypes(value)).toBeUndefined();
  });
});

/** A stored gem with a Google rating and review count but an outdated score. */
const STORED_FOR_SCORING = {
  name: 'places/abc',
  place: { name: 'places/abc', location: { type: 'Point', coordinates: [-123.25, 49.26] } },
  quality: 4.8,
  reviewCount: 60,
  score: 1,
};

// Interface GemService.applyAppRatings
describe('Mocked: GemService.applyAppRatings', () => {
  // Mocked behavior: GemModel.findOne returns the stored gem; updateOne matches it
  // Input: 3 Excavator ratings averaging 5, from the rating with sequence number 4
  // Expected behavior: the totals, the score computed with them and the sequence number are stored with $set,
  //                    only if no later rating's totals are stored; no credibility weighting was given, so the
  //                    stored one is $unset
  // Expected output: the Gem, with ratingCount 3, ratingAverage 5 and a higher score than without them
  test('New totals', async () => {
    mockedGemModel.findOne.mockReturnValue({ lean: () => Promise.resolve(STORED_FOR_SCORING) });
    mockedGemModel.updateOne.mockResolvedValue({ acknowledged: true, matchedCount: 1 });
    // Computed by hand: R_adj = (60·4.8 + 3·5 + 15·3) / (60 + 3 + 15) = 348/78 = 4.4615, Q = 0.8654,
    // N = 1 / (1 + 60/200) = 1/1.3 = 0.7692, score = 100 · 0.8654^0.6 · 0.7692^0.4 = 82.55 → 82.6.
    // Without the Excavator ratings: R_adj = (288 + 45) / 75 = 4.44, Q = 0.86, score = 82.25 → 82.2.
    const expected = { score: 82.6, nicheness: 1 / 1.3 };

    const gem = await new GemService().applyAppRatings('places/abc', 3, 5, 4);

    expect(gem.getRatingCount()).toBe(3);
    expect(gem.getRatingAverage()).toBe(5);
    expect(gem.getScore()).toBe(expected.score);
    expect(expected.score).toBeGreaterThan(82.2);
    expect(mockedGemModel.updateOne).toHaveBeenCalledWith(
      { name: 'places/abc', $or: [{ ratingSeqApplied: { $lt: 4 } }, { ratingSeqApplied: { $exists: false } }] },
      {
        $set: {
          score: expected.score, scoreTime: expect.any(Number), nicheness: expected.nicheness,
          ratingCount: 3, ratingAverage: 5, ratingSeqApplied: 4,
        },
        // No credibility weighting was given, so any stored one is removed: the score used the plain totals.
        $unset: { credibleRatingAverage: 1, credibleRatingWeight: 1 },
      },
    );
  });

  // Mocked behavior: GemModel.findOne returns the stored gem; updateOne matches it
  // Input: the same 3 ratings averaging 5, but their raters have low credibility: weighted, they count as 0.3
  // Expected behavior: the score uses the weighted ratings; the plain totals are stored for display, and the
  //                    weighted ones with them
  // Expected output: ratingCount 3 and ratingAverage 5, but a score of 82.3 instead of 82.6
  test('Credibility-weighted totals', async () => {
    mockedGemModel.findOne.mockReturnValue({ lean: () => Promise.resolve(STORED_FOR_SCORING) });
    mockedGemModel.updateOne.mockResolvedValue({ acknowledged: true, matchedCount: 1 });
    // Computed by hand: R_adj = (60·4.8 + 0.3·5 + 15·3) / (60 + 0.3 + 15) = 334.5/75.3 = 4.4422, Q = 0.8606,
    // N = 0.7692, score = 100 · 0.8606^0.6 · 0.7692^0.4 = 82.28 → 82.3 (82.6 with the plain 3 ratings).
    const expected = { score: 82.3 };

    const gem = await new GemService().applyAppRatings('places/abc', 3, 5, 4, { average: 5, weight: 0.3 });

    expect(gem.getRatingCount()).toBe(3);
    expect(gem.getRatingAverage()).toBe(5);
    expect(gem.getCredibleRating()).toEqual({ average: 5, weight: 0.3 });
    expect(gem.getScore()).toBe(expected.score);
    expect(mockedGemModel.updateOne.mock.calls[0][1]).toEqual({
      $set: expect.objectContaining({
        score: expected.score, ratingCount: 3, ratingAverage: 5, credibleRatingAverage: 5, credibleRatingWeight: 0.3,
      }) as unknown,
    });
  });

  // Mocked behavior: a stored Gem has credibility-weighted totals
  // Input: GemService.getGem
  // Expected output: the Gem carries them
  test('Weighted totals read back', async () => {
    mockedGemModel.findOne.mockReturnValue({ lean: () => Promise.resolve({ ...STORED_FOR_SCORING, credibleRatingAverage: 4, credibleRatingWeight: 2.5 }) });

    const gem = await new GemService().getGem('places/abc');

    expect(gem?.getCredibleRating()).toEqual({ average: 4, weight: 2.5 });
  });

  // Mocked behavior: a later rating's totals (2 ratings averaging 3) are already stored, so updateOne matches nothing
  // Input: older totals, 1 rating of 5, from the rating with sequence number 1
  // Expected behavior: the older totals are not stored; the Gem is read again
  // Expected output: the Gem as stored, with the later rating's totals
  test('Older totals not stored', async () => {
    mockedGemModel.findOne
      .mockReturnValueOnce({ lean: () => Promise.resolve(STORED_FOR_SCORING) })
      .mockReturnValueOnce({ lean: () => Promise.resolve({ ...STORED_FOR_SCORING, ratingCount: 2, ratingAverage: 3 }) });
    mockedGemModel.updateOne.mockResolvedValue({ acknowledged: true, matchedCount: 0 });

    const gem = await new GemService().applyAppRatings('places/abc', 1, 5, 1);

    expect(mockedGemModel.updateOne).toHaveBeenCalledTimes(1);
    expect(mockedGemModel.findOne).toHaveBeenCalledTimes(2);
    expect(gem.getRatingCount()).toBe(2);
    expect(gem.getRatingAverage()).toBe(3);
  });

  // Mocked behavior: GemModel.findOne finds nothing
  // Input: an unknown gem's name
  // Expected behavior: nothing is written
  // Expected output: rejects with NoSuchGemError
  test('No such gem', async () => {
    mockedGemModel.findOne.mockReturnValue({ lean: () => Promise.resolve(null) });

    await expect(new GemService().applyAppRatings('places/unknown', 1, 4, 1)).rejects.toBeInstanceOf(NoSuchGemError);

    expect(mockedGemModel.updateOne).not.toHaveBeenCalled();
  });

  // Mocked behavior: GemModel.findOne returns a gem that has 2 ratings stored
  // Input: totals of 0 ratings (e.g. after ratings were removed)
  // Expected behavior: the rating totals are cleared on the Gem
  // Expected output: ratingCount and ratingAverage undefined
  test('Totals cleared', async () => {
    mockedGemModel.findOne.mockReturnValue({ lean: () => Promise.resolve({ ...STORED_FOR_SCORING, ratingCount: 2, ratingAverage: 3 }) });
    mockedGemModel.updateOne.mockResolvedValue({ acknowledged: true, matchedCount: 1 });

    const gem = await new GemService().applyAppRatings('places/abc', 0, undefined, 3);

    expect(gem.getRatingCount()).toBeUndefined();
    expect(gem.getRatingAverage()).toBeUndefined();
  });
});

// Interface GemService.nextRatingSeq
describe('Mocked: GemService.nextRatingSeq', () => {
  // Mocked behavior: GemModel.findOneAndUpdate returns the gem with ratingSeq 5
  // Input: the gem's name
  // Expected behavior: ratingSeq is incremented atomically and the new value read back
  // Expected output: 5
  test('Next number', async () => {
    mockedGemModel.findOneAndUpdate.mockReturnValue({ lean: () => Promise.resolve({ ratingSeq: 5 }) });

    await expect(new GemService().nextRatingSeq('places/abc')).resolves.toBe(5);
    expect(mockedGemModel.findOneAndUpdate).toHaveBeenCalledWith(
      { name: 'places/abc' }, { $inc: { ratingSeq: 1 } }, { returnDocument: 'after', projection: { ratingSeq: 1 } },
    );
  });

  // Mocked behavior: GemModel.findOneAndUpdate finds nothing
  // Input: an unknown gem's name
  // Expected output: rejects with NoSuchGemError
  test('No such gem', async () => {
    mockedGemModel.findOneAndUpdate.mockReturnValue({ lean: () => Promise.resolve(null) });

    await expect(new GemService().nextRatingSeq('places/unknown')).rejects.toBeInstanceOf(NoSuchGemError);
  });
});

// Interface GemService.getGems
describe('Mocked: GemService.getGems', () => {
  // Mocked behavior: GemModel.find returns two of the three gems asked for, in another order
  // Input: names [b, missing, a]
  // Expected behavior: one query for all names
  // Expected output: [b, a]: in the order asked, without the missing one
  test('Order kept, missing left out', async () => {
    const doc = (name: string): object => ({ name, place: { name, location: { type: 'Point', coordinates: [0, 0] } } });
    mockedGemModel.find.mockReturnValue({ lean: () => Promise.resolve([doc('places/a'), doc('places/b')]) });

    const gems = await new GemService().getGems(['places/b', 'places/missing', 'places/a']);

    expect(mockedGemModel.find).toHaveBeenCalledWith({ name: { $in: ['places/b', 'places/missing', 'places/a'] } });
    expect(gems.map(g => g.name)).toEqual(['places/b', 'places/a']);
  });

  // Mocked behavior: none
  // Input: no names
  // Expected behavior: the DB is not queried
  // Expected output: []
  test('No names', async () => {
    await expect(new GemService().getGems([])).resolves.toEqual([]);

    expect(mockedGemModel.find).not.toHaveBeenCalled();
  });
});

// Interface GemService list queries
describe('Mocked: GemService list queries', () => {
  const STORED = {
    name: 'places/abc',
    place: { name: 'places/abc', location: { type: 'Point', coordinates: [-123.25, 49.26] } },
  };

  /** Makes GemModel.find return a chain whose calls are recorded; resolves to one stored gem. */
  function mockFindChain(): { sort: jest.Mock; limit: jest.Mock } {
    const chain = { sort: jest.fn(), limit: jest.fn(), lean: () => Promise.resolve([STORED]) };
    chain.sort.mockReturnValue(chain);
    chain.limit.mockReturnValue(chain);
    mockedGemModel.find.mockReturnValue(chain);
    return chain;
  }

  // Mocked behavior: GemModel.find returns one gem
  // Input: a center, radius 1000 m, limit 5
  // Expected behavior: a $nearSphere query on place.location with [lng, lat] and $maxDistance, limited
  // Expected output: the gems, mapped back from documents
  test('Nearby gems', async () => {
    const { limit } = mockFindChain();

    const gems = await new GemService().getNearbyGems(AT_PLACE, 1000, 5);

    expect(mockedGemModel.find).toHaveBeenCalledWith({
      'place.location': {
        $nearSphere: { $geometry: { type: 'Point', coordinates: [-123.25, 49.26] }, $maxDistance: 1000 },
      },
    });
    expect(limit).toHaveBeenCalledWith(5);
    expect(gems.map(g => g.name)).toEqual(['places/abc']);
  });

  // Mocked behavior: GemModel.find returns one gem
  // Input: map bounds and limit 10
  // Expected behavior: a $geoWithin polygon of the bounds' corners (closed ring, [lng, lat]), best score first, limited
  // Expected output: the gems
  test('Gems within bounds', async () => {
    const { sort, limit } = mockFindChain();

    const gems = await new GemService().getGemsWithin({ south: 49, west: -124, north: 50, east: -123 }, 10);

    expect(mockedGemModel.find).toHaveBeenCalledWith({
      'place.location': {
        $geoWithin: {
          $geometry: { type: 'Polygon', coordinates: [[[-124, 49], [-123, 49], [-123, 50], [-124, 50], [-124, 49]]] },
        },
      },
    });
    expect(sort).toHaveBeenCalledWith({ score: -1, _id: 1 });
    expect(limit).toHaveBeenCalledWith(10);
    expect(gems).toHaveLength(1);
  });

  // Mocked behavior: GemModel.find returns one gem
  // Input: limit 3
  // Expected behavior: all gems, newest first, limited
  // Expected output: the gems
  test('Newest gems', async () => {
    const { sort, limit } = mockFindChain();

    await new GemService().getNewestGemsWithImages(3);

    expect(mockedGemModel.find).toHaveBeenCalledWith({});
    expect(sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
    expect(limit).toHaveBeenCalledWith(3);
  });

  // Mocked behavior: GemModel.find returns one gem
  // Input: limit 3, within 6378.1 m of (49.26, -123.25)
  // Expected behavior: a $centerSphere filter, radius in radians (1 / Earth's radius in km), newest first
  // Expected output: the gems
  test('Newest gems near a point', async () => {
    const { sort } = mockFindChain();

    await new GemService().getNewestGemsWithImages(3, { center: { latitude: 49.26, longitude: -123.25 }, radius: 6378.1 });

    expect(mockedGemModel.find).toHaveBeenCalledWith({
      'place.location': { $geoWithin: { $centerSphere: [[-123.25, 49.26], 0.001] } },
    });
    expect(sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
  });
});
