import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createBcClient } from '../../integrations/business-central/bc.client.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { authHeaderFor, TEST_JWT_SECRET } from '../fixtures/auth.fixtures.js';
import {
  bcErrorResponse,
  createFakeFetch,
  createTestBcConfig,
  jsonResponse,
  odataCollection,
} from '../fixtures/bc.fixtures.js';

// Wrapped so every request in this file carries a valid token; the role gates are
// exercised in auth.test.js and the write tests.
let apiFetch;

const bcProgramme = {
  '@odata.etag': 'W/"1"',
  code: '101',
  name: 'Bachelor of Science in Computer Science',
  qualificationLevel: 'Degree',
  noOfStages: 4,
  blocked: false,
  upfrontPaymentPct: 50,
};

/**
 * Boots the real app over the real BC client, with only `fetch` faked. This
 * exercises routing, validation, service, mapper, URL building and error
 * translation in one pass — everything except the network.
 */
async function withApi(handler, { bcConfig = createTestBcConfig() } = {}, fn) {
  const { fetchImpl, calls } = createFakeFetch(handler);
  const logger = createNullLogger();
  const bcClient = createBcClient({ bc: bcConfig, logger, fetchImpl });
  const app = createApp({ config: parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET }), logger, bcClient });

  const headers = await authHeaderFor('ADMIN');
  apiFetch = (url, init = {}) => fetch(url, { ...init, headers: { ...headers, ...(init.headers ?? {}) } });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  try {
    await fn({ baseUrl: `http://127.0.0.1:${port}`, calls });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const filterOf = (url) => new URL(url).searchParams.get('$filter');

/** Every endpoint takes its input as a JSON body. */
const postJson = (url, body = {}) =>
  apiFetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

test('POST /api/v1/programmes/list returns mapped programmes in the success envelope', async () => {
  await withApi(() => jsonResponse(odataCollection([bcProgramme])), {}, async ({ baseUrl, calls }) => {
    const response = await postJson(`${baseUrl}/api/v1/programmes/list`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.message, 'Programmes retrieved successfully');
    assert.deepEqual(body.data, [{
      code: '101',
      name: 'Bachelor of Science in Computer Science',
      qualificationLevel: 'Degree',
      noOfStages: 4,
      blocked: false,
      upfrontPaymentPct: 50,
    }]);
    assert.equal(body.meta.page.returned, 1);
    assert.equal(body.meta.page.hasMore, false);

    const url = new URL(calls[0].url);
    assert.match(url.pathname, /\/api\/chukauniversity\/admissions\/v1\.0\/companies\(.+\)\/programmes$/);
    assert.equal(url.searchParams.get('$orderby'), 'code', 'paging needs a stable order');
    assert.equal(url.searchParams.get('$top'), '50');
    assert.equal(url.searchParams.get('$skip'), null, 'skip=0 is not sent');
    assert.equal(filterOf(calls[0].url), null);
  });
});

test('translates body filters into a single OData $filter', async () => {
  await withApi(() => jsonResponse(odataCollection([])), {}, async ({ baseUrl, calls }) => {
    const response = await postJson(`${baseUrl}/api/v1/programmes/list`, {
      blocked: true,
      qualificationLevel: 'Degree',
      search: 'Nursing & Midwifery',
      top: 10,
      skip: 20,
    });

    assert.equal(response.status, 200);
    assert.equal(
      filterOf(calls[0].url),
      "blocked eq true and qualificationLevel eq 'Degree' and contains(name,'Nursing & Midwifery')",
    );
    assert.equal(new URL(calls[0].url).searchParams.get('$top'), '10');
    assert.equal(new URL(calls[0].url).searchParams.get('$skip'), '20');
  });
});

test('a quote in the search term is escaped, not injected into the filter', async () => {
  await withApi(() => jsonResponse(odataCollection([])), {}, async ({ baseUrl, calls }) => {
    await postJson(`${baseUrl}/api/v1/programmes/list`, { search: "O'Brien" });

    assert.equal(filterOf(calls[0].url), "contains(name,'O''Brien')");
  });
});

test('rejects an out-of-range top with field-level details', async () => {
  await withApi(() => jsonResponse(odataCollection([])), {}, async ({ baseUrl, calls }) => {
    const response = await postJson(`${baseUrl}/api/v1/programmes/list`, { top: 500 });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(body.error.details.map((issue) => issue.field), ['top']);
    assert.ok(body.error.requestId);
    assert.equal(calls.length, 0, 'invalid input must not reach Business Central');
  });
});

test('rejects an unknown body property instead of silently ignoring it', async () => {
  await withApi(() => jsonResponse(odataCollection([])), {}, async ({ baseUrl }) => {
    const response = await postJson(`${baseUrl}/api/v1/programmes/list`, { blockedx: true });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });
});

test('rejects a blocked flag that is not a boolean', async () => {
  await withApi(() => jsonResponse(odataCollection([])), {}, async ({ baseUrl }) => {
    const response = await postJson(`${baseUrl}/api/v1/programmes/list`, { blocked: 'yes' });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.details[0].field, 'blocked');
  });
});

