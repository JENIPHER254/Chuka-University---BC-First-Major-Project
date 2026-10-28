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

/**
 * The GET read contract.
 *
 * Every read is answered twice: `GET /students?programmeCode=101` and
 * `POST /students/list {"programmeCode": "101"}`. They are separate schemas and
 * separate middleware, so "they agree" is an assumption worth testing rather than
 * stating. Each case below calls both spellings with the same input and asserts
 * three things:
 *
 *   1. the response body is byte-identical (data and paging metadata),
 *   2. the request that reached Business Central is identical (same OData query),
 *   3. query-string typing is real — `blocked=false` must reach BC as `false`,
 *      not as the truthy string "false".
 */

const RECORDS = {
  programmes: [
    {
      code: '101',
      name: 'Bachelor of Science in Computer Science',
      qualificationLevel: 'Degree',
      noOfStages: 4,
      blocked: false,
      upfrontPaymentPct: 50,
    },
  ],
  academicYears: [
    { code: '2026', description: 'Academic Year 2026', startDate: '2026-01-05', endDate: '2026-12-18' },
  ],
  semesters: [
    {
      code: '2026S1',
      description: 'Semester 1',
      academicYearCode: '2026',
      startDate: '2026-01-05',
      endDate: '2026-04-24',
    },
  ],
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
  semesterRegistrations: [
    {
      registrationNo: 'REG0001',
      studentNo: 'ADM0001',
      programmeCode: '101',
      customerNo: 'ADM0001',
      semesterCode: '2026S1',
      registrationDate: '2026-01-06',
      status: 'Open',
      registeredBy: '',
      registeredAt: '',
    },
  ],
  unitRegistrations: [
    { registrationNo: 'REG0001', lineNo: 10000, unitCode: 'COM101', stage: 1, mandatory: true, status: 'Open' },
  ],
};

/** Serve the fixture of whichever entity set the URL addresses. */
function handlerFor(url) {
  const entitySet = Object.keys(RECORDS).find((name) => url.includes(`/${name}`));
  if (!entitySet) return bcErrorResponse(404, { message: 'not found' });

  const records = RECORDS[entitySet];
  const isKeyed = /\('.*'\)/.test(new URL(url).pathname);
  return jsonResponse(isKeyed ? records[0] : odataCollection(records));
}

