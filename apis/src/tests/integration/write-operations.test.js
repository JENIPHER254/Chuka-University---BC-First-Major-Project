import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createBcClient } from '../../integrations/business-central/bc.client.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { ROLES } from '../../shared/constants/roles.js';
import {
  actionValueResponse,
  bcErrorResponse,
  createFakeFetch,
  createTestBcConfig,
  emptyResponse,
  jsonResponse,
  odataCollection,
} from '../fixtures/bc.fixtures.js';
import { authHeaderFor, TEST_JWT_SECRET } from '../fixtures/auth.fixtures.js';

const APPLICATION = {
  applicationNo: 'APP-0009',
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
  status: 'Submitted',
};

const REGISTRATION = {
  registrationNo: 'REG0001',
  studentNo: 'ADM0001',
  programmeCode: '101',
  customerNo: 'ADM0001',
  semesterCode: '2026S1',
  registrationDate: '2026-02-01',
  status: 'Open',
  registeredBy: 'registrar',
  registeredAt: '2026-02-01T09:00:00Z',
};

const UNIT_LINES = [
  { registrationNo: 'REG0001', lineNo: 10000, unitCode: 'COM101', stage: 1, mandatory: true, status: 'Open' },
  { registrationNo: 'REG0001', lineNo: 20000, unitCode: 'COM102', stage: 1, mandatory: false, status: 'Open' },
];

/** Serve action calls and the read-backs the services perform afterwards. */
function createHandler({ override } = {}) {
  return (url, options = {}) => {
    if (override) {
      const result = override(url, options);
      if (result) return result;
    }

    const method = options.method ?? 'GET';

    if (method === 'POST') {
      if (url.includes('_CreateApplication')) return jsonResponse(actionValueResponse('APP-0009'));
      if (url.includes('_StudentNoForApplication')) return jsonResponse(actionValueResponse('ADM0001'));
      if (url.includes('_CreateSemesterRegistration')) return jsonResponse(actionValueResponse('REG0001'));
      if (url.includes('_GenerateStudentInvoice')) return jsonResponse(actionValueResponse('SINV-1001'));
      if (url.includes('_CreateCreditMemo')) return jsonResponse(actionValueResponse('SCM-1001'));
      // Approvals, submission, unit registration and commit return no value.
      return emptyResponse();
    }

    if (url.includes('/studentApplications')) return jsonResponse(APPLICATION);
    if (url.includes('/semesterRegistrations')) return jsonResponse(REGISTRATION);
    if (url.includes('/unitRegistrations')) return jsonResponse(odataCollection(UNIT_LINES));
    if (url.includes('/invoiceLinks')) {
      return jsonResponse(
        odataCollection([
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
        ]),
      );
    }

    return bcErrorResponse(404, { message: 'unexpected request' });
  };
}

