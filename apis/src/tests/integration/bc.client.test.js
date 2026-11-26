import test from 'node:test';
import assert from 'node:assert/strict';
import { createBcClient } from '../../integrations/business-central/bc.client.js';
import { createLogger, createNullLogger } from '../../shared/utils/logger.js';
import {
  actionValueResponse,
  bcErrorResponse,
  createFakeFetch,
  createTestBcConfig,
  emptyResponse,
  jsonResponse,
  odataCollection,
  TEST_ACCESS_KEY,
  TEST_COMPANY_ID,
} from '../fixtures/bc.fixtures.js';

const COMPANY_ROOT = `http://localhost:7048/BC260/api/chukauniversity/admissions/v1.0/companies(${TEST_COMPANY_ID})`;

function makeClient(handler, { overrides, logger = createNullLogger() } = {}) {
  const { fetchImpl, calls } = createFakeFetch(handler);
  const client = createBcClient({
    bc: createTestBcConfig(overrides),
    logger,
    fetchImpl,
  });
  return { client, calls };
}

test('reads a collection and follows @odata.nextLink across pages', async () => {
  const { client, calls } = makeClient((url) =>
    url.includes('$skiptoken=page2')
      ? jsonResponse(odataCollection([{ no: 'S0003' }]))
      : jsonResponse(odataCollection([{ no: 'S0001' }, { no: 'S0002' }], `${COMPANY_ROOT}/students?$skiptoken=page2`)),
  );

  const result = await client.getAll('students');

  assert.equal(result.items.length, 3);
  assert.equal(result.pages, 2);
  assert.equal(result.truncated, false);
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /^http:\/\/localhost:7048\/BC260\/api\/chukauniversity\/admissions\/v1\.0\/companies/);
});

test('stops at maxPages and reports a truncated result instead of looping', async () => {
  const { client, calls } = makeClient(() =>
    jsonResponse(odataCollection([{ no: 'S0001' }], `${COMPANY_ROOT}/students?$skiptoken=more`)),
  );

  const result = await client.getAll('students', { maxPages: 1 });

  assert.equal(result.truncated, true);
  assert.equal(result.items.length, 1);
  assert.equal(calls.length, 1);
});

test('reads one record by key and forwards OData query options', async () => {
  const { client, calls } = makeClient(() =>
    jsonResponse({ applicationNo: 'APP-0001', status: 'Submitted' }),
  );

  const record = await client.getOne('studentApplications', 'APP-0001', {
    query: { $select: 'applicationNo,status' },
  });

  assert.equal(record.applicationNo, 'APP-0001');
  assert.equal(
    calls[0].url,
    `${COMPANY_ROOT}/studentApplications('APP-0001')?%24select=applicationNo%2Cstatus`,
  );
});

test('only academic master-data sets can be updated or deleted', async () => {
  const { client, calls } = makeClient(() => emptyResponse());

  await assert.rejects(
    () => client.update('studentCharges', 'TUITION01', { amount: 1 }),
    /not editable academic master data/,
  );
  await assert.rejects(
    () => client.deleteOne('studentCharges', 'TUITION01'),
    /not editable academic master data/,
  );
  assert.equal(calls.length, 0, 'disallowed entity sets must not reach Business Central');
});

test('attaches the basic authorization header to every request', async () => {
  const { client, calls } = makeClient(() => jsonResponse(odataCollection([])));

  await client.getAll('units');

  assert.equal(
    calls[0].options.headers.authorization,
    `Basic ${Buffer.from(`svc.api@chuka.ac.ke:${TEST_ACCESS_KEY}`).toString('base64')}`,
  );
  assert.equal(calls[0].options.headers.accept, 'application/json');
  assert.equal(calls[0].options.body, undefined, 'GET must not send a body');
});

test('calls an ODataV4 action and returns the value the procedure produces', async () => {
  const { client, calls } = makeClient(() => jsonResponse(actionValueResponse('REG0001')));

  const result = await client.postAction('CreateSemesterRegistration', {
    studentNo: 'S0001',
    semesterCode: '2026S1',
  });

  assert.equal(result.value, 'REG0001');
  assert.equal(calls[0].options.method, 'POST');
  assert.match(calls[0].url, /ODataV4\/admissionActions_CreateSemesterRegistration\?company=Chuka%20University$/);
  assert.deepEqual(JSON.parse(calls[0].options.body), { studentNo: 'S0001', semesterCode: '2026S1' });
});

