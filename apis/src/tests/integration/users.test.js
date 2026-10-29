import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { ROLES } from '../../shared/constants/roles.js';
import {
  authHeaderFor,
  createTestPortalUsers,
  TEST_JWT_SECRET,
} from '../fixtures/auth.fixtures.js';

const PASSWORD = 'correct horse battery staple';

async function withUsersApi(fn) {
  const repository = await createTestPortalUsers([
    { email: 'admin@chuka.ac.ke', name: 'Sys Admin', role: ROLES.ADMIN, password: PASSWORD },
    { email: 'hod@chuka.ac.ke', name: 'Dr. Otieno', role: ROLES.HOD, password: PASSWORD },
    { email: 'lect@chuka.ac.ke', name: 'Ms. Lecturer', role: ROLES.LECTURER, password: PASSWORD },
  ]);

  const app = createApp({
    config: parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET }),
    logger: createNullLogger(),
    userRepository: repository,
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn({ baseUrl, repository });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const asAdmin = () => authHeaderFor(ROLES.ADMIN);

const getJson = (url, headers) => fetch(url, { headers });

const postJson = (url, body, headers) =>
  fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

test('an administrator can list portal users and never sees credential material', async () => {
  await withUsersApi(async ({ baseUrl }) => {
    const response = await getJson(`${baseUrl}/api/v1/users`, await asAdmin());
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.length, 3);
    assert.equal(body.meta.page.returned, 3);
    assert.deepEqual(
      body.data.map((user) => user.email).sort(),
      ['admin@chuka.ac.ke', 'hod@chuka.ac.ke', 'lect@chuka.ac.ke'],
    );
    assert.doesNotMatch(JSON.stringify(body), /scrypt\$|passwordHash|"password"/i);
  });
});

test('a single user can be read by email', async () => {
  await withUsersApi(async ({ baseUrl }) => {
    const response = await getJson(
      `${baseUrl}/api/v1/users/${encodeURIComponent('hod@chuka.ac.ke')}`,
      await asAdmin(),
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.role, ROLES.HOD);
    assert.equal(body.data.active, true);
  });
});

test('an unknown user is a 404, not an empty account', async () => {
  await withUsersApi(async ({ baseUrl }) => {
    const response = await getJson(`${baseUrl}/api/v1/users/nobody%40chuka.ac.ke`, await asAdmin());
    assert.equal(response.status, 404);
  });
});

test('creating a user sets the temporary password and never returns it', async () => {
  await withUsersApi(async ({ baseUrl, repository }) => {
    const response = await postJson(
      `${baseUrl}/api/v1/users`,
      {
        email: 'new.registrar@chuka.ac.ke',
        name: 'New Registrar',
        role: ROLES.REGISTRAR,
        department: 'Registry',
        phoneNo: '+254700000000',
      },
      await asAdmin(),
    );
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.data.role, ROLES.REGISTRAR);
    assert.equal(body.data.active, true);

    const stored = await repository.findByEmail('new.registrar@chuka.ac.ke');
    assert.ok(stored, 'the account is in the store, not only in the response');
    assert.equal(stored.tokenVersion, 1, 'setting the initial credential raises the version');
    assert.equal(await repository.passwordMatches('new.registrar@chuka.ac.ke', '12345678'), true);

    // The administrator tells the user the credential; it never travels in the response.
    assert.doesNotMatch(JSON.stringify(body), /12345678|scrypt\$|passwordHash|"password"/i);
  });
});

test('a role change through the API revokes existing sessions', async () => {
  await withUsersApi(async ({ baseUrl, repository }) => {
    const before = await repository.findByEmail('hod@chuka.ac.ke');

    const response = await postJson(
      `${baseUrl}/api/v1/users/${encodeURIComponent('hod@chuka.ac.ke')}`,
      { role: ROLES.DEAN, faculty: 'Faculty of Science' },
      await asAdmin(),
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.role, ROLES.DEAN);

    const after = await repository.findByEmail('hod@chuka.ac.ke');
    assert.equal(after.tokenVersion, before.tokenVersion + 1);
  });
});

test('deactivating an account is persisted', async () => {
  await withUsersApi(async ({ baseUrl, repository }) => {
    const response = await postJson(
      `${baseUrl}/api/v1/users/${encodeURIComponent('lect@chuka.ac.ke')}`,
      { active: false },
      await asAdmin(),
    );

    assert.equal(response.status, 200);
    assert.equal((await repository.findByEmail('lect@chuka.ac.ke')).active, false);
  });
});

test('the two new roles are accepted, and an unknown one is not', async () => {
  await withUsersApi(async ({ baseUrl }) => {
    const viceChancellor = await postJson(
      `${baseUrl}/api/v1/users`,
      { email: 'vc@chuka.ac.ke', name: 'Prof. VC', role: ROLES.VICE_CHANCELLOR },
      await asAdmin(),
    );
    assert.equal(viceChancellor.status, 201);
    assert.equal((await viceChancellor.json()).data.role, ROLES.VICE_CHANCELLOR);

    const unknown = await postJson(
      `${baseUrl}/api/v1/users`,
      { email: 'x@chuka.ac.ke', name: 'X', role: 'SUPERUSER' },
      await asAdmin(),
    );
    assert.equal(unknown.status, 400);
    assert.equal((await unknown.json()).error.code, 'VALIDATION_ERROR');
  });
});

test('the screen rules are enforced: HOD needs a department, Dean needs a faculty', async () => {
  await withUsersApi(async ({ baseUrl }) => {
    const hod = await postJson(
      `${baseUrl}/api/v1/users`,
      { email: 'h2@chuka.ac.ke', name: 'H Two', role: ROLES.HOD },
      await asAdmin(),
    );
    assert.equal(hod.status, 400);
    assert.equal((await hod.json()).error.details[0].field, 'department');

    const dean = await postJson(
      `${baseUrl}/api/v1/users`,
      { email: 'd2@chuka.ac.ke', name: 'D Two', role: ROLES.DEAN },
      await asAdmin(),
    );
    assert.equal(dean.status, 400);
    assert.equal((await dean.json()).error.details[0].field, 'faculty');
  });
});

test('only an administrator can manage portal accounts', async () => {
  await withUsersApi(async ({ baseUrl }) => {
    for (const role of [ROLES.HOD, ROLES.REGISTRAR, ROLES.LECTURER, ROLES.STUDENT]) {
      const headers = await authHeaderFor(role);

      assert.equal((await getJson(`${baseUrl}/api/v1/users`, headers)).status, 403, role);
      assert.equal(
        (
          await postJson(
            `${baseUrl}/api/v1/users`,
            { email: 'sneak@chuka.ac.ke', name: 'Sneak', role: ROLES.ADMIN },
            headers,
          )
        ).status,
        403,
        role,
      );
    }
  });
});

test('a caller cannot make themselves an administrator', async () => {
  await withUsersApi(async ({ baseUrl, repository }) => {
    const registrar = await repository.create({
      email: 'reg@chuka.ac.ke',
      name: 'Registrar',
      role: ROLES.REGISTRAR,
    });

    const response = await postJson(
      `${baseUrl}/api/v1/users/${encodeURIComponent(registrar.email)}`,
      { role: ROLES.ADMIN },
      await authHeaderFor(ROLES.REGISTRAR),
    );

    assert.equal(response.status, 403);
    assert.equal((await repository.findByEmail(registrar.email)).role, ROLES.REGISTRAR);
  });
});
