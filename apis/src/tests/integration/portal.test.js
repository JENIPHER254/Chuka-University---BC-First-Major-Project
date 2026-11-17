import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createBcClient } from '../../integrations/business-central/bc.client.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { createTestPortalUsers, signTestToken, TEST_JWT_SECRET } from '../fixtures/auth.fixtures.js';
import {
  createFakeFetch,
  createTestBcConfig,
  jsonResponse,
  odataCollection,
} from '../fixtures/bc.fixtures.js';

/**
 * The portal is scoped by the token's email, so these tests boot the real app
 * against an in-memory account store and a fake Business Central. The fake also
 * records the OData filters, which is how the "cannot read another applicant"
 * rule is checked at the boundary where it actually matters.
 */

const APPLICANT = {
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
  parentGuardianName: 'Mary Otieno',
  parentGuardianPhone: '0722000000',
  programmeCode: '101',
  academicYearCode: '2026',
  applicationDate: '2026-01-10',
  applicationFeeStatus: 'Paid',
  paymentCode: 'MPESA-1',
  paymentDate: '2026-01-11',
  paymentAmount: 2000,
  status: 'Approved',
  hodApprovedBy: 'HOD, Science',
  hodApprovalDate: '2026-01-12',
  hodComments: 'Internal HOD note that must not reach the applicant.',
  deanApprovedBy: 'Dean, Science',
  deanApprovalDate: '2026-01-13',
  deanComments: 'Internal Dean note that must not reach the applicant.',
  rejectedBy: '',
  rejectionDate: null,
  rejectionReason: '',
  admissionLetterIssued: true,
  admissionLetterIssuedBy: 'Registrar',
  admissionLetterIssuedDate: '2026-01-14',
  admissionLetterSigned: true,
  admissionLetterSignedBy: 'Vice-Chancellor',
  admissionLetterSignedDate: '2026-01-15',
};

const PENDING = {
  ...APPLICANT,
  applicationNo: 'APP-0002',
  email: 'pending@example.com',
  status: 'Draft',
  applicationFeeStatus: 'Not Paid',
  paymentCode: '',
  paymentDate: null,
  paymentAmount: null,
  admissionLetterIssued: false,
  admissionLetterSigned: false,
};

const STUDENT = {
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
  admissionStatus: 'Admitted',
  blocked: false,
};

