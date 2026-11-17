import test from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT } from 'jose';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { ROLES } from '../../shared/constants/roles.js';
import {
  createTestPortalUsers,
  signTestToken,
  TEST_JWT_SECRET,
} from '../fixtures/auth.fixtures.js';

const PASSWORD = 'correct horse battery staple';
const NEW_PASSWORD = 'a much longer replacement phrase';

/**
 * Boots the real app with a real scrypt verifier over an in-memory stand-in for
 * Business Central's `CHU Portal User` table. The app cannot tell the difference,
 * which is exactly what these tests are about: no JSON file, no fallback store.
 */
async function withAuthApi(fn, { users, env, passwordResetMailer } = {}) {
  const repository = await createTestPortalUsers(
    users ?? [
      { email: 'hod@chuka.ac.ke', name: 'Dr. Otieno', role: ROLES.HOD, password: PASSWORD },
      { email: 'dean@chuka.ac.ke', name: 'Prof. Wanjiru', role: ROLES.DEAN, password: PASSWORD },
      { email: 'admin@chuka.ac.ke', name: 'Sys Admin', role: ROLES.ADMIN, password: PASSWORD },
      { email: 'off@chuka.ac.ke', name: 'Former Staff', role: ROLES.HOD, password: PASSWORD, active: false },
    ],
  );

  const config = parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET, ...env });
  const sentResetEmails = [];
  const resetMailer = passwordResetMailer ?? {
    enabled: true,
    async sendResetLink(message) {
      sentResetEmails.push(message);
    },
  };
  const app = createApp({
    config,
    logger: createNullLogger(),
    userRepository: repository,
    passwordResetMailer: resetMailer,
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn({ baseUrl, repository, config, sentResetEmails });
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

const tokenFor = async (baseUrl, email, password) =>
  (await (await login(baseUrl, email, password)).json()).data.accessToken;

const whoami = (baseUrl, token) =>
  fetch(`${baseUrl}/api/v1/auth/me`, { headers: { authorization: `Bearer ${token}` } });

const logout = (baseUrl, token) =>
  fetch(`${baseUrl}/api/v1/auth/logout`, {
    method: 'POST',
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

const resetPassword = (baseUrl, body) =>
  fetch(`${baseUrl}/api/v1/auth/password/reset`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const completePasswordReset = (baseUrl, body) =>
  fetch(`${baseUrl}/api/v1/auth/password/reset/complete`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const changePassword = (baseUrl, token, body) =>
  fetch(`${baseUrl}/api/v1/auth/password/change`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });

const users = (baseUrl, token, path = '') =>
  fetch(`${baseUrl}/api/v1/users${path}`, {
    headers: { authorization: `Bearer ${token}` },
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

test('the token carries the revocation counter of the BC account', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const token = await tokenFor(baseUrl, 'hod@chuka.ac.ke', PASSWORD);
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());

    assert.equal(payload.ver, 0, 'a new account starts at version 0');
    assert.equal(payload.email, 'hod@chuka.ac.ke');
    assert.equal(payload.role, ROLES.HOD);
  });
});

test('email is case-insensitive but the password is not', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    assert.equal((await login(baseUrl, 'HOD@Chuka.ac.ke', PASSWORD)).status, 200);
    assert.equal((await login(baseUrl, 'hod@chuka.ac.ke', PASSWORD.toUpperCase())).status, 401);
  });
});

test('a wrong password and an unknown email are indistinguishable', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const wrong = await login(baseUrl, 'hod@chuka.ac.ke', 'definitely-wrong');
    const unknown = await login(baseUrl, 'nobody@chuka.ac.ke', PASSWORD);

    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);

    const wrongBody = await wrong.json();
    const unknownBody = await unknown.json();

    assert.equal(wrongBody.error.code, 'UNAUTHENTICATED');
    assert.equal(wrongBody.error.message, unknownBody.error.message);
    assert.equal(wrongBody.error.message, 'Invalid email or password');
  });
});

test('a disabled account cannot sign in', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const response = await login(baseUrl, 'off@chuka.ac.ke', PASSWORD);

    // The password matched, so the account state may be stated honestly instead
    // of pretending the credentials were wrong.
    assert.equal(response.status, 403);
    const body = await response.json();
    assert.equal(body.error.code, 'ACCOUNT_INACTIVE');
    assert.match(body.error.message, /not active yet/);
  });
});

