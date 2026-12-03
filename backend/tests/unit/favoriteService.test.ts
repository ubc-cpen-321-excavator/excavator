import { Gem, Place } from '../../src/domain/gem';
import { NoSuchGemError, TooManyFavoritesError } from '../../src/errors';
import FavoriteService, { MAX_FAVORITES } from '../../src/services/favoriteService';
import { FavoriteModel } from '../../src/models/favoriteModel';
import GemService from '../../src/services/gemService';

jest.mock('../../src/models/favoriteModel', () => ({
  FavoriteModel: {
    find: jest.fn(),
    exists: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn(),
  },
}));

const mockedFavoriteModel = FavoriteModel as unknown as {
  find: jest.Mock;
  exists: jest.Mock;
  countDocuments: jest.Mock;
  create: jest.Mock;
  deleteOne: jest.Mock;
};

/**
 * A FavoriteService whose Gem service is a stub: `getGem` returns a Gem if `exists`, else `undefined`;
 * `getGemsWithImages` returns Gems for the names, with no thumbnail.
 */
function serviceWithGem(exists: boolean): { service: FavoriteService; gemService: { getGem: jest.Mock; getGemsWithImages: jest.Mock } } {
  const gemService = {
    getGem: jest.fn((name: string) => Promise.resolve(exists ? new Gem(name, new Place(name, 0, 0)) : undefined)),
    getGemsWithImages: jest.fn((names: string[]) =>
      Promise.resolve(names.map(n => Object.assign(new Gem(n, new Place(n, 0, 0)), { imageUrl: null })))),
  };
  return { service: new FavoriteService(gemService as unknown as GemService), gemService };
}

/** Makes `FavoriteModel.find(...).sort(...).limit(...).lean()` resolve to `docs`; returns the chain's mocks. */
function mockFind(docs: unknown[]): { sort: jest.Mock; limit: jest.Mock } {
  const chain = { sort: jest.fn(), limit: jest.fn(), lean: () => Promise.resolve(docs) };
  chain.sort.mockReturnValue(chain);
  chain.limit.mockReturnValue(chain);
  mockedFavoriteModel.find.mockReturnValue(chain);
  return chain;
}

beforeEach(() => {
  jest.clearAllMocks();
});

// Interface FavoriteService.getFavorites
describe('Mocked: FavoriteService.getFavorites', () => {
  // Mocked behavior: FavoriteModel.find returns two favorites, newest first
  // Input: a user's ID
  // Expected behavior: only that user's favorites are read, newest first, capped at MAX_FAVORITES; their Gems loaded in that order, with thumbnails
  // Expected output: the two Gems, with imageUrl
  test('User with favorites', async () => {
    const { service, gemService } = serviceWithGem(true);
    const { sort, limit } = mockFind([{ user: 'u1', gem: 'places/new' }, { user: 'u1', gem: 'places/old' }]);

    const gems = await service.getFavorites('u1');

    expect(mockedFavoriteModel.find).toHaveBeenCalledWith({ user: 'u1' });
    expect(sort).toHaveBeenCalledWith({ createdAt: -1, _id: -1 });
    expect(limit).toHaveBeenCalledWith(MAX_FAVORITES);
    expect(gemService.getGemsWithImages).toHaveBeenCalledWith(['places/new', 'places/old']);
    expect(gems.map(g => g.name)).toEqual(['places/new', 'places/old']);
    expect(gems.map(g => g.imageUrl)).toEqual([null, null]);
  });
});

