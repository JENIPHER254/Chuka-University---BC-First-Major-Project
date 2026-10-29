import {
  BadGatewayError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  TimeoutError,
  ValidationError,
} from '../../shared/errors/app-error.js';

/**
 * Translates Business Central responses into the API's error taxonomy.
 *
 * The important distinction is between "the caller did something wrong" and
 * "our integration is misconfigured or BC is down":
 *
 *  - BC 400 usually carries an AL business-rule message ("Student S0001: ...
 *    payment threshold not met"). That message is meaningful to the end user, so
 *    it is passed through as a 400 VALIDATION_ERROR.
 *  - BC 401/403 means OUR service credential is wrong. Forwarding that as a
 *    client 401/403 would wrongly tell the browser user to log in or that they
 *    lack a permission. It becomes 502 BC_AUTH_FAILED and the real cause goes
 *    to the server log only.
 *  - BC 429 and 5xx become 503 so the frontend can say "try again shortly".
 */

/**
 * Prefix of the AL setup gate's abort message (codeunit 50112, label
 * `SetupIncompleteErr`). It means the extension is installed but University Setup
 * is not configured for the company — an administrator's job, not the caller's,
 * so it must not be reported back as a 400 validation error.
 */
export const SETUP_INCOMPLETE_PREFIX = 'University Setup is incomplete:';

/** BC API and ODataV4 both wrap messages in `{ error: { code, message } }`. */
export function extractBcMessage(body) {
  if (body === undefined || body === null) return undefined;

  if (typeof body === 'string') {
    const trimmed = body.trim();
    return trimmed === '' ? undefined : trimmed.slice(0, 1000);
  }

  if (typeof body === 'object') {
    const error = body.error;
    if (typeof error === 'string') return error.slice(0, 1000);
    if (error && typeof error === 'object') {
      if (typeof error.message === 'string') return error.message.slice(0, 1000);
      if (typeof error.code === 'string') return error.code.slice(0, 1000);
    }
    if (typeof body.message === 'string') return body.message.slice(0, 1000);
  }

  return undefined;
}

/**
 * @param {object} options
 * @param {number} options.status HTTP status returned by Business Central
 * @param {string} options.method Request method that was used
 * @param {string} options.url Request URL (for the server log only)
 * @param {unknown} options.body Parsed response body, when available
 * @param {'api'|'action'} [options.resourceType] Which URL family was called
 * @returns {AppError}
 */
export function mapBcError({ status, method, url, body, resourceType = 'api' }) {
  const bcMessage = extractBcMessage(body);
  const context = { method, url, bcStatus: status, bcMessage };

  // A 404 on an OData action means one of two very different things:
  //
  //  - no AL message: the web service is not published or the service name is
  //    wrong — our bug, not a missing record;
  //  - an AL message: the operation ran and refused, e.g. `CreateSemesterRegistration`
  //    for a student number that does not exist. Business Central answers that with
  //    404 and a label message, and calling it "operation unavailable" would send
  //    the administrator hunting for a publishing problem that does not exist.
  if (status === 404 && resourceType === 'action') {
    if (bcMessage) {
      return new NotFoundError(bcMessage, context);
    }

    return new BadGatewayError(
      'The Business Central operation is unavailable. Please contact the system administrator.',
      'BC_OPERATION_NOT_FOUND',
      { ...context, hint: 'Check that codeunit 50193 is published as a web service and BC_ACTION_SERVICE matches its Service Name' },
    );
  }

  if (status === 400) {
    // A configuration gap, not invalid input: 503 with an actionable message, so a
    // student submitting the public form is not told their own data was wrong.
    if (bcMessage && bcMessage.trim().startsWith(SETUP_INCOMPLETE_PREFIX)) {
      return new ServiceUnavailableError(
        'The portal is not fully configured yet, so it cannot accept this request. An administrator must complete University Setup in Business Central first.',
        'BC_SETUP_INCOMPLETE',
        {
          ...context,
          missing: bcMessage.trim().slice(SETUP_INCOMPLETE_PREFIX.length).trim(),
          hint: 'Fill in the fields named above on the University Setup page; the Number Series action on that page creates any missing series.',
        },
      );
    }

    return new ValidationError(
      bcMessage
        ? `Business Central rejected the request: ${bcMessage}`
        : 'Business Central rejected the request',
      context,
    );
  }

  if (status === 401 || status === 403) {
    return new BadGatewayError(
      'The API could not authenticate with Business Central. Please contact the system administrator.',
      'BC_AUTH_FAILED',
      context,
    );
  }

  if (status === 404) {
    return new NotFoundError('The requested record was not found in Business Central');
  }

  if (status === 409 || status === 412 || status === 428) {
    return new ConflictError(
      bcMessage
        ? `Business Central reported a conflict: ${bcMessage}`
        : 'The record was changed by another user. Reload and try again.',
      context,
    );
  }

  if (status === 408) {
    return new TimeoutError('Business Central did not respond in time', 'BC_TIMEOUT', context);
  }

  if (status === 429) {
    return new ServiceUnavailableError(
      'Business Central is limiting requests right now. Please try again shortly.',
      'BC_RATE_LIMITED',
      context,
    );
  }

  if (status >= 500) {
    return new ServiceUnavailableError(
      'Business Central returned an error. Please try again later.',
      'BC_UPSTREAM_ERROR',
      { ...context },
    );
  }

  return new BadGatewayError(
    'Business Central returned an unexpected response.',
    'BC_REQUEST_REJECTED',
    { ...context, bcStatus: status },
  );
}

/**
 * Network-level failures (DNS, TLS, connection refused, abort).
 * @param {Error} error
 * @param {{ method: string, url: string, timeoutMs: number }} context
 */
export function mapBcTransportError(error, { method, url, timeoutMs }) {
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
    return new TimeoutError(
      `Business Central did not respond within ${timeoutMs} ms`,
      'BC_TIMEOUT',
      { method, url, timeoutMs },
    );
  }

  return new ServiceUnavailableError(
    'Business Central could not be reached. Please try again later.',
    'BC_UNREACHABLE',
    { method, url, reason: error?.message },
  );
}

/** BC answered 2xx but not with the JSON shape we expect. */
export function unexpectedResponse(message, details) {
  return new BadGatewayError(message, 'BC_INVALID_RESPONSE', details);
}

/** Raised when Business Central credentials are absent from .env. */
export function notConfiguredError(missing) {
  return new ServiceUnavailableError(
    'Business Central is not configured on this server.',
    'BC_NOT_CONFIGURED',
    { missing },
  );
}
