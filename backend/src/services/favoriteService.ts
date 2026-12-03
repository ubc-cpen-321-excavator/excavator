import { type Gem } from "../domain/gem";
import { FavoriteRepository } from "../repositories/favoriteRepository";
import { NoSuchGemError, TooManyFavoritesError } from "../errors";
import GemService, { type GemWithImage } from "./gemService";

/** Most favorites one user can have; well above normal use, but bounds the list and the storage. */
export const MAX_FAVORITES = 500;

/**
 * Adds, removes and lists a user's favorite Gems.
 */
class FavoriteService {
  private repo: FavoriteRepository = new FavoriteRepository();
  private gemService: GemService;

  /**
   * @param gemService used to load the favorite Gems (and to check one exists before adding it).
   */
  constructor(gemService: GemService) {
    this.gemService = gemService;
  }

  /**
   * Gets a user's favorite Gems, most recently added first.
   *
   * @param userId the user's ID (Google `sub`).
   * @returns the Gems, each with its thumbnail `imageUrl` (`null` if none); a favorite whose Gem no longer exists is left out.
   * @throws the database error.
   */
  async getFavorites(userId: string): Promise<GemWithImage[]> {
    const names = await this.repo.listByUser(userId, MAX_FAVORITES);
    return this.gemService.getGemsWithImages(names);
  }

  /**
   * Adds a Gem to a user's favorites. Adding one that is already a favorite changes nothing.
   *
   * @param userId the user's ID (Google `sub`).
   * @param gem Gem name, `places/<place ID>`.
   * @returns the Gem, and `added`: `true` if it was added, `false` if it already was a favorite.
   * @throws `NoSuchGemError` if there is no such Gem; nothing is stored.
   * @throws `TooManyFavoritesError` if the user already has `MAX_FAVORITES`; nothing is stored.
   * @throws the database error.
   */
  async addFavorite(userId: string, gem: string): Promise<{ added: boolean; gem: Gem }> {
    // Independent reads, so they run together.
    const [stored, alreadyFavorite, count] = await Promise.all([
      this.gemService.getGem(gem),
      this.repo.has(userId, gem),
      this.repo.countByUser(userId),
    ]);
    if (!stored) {
      throw new NoSuchGemError();
    }

    if (alreadyFavorite) {
      return { added: false, gem: stored };
    }

    // Checked before inserting; two adds racing at the limit could go one over, which is harmless.
    if (count >= MAX_FAVORITES) {
      throw new TooManyFavoritesError();
    }

    return { added: await this.repo.insert(userId, gem), gem: stored };
  }

  /**
   * Removes a Gem from a user's favorites.
   *
   * @param userId the user's ID (Google `sub`).
   * @param gem Gem name, `places/<place ID>`.
   * @returns `true` if it was removed, `false` if it wasn't a favorite.
   * @throws the database error.
   */
  async removeFavorite(userId: string, gem: string): Promise<boolean> {
    return this.repo.remove(userId, gem);
  }
}

export default FavoriteService
