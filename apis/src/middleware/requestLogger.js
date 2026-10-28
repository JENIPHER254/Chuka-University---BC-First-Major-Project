/**
 * One log line per completed request: method, path, status, duration.
 *
 * No request bodies, no query strings with personal data, no headers — those
 * would put applicant identity data into logs. `req.id` ties the line to the
 * error log and to the X-Request-Id the client received.
 */
export function createRequestLogger({ logger }) {
  return function requestLogger(req, res, next) {
    const startedAt = process.hrtime.bigint();
    // Captured now: Express rewrites req.url while routing mounted routers, so
    // reading it in the finish handler can report '/' instead of the real path.
    const method = req.method;
    const path = req.originalUrl.split('?')[0];

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      logger.info('request', {
        requestId: req.id,
        method,
        path,
        status: res.statusCode,
        durationMs: Math.round(durationMs),
      });
    });

    next();
  };
}
