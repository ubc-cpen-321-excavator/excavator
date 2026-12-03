import express, { type Request, type Response } from "express";
import { currentUser } from "../services/authService";
import FavoriteService from "../services/favoriteService";
import { NotFoundError } from "../errors";
import { asyncHandler, methodNotAllowed } from "../utils/http";
import { authService } from "./authController";
import { gemService } from "./gemController";
import { bodyOf, gemNameParam, requireGemName } from "./requestParams";

/** Routes mounted at `/user/favorites`; every route requires login (`Authorization: Bearer <token>`). */
export const favoriteRouter = express.Router();

const favoriteService = new FavoriteService(gemService);

favoriteRouter.use(authService.reqJwt);

/**
 * GET /user/favorites
 *
 * Gets the signed-in user's favorite Gems, most recently added first. Each Gem has `imageUrl`: a
 * short-lived 400 px thumbnail URL from Google, fetched in parallel, or `null` if it has none or getting it failed.
 * - 200 `[Gem & { imageUrl }, ...]`: `[]` if there are none. `Cache-Control: no-store` (the image URLs expire).
 * - 401 `{ message }`: not signed in (see `AuthService.reqJwt`).
 * - 500 `{ message: 'Get favorites failed.' }`: database error.
 */
favoriteRouter.get('/', asyncHandler(async (req, res) => {
  const favorites = await favoriteService.getFavorites(currentUser(req).id);
  res.set('Cache-Control', 'no-store').json(favorites);
}, 'Get favorites failed.'));

/**
 * POST /user/favorites with JSON body `{ gem: 'places/<place ID>' }`
 *
 * Adds a Gem to the signed-in user's favorites.
 * - 201 the Gem (same JSON as `GET /gem`): added.
 * - 200 the Gem: it already was a favorite; nothing changed.
 * - 400 `{ message: 'Invalid Gem name.' }`: `gem` is missing or not `places/<place ID>`.
 * - 401 `{ message }`: not signed in.
 * - 404 `{ message: 'No such Gem.' }`: no Gem has that name.
 * - 409 `{ message: 'Too many favorites.' }`: the user already has 500 favorites.
 * - 500 `{ message: 'Add favorite failed.' }`: database error.
 */
favoriteRouter.post('/', asyncHandler(async (req, res) => {
  const gem = requireGemName(bodyOf(req).gem, 'Invalid Gem name.');
  const result = await favoriteService.addFavorite(currentUser(req).id, gem);
  res.status(result.added ? 201 : 200).json(result.gem);
}, 'Add favorite failed.'));

/**
 * DELETE /user/favorites/:placeId
 *
 * Removes a Gem from the signed-in user's favorites. `placeId` is the Gem's place ID (its name
 * without `places/`), since the name's slash can't go in a URL segment.
 * - 204: removed.
 * - 400 `{ message: 'Invalid Gem ID.' }`: `placeId` is not a place ID.
 * - 401 `{ message }`: not signed in.
 * - 404 `{ message: 'Not a favorite.' }`: the Gem isn't in the user's favorites.
 * - 500 `{ message: 'Remove favorite failed.' }`: database error.
 */
favoriteRouter.delete('/:placeId', asyncHandler(async (req: Request<{ placeId: string }>, res: Response) => {
  const gem = gemNameParam(req.params.placeId);
  if (!(await favoriteService.removeFavorite(currentUser(req).id, gem))) throw new NotFoundError('Not a favorite.');
  res.status(204).end();
}, 'Remove favorite failed.'));

favoriteRouter.all('/', methodNotAllowed(['GET', 'POST']));
favoriteRouter.all('/:placeId', methodNotAllowed(['DELETE']));
