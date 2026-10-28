import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createBcClient } from '../../integrations/business-central/bc.client.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { authHeaderFor, TEST_JWT_SECRET } from '../fixtures/auth.fixtures.js';
import {
  createFakeFetch,
  createTestBcConfig,
  jsonResponse,
  odataCollection,
} from '../fixtures/bc.fixtures.js';

/**
 * The dashboard is where invented numbers do the most damage: a total that looks
 * plausible is never questioned. These tests therefore cover the counting rules,
 * the year filter, and the honesty flag that admits a capped read.
 */

const application = (applicationNo, status) => ({
  applicationNo,
  firstName: 'A',
  middleName: '',
  lastName: 'Otieno',
  academicYearCode: '2026',
  status,
});

const student = (no) => ({
  no,
  firstName: 'A',
  middleName: '',
  lastName: 'Otieno',
  programmeCode: '101',
  academicYearCode: '2026',
  customerNo: no,
  blocked: false,
});

const APPLICATIONS = [
  application('APP-1', 'Draft'),
  application('APP-2', 'Submitted'),
  application('APP-3', 'Submitted'),
  application('APP-4', 'HOD Approved'),
  application('APP-5', 'Approved'),
  application('APP-6', 'Approved'),
  application('APP-7', 'Rejected'),
  // A status this contract does not know must be counted as unclassified, not
  // silently folded into a bucket.
  application('APP-8', 'Pending'),
];

const STUDENTS = [student('ADM0001'), student('ADM0002')];

function handlerFor({ applicationsTruncated = false } = {}) {
  return (url) => {
    if (url.includes('/studentApplications')) {
      return applicationsTruncated
        ? jsonResponse(odataCollection(APPLICATIONS, 'http://localhost/next-page'))
        : jsonResponse(odataCollection(APPLICATIONS));
    }
    if (url.includes('/students')) return jsonResponse(odataCollection(STUDENTS));
    return jsonResponse(odataCollection([]));
  };
}

async function withApi(handler, fn, bcOverrides = {}) {
  const { fetchImpl, calls } = createFakeFetch(handler);
  const logger = createNullLogger();
  const bcClient = createBcClient({
    bc: createTestBcConfig(bcOverrides),
    logger,
    fetchImpl,
  });
  const app = createApp({
    config: parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET }),
    logger,
    bcClient,
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const get = async (path, role = 'ADMIN') => {
    calls.length = 0;
    const response = await fetch(`${baseUrl}${path}`, {
      headers: role === null ? {} : await authHeaderFor(role),
    });
    return { status: response.status, body: await response.json(), bcCalls: calls.slice() };
  };

  try {
    await fn({ get });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('summary counts each AL status bucket and never guesses', async () => {
  await withApi(handlerFor(), async ({ get }) => {
    const response = await get('/api/v1/dashboard/summary');

    assert.equal(response.status, 200, JSON.stringify(response.body));

    assert.deepEqual(response.body.data.applications, {
      total: 8,
      truncated: false,
      byStatus: { draft: 1, submitted: 2, hodApproved: 1, approved: 2, rejected: 1 },
      awaitingReview: 3, // submitted + hodApproved: the queue a HOD or Dean must act on
      unclassified: 1, // 'Pending' is not a status AL produces
    });

    assert.deepEqual(response.body.data.students, { total: 2, truncated: false });
    assert.equal(response.body.data.academicYearCode, null);
  });
});

test('a capped read is reported as a lower bound, not as the total', async () => {
  await withApi(handlerFor({ applicationsTruncated: true }), async ({ get }) => {
    const response = await get('/api/v1/dashboard/summary');

    assert.equal(response.status, 200);
    assert.equal(
      response.body.data.applications.truncated,
      true,
      'the page cap must be disclosed — otherwise the total silently under-reports',
    );
    assert.equal(response.body.data.students.truncated, false);
  }, { maxPages: 1 });
});

test('the year filter reaches Business Central for both entity sets', async () => {
  await withApi(handlerFor(), async ({ get }) => {
    const response = await get('/api/v1/dashboard/summary?academicYearCode=2026');

    assert.equal(response.status, 200);
    assert.equal(response.body.data.academicYearCode, '2026');

    const queries = response.bcCalls.map((call) => new URL(call.url).searchParams.get('$filter'));
    assert.deepEqual(queries, ["academicYearCode eq '2026'", "academicYearCode eq '2026'"]);
  });
});

test('the summary is staff-only and rejects unknown parameters', async () => {
  await withApi(handlerFor(), async ({ get }) => {
    const anonymous = await get('/api/v1/dashboard/summary', null);
    assert.equal(anonymous.status, 401);

    const studentRole = await get('/api/v1/dashboard/summary', 'STUDENT');
    assert.equal(studentRole.status, 403);
    assert.equal(studentRole.bcCalls.length, 0);

    const unknown = await get('/api/v1/dashboard/summary?bogus=1');
    assert.equal(unknown.status, 400);
    assert.equal(unknown.body.error.details[0].field, 'bogus');

    const tooLong = await get(`/api/v1/dashboard/summary?academicYearCode=${'X'.repeat(21)}`);
    assert.equal(tooLong.status, 400);
    assert.equal(tooLong.bcCalls.length, 0);
  });
});
