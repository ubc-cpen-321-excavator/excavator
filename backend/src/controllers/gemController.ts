import express, { type Request, type Response } from "express";
import GemService, {
  GEM_LIST_DEFAULT,
  GEM_LIST_MAX,
  GEM_NEARBY_RADIUS_DEFAULT_M,
  GEM_NEARBY_RADIUS_MAX_M,
  GEM_PHOTO_WIDTH_DEFAULT_PX,
  GEM_PHOTO_WIDTH_MAX_PX,
} from "../services/gemService";
import { NoSuchGemError } from "../errors";
import { asyncHandler, methodNotAllowed } from "../utils/http";
import { currentUser } from "../services/authService";
import { authService } from "./authController";
import { createCommentRouter } from "./commentController";
import { createRatingRouter } from "./ratingController";
import { feedService, publishSafely } from "./feedController";
import {
  bodyOf,
  gemNameParam,
  optionalNear,
  requireBounds,
  requireGemName,
  requireInt,
  requireLocation,
  type IntRange,
} from "./requestParams";

/** `limit` of the Gem lists, `radius` of the nearby and newest Gems in metres, and a photo's `maxWidth` in pixels. */
const LIST_LIMIT: IntRange = { fallback: GEM_LIST_DEFAULT, min: 1, max: GEM_LIST_MAX };
const NEARBY_RADIUS_M: IntRange = { fallback: GEM_NEARBY_RADIUS_DEFAULT_M, min: 1, max: GEM_NEARBY_RADIUS_MAX_M };
const PHOTO_WIDTH_PX: IntRange = { fallback: GEM_PHOTO_WIDTH_DEFAULT_PX, min: 1, max: GEM_PHOTO_WIDTH_MAX_PX };

/** Routes mounted at `/gem`. */
export const gemRouter = express.Router();

export const gemService = new GemService();

/** Nested router: a Gem's comments at `/gem/:pk/comments`, where `pk` is the Gem's place ID. */
gemRouter.use('/:pk/comments', createCommentRouter(gemService));

/** Nested router: the signed-in user's rating of a Gem at `/gem/:pk/rating`. */
gemRouter.use('/:pk/rating', createRatingRouter(gemService));

/**
 * GET /gem?name=places/<place ID>
 *
 * Gets a Gem by name.
 * - 200: the Gem.
 * - 400 `{ message: 'Invalid Gem name.' }`: `name` is missing or not `places/<place ID>`; the DB is not queried.
 * - 404 `{ message: 'No such Gem.' }`: no Gem has that name.
 * - 500 `{ message: 'Get Gem failed.' }`: database error.
 */
gemRouter.get('/', asyncHandler(async (req, res) => {
  const name = requireGemName(req.query.name, 'Invalid Gem name.');
  const gem = await gemService.getGem(name);
  if (!gem) throw new NoSuchGemError();
  res.json(gem);
}, 'Get Gem failed.'));

/**
 * POST /gem with JSON body `{ name: 'places/<place ID>', latitude, longitude }`
 * Requires login: `Authorization: Bearer <token>`. The Gem's `addedBy` is the signed-in user.
 *
 * Adds the place as a Gem, after checking it exists on Google Places and is within
 * 200 m of the user. `latitude` / `longitude` are the user's current location. The new Gem is scored
 * and pushed to live-feed clients near it.
 * - 201 the new Gem, with a `Location` header pointing at `GET /gem?name=…`.
 * - 400 `{ message: 'Invalid place name.' }`: `name` is missing or not `places/<place ID>`.
 * - 400 `{ message: 'Invalid location.' }`: `latitude` / `longitude` missing or out of range.
 * - 401 `{ message }`: not signed in (see `AuthService.reqJwt`).
 * - 409 `{ message: 'Gem already exists.' }`: a Gem with that name exists; nothing changed.
 * - 422 `{ message: 'Place does not exist.' }`: Google Places has no such place.
 * - 422 `{ message: 'Too far from place.' }`: the place is more than 200 m from the user.
 * - 500 `{ message: 'Add Gem failed.' }`: database error.
 * - 502 `{ message: 'Google Places unavailable.' }`: Google Places failed; nothing is stored.
 */
gemRouter.post('/', authService.reqJwt, asyncHandler(async (req, res) => {
  const { name, latitude, longitude } = bodyOf(req);
  const gemName = requireGemName(name, 'Invalid place name.');
  const userLocation = requireLocation(latitude, longitude);

  const gem = await gemService.addGem(gemName, currentUser(req).id, userLocation);
  publishSafely(() => { feedService.publishGemAdded(gem); });
  res.status(201).location(`/gem?name=${encodeURIComponent(gem.name)}`).json(gem);
}, 'Add Gem failed.'));

/**
 * GET /gem/nearby?lat=…&lng=…[&radius=metres][&limit=n]
 *
 * Gets the Gems around a point, nearest first. For the discovery map.
 * `radius` defaults to 5000 (max 50000); `limit` defaults to 20 (max 50).
 * - 200 `[Gem, ...]`
 * - 400 `{ message: 'Invalid location.' }`: `lat` / `lng` missing or out of range.
 * - 400 `{ message: 'Invalid radius.' }` / `{ message: 'Invalid limit.' }`: not a whole number in range.
 * - 500 `{ message: 'Get Gems failed.' }`: database error.
 */
