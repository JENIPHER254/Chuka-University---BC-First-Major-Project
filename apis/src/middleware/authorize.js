import { ForbiddenError, UnauthorizedError } from '../shared/errors/app-error.js';

/**
 * Role gate. Use after `authenticate`:
 *
 *   router.post('/:applicationNo/dean-decision', authorize(ROLES.DEAN, ROLES.ADMIN), ...)
 *
 * Roles are matched against the token's role claim. This is an API-level check
 * only: Business Central permissions and AL business rules still apply on the
 * far side, so a misconfigured role here cannot override AL.
 */
export function authorize(...roles) {
  const allowed = roles.flat().filter(Boolean);

  return function roleGuard(req, res, next) {
    if (!req.user) return next(new UnauthorizedError());

    if (allowed.length === 0 || allowed.includes(req.user.role)) return next();

    return next(
      new ForbiddenError(`This operation requires one of the following roles: ${allowed.join(', ')}`),
    );
  };
}