test('a pending student can sign in and keep a working session', async () => {
  await withAuthApi(
    async ({ baseUrl }) => {
      const response = await login(baseUrl, 'applicant@chuka.ac.ke', PASSWORD);
      assert.equal(response.status, 200);

      const body = await response.json();
      assert.equal(body.data.user.role, ROLES.STUDENT);

      // The portal calls /auth/me immediately; an inactive student must not be
      // signed out by that call, or login would bounce straight back to /login.
      const me = await whoami(baseUrl, body.data.accessToken);
      assert.equal(me.status, 200);
      assert.equal((await me.json()).data.role, ROLES.STUDENT);
    },
    {
      users: [
        { email: 'applicant@chuka.ac.ke', name: 'Pending Applicant', role: ROLES.STUDENT, password: PASSWORD, active: false },
      ],
    },
  );
});

test('an account whose credential was never set cannot sign in', async () => {
  await withAuthApi(
    async ({ baseUrl }) => {
      const response = await login(baseUrl, 'new@chuka.ac.ke', 'anything at all');
      assert.equal(response.status, 401);
    },
    { users: [{ email: 'new@chuka.ac.ke', name: 'New Person', role: ROLES.HOD }] },
  );
});

test('missing or invalid credentials are a 400 before any BC call', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    for (const [body, status] of [
      [{}, 400],
      [{ email: 'not-an-email', password: PASSWORD }, 400],
      [{ email: 'hod@chuka.ac.ke' }, 400],
    ]) {
      const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, status, JSON.stringify(body));
    }
  });
});

test('an unauthenticated caller cannot read /me', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    assert.equal((await fetch(`${baseUrl}/api/v1/auth/me`)).status, 401);
    assert.equal((await whoami(baseUrl, 'not.a.jwt')).status, 401);
  });
});

test('/me returns the account profile, never a hash', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const token = await tokenFor(baseUrl, 'admin@chuka.ac.ke', PASSWORD);
    const response = await whoami(baseUrl, token);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.email, 'admin@chuka.ac.ke');
    assert.equal(body.data.role, ROLES.ADMIN);
    assert.equal(body.data.customerNo, null);
    assert.doesNotMatch(JSON.stringify(body), /scrypt\$|passwordHash/);
  });
});

test('logout revokes every token for the account, and only that account', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const first = await tokenFor(baseUrl, 'hod@chuka.ac.ke', PASSWORD);
    const second = await tokenFor(baseUrl, 'hod@chuka.ac.ke', PASSWORD);

    const response = await logout(baseUrl, first);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data.signedOut, true);
    assert.equal(body.data.revoked, true);

    for (const token of [first, second]) {
      assert.equal((await whoami(baseUrl, token)).status, 401);
    }

    assert.equal((await logout(baseUrl, first)).status, 401);

    const fresh = await login(baseUrl, 'hod@chuka.ac.ke', PASSWORD);
    assert.equal(fresh.status, 200);
    assert.equal((await login(baseUrl, 'dean@chuka.ac.ke', PASSWORD)).status, 200);
  });
});

test('disabling an account ends its existing sessions immediately', async () => {
  await withAuthApi(async ({ baseUrl, repository }) => {
    const token = await tokenFor(baseUrl, 'hod@chuka.ac.ke', PASSWORD);
    assert.equal((await whoami(baseUrl, token)).status, 200);

    await repository.update('hod@chuka.ac.ke', { active: false });
    assert.equal((await whoami(baseUrl, token)).status, 401);
  });
});

test('a role change is enforced, not just displayed', async () => {
  await withAuthApi(async ({ baseUrl, repository }) => {
    const token = await tokenFor(baseUrl, 'hod@chuka.ac.ke', PASSWORD);

    await repository.update('hod@chuka.ac.ke', { role: ROLES.REGISTRAR });

    assert.equal((await whoami(baseUrl, token)).status, 401, 'the old token must die');

    const fresh = await (await login(baseUrl, 'hod@chuka.ac.ke', PASSWORD)).json();
    assert.equal(fresh.data.user.role, ROLES.REGISTRAR);
  });
});

