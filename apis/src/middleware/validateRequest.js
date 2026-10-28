/**
 * Request validation middleware.
 *
 * Each part of the request (params, query, body) is parsed by its own Zod
 * schema. Parsed values — with defaults applied, numbers coerced and unknown
 * keys rejected — are stored on `req.validated`, never written back onto
 * `req.query`/`req.params`: in Express 5 those are read-only getters, and
 * keeping a separate object makes it obvious in a controller which values have
 * been validated.
 *
 * Zod failures are forwarded as-is; the central error handler turns them into
 * 400 VALIDATION_ERROR with per-field details.
 *
 * @param {{ params?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, body?: import('zod').ZodTypeAny }} schemas
 */
export function validateRequest(schemas = {}) {
  return function validate(req, res, next) {
    try {
      const validated = {};

      if (schemas.params) validated.params = schemas.params.parse(req.params);
      if (schemas.query) validated.query = schemas.query.parse(req.query);
      if (schemas.body) validated.body = schemas.body.parse(req.body ?? {});

      req.validated = validated;
      next();
    } catch (error) {
      next(error);
    }
  };
}
