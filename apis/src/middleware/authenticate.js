import { UnauthorizedError } from '../shared/errors/app-error.js';

/**
 * Requires a valid `Authorization: Bearer <token>` header and puts the verified
 * identity on `req.user`.
 *
 * Nothing downstream trusts a role from the body or a header: `req.user.role`
 * comes from the signed token only.
 */
export function createAuthenticate({ authService }) {
  return async function authenticate(req, res, next) {
    const header = req.get('authorization') ?? '';
    const [scheme, token, ...rest] = header.split(' ');

    if (!/^Bearer$/i.test(scheme ?? '') || !token || rest.length > 0) {
      return next(new UnauthorizedError('A bearer access token is required'));
    }

    try {
      req.user = await authService.verifyToken(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}
