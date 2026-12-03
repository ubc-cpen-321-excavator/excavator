import type { Request } from "express";
import { BadRequestError } from "../errors";
import { gemNameFromPlaceId, isValidGemName } from "../services/gem";
import { toBounds, toIntInRange, toLatLng, type Bounds, type LatLng } from "../utils/geo";

/*
 * Reads and checks the values routes take from the request. Each throws a 400 `BadRequestError` with the
 * route's message when a value is invalid, so the routes share one way of checking and answering.
 */

/**
 * @returns the request's JSON body as an object of unknown fields; `{}` if it has none.
 */
export function bodyOf(req: Request<unknown>): Record<string, unknown> {
  return (req.body ?? {}) as Record<string, unknown>;
}

/**
 * @param placeId a place ID from the URL.
 * @returns its Gem name, `places/<place ID>`.
 * @throws `BadRequestError` "Invalid Gem ID." if it isn't a place ID.
 */
export function gemNameParam(placeId: unknown): string {
  const name = gemNameFromPlaceId(placeId);
  if (!name) throw new BadRequestError('Invalid Gem ID.');
  return name;
}

/**
 * @param name a Gem name from the request, `places/<place ID>`.
 * @param message the 400 message if it isn't one.
 * @returns the name.
 * @throws `BadRequestError` with `message` if it isn't a Gem name.
 */
export function requireGemName(name: unknown, message: string): string {
  if (!isValidGemName(name)) throw new BadRequestError(message);
  return name;
}

/**
 * @returns the location.
 * @throws `BadRequestError` "Invalid location." if either value is missing or out of range.
 */
export function requireLocation(latitude: unknown, longitude: unknown): LatLng {
  const location = toLatLng(latitude, longitude);
  if (!location) throw new BadRequestError('Invalid location.');
  return location;
}

/**
 * @returns the bounds.
 * @throws `BadRequestError` "Invalid bounds." if a value is missing or out of range, or the box is empty.
 */
export function requireBounds(south: unknown, west: unknown, north: unknown, east: unknown): Bounds {
  const bounds = toBounds(south, west, north, east);
  if (!bounds) throw new BadRequestError('Invalid bounds.');
  return bounds;
}

/** A whole-number query parameter's default and allowed range. */
export interface IntRange {
  fallback: number;
  min: number;
  max: number;
}

/**
 * @param value a query parameter, or `undefined` for its default.
 * @param range its default and allowed range.
 * @param message the 400 message if it isn't a whole number in range, e.g. "Invalid limit.".
 * @returns the number.
 * @throws `BadRequestError` with `message` if it isn't a whole number in range.
 */
export function requireInt(value: unknown, range: IntRange, message: string): number {
  const number = toIntInRange(value, range.fallback, range.min, range.max);
  if (number === undefined) throw new BadRequestError(message);
  return number;
}

/** An area around a point, `radius` metres. */
export interface Near {
  center: LatLng;
  radius: number;
}

/**
 * Reads an optional area from `lat`, `lng` and `radius` query parameters, as the newest-Gem and newest-comment
 * routes take it: without `lat` and `lng` there is none (and `radius` is ignored).
 *
 * @param query the request's query.
 * @param radiusRange `radius`'s default and allowed range, in metres.
 * @returns the area, or `undefined` if neither `lat` nor `lng` is given.
 * @throws `BadRequestError` "Invalid location." or "Invalid radius.".
 */
export function optionalNear(query: Record<string, unknown>, radiusRange: IntRange): Near | undefined {
  const { lat, lng, radius } = query;
  if (lat === undefined && lng === undefined) return undefined;

  return { center: requireLocation(lat, lng), radius: requireInt(radius, radiusRange, 'Invalid radius.') };
}
