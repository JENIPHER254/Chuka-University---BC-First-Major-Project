import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createBcClient } from '../../integrations/business-central/bc.client.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createTestPortalUsers, TEST_JWT_SECRET } from '../fixtures/auth.fixtures.js';
import {
  actionValueResponse,
  createFakeFetch,
  createTestBcConfig,
  jsonResponse,
  odataCollection,
} from '../fixtures/bc.fixtures.js';

const APPLICATION = {
  applicationNo: 'APP-0100',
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
  applicationFeeStatus: 'Not Paid',
  status: 'Draft',
};

const PROGRAMME = {
  code: '101',
  name: 'BSc. Computer Science',
  qualificationLevel: 'Degree',
  noOfStages: 4,
  blocked: false,
  upfrontPaymentPct: 50,
};

const ACADEMIC_YEAR = { code: '2026', description: 'Academic Year 2026', startDate: '2026-01-05', endDate: '2026-12-18' };

/**
 * The public registration page is the only anonymous write in the system. These
 * tests exercise it without a bearer token: the programme catalogue must be readable,
 * the application must be created through the same AL operation as the staff form,
 * and the duplicate check must stop a second application for the same year.
 */
async function withPublicApi(fn, { duplicate = false } = {}) {
  const handler = (rawUrl, options = {}) => {
    const url = decodeURIComponent(rawUrl);
    const method = options.method ?? 'GET';

    if (method === 'POST') {
      if (url.includes('_CreateApplication')) return jsonResponse(actionValueResponse('APP-0100'));
      return jsonResponse(undefined);
    }

    if (url.includes('/studentApplications')) {
      if (url.includes('$filter')) {
        return jsonResponse(odataCollection(duplicate ? [APPLICATION] : []));
      }
      return jsonResponse(APPLICATION);
    }
    if (url.includes('/programmes')) return jsonResponse(odataCollection([PROGRAMME]));
    if (url.includes('/academicYears')) return jsonResponse(odataCollection([ACADEMIC_YEAR]));

    return jsonResponse(odataCollection([]));
  };

  const { fetchImpl, calls } = createFakeFetch(handler);
  const logger = createNullLogger();
  const bcClient = createBcClient({ bc: createTestBcConfig(), logger, fetchImpl });
  const userRepository = await createTestPortalUsers([]);

  const app = createApp({
    config: parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET }),
    logger,
    bcClient,
    userRepository,
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const get = (path) => fetch(`${baseUrl}${path}`);
  const post = (path, body) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  try {
    await fn({ get, post, calls, userRepository, baseUrl });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const PAYLOAD = {
  firstName: 'Achieng',
  lastName: 'Otieno',
  dateOfBirth: '2004-03-11',
  gender: 'Female',
  nationalIdNo: '32165498',
  email: 'achieng@example.com',
  phoneNo: '0712000000',
  programmeCode: '101',
  academicYearCode: '2026',
  password: 'student-password-1',
};

test('the registration page can read open programmes and academic years without signing in', async () => {
  await withPublicApi(async ({ get }) => {
    const programmes = await get('/api/v1/public/programmes');
    const programmeBody = await programmes.json();

    assert.equal(programmes.status, 200);
    assert.equal(programmeBody.data[0].code, '101');

    const years = await get('/api/v1/public/academic-years');
    const yearBody = await years.json();

    assert.equal(years.status, 200);
    assert.equal(yearBody.data[0].code, '2026');
  });
});

test('a public submission creates the Draft application and an inactive student account', async () => {
  await withPublicApi(async ({ post, calls, userRepository }) => {
    const response = await post('/api/v1/public/applications', PAYLOAD);
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.data.applicationNo, 'APP-0100');
    assert.equal(body.data.account.created, true);

    const create = calls.find((call) => call.url.includes('_CreateApplication'));
    assert.ok(create, 'the initiative goes through the existing AL operation');
    const sent = JSON.parse(JSON.parse(create.options.body).payloadJson);
    assert.equal(sent.status, undefined, 'a public caller cannot set a status');
    assert.equal(sent.applicationFeeStatus, undefined, 'a public caller cannot declare the fee paid');
    assert.equal(sent.email, 'achieng@example.com');

    const stored = await userRepository.findByEmail('achieng@example.com');
    assert.ok(stored);
    assert.equal(stored.role, ROLES.STUDENT);
    assert.equal(stored.active, false, 'the account is inactive until an administrator approves');
    assert.equal(
      await userRepository.passwordMatches('achieng@example.com', 'student-password-1'),
      true,
      'the chosen password is stored only as a hash',
    );
    assert.doesNotMatch(JSON.stringify(body), /student-password-1|scrypt\$/);
  });
});

test('a duplicate application for the same year is refused before anything is written', async () => {
  await withPublicApi(
    async ({ post, calls }) => {
      const response = await post('/api/v1/public/applications', PAYLOAD);
      const body = await response.json();

      assert.equal(response.status, 409);
      assert.match(body.error.message, /already exists/);
      assert.equal(calls.some((call) => call.url.includes('_CreateApplication')), false);
    },
    { duplicate: true },
  );
});

test('the public submission rejects fields a client must not control', async () => {
  await withPublicApi(async ({ post, calls }) => {
    const response = await post('/api/v1/public/applications', {
      ...PAYLOAD,
      status: 'Approved',
      applicationFeeStatus: 'Paid',
    });

    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
  });
});

test('the public submission validates required fields before calling Business Central', async () => {
  await withPublicApi(async ({ post, calls }) => {
    const response = await post('/api/v1/public/applications', { ...PAYLOAD, password: 'short' });

    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
  });
});
