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
async function withPublicApi(fn, { duplicate = false, mailerEnabled = true } = {}) {
  const handler = (rawUrl, options = {}) => {
    const url = decodeURIComponent(rawUrl);
    const method = options.method ?? 'GET';

    if (method === 'POST') {
      if (url.includes('_CreatePublicApplication')) {
        return jsonResponse(
          actionValueResponse(JSON.stringify({ applicationNo: 'APP-0100', customerNo: 'ADM-0100' })),
        );
      }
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
  const sentSetupEmails = [];

  const app = createApp({
    config: parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET }),
    logger,
    bcClient,
    userRepository,
    passwordResetMailer: {
      enabled: mailerEnabled,
      async sendResetLink(message) { sentSetupEmails.push(message); },
      async sendSetupLink(message) { sentSetupEmails.push(message); },
    },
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
    await fn({ get, post, calls, userRepository, baseUrl, sentSetupEmails });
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

test('a public submission creates a Customer and a student account with emailed password setup', async () => {
  await withPublicApi(async ({ post, calls, userRepository, sentSetupEmails }) => {
    const response = await post('/api/v1/public/applications', PAYLOAD);
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.data.applicationNo, 'APP-0100');
    assert.equal(body.data.account.created, true);
    assert.equal(body.data.account.customerNo, 'ADM-0100');
    assert.equal(body.data.account.setupEmailSent, true);

    const create = calls.find((call) => call.url.includes('_CreatePublicApplication'));
    assert.ok(create, 'application and Customer are created by one AL operation');
    const sent = JSON.parse(JSON.parse(create.options.body).payloadJson);
    assert.equal(sent.status, undefined, 'a public caller cannot set a status');
    assert.equal(sent.applicationFeeStatus, undefined, 'a public caller cannot declare the fee paid');
    assert.equal(sent.email, 'achieng@example.com');

    const stored = await userRepository.findByEmail('achieng@example.com');
    assert.ok(stored);
    assert.equal(stored.role, ROLES.STUDENT);
    assert.equal(stored.active, false, 'the account is inactive until an administrator approves');
    assert.equal(stored.customerNo, 'ADM-0100');
    assert.equal(await userRepository.getPasswordHash('achieng@example.com'), '');
    assert.equal(sentSetupEmails.length, 1);
    assert.equal(sentSetupEmails[0].user.customerNo, 'ADM-0100');
    assert.ok(sentSetupEmails[0].token);
    assert.doesNotMatch(JSON.stringify(body), /scrypt\$|token/);

    const setup = await post('/api/v1/auth/password/reset/complete', {
      token: sentSetupEmails[0].token,
      newPassword: 'a secure applicant password',
    });
    assert.equal(setup.status, 200);
    assert.equal(
      await userRepository.passwordMatches('achieng@example.com', 'a secure applicant password'),
      true,
    );
    const login = await post('/api/v1/auth/login', {
      email: 'achieng@example.com',
      password: 'a secure applicant password',
    });
    assert.equal(login.status, 200, 'an applicant can sign in while the application is pending');
    assert.equal((await login.json()).data.user.role, ROLES.STUDENT);
  });
});

test('a duplicate application for the same year is refused before anything is written', async () => {
  await withPublicApi(
    async ({ post, calls }) => {
      const response = await post('/api/v1/public/applications', PAYLOAD);
      const body = await response.json();

      assert.equal(response.status, 409);
      assert.equal(body.error.code, 'APPLICATION_EXISTS');
      assert.match(body.error.message, /already exists/);
      assert.match(body.error.message, /Sign in with this email/, 'the applicant is told how to track it');
      assert.equal(calls.some((call) => call.url.includes('_CreatePublicApplication')), false);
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
      password: 'must-not-be-sent',
    });

    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
  });
});

test('Customer creation succeeds but reports setup email failure when SMTP is unavailable', async () => {
  await withPublicApi(async ({ post, userRepository }) => {
    const response = await post('/api/v1/public/applications', PAYLOAD);
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.data.account.created, true);
    assert.equal(body.data.account.setupEmailSent, false);
    assert.ok(body.meta.warnings.some((warning) => warning.code === 'ACCOUNT_SETUP_INCOMPLETE'));
    assert.equal((await userRepository.findByEmail('achieng@example.com')).customerNo, 'ADM-0100');
  }, { mailerEnabled: false });
});

test('public application requires no password and accepts no password field', async () => {
  await withPublicApi(async ({ post, calls }) => {
    const response = await post('/api/v1/public/applications', { ...PAYLOAD, password: '12345678' });

    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
  });
});
