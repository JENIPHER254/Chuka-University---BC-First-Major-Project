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

let apiFetch;

/** Every endpoint takes its input as a JSON body. */
const postJson = (url, body = {}) =>
  apiFetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

/**
 * One boot per test: the real app, the real client, only `fetch` faked. This
 * exercises router → validation → service → mapper → URL building in one pass for
 * every read module added in Phase 5.
 */
async function withApi(handler, fn) {
  const { fetchImpl, calls } = createFakeFetch(handler);
  const logger = createNullLogger();
  const bcClient = createBcClient({ bc: createTestBcConfig(), logger, fetchImpl });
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

const queryOf = (url) => new URL(url).searchParams;

const RECORDS = {
  academicYears: [
    { code: '2026', description: 'Academic Year 2026', startDate: '2026-01-05', endDate: '2026-12-18' },
  ],
  semesters: [
    { code: '2026S1', description: 'Semester 1', academicYearCode: '2026', startDate: '2026-01-05', endDate: '2026-04-24' },
  ],
  // 1.5 exercises AL's Decimal credit hours: the contract must not truncate it.
  units: [{ code: 'COM101', name: 'Introduction to Computing', creditHours: 1.5, blocked: false }],
  studentApplications: [
    {
      applicationNo: 'APP-0001',
      firstName: 'Achieng',
      middleName: '',
      lastName: 'Otieno',
      dateOfBirth: '2004-03-11',
      gender: 'Female',
      nationalIdNo: '32165498',
      passportNo: '',
      email: 'achieng@example.com',
      phoneNo: '0712000000',
      programmeCode: '101',
      academicYearCode: '2026',
      applicationDate: '2026-01-10',
      applicationFeeStatus: 'Paid',
      status: 'HOD Approved',
      hodApprovedBy: 'HOD, Science',
      hodApprovalDate: '2026-01-12',
      hodComments: 'Strong academic record.',
      deanApprovedBy: '',
      deanApprovalDate: null,
      deanComments: '',
      rejectedBy: '',
      rejectionDate: null,
      rejectionReason: '',
    },
  ],
  students: [
    {
      no: 'ADM0001',
      firstName: 'Achieng',
      middleName: '',
      lastName: 'Otieno',
      dateOfBirth: '2004-03-11',
      gender: 'Female',
      nationalIdNo: '32165498',
      email: 'achieng@example.com',
      phoneNo: '0712000000',
      programmeCode: '101',
      academicYearCode: '2026',
      customerNo: 'ADM0001',
      applicationNo: 'APP-0001',
      admissionDate: '2026-01-15',
      blocked: false,
    },
  ],
  studentCharges: [
    {
      chargeCode: 'TUITION01',
      description: 'Tuition',
      accountType: 'G/L Account',
      accountNo: '40100',
      amount: 45000,
      programmeCode: '',
      stage: 0,
      semesterCode: '',
      mandatory: true,
      vatProdPostingGroup: '',
    },
  ],
  invoiceLinks: [
    {
      studentNo: 'ADM0001',
      chargeCode: 'TUITION01',
      semesterCode: '2026S1',
      invoiceNo: 'SINV-1001',
      amount: 45000,
      invoiceDate: '2026-01-20',
      credited: false,
      creditMemoNo: '',
    },
  ],
};

/** Serve the fixture of whichever entity set the URL addresses. */
function handlerFor(url) {
  const entitySet = Object.keys(RECORDS).find((name) => url.includes(`/${name}`));
  if (!entitySet) return bcErrorResponse(404, { message: 'not found' });

  const records = RECORDS[entitySet];
  // Keyed reads look like /entitySet('CODE')
  return jsonResponse(url.includes("('") || /\([^)]*\)$/.test(new URL(url).pathname) ? records[0] : odataCollection(records));
}

test('academic years: list and get', async () => {
  await withApi(handlerFor, async ({ baseUrl, calls }) => {
    const list = await (await postJson(`${baseUrl}/api/v1/academic-years/list`)).json();
    assert.equal(list.success, true);
    assert.deepEqual(list.data[0], {
      code: '2026',
      description: 'Academic Year 2026',
      startDate: '2026-01-05',
      endDate: '2026-12-18',
    });
    assert.equal(queryOf(calls[0].url).get('$orderby'), 'code');

    const one = await (
      await postJson(`${baseUrl}/api/v1/academic-years/get`, { code: '2026' })
    ).json();
    assert.equal(one.data.code, '2026');
    assert.match(calls[1].url, /academicYears\('2026'\)$/);
  });
});

test('semesters: filters by academic year', async () => {
  await withApi(handlerFor, async ({ baseUrl, calls }) => {
    const body = await (
      await postJson(`${baseUrl}/api/v1/semesters/list`, { academicYearCode: '2026' })
    ).json();

    assert.equal(body.data[0].academicYearCode, '2026');
    assert.equal(queryOf(calls[0].url).get('$filter'), "academicYearCode eq '2026'");
  });
});