// Interface FavoriteService.addFavorite
describe('Mocked: FavoriteService.addFavorite', () => {
  // Mocked behavior: the Gem exists; not yet a favorite; the user has 3 favorites; FavoriteModel.create succeeds
  // Input: a user's ID and a Gem name
  // Expected behavior: one favorite is stored for that user and Gem
  // Expected output: added true, with the Gem
  test('New favorite', async () => {
    const { service } = serviceWithGem(true);
    mockedFavoriteModel.exists.mockResolvedValue(null);
    mockedFavoriteModel.countDocuments.mockResolvedValue(3);
    mockedFavoriteModel.create.mockResolvedValue({});

    await expect(service.addFavorite('u1', 'places/abc'))
      .resolves.toEqual({ added: true, gem: expect.objectContaining({ name: 'places/abc' }) });

    expect(mockedFavoriteModel.create).toHaveBeenCalledWith({ user: 'u1', gem: 'places/abc' });
  });

  // Mocked behavior: the Gem exists and is already a favorite
  // Input: the same user and Gem
  // Expected behavior: nothing is stored
  // Expected output: added false, with the Gem
  test('Already a favorite', async () => {
    const { service } = serviceWithGem(true);
    mockedFavoriteModel.exists.mockResolvedValue({ _id: 'f' });

    await expect(service.addFavorite('u1', 'places/abc'))
      .resolves.toEqual({ added: false, gem: expect.objectContaining({ name: 'places/abc' }) });

    expect(mockedFavoriteModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem exists; not yet a favorite; FavoriteModel.create rejects with a duplicate-key error (11000)
  // Input: a favorite added twice at the same moment
  // Expected output: added false, with the Gem; not an error
  test('Added twice at once', async () => {
    const { service } = serviceWithGem(true);
    mockedFavoriteModel.exists.mockResolvedValue(null);
    mockedFavoriteModel.countDocuments.mockResolvedValue(0);
    mockedFavoriteModel.create.mockRejectedValue(Object.assign(new Error('E11000'), { code: 11000 }));

    await expect(service.addFavorite('u1', 'places/abc')).resolves.toMatchObject({ added: false });
  });

  // Mocked behavior: the Gem exists; FavoriteModel.create rejects (e.g. DB unreachable)
  // Input: a user's ID and a Gem name
  // Expected output: rejects with the DB error
  test('Database error', async () => {
    const { service } = serviceWithGem(true);
    mockedFavoriteModel.exists.mockResolvedValue(null);
    mockedFavoriteModel.countDocuments.mockResolvedValue(0);
    mockedFavoriteModel.create.mockRejectedValue(new Error('connection refused'));

    await expect(service.addFavorite('u1', 'places/abc')).rejects.toThrow('connection refused');
  });

  // Mocked behavior: the Gem does not exist
  // Input: an unknown Gem
  // Expected behavior: nothing is stored
  // Expected output: rejects with NoSuchGemError
  test('No such Gem', async () => {
    const { service } = serviceWithGem(false);

    await expect(service.addFavorite('u1', 'places/unknown')).rejects.toBeInstanceOf(NoSuchGemError);

    expect(mockedFavoriteModel.create).not.toHaveBeenCalled();
  });

  // Mocked behavior: the Gem exists; not yet a favorite; the user already has MAX_FAVORITES
  // Input: one more favorite
  // Expected behavior: nothing is stored
  // Expected output: rejects with TooManyFavoritesError
  test('Too many favorites', async () => {
    const { service } = serviceWithGem(true);
    mockedFavoriteModel.exists.mockResolvedValue(null);
    mockedFavoriteModel.countDocuments.mockResolvedValue(MAX_FAVORITES);

    await expect(service.addFavorite('u1', 'places/abc')).rejects.toBeInstanceOf(TooManyFavoritesError);

    expect(mockedFavoriteModel.create).not.toHaveBeenCalled();
  });
});

// Interface FavoriteService.removeFavorite
describe('Mocked: FavoriteService.removeFavorite', () => {
  // Mocked behavior: FavoriteModel.deleteOne deletes one, then none
  // Input: the same favorite removed twice
  // Expected behavior: deletes by user and Gem
  // Expected output: true, then false
  test('Remove', async () => {
    const { service } = serviceWithGem(true);
    mockedFavoriteModel.deleteOne.mockResolvedValueOnce({ deletedCount: 1 }).mockResolvedValueOnce({ deletedCount: 0 });

    await expect(service.removeFavorite('u1', 'places/abc')).resolves.toBe(true);
    await expect(service.removeFavorite('u1', 'places/abc')).resolves.toBe(false);

    expect(mockedFavoriteModel.deleteOne).toHaveBeenCalledWith({ user: 'u1', gem: 'places/abc' });
  });
});
