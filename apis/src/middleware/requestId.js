import { randomUUID } from 'node:crypto';

// Accept only an obviously sanitised correlation id from the caller; anything
// else (spaces, control characters, very long values) is replaced. The id ends
// up in logs and in an error body returned to the browser.
const SAFE_ID = /^[A-Za-z0-9._-]{8,128}$/;

/**
 * Attaches a correlation id to the request (`req.id`), echoes it in the
 * `X-Request-Id` response header, and makes it available for logging and for
 * propagation to Business Central.
 */
export function requestId(req, res, next) {
  const incoming = req.get('x-request-id');
  req.id = SAFE_ID.test(incoming ?? '') ? incoming : randomUUID();
  res.set('X-Request-Id', req.id);
  next();
}
