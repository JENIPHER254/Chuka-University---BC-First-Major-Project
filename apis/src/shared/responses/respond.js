/**
 * Success envelope. One shape for every endpoint, so the React frontend can
 * branch on `success` once instead of per endpoint:
 *
 *   { "success": true, "data": {...}, "message": "..." }
 *
 * Errors use the mirror shape produced by the error handler:
 *   { "success": false, "error": { "code": "...", "message": "..." } }
 */
export function sendSuccess(res, { data, message, status = 200, meta } = {}) {
  const body = { success: true };

  if (data !== undefined) body.data = data;
  if (message) body.message = message;
  if (meta !== undefined) body.meta = meta;

  return res.status(status).json(body);
}

/**
 * Success envelope for collection reads, where pagination state matters.
 *
 * @param {import('express').Response} res
 * @param {object} options
 * @param {unknown[]} options.items Page of mapped records
 * @param {object} [options.page] { top, skip, hasMore }
 * @param {string} [options.message]
 */
export function sendCollection(res, { items, page, message }) {
  return sendSuccess(res, {
    data: items,
    message,
    meta: page ? { page } : undefined,
  });
}
