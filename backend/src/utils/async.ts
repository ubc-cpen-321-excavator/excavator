/**
 * Runs `fn` on every item, `batchSize` at a time: each batch starts once the one before it has finished.
 *
 * @returns the results, in the order of `items`.
 */
export async function mapInBatches<T, R>(items: T[], batchSize: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let start = 0; start < items.length; start += batchSize) {
    results.push(...await Promise.all(items.slice(start, start + batchSize).map(fn)));
  }
  return results;
}
