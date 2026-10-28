/**
 * The validated input for a controller, whichever way the request carried it.
 *
 * A read is served twice: `GET /programmes?top=2` (query string, or a path
 * parameter for a single record) and the older `POST /programmes/list`
 * (`{"top": 2}`). Both are validated by parallel schemas and both must reach the
 * same service method with the same shape.
 *
 * Controllers therefore ask for "the input" rather than for a specific carrier.
 * One handler serves both verbs, so the two contracts cannot drift apart: a field
 * added to the body schema without being added to the query schema fails the
 * parity test in `src/tests/integration/get-reads.test.js`, not production.
 *
 * Order matters. A request is validated for exactly one carrier, so at most one
 * of these is ever present; `body` first simply keeps the old behaviour identical.
 *
 * @param {import('express').Request} req
 * @returns {Record<string, unknown>}
 */
export function validatedInput(req) {
  return req.validated?.body ?? req.validated?.query ?? req.validated?.params ?? {};
}
