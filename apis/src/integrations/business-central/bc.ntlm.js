
import http from 'node:http';
import https from 'node:https';
import {
  createType1Message,
  createType3Message,
  parseType2Message,
} from '@node-ntlm/core';
import { BadGatewayError } from '../../shared/errors/app-error.js';

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * The BC260 server has been observed accepting NTLMSSP tokens
 * carried under the Negotiate authorization scheme.
 */
const asNegotiate = (message) =>
  message.replace(/^NTLM /i, 'Negotiate ');

/**
 * Extract an NTLM Type-2 challenge from WWW-Authenticate.
 * Supports Negotiate and NTLM schemes.
 */
export function extractType2Token(header) {
  if (typeof header !== 'string') return undefined;

  for (const part of header.split(',')) {
    const match = part
      .trim()
      .match(/^(?:Negotiate|NTLM)\s+(\S+)$/i);

    if (match) {
      return `NTLM ${match[1]}`;
    }
  }

  return undefined;
}

/**
 * Send one HTTP request and collect its response.
 */
function createRawRequest() {
  return function rawRequest({
    url,
    method,
    headers,
    body,
    agent,
    timeoutMs,
  }) {
    return new Promise((resolve, reject) => {
      const target = new URL(url);
      const client = target.protocol === 'https:' ? https : http;

      const request = client.request(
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

          response.on('end', () => {
            resolve({
              status: response.statusCode,
              headers: response.headers,
              bodyText: Buffer.concat(chunks).toString('utf8'),
            });
            const socket = response.socket;

            console.info('[BC NTLM socket]', {
              status: response.statusCode,
              localPort: socket?.localPort ?? '(unavailable)',
              remotePort: socket?.remotePort ?? '(unavailable)',
              connection: response.headers.connection ?? '(not specified)',
            });
          });

          response.on('error', reject);
        },
      );

      request.setTimeout(timeoutMs, () => {
        request.destroy(
          Object.assign(
            new Error('Business Central request timed out'),
            { name: 'TimeoutError' },
          ),
        );
      });

      request.on('error', reject);

      if (body !== undefined) {
        request.write(body);
      }

      request.end();
    });
  };
}

export function createNtlmTransport({
  credentials,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  rawRequest,
}) {
  const {
    username,
    password,
    domain = '',
    workstation = '',
  } = credentials;

  const sendRequest = rawRequest ?? createRawRequest();
  const agents = new Map();

  /**
   * Use a keep-alive agent with one concurrent socket per protocol.
   * This encourages connection reuse but does not guarantee that the
   * server keeps the connection open throughout the handshake.
   */
  function agentFor(url) {
    const protocol = new URL(url).protocol;

    if (!agents.has(protocol)) {
      const Agent = protocol === 'https:' ? https.Agent : http.Agent;

      agents.set(
        protocol,
        new Agent({
          keepAlive: true,
          maxSockets: 1,
          maxFreeSockets: 1,
        }),
      );
    }

    return agents.get(protocol);
  }

  function handshakeFailed(challenge) {
    return new BadGatewayError(
      'Business Central did not provide a usable NTLM challenge. Check the Windows authentication configuration.',
      'BC_AUTH_HANDSHAKE_FAILED',
      {
        // Both the raw header and the scheme: the scheme is what an operator acts on,
        // the full header is what the test/log needs to diagnose an unexpected value.
        challenge: typeof challenge === 'string' ? challenge : '(missing WWW-Authenticate header)',
        challengeScheme:
          typeof challenge === 'string'
            ? challenge.split(/\s+/)[0]
            : '(missing WWW-Authenticate header)',
      },
    );
  }

  return {
    mode: 'ntlm',

    async send({
      method = 'GET',
      url,
      headers = {},
      body,
      timeoutMs: perRequestTimeout,
    }) {
      const effectiveTimeout = perRequestTimeout ?? timeoutMs;
      const agent = agentFor(url);
      const baseHeaders = { ...headers };

      const attempt = (authorization) =>
        sendRequest({
          url,
          method,
          headers: authorization
            ? { ...baseHeaders, authorization }
            : baseHeaders,
          body,
          agent,
          timeoutMs: effectiveTimeout,
        });

      // Request 1: discover the server's authentication challenge.
      const first = await attempt();

      console.info('[BC NTLM] Initial response:', first.status);

      if (first.status !== 401) {
        return first;
      }

      // Request 2: send the Type-1 negotiate message.
      const type1 = asNegotiate(
        createType1Message({
          domain,
          workstation,
          username,
        }),
      );

      const challenged = await attempt(type1);

      const challengeHeader =
        challenged.headers?.['www-authenticate'];

      console.info('[BC NTLM] Type-1 response:', challenged.status);
      console.info(
        '[BC NTLM] Challenge scheme:',
        typeof challengeHeader === 'string'
          ? challengeHeader.split(/\s+/)[0]
          : '(missing)',
      );

      const type2 = extractType2Token(challengeHeader);

      if (!type2) {
        throw handshakeFailed(challengeHeader);
      }

      // Request 3: respond to the server challenge with Type-3.
      const type3 = asNegotiate(
        createType3Message(parseType2Message(type2), {
          username,
          password,
          domain,
          workstation,
        }),
      );

      const finalResponse = await attempt(type3);

      console.info(
        '[BC NTLM] Type-3 response:',
        finalResponse.status,
      );

      return finalResponse;
    },

    /**
     * Safe diagnostic description. Never includes the password.
     */
    describe() {
      const identity = domain
        ? `${domain}\\${username}`
        : username;

      return `ntlm (user "${identity}", password hidden)`;
    },

    /**
     * Close keep-alive sockets when the transport is no longer needed.
     */
    close() {
      for (const agent of agents.values()) {
        agent.destroy();
      }

      agents.clear();
    },
  };
}
