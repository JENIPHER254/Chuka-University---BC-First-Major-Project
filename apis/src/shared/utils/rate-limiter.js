/**
 * In-memory sliding-window counter.
 *
 * Deliberately not a persistent store: this is abuse protection for a temporary
 * development flow (unauthenticated password reset), not account data, and it must
 * never become one. A restart clears the counters, which is acceptable — the cost
 * of a restart is a few extra attempts, not a security boundary.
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