test('a legacy token without a revocation counter is still verified by signature', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const legacy = await signTestToken({ email: 'anne@chuka.ac.ke', role: ROLES.ADMIN });
    const response = await whoami(baseUrl, legacy);

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.email, 'anne@chuka.ac.ke');
  });
});

test('login fails clearly when Business Central is not configured — no fallback', async () => {
  const config = parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET });
  const app = createApp({ config, logger: createNullLogger() });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  try {
    const response = await login(`http://127.0.0.1:${port}`, 'admin@chuka.ac.ke', PASSWORD);
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.error.code, 'BC_NOT_CONFIGURED');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('the account survives an API restart because it lives in BC', async () => {
  const repository = await createTestPortalUsers([
    { email: 'admin@chuka.ac.ke', name: 'Sys Admin', role: ROLES.ADMIN, password: PASSWORD },
  ]);
  const config = parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET });

  async function boot() {
    const app = createApp({ config, logger: createNullLogger(), userRepository: repository });
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    return {
      baseUrl: `http://127.0.0.1:${port}`,
      close: () => new Promise((resolve) => server.close(resolve)),
    };
  }

  const first = await boot();
  const token = await tokenFor(first.baseUrl, 'admin@chuka.ac.ke', PASSWORD);
  await first.close();

  const second = await boot();
  try {
    assert.equal((await whoami(second.baseUrl, token)).status, 200, 'same secret, same account');
    assert.equal((await login(second.baseUrl, 'admin@chuka.ac.ke', PASSWORD)).status, 200);
  } finally {
    await second.close();
  }
});

test('email-verified password reset changes the password and revokes old sessions', async () => {
  await withAuthApi(async ({ baseUrl, sentResetEmails }) => {
    const oldToken = await tokenFor(baseUrl, 'hod@chuka.ac.ke', PASSWORD);

    const response = await resetPassword(baseUrl, {
      email: 'hod@chuka.ac.ke',
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.data, { requested: true });
    assert.equal(sentResetEmails.length, 1);
    assert.equal(sentResetEmails[0].user.email, 'hod@chuka.ac.ke');
    assert.doesNotMatch(JSON.stringify(body), /hod@chuka\.ac\.ke|token/i);

    const token = sentResetEmails[0].token;
    const complete = await completePasswordReset(baseUrl, { token, newPassword: NEW_PASSWORD });
    assert.equal(complete.status, 200);
    assert.equal((await login(baseUrl, 'hod@chuka.ac.ke', PASSWORD)).status, 401, 'old password is dead');
    assert.equal((await login(baseUrl, 'hod@chuka.ac.ke', NEW_PASSWORD)).status, 200);
    assert.equal((await whoami(baseUrl, oldToken)).status, 401, 'old token is dead');

    const replay = await completePasswordReset(baseUrl, { token, newPassword: `${NEW_PASSWORD}!` });
    assert.equal(replay.status, 401, 'a successful reset invalidates its link');
  });
});

test('a reset link can only be claimed once, including concurrent submissions', async () => {
  await withAuthApi(async ({ baseUrl, sentResetEmails }) => {
    await resetPassword(baseUrl, { email: 'hod@chuka.ac.ke' });
    const token = sentResetEmails[0].token;
    const requests = await Promise.all([
      completePasswordReset(baseUrl, { token, newPassword: NEW_PASSWORD }),
      completePasswordReset(baseUrl, { token, newPassword: `${NEW_PASSWORD}!` }),
    ]);

    assert.deepEqual(requests.map((response) => response.status).sort(), [200, 401]);
    const firstPassword = await login(baseUrl, 'hod@chuka.ac.ke', NEW_PASSWORD);
    const secondPassword = await login(baseUrl, 'hod@chuka.ac.ke', `${NEW_PASSWORD}!`);
    assert.notEqual(firstPassword.status, secondPassword.status);
  });
});

test('a reset request for an unknown account is indistinguishable and sends no email', async () => {
  await withAuthApi(async ({ baseUrl, repository, sentResetEmails }) => {
    const known = await resetPassword(baseUrl, { email: 'hod@chuka.ac.ke' });
    const response = await resetPassword(baseUrl, { email: 'ghost@chuka.ac.ke' });
    const body = await response.json();
    const knownBody = await known.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body, knownBody);
    assert.equal(body.data.requested, true);
    assert.equal(sentResetEmails.length, 1, 'only the active known account receives an email');
    assert.equal(await repository.findByEmail('ghost@chuka.ac.ke'), undefined);
  });
});

