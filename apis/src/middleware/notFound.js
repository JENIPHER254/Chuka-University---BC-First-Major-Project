import { NotFoundError } from '../shared/errors/app-error.js';

/** Any unmatched route becomes a normal 404 in the standard error envelope. */
export function notFound(req, res, next) {
  next(new NotFoundError(`No route matches ${req.method} ${req.originalUrl}`));
}
