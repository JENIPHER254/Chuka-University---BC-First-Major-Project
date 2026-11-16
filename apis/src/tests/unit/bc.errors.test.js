import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBcMessage,
  mapBcError,
  mapBcTransportError,
  notConfiguredError,
} from '../../integrations/business-central/bc.errors.js';

const base = { method: 'GET', url: 'http://bc/api/students', resourceType: 'api' };

test('passes AL business-rule messages through as 400 validation errors', () => {
  const error = mapBcError({
    ...base,
    status: 400,
    body: {
      error: {
        code: 'BadRequest',
        message: 'Student S00012: payment threshold not met (40% paid, 50% required).',
      },
    },
  });

  assert.equal(error.status, 400);
  assert.equal(error.code, 'VALIDATION_ERROR');
  assert.match(error.message, /payment threshold not met \(40% paid, 50% required\)/);
});

test('reports an unconfigured University Setup as a 503, not as the caller\'s invalid input', () => {
  const error = mapBcError({
    ...base,
    status: 400,
    body: {
      error: {
        code: 'BadRequest',
        message:
          'University Setup is incomplete: Application No. Series. An administrator must fill in these fields on the University Setup page before this can continue.',
      },
    },
  });

  assert.equal(error.status, 503);
  assert.equal(error.code, 'BC_SETUP_INCOMPLETE');
  assert.match(error.message, /not fully configured/);
  assert.match(error.details.missing, /^Application No\. Series\./);
});

test('maps BC 401/403 to a server-side 502 instead of telling the user to log in', () => {
  for (const status of [401, 403]) {
    const error = mapBcError({ ...base, status, body: { error: { message: 'Unauthorized' } } });

    assert.equal(error.status, 502);
    assert.equal(error.code, 'BC_AUTH_FAILED');
    assert.doesNotMatch(error.message, /Unauthorized/);
    // The safe message is returned; the raw BC text is kept for the log only.
    assert.equal(error.details.bcMessage, 'Unauthorized');
  }
});

test('treats a missing API record as 404 but a missing action as a 502 misconfiguration', () => {
  const missingRecord = mapBcError({ ...base, status: 404, body: {} });
  assert.equal(missingRecord.status, 404);
  assert.equal(missingRecord.code, 'NOT_FOUND');

  const missingOperation = mapBcError({ ...base, status: 404, resourceType: 'action', body: {} });
  assert.equal(missingOperation.status, 502);
  assert.equal(missingOperation.code, 'BC_OPERATION_NOT_FOUND');
  assert.match(missingOperation.details.hint, /codeunit 50122/);
});

test('keeps the AL message when an action 404 means the record does not exist', () => {
  // `CreateSemesterRegistration` for an unknown student answers 404 with a label
  // message; that is a business answer, not a misconfigured web service.
  const error = mapBcError({
    ...base,
    status: 404,
    resourceType: 'action',
    body: {
      error: {
        code: 'Internal_CompanyNotFound',
        message: "The Student does not exist. Identification fields and values: No.='PROBE'",
      },
    },
  });

  assert.equal(error.status, 404);
  assert.equal(error.code, 'NOT_FOUND');
  assert.match(error.message, /Student does not exist/);
});

test('maps conflicts and stale ETags to 409', () => {
  for (const status of [409, 412, 428]) {
    const error = mapBcError({ ...base, status, body: {} });
    assert.equal(error.status, 409);
    assert.equal(error.code, 'CONFLICT');
  }
});

test('maps rate limiting and upstream failures to 503, never leaking BC internals', () => {
  const rateLimited = mapBcError({ ...base, status: 429, body: {} });
  assert.equal(rateLimited.status, 503);
  assert.equal(rateLimited.code, 'BC_RATE_LIMITED');

  const upstream = mapBcError({
    ...base,
    status: 500,
    body: { error: { message: 'Internal table 50150 not found on server BC260\\PROD' } },
  });
  assert.equal(upstream.status, 503);
  assert.equal(upstream.code, 'BC_UPSTREAM_ERROR');
  assert.doesNotMatch(upstream.message, /BC260|50150/);
  // Kept for the server log; the error handler never returns details on a 5xx.
  assert.match(upstream.details.bcMessage, /BC260/, 'raw BC text must remain available for logging');
});

test('maps an unexpected 4xx to 502', () => {
  const error = mapBcError({ ...base, status: 405, body: {} });

  assert.equal(error.status, 502);
  assert.equal(error.code, 'BC_REQUEST_REJECTED');
});

test('maps transport failures to timeout and unreachable errors', () => {
  const timeout = mapBcTransportError(
    Object.assign(new Error('timed out'), { name: 'TimeoutError' }),
    { method: 'GET', url: 'http://bc/api/students', timeoutMs: 5000 },
  );
  assert.equal(timeout.status, 504);
  assert.equal(timeout.code, 'BC_TIMEOUT');
  assert.match(timeout.message, /5000 ms/);

  const unreachable = mapBcTransportError(new TypeError('fetch failed'), {
    method: 'GET',
    url: 'http://bc/api/students',
    timeoutMs: 5000,
  });
  assert.equal(unreachable.status, 503);
  assert.equal(unreachable.code, 'BC_UNREACHABLE');
});

test('reports which settings are missing when BC is not configured', () => {
  const error = notConfiguredError(['BC_COMPANY_ID', 'BC_ACCESS_KEY']);

  assert.equal(error.status, 503);
  assert.equal(error.code, 'BC_NOT_CONFIGURED');
  assert.deepEqual(error.details.missing, ['BC_COMPANY_ID', 'BC_ACCESS_KEY']);
});

test('extracts messages from the shapes BC actually returns', () => {
  assert.equal(extractBcMessage({ error: { message: 'nested' } }), 'nested');
  assert.equal(extractBcMessage({ error: 'string error' }), 'string error');
  assert.equal(extractBcMessage({ message: 'flat' }), 'flat');
  assert.equal(extractBcMessage('  plain text  '), 'plain text');
  assert.equal(extractBcMessage(undefined), undefined);
  assert.equal(extractBcMessage(''), undefined);
  assert.equal(extractBcMessage({}), undefined);
});
