import express from "express";
import { InvalidPlaceTypeError } from "../errors";
import { parsePlaceTypes } from "../services/gem";
import { asyncHandler, methodNotAllowed } from "../utils/http";
import { gemService } from "./gemController";
import { requireLocation } from "./requestParams";

/** Routes mounted at `/place`: Google Places lookups that are not Gems yet. */
export const placeRouter = express.Router();

/**
 * GET /place/nearby?lat=…&lng=…[&type=cafe,park]
 *
 * Lists the places within 200 m of the user that they could add as a Gem, nearest first, for
 * places that aren't labelled on the map. The user picks one and the app sends `POST /gem`
 * with its `name`. `lat` / `lng` are the user's current location. `type` optionally limits the
 * search to one or more Google Places types (e.g. `cafe`, `park`), comma-separated
 * (`type=cafe,park`) or repeated (`type=cafe&type=park`); a place matching any of them is listed.
 * Places that are already Gems are left out, since they can't be added again.
 * - 200 `[{ name, displayName, type?, address?, latitude, longitude, distance }, ...]`
 *   (up to 20; `distance` in metres; `[]` if there are none).
 * - 400 `{ message: 'Invalid location.' }`: `lat` / `lng` missing or out of range.
 * - 400 `{ message: 'Invalid place type.' }`: a type is empty, malformed or unknown to Google, or there are more than 50.
 * - 500 `{ message: 'Nearby search failed.' }`: database error.
 * - 502 `{ message: 'Google Places unavailable.' }`: Google Places failed.
 */
placeRouter.get('/nearby', asyncHandler(async (req, res) => {
  const location = requireLocation(req.query.lat, req.query.lng);
  const types = parsePlaceTypes(req.query.type);
  if (!types) throw new InvalidPlaceTypeError();
  res.json(await gemService.findNearbyPlaces(location, types));
}, 'Nearby search failed.'));

placeRouter.all('/nearby', methodNotAllowed(['GET']));
