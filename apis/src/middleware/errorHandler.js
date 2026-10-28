import { AppError, ValidationError } from '../shared/errors/app-error.js';

/**
 * Centralised error handler — the only place that decides an error's HTTP shape.
 *
 * Rules:
 *  - Known `AppError`s keep their status/code. 4xx messages are safe to expose;
 *    5xx messages are replaced with a generic one so upstream details (server
 *    names, table names, AL internals) never reach the browser.
 *  - Zod failures become field-level 400 details.
 *  - Malformed JSON from the body parser becomes a 400, not a 500.
 *  - Anything else is a 500 with the stack kept in the log only.
 */
export function createErrorHandler({ logger }) {
  // eslint-disable-next-line no-unused-vars -- Express identifies error middleware by arity
  return function errorHandler(err, req, res, next) {
    const requestId = req.id;
    const isProd = process.env.NODE_ENV === 'production';
    let error = err;

    if (error?.name === 'ZodError' && Array.isArray(error.issues)) {
      error = new ValidationError(
        'The request contains invalid fields',
        // Zod reports unknown keys once, as a list, with an empty path. Naming the
        // field is the whole point of a field-level detail, so each key becomes its
        // own entry instead of collapsing into one nameless error.
        error.issues.flatMap((issue) =>
          issue.code === 'unrecognized_keys'
            ? (issue.keys ?? []).map((key) => ({
                field: key,
                message: `Unknown field is not accepted: ${key}`,
              }))
            : [{ field: issue.path.join('.'), message: issue.message }],
        ),
      );
    } else if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
      error = new ValidationError('The request body is not valid JSON');
    }

    const isKnown = error instanceof AppError;
    const status = isKnown ? error.status : 500;
    const code = isKnown ? error.code : 'INTERNAL_ERROR';
    const message = isKnown && error.expose
      ? error.message
      : 'An unexpected error occurred. Please try again later.';

    // Details on a 5xx describe OUR failure (which BC call broke, with what
    // message). They belong in the log, never in the client response.
    // Path only: query strings can carry applicant identifiers, and logs are
    // retained far longer than the request they describe.
    const log = {
      requestId,
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status,
      code,
    };
    if (status >= 500) {
      log.err = err;
      if (isKnown) log.detail = error.details;
      logger.error('request failed', log);
    } else {
      logger.warn('request rejected', log);
    }

    if (res.headersSent) return next(err);

    return res.status(status).json({
      success: false,
      error: {
        code,
        message,
        // Details can carry raw upstream text (BC messages, received keys), so
        // they are only returned for 4xx — for a 5xx they exist in the log.
        ...(isKnown && error.expose && status < 500 && error.details !== undefined
          ? { details: error.details }
          : {}),
        requestId,
      },
    });
  };
}