function handlerFor(url, { admit = true, pendingOnly = false } = {}) {
  if (url.includes('/programmes(')) {
    return jsonResponse({ code: '101', name: 'BSc Computer Science', noOfStages: 4, blocked: false, upfrontPaymentPct: 0 });
  }
  if (url.includes('/studentApplications')) {
    const rows = pendingOnly ? [PENDING] : [APPLICANT];
    return jsonResponse(odataCollection(rows));
  }
  if (url.includes('/students')) {
    if (!admit) return jsonResponse(odataCollection([]));
    // A keyed read (fallback by customer number) answers the record directly.
    return /\('?ADM/.test(url)
      ? jsonResponse(STUDENT)
      : jsonResponse(odataCollection([STUDENT]));
  }
  if (url.includes('/invoiceLinks')) {
    return jsonResponse(odataCollection([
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
      {
        studentNo: 'ADM0001',
        chargeCode: 'LIBRARY01',
        semesterCode: '2026S1',
        invoiceNo: 'SINV-1001',
        amount: 2000,
        invoiceDate: '2026-01-20',
        credited: false,
        creditMemoNo: '',
      },
    ]));
  }
  if (url.includes('/semesterRegistrations')) {
    return jsonResponse(odataCollection([
      {
        registrationNo: 'REG-0001',
        studentNo: 'ADM0001',
        programmeCode: '101',
        customerNo: 'ADM0001',
        semesterCode: '2026S1',
        registrationDate: '2026-01-25',
        status: 'Registered',
        registeredBy: 'Registrar',
        registeredAt: '2026-01-25T10:00:00Z',
      },
    ]));
  }
  if (url.includes('/unitRegistrations')) {
    return jsonResponse(odataCollection([
      { registrationNo: 'REG-0001', lineNo: 10000, unitCode: 'COM101', stage: 1, mandatory: true, status: 'Registered' },
    ]));
  }
  return jsonResponse(odataCollection([]));
}

async function withPortalApi(fn, { handler = handlerFor, email = 'achieng@example.com', customerNo = 'ADM0001', role = ROLES.STUDENT } = {}) {
  const repository = await createTestPortalUsers([
    { email, name: 'Achieng Otieno', role: ROLES.STUDENT, customerNo, password: 'an applicant password' },
    { email: 'admin@chuka.ac.ke', name: 'Sys Admin', role: ROLES.ADMIN, password: 'an administrator password' },
  ]);
  const account = await repository.findByEmail(email);
  const admin = await repository.findByEmail('admin@chuka.ac.ke');

  const { fetchImpl, calls } = createFakeFetch(handler);
  const logger = createNullLogger();
  const bcClient = createBcClient({ bc: createTestBcConfig(), logger, fetchImpl });
  const app = createApp({
    config: parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET }),
    logger,
    bcClient,
    userRepository: repository,
  });

  const token = await signTestToken({
    id: account.id,
    email,
    name: account.name,
    role,
    ver: account.tokenVersion,
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const get = (path, overrideToken = token) =>
    fetch(`${baseUrl}${path}`, { headers: { authorization: `Bearer ${overrideToken}` } });

  try {
    await fn({
      baseUrl,
      calls,
      token,
      get,
      adminToken: await signTestToken({
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: ROLES.ADMIN,
        ver: admin.tokenVersion,
      }),
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('portal: returns the signed-in student own application, admission, fees and registration', async () => {
  await withPortalApi(async ({ get, calls }) => {
    const response = await get('/api/v1/portal/me');
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.account.email, 'achieng@example.com');
    assert.equal(body.data.applications.length, 1);
    assert.equal(body.data.applications[0].applicationNo, 'APP-0001');
    assert.equal(body.data.applications[0].programmeName, 'BSc Computer Science');

    // The applicant sees the decision, not the internal reasoning behind it.
    assert.equal(body.data.applications[0].status, 'Approved');
    assert.equal(body.data.applications[0].hodComments, undefined);
    assert.equal(body.data.applications[0].deanComments, undefined);
    assert.equal(body.data.applications[0].deanApprovedBy, undefined);

    assert.equal(body.data.admission.studentNo, 'ADM0001');
    assert.equal(body.data.admission.blocked, false);

    assert.equal(body.data.fees.applicationFeeStatus, 'Paid');
    assert.equal(body.data.fees.invoices.length, 1, 'invoice links are grouped per invoice');
    assert.equal(body.data.fees.invoices[0].total, 47000);
    assert.equal(body.data.fees.invoices[0].items.length, 2);

    assert.equal(body.data.registrations.length, 1);
    assert.equal(body.data.registrations[0].units[0].unitCode, 'COM101');

    // The application read is scoped by the account email, never by a client id.
    const applicationCall = calls.find((call) => call.url.includes('/studentApplications'));
    assert.match(new URL(applicationCall.url).searchParams.get('$filter'), /email eq 'achieng@example\.com'/);
    assert.equal(calls.some((call) => call.url.includes('pending@example.com')), false);
  });
});

test('portal: a pending applicant sees the application without admission, fees or registration', async () => {
  await withPortalApi(
    async ({ get, calls }) => {
      const response = await get('/api/v1/portal/me');
      const body = await response.json();

      assert.equal(response.status, 200);
      assert.equal(body.data.applications[0].applicationNo, 'APP-0002');
      assert.equal(body.data.fees.applicationFeeStatus, 'Not Paid');
      assert.equal(body.data.admission, null);
      assert.deepEqual(body.data.fees.invoices, []);
      assert.deepEqual(body.data.registrations, []);
      assert.equal(
        calls.some((call) => call.url.includes('/invoiceLinks')),
        false,
        'no student number means no fee read is attempted',
      );
    },
    {
      handler: (url) => handlerFor(url, { admit: false, pendingOnly: true }),
      email: 'pending@example.com',
      customerNo: null,
    },
  );
});

test('portal: staff and anonymous callers cannot read a student overview', async () => {
  await withPortalApi(async ({ get, baseUrl, token, adminToken }) => {
    const staff = await get('/api/v1/portal/me', adminToken);
    assert.equal(staff.status, 403);

    const anonymous = await fetch(`${baseUrl}/api/v1/portal/me`);
    assert.equal(anonymous.status, 401);

    const ok = await get('/api/v1/portal/me', token);
    assert.equal(ok.status, 200);
  });
});
