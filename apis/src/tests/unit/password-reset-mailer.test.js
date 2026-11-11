import test from 'node:test';
import assert from 'node:assert/strict';
import { createPasswordResetMailer } from '../../modules/auth/password-reset-mailer.js';

test('password recovery email points to the Student Portal with the token in the URL fragment', async () => {
  const messages = [];
  const mailer = createPasswordResetMailer({
    mail: {
      host: 'smtp.example.test',
      port: 465,
      secure: true,
      user: 'mailer@example.test',
      appPassword: 'test-secret',
      from: 'mailer@example.test',
    },
    portalUrl: 'http://localhost:3002/',
    transportFactory: () => ({
      async sendMail(message) {
        messages.push(message);
      },
    }),
  });

  assert.equal(mailer.enabled, true);
  await mailer.sendResetLink({
    user: { id: 'user-id', name: 'Student User', email: 'student@example.test' },
    token: 'signed.reset.token',
  });

  assert.equal(messages.length, 1);
  assert.equal(messages[0].to, 'student@example.test');
  const link = messages[0].text.split('\n').find((line) => line.startsWith('http'));
  const url = new URL(link);
  assert.equal(url.origin, 'http://localhost:3002');
  assert.equal(url.pathname, '/reset-password');
  assert.equal(url.search, '');
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('token'), 'signed.reset.token');
});

test('student account setup email explains approval gating and uses the secure setup link', async () => {
  const messages = [];
  const mailer = createPasswordResetMailer({
    mail: {
      host: 'smtp.example.test',
      port: 465,
      secure: true,
      user: 'mailer@example.test',
      appPassword: 'test-secret',
      from: 'mailer@example.test',
    },
    portalUrl: 'http://localhost:3002',
    transportFactory: () => ({
      async sendMail(message) {
        messages.push(message);
      },
    }),
  });

  await mailer.sendSetupLink({
    user: { id: 'student-id', name: 'Student User', email: 'student@example.test' },
    token: 'signed.setup.token',
  });

  assert.equal(messages.length, 1);
  assert.equal(messages[0].to, 'student@example.test');
  assert.match(messages[0].subject, /Set up your Chuka University Student Portal account/);
  assert.match(messages[0].text, /available for sign-in after your application is approved/);
  const link = messages[0].text.split('\n').find((line) => line.startsWith('http'));
  assert.equal(new URLSearchParams(new URL(link).hash.slice(1)).get('token'), 'signed.setup.token');
});
