import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthStrategy, createBasicAuthStrategy } from '../../integrations/business-central/bc.auth.js';
import { createTestBcConfig, TEST_ACCESS_KEY } from '../fixtures/bc.fixtures.js';

test('builds an HTTP Basic header from the web service access key', () => {
  const auth = createBasicAuthStrategy({ username: 'svc.api@chuka.ac.ke', accessKey: 'abc123' });

  assert.equal(auth.mode, 'basic');
  assert.equal(
    auth.headers().authorization,
    `Basic ${Buffer.from('svc.api@chuka.ac.ke:abc123').toString('base64')}`,
  );
});

test('never exposes the access key, not even in its safe description', () => {
  const auth = createAuthStrategy(createTestBcConfig());

  assert.doesNotMatch(auth.describe(), new RegExp(TEST_ACCESS_KEY));
  assert.match(auth.describe(), /svc\.api@chuka\.ac\.ke/);
  assert.doesNotMatch(JSON.stringify(auth.headers()), /svc\.api/);
});

test('refuses to build a strategy without credentials', () => {
  assert.throws(() => createBasicAuthStrategy({ username: '', accessKey: 'x' }), /BC_USERNAME/);
  assert.throws(() => createBasicAuthStrategy({ username: 'x', accessKey: '' }), /BC_ACCESS_KEY/);
});

test('refuses an unsupported auth mode', () => {
  assert.throws(() => createAuthStrategy(createTestBcConfig({ authMode: 'ntlm' })), /Unsupported BC_AUTH_MODE/);
});
