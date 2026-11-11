/**
 * In-memory sliding-window counter.
 *
 * Deliberately not a persistent store: this is in-process abuse protection for
 * unauthenticated login/recovery workflows, not account data. A restart clears
 * counters, so production deployments should also rate-limit at the edge.
 *
 * @param {object} options
 * @param {number} options.max Attempts allowed per window per key
 * @param {number} options.windowMs Window length in milliseconds
 * @param {() => number} [options.now] Injectable clock (tests)
 */
export function createRateLimiter({ max, windowMs, now = Date.now }) {
  const hits = new Map();

  function prune(key, cutoff) {
    const timestamps = (hits.get(key) ?? []).filter((timestamp) => timestamp > cutoff);
    if (timestamps.length === 0) hits.delete(key);
    else hits.set(key, timestamps);
    return timestamps;
  }

  return {
    /** True when this key is still under the limit; records the attempt. */
    allow(key) {
      const current = now();
      const timestamps = prune(key, current - windowMs);

      if (timestamps.length >= max) return false;

      timestamps.push(current);
      hits.set(key, timestamps);
      return true;
    },

    /** Used by tests and by an operator who needs to clear the counters. */
    reset() {
      hits.clear();
    },
  };
}