test('the legacy anonymous password-setting request is rejected', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const response = await resetPassword(baseUrl, { email: 'hod@chuka.ac.ke', newPassword: 'short' });

    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'VALIDATION_ERROR');
  });
});

test('password reset requests are rate limited per caller and account', async () => {
  await withAuthApi(
    async ({ baseUrl, sentResetEmails }) => {
      const statuses = [];
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const response = await resetPassword(baseUrl, { email: 'hod@chuka.ac.ke' });
        statuses.push(response.status);
      }

      assert.deepEqual(statuses, [200, 200, 429]);
      assert.equal(sentResetEmails.length, 2);
    },
    { env: { AUTH_RESET_MAX_PER_HOUR: '2' } },
  );
});

test('disabled accounts receive the generic reset response but no email', async () => {
  await withAuthApi(async ({ baseUrl, sentResetEmails }) => {
    const response = await resetPassword(baseUrl, { email: 'off@chuka.ac.ke' });
    assert.equal(response.status, 200);
    assert.equal(sentResetEmails.length, 0);
  });
});

test('reset completion rejects invalid and expired tokens', async () => {
  await withAuthApi(async ({ baseUrl, config }) => {
    const empty = await completePasswordReset(baseUrl, { token: '', newPassword: NEW_PASSWORD });
    assert.equal(empty.status, 400, 'empty token is rejected by request validation');
    const invalid = await completePasswordReset(baseUrl, {
      token: 'not-a-token',
      newPassword: NEW_PASSWORD,
    });
    assert.equal(invalid.status, 401);

    const now = Math.floor(Date.now() / 1000);
    const expiredToken = await new SignJWT({
      email: 'hod@chuka.ac.ke',
      ver: 0,
      purpose: 'password-reset',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('11111111-1111-1111-1111-000000000001')
      .setIssuer(config.auth.issuer)
      .setAudience(config.auth.audience)
      .setIssuedAt(now - 120)
      .setExpirationTime(now - 60)
      .sign(new TextEncoder().encode(TEST_JWT_SECRET));
    const expired = await completePasswordReset(baseUrl, {
      token: expiredToken,
      newPassword: NEW_PASSWORD,
    });
    assert.equal(expired.status, 401);
  });
});

test('reset requests fail explicitly when email is not configured or delivery fails', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const response = await resetPassword(baseUrl, { email: 'hod@chuka.ac.ke' });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.code, 'EMAIL_NOT_CONFIGURED');
  }, { passwordResetMailer: { enabled: false } });

  await withAuthApi(async ({ baseUrl }) => {
    const response = await resetPassword(baseUrl, { email: 'hod@chuka.ac.ke' });
    assert.equal(response.status, 502);
    assert.equal((await response.json()).error.code, 'EMAIL_DELIVERY_FAILED');
  }, {
    passwordResetMailer: {
      enabled: true,
      async sendResetLink() { throw new Error('test SMTP failure'); },
    },
  });
});

test('an authenticated password change requires the current password', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const token = await tokenFor(baseUrl, 'hod@chuka.ac.ke', PASSWORD);

    const wrong = await changePassword(baseUrl, token, {
      currentPassword: 'not the password',
      newPassword: NEW_PASSWORD,
    });
    assert.equal(wrong.status, 400);
    assert.equal((await wrong.json()).error.details[0].field, 'currentPassword');

    const ok = await changePassword(baseUrl, token, {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    const body = await ok.json();

    assert.equal(ok.status, 200);
    assert.ok(body.data.accessToken.split('.').length === 3);
    assert.equal((await whoami(baseUrl, body.data.accessToken)).status, 200, 'new token works');
    assert.equal((await whoami(baseUrl, token)).status, 401, 'old token is revoked');
    assert.equal((await login(baseUrl, 'hod@chuka.ac.ke', PASSWORD)).status, 401);
    assert.equal((await login(baseUrl, 'hod@chuka.ac.ke', NEW_PASSWORD)).status, 200);
  });
});

test('password change without a token is rejected', async () => {
  await withAuthApi(async ({ baseUrl }) => {
    const response = await fetch(`${baseUrl}/api/v1/auth/password/change`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD }),
    });

    assert.equal(response.status, 401);
  });
});
