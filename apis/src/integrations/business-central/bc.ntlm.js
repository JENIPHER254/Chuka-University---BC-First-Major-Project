import http from 'node:http';
import https from 'node:https';
import { createType1Message, createType3Message, parseType2Message } from '@node-ntlm/core';
import { BadGatewayError } from '../../shared/errors/app-error.js';

/**
 * NTLM transport for Business Central on-prem with Windows authentication.
 *
 * Why this is hand-written instead of a library:
 *
 * The BC260 instance challenges with `WWW-Authenticate: Negotiate` and — verified
 * experimentally — rejects the plain `NTLM` scheme outright (it re-challenges
 * instead of returning a Type-2 message). It DOES complete an NTLM handshake when
 * the NTLMSSP token is sent under the `Negotiate` scheme:
 *
 *   GET   (no auth)                              → 401 Negotiate
 *   GET   Authorization: NTLM <type1>            → 401 Negotiate        (ignored)
 *   GET   Authorization: Negotiate <type1>       → 401 Negotiate <type2>  ✔
 *   GET   Authorization: Negotiate <type3>       → 200 / 401 (credentials)
 *
 * Off-the-shelf Node NTLM clients hard-code the `NTLM` scheme, so they fail with
 * "www-authenticate not found on response of second request". Carrying the token
 * under `Negotiate` is the difference, and it is the only reason this module
 * exists. `@node-ntlm/core` provides the NTLMSSP message construction (it bundles
 * its own MD4, since Node's OpenSSL 3 no longer provides one).
 *
 * NTLM is connection-oriented: the handshake and the authenticated request must
 * travel on the same TCP connection. Hence a keep-alive agent with a single socket.
 */

const DEFAULT_TIMEOUT_MS = 15_000;

/** NTLMSSP messages are built as "NTLM <base64>"; this server wants "Negotiate <base64>". */
const asNegotiate = (message) => message.replace(/^NTLM /, 'Negotiate ');
const asNtlm = (challenge) => challenge.replace(/^Negotiate /, 'NTLM ');

/**
 * Find the Type-2 token in a WWW-Authenticate header.
 * Handles `Negotiate <token>`, `NTLM <token>`, and comma-separated scheme lists.
 */
export function extractType2Token(header) {
  if (typeof header !== 'string') return undefined;

  for (const part of header.split(',')) {
    const match = part.trim().match(/^(?:Negotiate|NTLM)\s+(\S+)$/i);
    if (match) return `NTLM ${match[1]}`;
  }
  return undefined;
}

/** Default raw request: one HTTP round trip over the shared agent. */
function createRawRequest() {
  return function rawRequest({ url, method, headers, body, agent, timeoutMs }) {
    return new Promise((resolve, reject) => {
      const target = new URL(url);
      const lib = target.protocol === 'https:' ? https : http;

      const request = lib.request(
        {
          protocol: target.protocol,
          hostname: target.hostname,
          port: target.port,
          path: `${target.pathname}${target.search}`,
          method,
          headers,
          agent,
        },
        (response) => {
          const chunks = [];
          response.on('data', (chunk) => chunks.push(chunk));
          response.on('end', () =>
            resolve({
              status: response.statusCode,
              headers: response.headers,
              bodyText: Buffer.concat(chunks).toString('utf8'),
            }),
          );
        },
      );

      request.setTimeout(timeoutMs, () => {
        // Named so bc.errors maps it to BC_TIMEOUT (504) rather than "unreachable".
        request.destroy(Object.assign(new Error('NTLM request timed out'), { name: 'TimeoutError' }));
      });

      request.on('error', reject);
      if (body !== undefined) request.write(body);
      request.end();
    });
  };
}

/**
 * @param {object} options
 * @param {{ username: string, password: string, domain?: string, workstation?: string }} options.credentials
 * @param {number} [options.timeoutMs]
 * @param {(args: object) => Promise<{status: number, headers: object, bodyText: string}>} [options.rawRequest]
 *   Injectable so the handshake can be tested without a domain controller.
 */
export function createNtlmTransport({ credentials, timeoutMs = DEFAULT_TIMEOUT_MS, rawRequest }) {
  const { username, password, domain = '', workstation = '' } = credentials;
  const send = rawRequest ?? createRawRequest();
  const agents = new Map();

  /** One socket per protocol, kept alive: NTLM authentication is per connection. */
  function agentFor(url) {
    const protocol = new URL(url).protocol;
    if (!agents.has(protocol)) {
      const Agent = protocol === 'https:' ? https.Agent : http.Agent;
      agents.set(protocol, new Agent({ keepAlive: true, maxSockets: 1, maxFreeSockets: 1 }));
    }
    return agents.get(protocol);
  }

  function handshakeFailed(challenge) {
    return new BadGatewayError(
      'Business Central did not offer an NTLM challenge. Check that Windows authentication is enabled for the service tier.',
      'BC_AUTH_HANDSHAKE_FAILED',
      { challenge: challenge ?? '(no WWW-Authenticate header)' },
    );
  }

  return {
    mode: 'ntlm',

    /**
     * Send one request, performing the NTLM handshake when the server asks for it.
     *
     * The request (including its body) may be sent up to three times: HTTP 401
     * responses are produced before the request is processed, so an unauthenticated
     * attempt can never execute an AL action twice.
     *
     * @returns {Promise<{ status: number, headers: object, bodyText: string }>}
     */
    async send({ method = 'GET', url, headers = {}, body, timeoutMs: perRequestTimeout }) {
      const effectiveTimeout = perRequestTimeout ?? timeoutMs;
      const agent = agentFor(url);
      const baseHeaders = { ...headers };

      const attempt = (authorization) =>
        send({
          url,
          method,
          headers: authorization ? { ...baseHeaders, authorization } : baseHeaders,
          body,
          agent,
          timeoutMs: effectiveTimeout,
        });

      const first = await attempt();
      if (first.status !== 401) return first;

      // Step 2: Type-1 (negotiate) message, carried under the Negotiate scheme.
      const type1 = asNegotiate(createType1Message({ domain, workstation, username }));
      const challenged = await attempt(type1);

      const challenge = challenged.headers?.['www-authenticate'];
      const type2 = extractType2Token(challenge);
      if (!type2) throw handshakeFailed(challenge);

      // Step 3: Type-3 message proving the credentials, same connection.
      const type3 = asNegotiate(
        createType3Message(parseType2Message(type2), { username, password, domain, workstation }),
      );

      return attempt(type3);
    },

    /** Safe description for logs — never the password. */
    describe() {
      return `ntlm (user "${domain ? `${domain}\\` : ''}${username}", password hidden)`;
    },
  };
}