test('units: filters by blocked and name', async () => {
  await withApi(handlerFor, async ({ baseUrl, calls }) => {
    const body = await (
      await postJson(`${baseUrl}/api/v1/units/list`, { blocked: false, search: 'Computing' })
    ).json();

    assert.deepEqual(body.data[0], {
      code: 'COM101',
      name: 'Introduction to Computing',
      creditHours: 1.5,
      blocked: false,
    });
    assert.equal(
      queryOf(calls[0].url).get('$filter'),
      "blocked eq false and contains(name,'Computing')",
    );
  });
});

test('applications: maps the approval audit trail and filters by status', async () => {
  await withApi(handlerFor, async ({ baseUrl, calls }) => {
    const body = await (
      await postJson(`${baseUrl}/api/v1/applications/list`, { status: 'HOD Approved' })
    ).json();

    assert.equal(body.data[0].status, 'HOD Approved');
    assert.equal(body.data[0].hodApprovedBy, 'HOD, Science');
    assert.equal(body.data[0].hodComments, 'Strong academic record.');
    assert.equal(body.data[0].deanComments, null, 'no Dean decision yet, so no Dean note');
    assert.equal(body.data[0].deanApprovedBy, null, 'blank audit text becomes null');
    assert.equal(body.data[0].deanApprovalDate, null);
    assert.equal(queryOf(calls[0].url).get('$filter'), "status eq 'HOD Approved'");
  });
});

test('applications: rejects a status that is not part of the AL enum', async () => {
  await withApi(handlerFor, async ({ baseUrl, calls }) => {
    const response = await postJson(`${baseUrl}/api/v1/applications/list`, { status: 'Pending' });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.details[0].field, 'status');
    assert.equal(calls.length, 0, 'invalid input never reaches Business Central');
  });
});

test('students: exposes the customer link and blocks unknown filters', async () => {
  await withApi(handlerFor, async ({ baseUrl }) => {
    const one = await (await postJson(`${baseUrl}/api/v1/students/get`, { no: 'ADM0001' })).json();
    assert.equal(one.data.customerNo, 'ADM0001');
    assert.equal(one.data.applicationNo, 'APP-0001');

    const rejected = await postJson(`${baseUrl}/api/v1/students/list`, { nationalIdNo: '32165498' });
    assert.equal(rejected.status, 400, 'unplanned filters are rejected, not silently ignored');
  });
});

test('students: all returns every record and refuses paging parameters', async () => {
  await withApi(handlerFor, async ({ baseUrl }) => {
    const response = await apiFetch(`${baseUrl}/api/v1/students/all`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.length, 1);
    assert.equal(body.data[0].customerNo, 'ADM0001');
    assert.deepEqual(body.meta.page, { count: 1, truncated: false });

    const rejected = await apiFetch(`${baseUrl}/api/v1/students/all?top=5`);
    assert.equal(rejected.status, 400, 'paging does not belong to the all endpoint');
  });
});

test('charges: keeps amounts as numbers and passes stage 0 through', async () => {
  await withApi(handlerFor, async ({ baseUrl, calls }) => {
    const body = await (
      await postJson(`${baseUrl}/api/v1/charges/list`, { stage: 0, mandatory: true })
    ).json();

    assert.equal(typeof body.data[0].amount, 'number');
    assert.equal(body.data[0].amount, 45000);
    assert.equal(body.data[0].stage, 0);
    assert.equal(queryOf(calls[0].url).get('$filter'), 'stage eq 0 and mandatory eq true');
  });
});

test('invoice links: maps and filters semesterCode', async () => {
  await withApi(handlerFor, async ({ baseUrl, calls }) => {
    const body = await (
      await postJson(`${baseUrl}/api/v1/invoice-links/list`, { semesterCode: '2026S1' })
    ).json();

    assert.equal(body.data[0].semesterCode, '2026S1');
    assert.equal('semestereCode' in body.data[0], false, 'the old AL typo never reaches clients');
    // The filter must use the property name API page 50192 actually has.
    assert.equal(queryOf(calls[0].url).get('$filter'), "semesterCode eq '2026S1'");
    assert.equal(body.meta.page.returned, 1);
  });
});

test('a missing record on any module is a 404, not a 500', async () => {
  await withApi(
    () => bcErrorResponse(404, { code: 'NotFound', message: 'Entity not found' }),
    async ({ baseUrl }) => {
      const requests = [
        ['/api/v1/students/get', { no: 'NOPE' }],
        ['/api/v1/units/get', { code: 'NOPE' }],
        ['/api/v1/charges/get', { chargeCode: 'NOPE' }],
      ];

      for (const [path, body] of requests) {
        const response = await postJson(`${baseUrl}${path}`, body);
        const payload = await response.json();

        assert.equal(response.status, 404, path);
        assert.equal(payload.error.code, 'NOT_FOUND', path);
      }
    },
  );
});