gemRouter.get('/nearby', asyncHandler(async (req, res) => {
  const center = requireLocation(req.query.lat, req.query.lng);
  const radius = requireInt(req.query.radius, NEARBY_RADIUS_M, 'Invalid radius.');
  const limit = requireInt(req.query.limit, LIST_LIMIT, 'Invalid limit.');
  res.json(await gemService.getNearbyGems(center, radius, limit));
}, 'Get Gems failed.'));

/**
 * GET /gem/within?south=…&west=…&north=…&east=…[&limit=n]
 *
 * Gets the Gems inside a map viewport, highest GemScore first.
 * The viewport must not cross the antimeridian (west < east). `limit` defaults to 20 (max 50).
 * - 200 `[Gem, ...]`
 * - 400 `{ message: 'Invalid bounds.' }`: a value missing or out of range, south >= north, or west >= east.
 * - 400 `{ message: 'Invalid limit.' }`: not a whole number in range.
 * - 500 `{ message: 'Get Gems failed.' }`: database error.
 */
gemRouter.get('/within', asyncHandler(async (req, res) => {
  const { south, west, north, east } = req.query;
  const bounds = requireBounds(south, west, north, east);
  const limit = requireInt(req.query.limit, LIST_LIMIT, 'Invalid limit.');
  res.json(await gemService.getGemsWithin(bounds, limit));
}, 'Get Gems failed.'));

/**
 * GET /gem/newest[?lat=…&lng=…[&radius=metres]][&limit=n]
 *
 * Gets the most recently added Gems, newest first. For the dashboard. Each Gem has `imageUrl`: a
 * short-lived 400 px thumbnail URL from Google, fetched in parallel, or `null` if it has none or getting it failed.
 * With `lat` / `lng`, only the Gems within `radius` of that point; without them, Gems anywhere.
 * `radius` defaults to 5000 (max 50000) and is ignored without `lat` / `lng`; `limit` defaults to 20 (max 50).
 * - 200 `[Gem & { imageUrl }, ...]`, `Cache-Control: no-store` (the image URLs expire).
 * - 400 `{ message: 'Invalid location.' }`: only one of `lat` / `lng` given, or either out of range.
 * - 400 `{ message: 'Invalid radius.' }` / `{ message: 'Invalid limit.' }`: not a whole number in range.
 * - 500 `{ message: 'Get Gems failed.' }`: database error.
 */
gemRouter.get('/newest', asyncHandler(async (req, res) => {
  const near = optionalNear(req.query, NEARBY_RADIUS_M);
  const limit = requireInt(req.query.limit, LIST_LIMIT, 'Invalid limit.');
  res.set('Cache-Control', 'no-store').json(await gemService.getNewestGemsWithImages(limit, near));
}, 'Get Gems failed.'));

/**
 * GET /gem/:pk/photo[?maxWidth=px]
 *
 * Gets a URL of a photo of the Gem whose place ID is `pk`, from Google Places, as JSON (no redirect).
 * `maxWidth` defaults to 800 (max 4800). The URL is short-lived, so the response is not cacheable:
 * request this path again rather than storing the URL.
 * - 200 `{ imageUrl: 'https://….googleusercontent.com/…' }`, or `{ imageUrl: null }` if Google has no photo of the place.
 * - 400 `{ message: 'Invalid Gem ID.' }`: `pk` is not a place ID; the DB is not queried.
 * - 400 `{ message: 'Invalid width.' }`: `maxWidth` is not a whole number in range.
 * - 404 `{ message: 'No such Gem.' }`: no Gem has that place ID.
 * - 500 `{ message: 'Get photo failed.' }`: database error.
 * - 502 `{ message: 'Google Places unavailable.' }`: Google Places failed, or gave a URL not on a Google photo host.
 */
gemRouter.get('/:pk/photo', asyncHandler(async (req: Request<{ pk: string }>, res: Response) => {
  const name = gemNameParam(req.params.pk);
  const maxWidth = requireInt(req.query.maxWidth, PHOTO_WIDTH_PX, 'Invalid width.');

  const gem = await gemService.getGem(name);
  if (!gem) throw new NoSuchGemError();
  const imageUrl = await gemService.getPhotoUri(gem, maxWidth);
  res.set('Cache-Control', 'no-store').json({ imageUrl: imageUrl ?? null });
}, 'Get photo failed.'));

// Other methods on these paths
gemRouter.all('/', methodNotAllowed(['GET', 'POST']));
gemRouter.all('/nearby', methodNotAllowed(['GET']));
gemRouter.all('/within', methodNotAllowed(['GET']));
gemRouter.all('/newest', methodNotAllowed(['GET']));
gemRouter.all('/:pk/photo', methodNotAllowed(['GET']));
