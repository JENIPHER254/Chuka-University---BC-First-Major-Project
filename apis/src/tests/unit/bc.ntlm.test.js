import test from 'node:test';
import assert from 'node:assert/strict';
import { createType1Message, parseType2Message } from '@node-ntlm/core';
import { createNtlmTransport, extractType2Token } from '../../integrations/business-central/bc.ntlm.js';

/**
 * A Type-2 message as recorded from the live BC260 instance: it challenges with
 * the `Negotiate` scheme and carries an NTLMSSP Type-2 token after a Type-1.
 * Captured, not invented — the shape is what makes the handshake work.
 */
const LIVE_TYPE2 =
  'Negotiate TlRMTVNTUAACAAAAHgAeADgAAAAFgoqitbNb96QWGPgAAAAAAAAAAJgAmABWAAAACgBhSgAAAA9EAEUAUwBLAFQATwBQAC0ANwBKAEMATgBTADEAVAACAB4ARABFAFMASwBUAE8AUAAtADcASgBDAE4AUwAxAFQAAQAeAEQARQBTAEsAVABPAFAALQA3AEoAQwBOAFMAMQBUAAQAHgBEAEUAUwBLAFQATwBQAC0ANwBKAEMATgBTADEAVAADAB4ARABFAFMASwBUAE8AUAAtADcASgBDAE4AUwAxAFQABwAIAJb0D++EZt0BAAAAAA==';

function sequencedRawRequest(responses) {
  const calls = [];
  return {
    calls,
    rawRequest: async (request) => {
      calls.push(request);
      const next = responses.shift();
      if (!next) throw new Error(`unexpected request: ${request.method} ${request.url}`);
      return next;
    },
  };
}

const credentials = { username: 'svc.api', password: 'secret-password', domain: 'CHUKA', workstation: 'APP01' };

test('completes the three-step handshake and returns the final response', async () => {
  const { rawRequest, calls } = sequencedRawRequest([
    { status: 401, headers: { 'www-authenticate': 'Negotiate' }, bodyText: '' },
    { status: 401, headers: { 'www-authenticate': LIVE_TYPE2 }, bodyText: '' },
    { status: 200, headers: { 'content-type': 'application/json' }, bodyText: '{"value":[]}' },
  ]);

  const transport = createNtlmTransport({ credentials, rawRequest, timeoutMs: 5000 });
  const response = await transport.send({ url: 'http://bc/BC260/ODataV4/x', method: 'GET' });

  assert.equal(response.status, 200);
  assert.equal(calls.length, 3);

  // Step 1: no credentials leaked into the first attempt.
  assert.equal(calls[0].headers.authorization, undefined);

  // Step 2: Type-1 carried under the Negotiate scheme, not NTLM.
  const step1Token = calls[1].headers.authorization;
  assert.match(step1Token, /^Negotiate /);
  assert.equal(Buffer.from(step1Token.split(' ')[1], 'base64').subarray(0, 8).toString(), 'NTLMSSP\u0000');

  // Step 3: Type-3, also under Negotiate.
  const step3Token = calls[2].headers.authorization;
  assert.match(step3Token, /^Negotiate /);
  assert.equal(
    Buffer.from(step3Token.split(' ')[1], 'base64').readInt32LE(8),
    3,
    'third message must be NTLMSSP type 3',
  );
});

test('reuses one keep-alive agent so the handshake stays on one connection', async () => {
  const { rawRequest, calls } = sequencedRawRequest([
    { status: 401, headers: { 'www-authenticate': 'Negotiate' }, bodyText: '' },
    { status: 401, headers: { 'www-authenticate': LIVE_TYPE2 }, bodyText: '' },
    { status: 200, headers: {}, bodyText: '' },
  ]);

  const transport = createNtlmTransport({ credentials, rawRequest });
  await transport.send({ url: 'http://bc/BC260/ODataV4/x', method: 'POST', body: '{}' });

  assert.equal(calls[0].agent, calls[1].agent);
  assert.equal(calls[1].agent, calls[2].agent);
  assert.equal(calls[0].body, '{}', 'the body is re-sent with each handshake attempt');
});