/** Boots the real app with only `fetch` faked, and returns verb helpers. */
async function withApi(handler, fn) {
  const { fetchImpl, calls } = createFakeFetch(handler);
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

  const as = async (role) => ({ ...(await authHeaderFor(role)) });

  async function request(path, init, role) {
    calls.length = 0;
    const headers = role === null ? {} : await as(role ?? 'ADMIN');
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { ...headers, ...(init?.headers ?? {}) },
    });
    return { status: response.status, body: await response.json(), bcCalls: calls.slice() };
  }

  const api = {
    get: (path, role) => request(path, { method: 'GET' }, role),
    post: (path, body = {}, role) =>
      request(
        path,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
        role,
      ),
  };

  try {
    await fn(api, baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const qs = (params) => new URLSearchParams(params).toString();
const queryOf = (url) => new URL(url).searchParams;

/**
 * One row per read module: the same input in both spellings. Keeping them in a
 * table means adding a module without a GET twin is a visible omission.
 */
const PARITY_CASES = [
  {
    name: 'programmes',
    get: `/api/v1/programmes?${qs({ top: '2', blocked: 'false' })}`,
    post: ['/api/v1/programmes/list', { top: 2, blocked: false }],
    bcQuery: (url) => {
      assert.equal(queryOf(url).get('$top'), '2');
      assert.equal(queryOf(url).get('$filter'), 'blocked eq false');
    },
  },
  {
    name: 'academic years',
    get: `/api/v1/academic-years?${qs({ top: '2', skip: '1' })}`,
    post: ['/api/v1/academic-years/list', { top: 2, skip: 1 }],
    bcQuery: (url) => {
      assert.equal(queryOf(url).get('$top'), '2');
      assert.equal(queryOf(url).get('$skip'), '1');
    },
  },
  {
    name: 'semesters',
    get: `/api/v1/semesters?${qs({ academicYearCode: '2026' })}`,
    post: ['/api/v1/semesters/list', { academicYearCode: '2026' }],
    bcQuery: (url) => assert.equal(queryOf(url).get('$filter'), "academicYearCode eq '2026'"),
  },
  {
    name: 'units',
    get: `/api/v1/units?${qs({ blocked: 'false', search: 'Computing' })}`,
    post: ['/api/v1/units/list', { blocked: false, search: 'Computing' }],
    bcQuery: (url) =>
      assert.equal(queryOf(url).get('$filter'), "blocked eq false and contains(name,'Computing')"),
  },
  {
    name: 'applications',
    get: `/api/v1/applications?${qs({ status: 'HOD Approved' })}`,
    post: ['/api/v1/applications/list', { status: 'HOD Approved' }],
    bcQuery: (url) => assert.equal(queryOf(url).get('$filter'), "status eq 'HOD Approved'"),
  },
  {
    name: 'students',
    get: `/api/v1/students?${qs({ programmeCode: '101', blocked: 'false' })}`,
    post: ['/api/v1/students/list', { programmeCode: '101', blocked: false }],
    // The admission page plus the standard Customer read that backs identity data.
    bcCalls: 2,
    bcQuery: (url) =>
      assert.equal(queryOf(url).get('$filter'), "programmeCode eq '101' and blocked eq false"),
  },
  {
    name: 'charges',
    get: `/api/v1/charges?${qs({ stage: '0', mandatory: 'true' })}`,
    post: ['/api/v1/charges/list', { stage: 0, mandatory: true }],
    bcQuery: (url) => assert.equal(queryOf(url).get('$filter'), 'stage eq 0 and mandatory eq true'),
  },
  {
    name: 'invoice links',
    get: `/api/v1/invoice-links?${qs({ semesterCode: '2026S1', credited: 'false' })}`,
    post: ['/api/v1/invoice-links/list', { semesterCode: '2026S1', credited: false }],
    bcQuery: (url) =>
      assert.equal(queryOf(url).get('$filter'), "semesterCode eq '2026S1' and credited eq false"),
  },
  {
    name: 'registrations',
    get: `/api/v1/registrations?${qs({ studentNo: 'ADM0001' })}`,
    post: ['/api/v1/registrations/list', { studentNo: 'ADM0001' }],
    bcQuery: (url) => assert.equal(queryOf(url).get('$filter'), "studentNo eq 'ADM0001'"),
  },
  {
    name: 'registered units',
    get: `/api/v1/registrations/units?${qs({ registrationNo: 'REG0001' })}`,
    post: ['/api/v1/registrations/units/list', { registrationNo: 'REG0001' }],
    bcQuery: (url) => assert.equal(queryOf(url).get('$filter'), "registrationNo eq 'REG0001'"),
  },
];

for (const testCase of PARITY_CASES) {
  test(`${testCase.name}: GET and the POST alias return the same data and the same BC query`, async () => {
    await withApi(handlerFor, async (api) => {
      const [postPath, postBody] = testCase.post;

      const viaGet = await api.get(testCase.get);
      const viaPost = await api.post(postPath, postBody);

      assert.equal(viaGet.status, 200, JSON.stringify(viaGet.body));
      assert.equal(viaPost.status, 200, JSON.stringify(viaPost.body));

      assert.deepEqual(viaGet.body, viaPost.body, 'the two spellings disagree on the response');

      assert.equal(viaGet.bcCalls.length, testCase.bcCalls ?? 1);
      assert.equal(
        viaGet.bcCalls[0].url,
        viaPost.bcCalls[0].url,
        'the two spellings built different Business Central queries',
      );
      testCase.bcQuery(viaGet.bcCalls[0].url);
    });
  });
}

test('single-record GETs use a path key and match their POST alias', async () => {
  await withApi(handlerFor, async (api) => {
    const cases = [
      ['/api/v1/programmes/101', '/api/v1/programmes/get', { code: '101' }, 'programmes', 'code'],
      ['/api/v1/academic-years/2026', '/api/v1/academic-years/get', { code: '2026' }, 'academicYears', 'code'],
      ['/api/v1/semesters/2026S1', '/api/v1/semesters/get', { code: '2026S1' }, 'semesters', 'code'],
      ['/api/v1/units/COM101', '/api/v1/units/get', { code: 'COM101' }, 'units', 'code'],
      ['/api/v1/students/ADM0001', '/api/v1/students/get', { no: 'ADM0001' }, 'students', 'no'],
      ['/api/v1/charges/TUITION01', '/api/v1/charges/get', { chargeCode: 'TUITION01' }, 'studentCharges', 'chargeCode'],
      [
        '/api/v1/applications/APP-0001',
        '/api/v1/applications/get',
        { applicationNo: 'APP-0001' },
        'studentApplications',
        'applicationNo',
      ],
    ];

    for (const [getPath, postPath, postBody, entitySet, key] of cases) {
      const viaGet = await api.get(getPath);
      const viaPost = await api.post(postPath, postBody);

      assert.equal(viaGet.status, 200, getPath);
      assert.deepEqual(viaGet.body, viaPost.body, `${getPath} and ${postPath} disagree`);

      // The key travels as a quoted OData key: /entitySet('CODE')
      assert.match(viaGet.bcCalls[0].url, new RegExp(`/${entitySet}\\('`), getPath);
      assert.equal(viaGet.body.data[key], postBody[key]);
    }
  });
});

test('a missing record on a GET is a 404, not a 500', async () => {
  await withApi(
    () => bcErrorResponse(404, { code: 'NotFound', message: 'Entity not found' }),
    async (api) => {
      for (const path of ['/api/v1/students/NOPE', '/api/v1/units/NOPE', '/api/v1/charges/NOPE']) {
        const response = await api.get(path);
        assert.equal(response.status, 404, path);
        assert.equal(response.body.error.code, 'NOT_FOUND', path);
      }
    },
  );
});

test('query strings are typed, not trusted as text', async () => {
  await withApi(handlerFor, async (api) => {
    // `blocked=false` is the classic trap: the string "false" is truthy, so a
    // half-converted schema would filter for blocked units and never say so.
    const blockedFalse = await api.get('/api/v1/units?blocked=false');
    assert.equal(blockedFalse.status, 200);
    assert.equal(queryOf(blockedFalse.bcCalls[0].url).get('$filter'), 'blocked eq false');

    // 1/0 are accepted because that is what hand-written URLs contain.
    const blockedZero = await api.get('/api/v1/units?blocked=0');
    assert.equal(blockedZero.status, 200);
    assert.equal(queryOf(blockedZero.bcCalls[0].url).get('$filter'), 'blocked eq false');

    const blockedTrue = await api.get('/api/v1/units?blocked=1');
    assert.equal(queryOf(blockedTrue.bcCalls[0].url).get('$filter'), 'blocked eq true');

    // A word that is not a boolean is a 400, never a silent coercion.
    const rejected = await api.get('/api/v1/units?blocked=maybe');
    assert.equal(rejected.status, 400);
    assert.equal(rejected.body.error.details[0].field, 'blocked');
    assert.equal(rejected.bcCalls.length, 0);
  });
});

test('unknown and out-of-range query parameters are rejected before Business Central', async () => {
  await withApi(handlerFor, async (api) => {
    for (const [path, field] of [
      ['/api/v1/students?nationalIdNo=32165498', 'nationalIdNo'],
      ['/api/v1/students?top=abc', 'top'],
      ['/api/v1/students?top=0', 'top'],
      ['/api/v1/students?skip=-1', 'skip'],
      ['/api/v1/applications?status=Pending', 'status'],
      ['/api/v1/registrations', 'studentNo'],
    ]) {
      const response = await api.get(path);

      assert.equal(response.status, 400, path);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR', path);
      assert.equal(response.body.error.details[0].field, field, path);
      assert.equal(response.bcCalls.length, 0, `${path} should never reach Business Central`);
    }
  });
});

test('paging defaults are applied identically by both spellings', async () => {
  await withApi(handlerFor, async (api) => {
    const viaGet = await api.get('/api/v1/academic-years');
    const viaPost = await api.post('/api/v1/academic-years/list');

    assert.equal(queryOf(viaGet.bcCalls[0].url).get('$top'), '50', 'default top is 50');
    assert.equal(queryOf(viaGet.bcCalls[0].url).get('$skip'), null, 'skip 0 is not sent to BC');
    assert.equal(viaGet.bcCalls[0].url, viaPost.bcCalls[0].url);

    assert.deepEqual(viaGet.body.meta.page, {
      top: 50,
      skip: 0,
      returned: 1,
      hasMore: false,
      truncated: false,
      bcPages: 1,
    });
  });
});

test('GET reads are authenticated and role-gated like every other endpoint', async () => {
  await withApi(handlerFor, async (api) => {
    const anonymous = await api.get('/api/v1/programmes', null);
    assert.equal(anonymous.status, 401);
    assert.equal(anonymous.body.error.code, 'UNAUTHENTICATED');
    assert.equal(anonymous.bcCalls.length, 0);

    // STUDENT is a recognised role that no route accepts yet (documented gap).
    const student = await api.get('/api/v1/programmes', 'STUDENT');
    assert.equal(student.status, 403);
    assert.equal(student.body.error.code, 'FORBIDDEN');

    // Finance may not read applicant personal data.
    const finance = await api.get('/api/v1/applications', 'FINANCE');
    assert.equal(finance.status, 403);

    // ...but may read charges.
    const financeCharges = await api.get('/api/v1/charges', 'FINANCE');
    assert.equal(financeCharges.status, 200);
  });
});

test('a path key that is too long is rejected before Business Central', async () => {
  await withApi(handlerFor, async (api) => {
    const response = await api.get(`/api/v1/programmes/${'X'.repeat(21)}`);

    assert.equal(response.status, 400);
    assert.equal(response.body.error.details[0].field, 'code');
    assert.equal(response.bcCalls.length, 0);
  });
});