async function withApi(role, fn, { handler = createHandler() } = {}) {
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
  const headers = await authHeaderFor(role);

  const post = (path, body) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body ?? {}),
    });

  try {
    await fn({ baseUrl, calls, post, headers });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const actionNames = (calls) =>
  calls
    .filter((call) => (call.options.method ?? 'GET') === 'POST')
    .map((call) => call.url.match(/admissionActions_(\w+)/)?.[1]);

const actionBody = (calls, name) => {
  const call = calls.find((candidate) => candidate.url.includes(`_${name}`));
  return call ? JSON.parse(call.options.body) : undefined;
};

test('creating an application posts the JSON payload and returns the new number', async () => {
  await withApi(ROLES.ADMISSIONS_OFFICER, async ({ calls, post }) => {
    const response = await post('/api/v1/applications', {
      firstName: 'Achieng',
      lastName: 'Otieno',
      dateOfBirth: '2004-03-11',
      gender: 'Female',
      nationalIdNo: '32165498',
      programmeCode: '101',
      academicYearCode: '2026',
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.data.applicationNo, 'APP-0009');
    assert.equal(body.data.application.status, 'Submitted', 'the read-back is what BC stored');

    const payload = actionBody(calls, 'CreateApplication');
    assert.equal(typeof payload.payloadJson, 'string', 'AL takes one JSON string');
    const parsed = JSON.parse(payload.payloadJson);
    assert.equal(parsed.programmeCode, '101');
    assert.equal(parsed.status, undefined, 'status must never be sent');
    assert.equal(parsed.applicationFeeStatus, undefined, 'fee status must never be sent');
  });
});

test('the create endpoint rejects a client-supplied status or fee status', async () => {
  await withApi(ROLES.ADMIN, async ({ calls, post }) => {
    const response = await post('/api/v1/applications', {
      firstName: 'A',
      lastName: 'B',
      programmeCode: '101',
      academicYearCode: '2026',
      status: 'Approved',
      applicationFeeStatus: 'Paid',
    });

    assert.equal(response.status, 400);
    assert.equal(calls.length, 0);
  });
});

test('submitting an application calls AL and returns the stored status', async () => {
  await withApi(ROLES.ADMISSIONS_OFFICER, async ({ calls, post }) => {
    const response = await post('/api/v1/applications/submit', { applicationNo: 'APP-0009' });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.application.status, 'Submitted');
    assert.deepEqual(actionNames(calls), ['SubmitApplication']);
    assert.equal(actionBody(calls, 'SubmitApplication').applicationNo, 'APP-0009');
  });
});

test('an administrator can confirm an application payment before submission', async () => {
  await withApi(ROLES.ADMIN, async ({ calls, post }) => {
    const response = await post('/api/v1/applications/payment', {
      applicationNo: 'APP-0009',
      paymentCode: 'MPESA-ABC123',
      paymentDate: '2026-10-29',
      paymentAmount: 2500,
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.application.status, 'Submitted');
    assert.deepEqual(actionNames(calls), ['ConfirmApplicationPayment']);
    assert.deepEqual(actionBody(calls, 'ConfirmApplicationPayment'), {
      applicationNo: 'APP-0009',
      paymentCode: 'MPESA-ABC123',
      paymentDate: '2026-10-29',
      paymentAmount: 2500,
    });
  });
});

test('HOD and Dean decisions map to the correct AL operation', async () => {
  await withApi(ROLES.HOD, async ({ calls, post }) => {
    const response = await post('/api/v1/applications/hod-decision', {
      applicationNo: 'APP-0009',
      decision: 'approve',
      comments: 'Good grades',
    });

    assert.equal(response.status, 200);
    assert.deepEqual(actionNames(calls), ['ApproveAsHOD']);
    assert.deepEqual(actionBody(calls, 'ApproveAsHOD'), {
      applicationNo: 'APP-0009',
      comments: 'Good grades',
    });
    // The HOD endpoint must never reach the Dean operation.
    assert.equal(calls.some((call) => call.url.includes('ApproveAsDean')), false);
  });

  await withApi(ROLES.DEAN, async ({ calls, post }) => {
    const response = await post('/api/v1/applications/dean-decision', {
      applicationNo: 'APP-0009',
      decision: 'approve',
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.studentNo, 'ADM0001', 'Dean approval creates the student');
    assert.deepEqual(actionNames(calls), ['ApproveAsDean', 'StudentNoForApplication']);
  });
});

test('a rejection requires a reason and calls the reject operation', async () => {
  await withApi(ROLES.HOD, async ({ calls, post }) => {
    const missingReason = await post('/api/v1/applications/hod-decision', {
      applicationNo: 'APP-0009',
      decision: 'reject',
    });
    assert.equal(missingReason.status, 400);
    assert.equal(calls.length, 0);

    const rejected = await post('/api/v1/applications/hod-decision', {
      applicationNo: 'APP-0009',
      decision: 'reject',
      comments: 'Entry requirements not met',
    });
    assert.equal(rejected.status, 200);
    assert.deepEqual(actionBody(calls, 'RejectAsHOD'), {
      applicationNo: 'APP-0009',
      reason: 'Entry requirements not met',
    });
  });
});

test('a successful action with a failing read-back reports success plus a warning', async () => {
  const handler = createHandler({
    override: (url, options = {}) =>
      (options.method ?? 'GET') === 'GET' && url.includes('/studentApplications')
        ? bcErrorResponse(500, { message: 'transient failure' })
        : undefined,
  });

  await withApi(
    ROLES.DEAN,
    async ({ post }) => {
      const response = await post('/api/v1/applications/dean-decision', {
        applicationNo: 'APP-0009',
        decision: 'approve',
      });
      const body = await response.json();

      // The approval itself committed in AL. Reporting a failure would be a lie.
      assert.equal(response.status, 200);
      assert.equal(body.data.application, undefined);
      assert.equal(body.meta.warnings[0].code, 'READ_BACK_FAILED');
      assert.match(body.meta.warnings[0].message, /succeeded/);
    },
    { handler },
  );
});

test('an AL business-rule failure is passed through with its message', async () => {
  const handler = createHandler({
    override: (url) =>
      url.includes('_RegisterUnit')
        ? bcErrorResponse(400, {
            message: 'Student ADM0001: payment threshold not met (20% paid, 50% required).',
          })
        : undefined,
  });

  await withApi(
    ROLES.REGISTRAR,
    async ({ post }) => {
      const response = await post('/api/v1/registrations/units', {
        registrationNo: 'REG0001',
        unitCode: 'COM102',
        stage: 1,
      });
      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.error.code, 'VALIDATION_ERROR');
      assert.match(body.error.message, /payment threshold not met \(20% paid, 50% required\)/);
    },
    { handler },
  );
});

test('registration is a three-step sequence, each step its own AL call', async () => {
  await withApi(ROLES.REGISTRAR, async ({ calls, post }) => {
    const created = await post('/api/v1/registrations', {
      studentNo: 'ADM0001',
      semesterCode: '2026S1',
    });
    assert.equal(created.status, 201);
    assert.equal((await created.json()).data.registrationNo, 'REG0001');

    const unit = await post('/api/v1/registrations/units', {
      registrationNo: 'REG0001',
      unitCode: 'COM101',
      stage: 1,
    });
    const unitBody = await unit.json();
    assert.equal(unit.status, 200);
    assert.equal(unitBody.data.units.length, 2, 'the full line set is returned');

    const committed = await post('/api/v1/registrations/commit', { registrationNo: 'REG0001' });
    assert.equal(committed.status, 200);

    assert.deepEqual(actionNames(calls), [
      'CreateSemesterRegistration',
      'RegisterUnit',
      'CommitRegistration',
    ]);
    assert.deepEqual(actionBody(calls, 'RegisterUnit'), {
      registrationNo: 'REG0001',
      unitCode: 'COM101',
      stage: 1,
    });
  });
});

test('billing operations return the document numbers AL generated', async () => {
  await withApi(ROLES.FINANCE, async ({ calls, post }) => {
    const invoice = await post('/api/v1/finance/invoices', {
      studentNo: 'ADM0001',
      semesterCode: '2026S1',
    });
    const invoiceBody = await invoice.json();

    assert.equal(invoice.status, 201);
    assert.equal(invoiceBody.data.invoiceNo, 'SINV-1001');
    assert.equal(invoiceBody.data.invoiceLinks.length, 1);

    const memo = await post('/api/v1/finance/credit-memos', {
      studentNo: 'ADM0001',
      semesterCode: '2026S1',
      chargeCode: 'TUITION01',
    });

    assert.equal(memo.status, 201);
    assert.equal((await memo.json()).data.creditMemoNo, 'SCM-1001');
    assert.deepEqual(actionNames(calls), ['GenerateStudentInvoice', 'CreateCreditMemo']);
  });
});

test('write endpoints are closed to roles outside the workflow', async () => {
  await withApi(ROLES.ADMIN, async ({ calls, post }) => {
    const response = await post('/api/v1/applications/hod-decision', {
      applicationNo: 'APP-0009',
      decision: 'approve',
    });

    assert.equal(response.status, 403, 'Administrators cannot approve on behalf of the HOD');
    assert.equal(calls.length, 0, 'a forbidden administrator request never reaches Business Central');
  });

  await withApi(ROLES.FINANCE, async ({ calls, post }) => {
    const response = await post('/api/v1/applications/hod-decision', {
      applicationNo: 'APP-0009',
      decision: 'approve',
    });

    assert.equal(response.status, 403);
    assert.equal(calls.length, 0, 'a forbidden request never reaches Business Central');
  });

  await withApi(ROLES.HOD, async ({ post }) => {
    const response = await post('/api/v1/registrations', {
      studentNo: 'ADM0001',
      semesterCode: '2026S1',
    });
    assert.equal(response.status, 403);
  });
});

test('the admission-number lookup uses the AL read operation', async () => {
  await withApi(ROLES.REGISTRAR, async ({ calls, post }) => {
    const response = await post('/api/v1/applications/student', { applicationNo: 'APP-0009' });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.studentNo, 'ADM0001');
    assert.deepEqual(actionNames(calls), ['StudentNoForApplication']);
  });
});
