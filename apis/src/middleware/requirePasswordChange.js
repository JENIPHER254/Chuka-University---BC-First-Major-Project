import { AppError } from '../shared/errors/app-error.js';

/**
 * Keeps accounts using the administrator-issued temporary credential inside the
 * password-change flow. Authentication has already verified the token; this
 * middleware only enforces the additional first-login restriction.
 */
export function requirePasswordChangeCompleted(req, res, next) {
  if (req.user?.mustChangePassword === true) {
    return next(
      new AppError({
        message: 'You must change your temporary password before using the portal',
        code: 'PASSWORD_CHANGE_REQUIRED',
        status: 403,
      }),
    );
  }

  return next();
}
