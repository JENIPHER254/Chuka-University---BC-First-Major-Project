import { unexpectedResponse } from './bc.errors.js';

/**
 * Response-shape helpers for OData collections.
 *
 * Business Central paginates with `@odata.nextLink`; the first page is NOT the
 * whole result set. Both the API pages and ODataV4 use `{ value: [...] }`, so a
 * single pair of helpers covers both families.
 */

export function extractItems(body) {
  if (body === null || typeof body !== 'object' || !Array.isArray(body.value)) {
    throw unexpectedResponse('Business Central returned a response without a value array', {
      receivedKeys: body && typeof body === 'object' ? Object.keys(body) : typeof body,
    });
  }
  return body.value;
}

export function extractNextLink(body) {
  const nextLink = body?.['@odata.nextLink'];
  return typeof nextLink === 'string' && nextLink.length > 0 ? nextLink : undefined;
}

/**
 * Follows `@odata.nextLink` until the last page, with a hard page cap.
 *
 * The cap matters: an unbounded loop against a large table is a denial of
 * service on our own API. When the cap is hit, `truncated` is returned so the
 * service layer can tell the caller the result is partial instead of silently
 * pretending it is complete.
 *
 * @param {(url: string) => Promise<{ body: unknown, url: string }>} fetchPage
 * @param {{ url: string, body: unknown }} firstPage
 * @param {{ maxPages?: number }} [options]
 */
export async function followPages(fetchPage, firstPage, { maxPages = 20 } = {}) {
  const items = [...extractItems(firstPage.body)];
  let nextLink = extractNextLink(firstPage.body);
  let pages = 1;

  while (nextLink) {
    if (pages >= maxPages) {
      return { items, truncated: true, pages };
    }

    const page = await fetchPage(nextLink);
    items.push(...extractItems(page.body));
    nextLink = extractNextLink(page.body);
    pages += 1;
  }

  return { items, truncated: false, pages };
}
