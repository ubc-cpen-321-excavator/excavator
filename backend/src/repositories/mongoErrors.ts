/** MongoDB's error code for a unique index violation. */
const DUPLICATE_KEY = 11000;

/**
 * @param err an error thrown by a MongoDB write.
 * @returns `true` if the write broke a unique index (e.g. the same document inserted twice at once).
 */
export function isDuplicateKeyError(err: unknown): boolean {
  return (err as { code?: unknown } | null)?.code === DUPLICATE_KEY;
}
