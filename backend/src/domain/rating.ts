/** Lowest and highest number of stars in a rating. */
export const MIN_STARS = 1;
export const MAX_STARS = 5;

/**
 * Checks a rating a user wants to give.
 *
 * @param stars value to check, usually taken straight from a request.
 * @returns `true` if it is a number from 1 to 5 in steps of 0.5.
 */
export function isValidStars(stars: unknown): stars is number {
  return typeof stars === 'number' && (stars % 0.5 == 0) && stars >= MIN_STARS && stars <= MAX_STARS;
}