test('POST /api/v1/programmes/get reads one record by key from the body', async () => {
  await withApi(() => jsonResponse(bcProgramme), {}, async ({ baseUrl, calls }) => {
    const response = await postJson(`${baseUrl}/api/v1/programmes/get`, { code: '101' });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.code, '101');
    assert.match(calls[0].url, /programmes\('101'\)$/);
    assert.equal(calls[0].options.method, 'GET');
  });
});

test('a missing programme is a 404, not a 500', async () => {
  await withApi(
    () => bcErrorResponse(404, { code: 'NotFound', message: 'Entity not found' }),
    {},
    async ({ baseUrl }) => {
      const response = await postJson(`${baseUrl}/api/v1/programmes/get`, { code: '999' });
      const body = await response.json();

      assert.equal(response.status, 404);
      assert.equal(body.error.code, 'NOT_FOUND');
    },
  );
});

test('a BC credential failure surfaces as 502 BC_AUTH_FAILED, not 401', async () => {
  await withApi(
    () => bcErrorResponse(401, { code: 'Unauthorized', message: 'Invalid access key' }),
    {},
    async ({ baseUrl }) => {
      const response = await postJson(`${baseUrl}/api/v1/programmes/list`);
      const body = await response.json();

      assert.equal(response.status, 502);
      assert.equal(body.error.code, 'BC_AUTH_FAILED');
      assert.doesNotMatch(body.error.message, /Invalid access key/);
    },
  );
});

test('unconfigured Business Central yields 503 BC_NOT_CONFIGURED without any BC call', async () => {
  await withApi(
    () => jsonResponse(odataCollection([])),
    { bcConfig: createTestBcConfig({ companyId: undefined, accessKey: undefined, configured: false }) },
    async ({ baseUrl, calls }) => {
      const response = await postJson(`${baseUrl}/api/v1/programmes/list`);
      const body = await response.json();

      assert.equal(response.status, 503);
      assert.equal(body.error.code, 'BC_NOT_CONFIGURED');
      assert.match(body.error.message, /Business Central is not configured/);
      assert.equal(body.error.details, undefined, 'details stay in the server log on a 5xx');
      assert.equal(calls.length, 0);
    },
  );
});

test('follows BC pagination across pages transparently', async () => {
  const pageTwoLink = 'http://localhost:7048/BC260/api/chukauniversity/admissions/v1.0/companies(x)/programmes?$skiptoken=p2';

  await withApi(
    (url) =>
      url.includes('$skiptoken=p2')
        ? jsonResponse(odataCollection([{ ...bcProgramme, code: '102' }]))
        : jsonResponse(odataCollection([bcProgramme], pageTwoLink)),
    {},
    async ({ baseUrl, calls }) => {
      const response = await postJson(`${baseUrl}/api/v1/programmes/list`);
      const body = await response.json();

      assert.equal(response.status, 200);
      assert.deepEqual(body.data.map((programme) => programme.code), ['101', '102']);
      assert.equal(body.meta.page.bcPages, 2);
      assert.equal(calls.length, 2);
    },
  );
});
