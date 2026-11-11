import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createBcClient } from '../../integrations/business-central/bc.client.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { ROLES } from '../../shared/constants/roles.js';
import {
  createFakeFetch,
  createTestBcConfig,
  emptyResponse,
  jsonResponse,
} from '../fixtures/bc.fixtures.js';
import { authHeaderFor, TEST_JWT_SECRET } from '../fixtures/auth.fixtures.js';

const BC_RECORDS = {
  programmes: {
    code: '101',
    name: 'Updated programme',
    qualificationLevel: 'Degree',
    noOfStages: 4,
    blocked: false,
    upfrontPaymentPct: 50,
  },
  academicYears: {
    code: '2026',
    description: 'Updated year',
    startDate: '2026-01-05',
    endDate: '2026-12-18',
  },
  semesters: {
    code: '2026S1',
    description: 'Updated semester',
    academicYearCode: '2026',
    startDate: '2026-01-05',
    endDate: '2026-04-24',
  },
  units: {
    code: 'COM101',
    name: 'Introduction to Computing',
    creditHours: 3,
    blocked: false,
  },
};

async function withApi(fn) {
  const { fetchImpl, calls } = createFakeFetch((url, options = {}) => {
    const match = url.match(/\/(programmes|academicYears|semesters|units)(?:\('.*'\))?(?:\?.*)?$/);
    if (!match) return new Response(JSON.stringify({ error: 'Unexpected BC request' }), { status: 404 });

    if (options.method === 'PATCH' || options.method === 'DELETE') return emptyResponse();
    return jsonResponse(BC_RECORDS[match[1]]);
  });
  const logger = createNullLogger();
  const bcClient = createBcClient({ bc: createTestBcConfig(), logger, fetchImpl });
  const app = createApp({
    config: parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET }),
    logger,
    bcClient,
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const headers = {
    ...(await authHeaderFor(ROLES.REGISTRAR)),
    'content-type': 'application/json',
  };

  try {
    await fn({
      baseUrl,
      calls,
      request: (path, method, body) => fetch(`${baseUrl}${path}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('Registrar can update academic master data with BC read-back and delete confirmation response', async () => {
  const cases = [
    { path: '/api/v1/programmes/101', entitySet: 'programmes', body: { name: 'Updated programme' }, key: '101' },
    { path: '/api/v1/academic-years/2026', entitySet: 'academicYears', body: { description: 'Updated year' }, key: '2026' },
    { path: '/api/v1/semesters/2026S1', entitySet: 'semesters', body: { description: 'Updated semester' }, key: '2026S1' },
    { path: '/api/v1/units/COM101', entitySet: 'units', body: { creditHours: 3 }, key: 'COM101' },
  ];

  await withApi(async ({ calls, request }) => {
    for (const { path, entitySet, body, key } of cases) {
      const update = await request(path, 'PATCH', body);
      const updateBody = await update.json();
      assert.equal(update.status, 200);
      assert.equal(updateBody.success, true);
      assert.deepEqual(updateBody.data, BC_RECORDS[entitySet]);

      const [patchCall, readBackCall] = calls.splice(0, 2);
      assert.equal(patchCall.options.method, 'PATCH');
      assert.equal(patchCall.options.headers['if-match'], '*');
      assert.deepEqual(JSON.parse(patchCall.options.body), body);
      assert.match(patchCall.url, new RegExp(`${entitySet}\\('${key}'\\)$`));
      assert.equal(readBackCall.options.method ?? 'GET', 'GET');

      const deletion = await request(path, 'DELETE');
      const deletionBody = await deletion.json();
      assert.equal(deletion.status, 200);
      assert.equal(deletionBody.success, true);
      assert.equal(calls[0].options.method, 'DELETE');
      assert.equal(calls[0].options.headers['if-match'], '*');
      calls.length = 0;
    }
  });
});

test('academic update rejects empty patches and attempts to change record keys', async () => {
  await withApi(async ({ calls, request }) => {
    const emptyPatch = await request('/api/v1/programmes/101', 'PATCH', {});
    assert.equal(emptyPatch.status, 400);
    assert.equal(calls.length, 0);

    const keyChange = await request('/api/v1/programmes/101', 'PATCH', { code: '102' });
    assert.equal(keyChange.status, 400);
    assert.equal(calls.length, 0);
  });
});