test('returns immediately when the connection is already authenticated', async () => {
  const { rawRequest, calls } = sequencedRawRequest([
    { status: 200, headers: {}, bodyText: '{"value":[{"code":"101"}]}' },
  ]);

  const transport = createNtlmTransport({ credentials, rawRequest });
  const response = await transport.send({ url: 'http://bc/BC260/api/x', method: 'GET' });

  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
});

test('fails clearly when the server does not offer an NTLM challenge', async () => {
  const { rawRequest } = sequencedRawRequest([
    { status: 401, headers: { 'www-authenticate': 'Negotiate' }, bodyText: '' },
    { status: 401, headers: { 'www-authenticate': 'Negotiate' }, bodyText: '' },
  ]);

  const transport = createNtlmTransport({ credentials, rawRequest });

  await assert.rejects(
    () => transport.send({ url: 'http://bc/BC260/api/x', method: 'GET' }),
    (error) => {
      assert.equal(error.status, 502);
      assert.equal(error.code, 'BC_AUTH_HANDSHAKE_FAILED');
      assert.match(error.details.challenge, /Negotiate/);
      return true;
    },
  );
});

test('propagates the final 401 so the caller sees a credential problem', async () => {
  const { rawRequest } = sequencedRawRequest([
    { status: 401, headers: { 'www-authenticate': 'Negotiate' }, bodyText: '' },
    { status: 401, headers: { 'www-authenticate': LIVE_TYPE2 }, bodyText: '' },
    { status: 401, headers: { 'www-authenticate': 'Negotiate' }, bodyText: '' },
  ]);

  const transport = createNtlmTransport({ credentials, rawRequest });
  const response = await transport.send({ url: 'http://bc/BC260/api/x', method: 'GET' });

  assert.equal(response.status, 401, 'bc.client turns this into 502 BC_AUTH_FAILED');
});

test('never reports the password in its description', () => {
  const transport = createNtlmTransport({ credentials, rawRequest: async () => ({}) });
  const description = transport.describe();

  assert.doesNotMatch(description, /secret-password/);
  assert.match(description, /CHUKA\\svc\.api/);
});

test('extracts a type-2 token from the header shapes a server may send', () => {
  assert.equal(extractType2Token('Negotiate abc123'), 'NTLM abc123');
  assert.equal(extractType2Token('NTLM abc123'), 'NTLM abc123');
  assert.equal(extractType2Token('Negotiate, NTLM abc123'), 'NTLM abc123');
  assert.equal(extractType2Token('Negotiate'), undefined);
  assert.equal(extractType2Token(undefined), undefined);
});

test('the captured live challenge parses as a real type-2 message', () => {
  const parsed = parseType2Message('NTLM TlRMTVNTUAACAAAAHgAeADgAAAAFgoqitbNb96QWGPgAAAAAAAAAAJgAmABWAAAACgBhSgAAAA9EAEUAUwBLAFQATwBQAC0ANwBKAEMATgBTADEAVAACAB4ARABFAFMASwBUAE8AUAAtADcASgBDAE4AUwAxAFQAAQAeAEQARQBTAEsAVABPAFAALQA3AEoAQwBOAFMAMQBUAAQAHgBEAEUAUwBLAFQATwBQAC0ANwBKAEMATgBTADEAVAADAB4ARABFAFMASwBUAE8AUAAtADcASgBDAE4AUwAxAFQABwAIAJb0D++EZt0BAAAAAA==');

  assert.equal(parsed.type, 2);
  assert.equal(parsed.serverChallenge.length, 8);
  assert.ok(parsed.targetInfo.length > 0, 'extended security (NTLMv2) target info present');
});

test('the type-1 helper the transport uses produces a valid NTLMSSP message', () => {
  const message = createType1Message({ domain: 'CHUKA', workstation: 'APP01', username: 'svc.api' });
  const buffer = Buffer.from(message.split(' ')[1], 'base64');

  assert.equal(buffer.subarray(0, 8).toString(), 'NTLMSSP\u0000');
  assert.equal(buffer.readInt32LE(8), 1);
});
