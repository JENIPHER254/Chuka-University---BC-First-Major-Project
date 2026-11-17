/**
 * Application error taxonomy.
 *
 * Every failure that reaches the client is one of these, produced either by our
 * own validation/authorization or by `bc.errors.js` translating a Business
 * Central response. The HTTP status and the machine-readable `code` live here so
 * that error mapping is decided in one place instead of per controller.
 *
 * 400 VALIDATION_ERROR        client sent something invalid
 * 401 UNAUTHENTICATED         no/invalid caller identity (not BC's identity)
 * 403 FORBIDDEN               caller identity lacks the permission for this action
 * 404 NOT_FOUND               resource does not exist
 * 409 CONFLICT                state conflict (duplicate, stale ETag, wrong status)
 * 502 BC_AUTH_FAILED          OUR service credentials to BC are wrong — not the caller's
 * 502 BC_*                    BC rejected or misunderstood the request shape
 * 503 BC_UNAVAILABLE          BC is down, overloaded or rate limiting
 * 504 BC_TIMEOUT              BC did not answer in time
 * 500 INTERNAL_ERROR          we broke; details stay in the server log
 */
export class AppError extends Error {
  /**
   * @param {object} options
   * @param {string} options.message Safe, client-facing message
   * @param {string} [options.code] Machine-readable error code
   * @param {number} [options.status] HTTP status
   * @param {unknown} [options.details] Extra safe detail (validation issues)
   * @param {unknown} [options.cause] Original error, never sent to the client
   * @param {boolean} [options.expose] Whether `message` is safe to return to the client.
   *   Defaults to `status < 500`. Upstream (5xx) errors opt in deliberately: their
   *   message is an authored, safe sentence such as "Business Central could not be
   *   reached", never the raw upstream text — that goes in `details`, which the
   *   error handler only returns for 4xx responses and otherwise logs.
   */
  constructor({ message, code = 'INTERNAL_ERROR', status = 500, details, cause, expose }) {
    super(message, cause ? { cause } : undefined);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.expose = expose ?? status < 500;
  }

  toJSON() {
    const body = { code: this.code, message: this.message };
    if (this.details !== undefined) body.details = this.details;
    return body;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'The request contains invalid fields', details) {
    super({ message, code: 'VALIDATION_ERROR', status: 400, details });
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'The requested resource was not found', details) {
    super({ message, code: 'NOT_FOUND', status: 404, details });
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message = 'The request conflicts with the current state of the resource', details) {
    super({ message, code: 'CONFLICT', status: 409, details });
    this.name = 'ConflictError';
  }
}

/**
 * A public applicant already has an application for the same academic year.
 *
 * A distinct code, not a bare CONFLICT: the registration page can then offer the
 * sign-in route instead of the generic "record changed" message, which described a
 * stale ETag and not what actually happened.
 */
export class DuplicateApplicationError extends AppError {
  constructor(message) {
    super({
      message:
        message ??
        'You already have an application for this academic year. Sign in with this email to track it, or use Forgot password to choose a password.',
      code: 'APPLICATION_EXISTS',
      status: 409,
    });
    this.name = 'DuplicateApplicationError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication is required') {
    super({ message, code: 'UNAUTHENTICATED', status: 401 });
    this.name = 'UnauthorizedError';
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many attempts. Try again later.') {
    super({ message, code: 'RATE_LIMITED', status: 429 });
    this.name = 'TooManyRequestsError';
  }
}

export class EmailNotConfiguredError extends AppError {
  constructor() {
    super({
      message: 'Password recovery email is not configured. Contact the university administrator.',
      code: 'EMAIL_NOT_CONFIGURED',
      status: 503,
      expose: true,
    });
    this.name = 'EmailNotConfiguredError';
  }
}

export class EmailDeliveryError extends AppError {
  constructor(cause) {
    super({
      message: 'The password recovery email could not be sent. Try again later.',
      code: 'EMAIL_DELIVERY_FAILED',
      status: 502,
      cause,
      expose: true,
    });
    this.name = 'EmailDeliveryError';
  }
}

export class AccountInactiveError extends AppError {
  constructor() {
    super({
      message:
        'Your portal account is not active yet. Contact an administrator if you think this is a mistake.',
      code: 'ACCOUNT_INACTIVE',
      status: 403,
    });
    this.name = 'AccountInactiveError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You are not allowed to perform this operation') {
    super({ message, code: 'FORBIDDEN', status: 403 });
    this.name = 'ForbiddenError';
  }
}

// The three upstream error types below are always constructed with an authored,
// client-safe message, so they expose it deliberately. The raw Business Central
// text travels in `details`, which is logged but never returned for a 5xx.
export class BadGatewayError extends AppError {
  constructor(message = 'The upstream system returned an unexpected response', code = 'BAD_GATEWAY', details) {
    super({ message, code, status: 502, details, expose: true });
    this.name = 'BadGatewayError';
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'The upstream system is temporarily unavailable', code = 'BC_UNAVAILABLE', details) {
    super({ message, code, status: 503, details, expose: true });
    this.name = 'ServiceUnavailableError';
  }
}

export class TimeoutError extends AppError {
  constructor(message = 'The upstream system did not respond in time', code = 'BC_TIMEOUT', details) {
    super({ message, code, status: 504, details, expose: true });
    this.name = 'TimeoutError';
  }
}
