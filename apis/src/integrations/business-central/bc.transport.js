import { createAuthStrategy } from './bc.auth.js';
import { createNtlmTransport } from './bc.ntlm.js';

/**
 * Transport selection: the one place that decides *how* a request reaches Business
 * Central, so `bc.client.js` can stay concerned with request/response semantics
 * (timeouts, parsing, error mapping, pagination).
 *
 * Two implementations:
 *  - `basic` (default): global `fetch` with an `Authorization: Basic` header built
 *    from a BC web service access key.
 *  - `ntlm`: Node `http`/`https` with a hand-written NTLM handshake carried under
 *    the `Negotiate` scheme (see bc.ntlm.js for why that is necessary here).
 *
 * Both return `{ status, headers, bodyText }`, which is all the client needs.
 */
export function createTransport({ bc, fetchImpl = globalThis.fetch, auth, rawRequest }) {
  if (bc.authMode === 'ntlm') {
    return createNtlmTransport({
      credentials: {
        username: bc.username,
        password: bc.password,
        domain: bc.domain,
        workstation: bc.workstation,
      },
      timeoutMs: bc.timeoutMs,
      rawRequest,
    });
  }

  // The auth header is derived once, lazily, so a client can be constructed before
  // credentials exist (the probe inspects URLs without authenticating).
  let strategy = auth;
  const getAuth = () => (strategy ??= createAuthStrategy(bc));

  return {
    mode: 'basic',

    async send({ method = 'GET', url, headers = {}, body, timeoutMs = bc.timeoutMs }) {
      const response = await fetchImpl(url, {
        method,
        headers: {
          accept: 'application/json',
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...getAuth().headers(),
          ...headers,
        },
        ...(body !== undefined ? { body } : {}),
        // Hard ceiling per call: a hung BC request must not hold a connection
        // (and a user's registration) open indefinitely.
        signal: AbortSignal.timeout(timeoutMs),
      });

      return {
        status: response.status,
        headers: Object.fromEntries(response.headers.entries()),
        bodyText: await response.text(),
      };
    },

    describe: () => getAuth().describe(),
  };
}