test('calls an action through SOAP when SOAP is configured', async () => {
  const soapResponse =
    '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>' +
    '<CreateSemesterRegistration_Result xmlns="urn:microsoft-dynamics-schemas/codeunit/admissionActions">' +
    '<return_value>REG0001</return_value>' +
    '</CreateSemesterRegistration_Result></soap:Body></soap:Envelope>';
  const { client, calls } = makeClient(
    () => new Response(soapResponse, { status: 200, headers: { 'content-type': 'text/xml' } }),
    { overrides: { actionProtocol: 'soap' } },
  );

  const result = await client.postAction('CreateSemesterRegistration', {
    studentNo: 'S0001',
    semesterCode: '2026S1',
  });

  assert.equal(result.value, 'REG0001');
  assert.equal(calls[0].url, 'http://localhost:7047/BC260/WS/Chuka%20University/Codeunit/admissionActions');
  assert.equal(calls[0].options.headers['content-type'], 'text/xml; charset=utf-8');
  assert.equal(
    calls[0].options.headers.SOAPAction,
    '"urn:microsoft-dynamics-schemas/codeunit/admissionActions:CreateSemesterRegistration"',
  );
  assert.match(calls[0].options.body, /<studentNo[^>]*>S0001<\/studentNo>/);
});

test('handles void actions that answer 204 with no body', async () => {
  const { client } = makeClient(() => emptyResponse());

  const result = await client.postAction('SubmitApplication', { applicationNo: 'APP-0001' });

  assert.equal(result.status, 204);
  assert.equal(result.value, undefined);
});

test('passes AL business-rule failures through as 400 with the original message', async () => {
  const { client } = makeClient(() =>
    bcErrorResponse(400, {
      message: 'Student S0001: payment threshold not met (0% paid, 50% required).',
    }),
  );

  await assert.rejects(
    () => client.postAction('RegisterUnit', { registrationNo: 'REG1', unitCode: 'U1', stage: 1 }),
    (error) => {
      assert.equal(error.status, 400);
      assert.equal(error.code, 'VALIDATION_ERROR');
      assert.match(error.message, /payment threshold not met/);
      return true;
    },
  );
});

test('converts a BC 401 into a 502 so callers are not told to log in', async () => {
  const { client } = makeClient(() => bcErrorResponse(401, { message: 'Authentication failed' }));

  await assert.rejects(
    () => client.getAll('students'),
    (error) => {
      assert.equal(error.status, 502);
      assert.equal(error.code, 'BC_AUTH_FAILED');
      assert.doesNotMatch(error.message, /Authentication failed/);
      return true;
    },
  );
});

test('maps a timed-out request to 504', async () => {
  const { client } = makeClient(() => {
    throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
  });

  await assert.rejects(
    () => client.getAll('students', { timeoutMs: 1234 }),
    (error) => {
      assert.equal(error.status, 504);
      assert.equal(error.code, 'BC_TIMEOUT');
      assert.match(error.message, /1234 ms/);
      return true;
    },
  );
});

test('maps an unreachable server to 503', async () => {
  const { client } = makeClient(() => {
    throw new TypeError('fetch failed');
  });

  await assert.rejects(
    () => client.getAll('students'),
    (error) => {
      assert.equal(error.status, 503);
      assert.equal(error.code, 'BC_UNREACHABLE');
      return true;
    },
  );
});

test('rejects a 2xx response that is not JSON', async () => {
  const { client } = makeClient(() => new Response('<html>proxy error</html>', { status: 200 }));

  await assert.rejects(
    () => client.getAll('students'),
    (error) => {
      assert.equal(error.status, 502);
      assert.equal(error.code, 'BC_INVALID_RESPONSE');
      return true;
    },
  );
});

test('rejects a response whose shape is not an OData collection', async () => {
  const { client } = makeClient(() => jsonResponse({ '@odata.context': 'x' }));

  await assert.rejects(
    () => client.getAll('students'),
    (error) => {
      assert.equal(error.status, 502);
      assert.equal(error.code, 'BC_INVALID_RESPONSE');
      return true;
    },
  );
});

test('refuses to call Business Central when credentials are missing', async () => {
  const { client, calls } = makeClient(() => jsonResponse(odataCollection([])), {
    overrides: { companyId: undefined, accessKey: undefined, configured: false },
  });

  await assert.rejects(
    () => client.getAll('students'),
    (error) => {
      assert.equal(error.status, 503);
      assert.equal(error.code, 'BC_NOT_CONFIGURED');
      assert.deepEqual(error.details.missing, ['BC_COMPANY_ID', 'BC_ACCESS_KEY']);
      return true;
    },
  );
  assert.equal(calls.length, 0, 'no HTTP call should be attempted');
});

test('never writes credentials or query data into the log', async () => {
  const lines = [];
  const logger = createLogger({ level: 'debug', write: (line) => lines.push(line) });
  const { client } = makeClient(
    () => bcErrorResponse(500, { message: 'Internal error on BC260' }),
    { logger },
  );

  await assert.rejects(() =>
    client.getAll('students', { query: { $filter: "nationalIdNo eq '12345678'" } }),
  );

  const output = lines.join('');
  assert.ok(output.length > 0, 'expected log output');
  assert.doesNotMatch(output, new RegExp(TEST_ACCESS_KEY));
  assert.doesNotMatch(output, /authorization/i);
  assert.doesNotMatch(output, /12345678/);
  assert.match(output, /business central rejected the request/);
});
