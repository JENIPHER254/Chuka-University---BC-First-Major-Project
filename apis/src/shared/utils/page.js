/**
 * Paging metadata for list endpoints — one shape across every module, so the
 * frontend implements pagination once.
 */
export function buildPage({ top, skip, returned, truncated, bcPages }) {
  return {
    top,
    skip,
    returned,
    // A full page means another page *may* exist; the caller advances with
    // skip + returned. `truncated` is different: the @odata.nextLink safety cap
    // was reached and this result is knowingly incomplete.
    hasMore: returned === top,
    truncated,
    bcPages,
  };
}
