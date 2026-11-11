/**
 * CORS configuration for the staff frontend and separate Student Portal.
 *
 * Only the explicitly configured origin(s) are allowed, and credentials are
 * off: the browser never holds Business Central credentials, and the API does
 * not rely on cookies for authentication today (see docs/authentication.md
 * once the identity model is approved).
 */
export function buildCorsOptions(corsOrigins) {
  const allowed = new Set(corsOrigins);

  return {
    origin(origin, callback) {
      // No Origin header: same-origin, curl, or a server-to-server caller.
      if (!origin) return callback(null, false);
      return callback(null, allowed.has(origin));
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'If-Match'],
    exposedHeaders: ['X-Request-Id', 'ETag'],
    credentials: false,
    maxAge: 600,
  };
}
