import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { ROLES } from '../../shared/constants/roles.js';
import {
  authHeaderFor,
  createTestUsersFile,
  signTestToken,
  TEST_JWT_SECRET,
} from '../fixtures/auth.fixtures.js';

const PASSWORD = 'correct horse battery staple';

/**
 * Boots the real app with a real users file, so login, password verification and
 * JWT handling are exercised end to end (not stubbed).
 */
async function withAuthApi(fn, { users } = {}) {
  const testUsers = users ?? [
    { email: 'hod@chuka.ac.ke', name: 'Dr. Otieno', role: ROLES.HOD, password: PASSWORD },
    { email: 'dean@chuka.ac.ke', name: 'Prof. Wanjiru', role: ROLES.DEAN, password: PASSWORD },
    { email: 'admin@chuka.ac.ke', name: 'Sys Admin', role: ROLES.ADMIN, password: PASSWORD },
    { email: 'off@chuka.ac.ke', name: 'Former Staff', role: ROLES.HOD, password: PASSWORD, active: false },
  ];
  const { usersFile } = await createTestUsersFile(testUsers);

  const config = parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET, AUTH_USERS_FILE: usersFile });
  const app = createApp({ config, logger: createNullLogger() });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  try {
    await fn({ baseUrl: `http://127.0.0.1:${port}`, usersFile });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const login = (baseUrl, email, password) =>
  fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

test('a valid login returns a bearer token and the identity', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const response = await login(baseUrl, 'hod@chuka.ac.ke', PASSWORD);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.tokenType, 'Bearer');
    assert.equal(body.data.expiresIn, 3600);
    assert.equal(body.data.user.role, ROLES.HOD);
    assert.equal(body.data.user.email, 'hod@chuka.ac.ke');
    assert.ok(body.data.accessToken.split('.').length === 3, 'expected a JWT');
    assert.doesNotMatch(JSON.stringify(body), new RegExp(PASSWORD));
  });
});

test('email is case-insensitive but the password is not', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    assert.equal((await login(baseUrl, 'HOD@Chuka.ac.ke', PASSWORD)).status, 200);
    assert.equal((await login(baseUrl, 'hod@chuka.ac.ke', `${PASSWORD}x`)).status, 401);
  });
});

test('wrong password, unknown email and disabled user are indistinguishable', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const cases = [
      ['hod@chuka.ac.ke', 'wrong password'],
      ['nobody@chuka.ac.ke', PASSWORD],
      ['off@chuka.ac.ke', PASSWORD],
    ];

    for (const [email, password] of cases) {
      const response = await login(baseUrl, email, password);
      const body = await response.json();

      assert.equal(response.status, 401, `${email} must not be distinguishable`);
      assert.equal(body.error.code, 'UNAUTHENTICATED');
      assert.equal(body.error.message, 'Invalid email or password');
    }
  });
});

test('login validation rejects malformed input before any password work', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: 'x' }),
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.ok(body.error.details.some((issue) => issue.field === 'email'));
  });
});

test('protected endpoints reject a missing, expired or tampered token', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const noToken = await fetch(`${baseUrl}/api/v1/programmes`);
    assert.equal(noToken.status, 401);
    assert.equal((await noToken.json()).error.code, 'UNAUTHENTICATED');

    const expired = await signTestToken({ expiresIn: '-1m' });
    const expiredResponse = await fetch(`${baseUrl}/api/v1/programmes`, {
      headers: { authorization: `Bearer ${expired}` },
    });
    assert.equal(expiredResponse.status, 401);

    const valid = await signTestToken({ role: ROLES.ADMIN });
    const [header, payload, signature] = valid.split('.');
    const tampered = `${header}.${payload}.${signature.slice(0, -2)}xx`;
    const tamperedResponse = await fetch(`${baseUrl}/api/v1/programmes`, {
      headers: { authorization: `Bearer ${tampered}` },
    });
    assert.equal(tamperedResponse.status, 401);

    const wrongScheme = await fetch(`${baseUrl}/api/v1/programmes`, {
      headers: { authorization: `Basic abc` },
    });
    assert.equal(wrongScheme.status, 401);
  });
});

test('a token signed with another secret is refused', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const token = await signTestToken({ secret: 'a-different-secret-that-is-long-enough' });

    const response = await fetch(`${baseUrl}/api/v1/programmes`, {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(response.status, 401);
  });
});

test('GET /auth/me returns the identity encoded in the token', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: await authHeaderFor(ROLES.DEAN),
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.role, ROLES.DEAN);
  });
});

test('a role from the request body is ignored in favour of the token', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    // HOD token, claiming ADMIN in the body: the HOD role must win.
    const response = await fetch(`${baseUrl}/api/v1/applications/APP-0001/dean-decision`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await authHeaderFor(ROLES.HOD)) },
      body: JSON.stringify({ decision: 'approve', role: 'ADMIN' }),
    });
    const body = await response.json();

    assert.equal(response.status, 403);
    assert.equal(body.error.code, 'FORBIDDEN');
  });
});

test('roles are enforced per endpoint', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    // A student has no business reading programme master data through the portal API.
    const student = await fetch(`${baseUrl}/api/v1/programmes`, {
      headers: await authHeaderFor(ROLES.STUDENT),
    });
    assert.equal(student.status, 403);

    // The Registrar may not generate invoices.
    const registrar = await fetch(`${baseUrl}/api/v1/finance/invoices`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await authHeaderFor(ROLES.REGISTRAR)) },
      body: JSON.stringify({ studentNo: 'ADM0001', semesterCode: '2026S1' }),
    });
    assert.equal(registrar.status, 403);

    // A Finance Officer may not read applications.
    const finance = await fetch(`${baseUrl}/api/v1/applications`, {
      headers: await authHeaderFor(ROLES.FINANCE),
    });
    assert.equal(finance.status, 403);
  });
});

test('a newly created user can sign in without restarting the server', async () => {
  await withAuthApi(async ({ baseUrl, usersFile }) => {
    const { writeFile } = await import('node:fs/promises');
    const { hashPassword } = await import('../../shared/auth/password.js');
    const { readFile } = await import('node:fs/promises');

    const current = JSON.parse(await readFile(usersFile, 'utf8'));
    current.users.push({
      id: 'late-user',
      email: 'registrar@chuka.ac.ke',
      name: 'Late Registrar',
      role: ROLES.REGISTRAR,
      active: true,
      passwordHash: await hashPassword('another long passphrase'),
    });

    // mtime resolution is 1s on some filesystems; make the change observable.
    await new Promise((resolve) => setTimeout(resolve, 20));
    await writeFile(usersFile, JSON.stringify(current, null, 2), 'utf8');

    const response = await login(baseUrl, 'registrar@chuka.ac.ke', 'another long passphrase');
    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.user.role, ROLES.REGISTRAR);
  });
});

test('a broken users file authenticates nobody and does not crash the server', async () => {
  await withAuthApi(async ({ baseUrl, usersFile }) => {
    const { writeFile } = await import('node:fs/promises');
    const { readFile } = await import('node:fs/promises');

    const current = JSON.parse(await readFile(usersFile, 'utf8'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    await writeFile(usersFile, '{"users": [ this is not json', 'utf8');

    const response = await login(baseUrl, 'hod@chuka.ac.ke', PASSWORD);
    assert.equal(response.status, 401);

    // The server is still serving.
    assert.equal((await fetch(`${baseUrl}/health`)).status, 200);
  });
});
