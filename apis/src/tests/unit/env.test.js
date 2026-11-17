import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv } from '../../config/env.js';

test('applies development defaults and reports BC as unconfigured', () => {
  const config = parseEnv({});

  assert.equal(config.env, 'development');
  assert.equal(config.port, 3001);
  assert.equal(config.host, '127.0.0.1', 'loopback by default: the API exposes personal data');
  assert.equal(config.logLevel, 'info');
  assert.deepEqual(config.corsOrigins, ['http://localhost:3000', 'http://localhost:3002']);
  assert.equal(config.bc.configured, false);
  assert.equal(config.bc.api.publisher, 'chukauniversity');
  assert.equal(config.bc.api.version, 'v1.0');
  assert.equal(config.bc.actionService, 'admissionActions');
});

test('treats empty strings from an unfilled .env as absent', () => {
  const config = parseEnv({ BC_COMPANY_ID: '  ', BC_USERNAME: '', BC_ACCESS_KEY: '' });

  assert.equal(config.bc.companyId, undefined);
  assert.equal(config.bc.username, undefined);
  assert.equal(config.bc.configured, false);
});

test('bc is configured only when URL, company id, company name and credentials exist', () => {
  const complete = {
    BC_BASE_URL: 'http://localhost:7048/BC260',
    BC_COMPANY_ID: '11111111-2222-3333-4444-555555555555',
    BC_COMPANY_NAME: 'Chuka University',
    BC_USERNAME: 'svc.api@chuka.ac.ke',
    BC_ACCESS_KEY: 'secret',
  };

  assert.equal(parseEnv(complete).bc.configured, true);

  for (const missing of Object.keys(complete)) {
    const partial = { ...complete };
    delete partial[missing];
    assert.equal(parseEnv(partial).bc.configured, false, `expected unconfigured without ${missing}`);
  }
});

test('an empty SMTP_FROM falls back to the authenticated SMTP user', () => {
  const config = parseEnv({
    SMTP_USER: 'portal@chuka.ac.ke',
    SMTP_APP_PASSWORD: 'app-password',
    SMTP_FROM: '',
  });

  assert.equal(config.mail.from, 'portal@chuka.ac.ke');
});

test('rejects an invalid port with a readable message', () => {
  assert.throws(() => parseEnv({ PORT: '70000' }), /PORT/);
  assert.throws(() => parseEnv({ PORT: 'abc' }), /PORT/);
});

test('rejects a BC_BASE_URL that is not an absolute http(s) URL', () => {
  assert.throws(() => parseEnv({ BC_BASE_URL: 'localhost:7048/BC260' }), /BC_BASE_URL/);
  assert.throws(() => parseEnv({ BC_BASE_URL: 'ftp://localhost/BC260' }), /BC_BASE_URL/);
});

test('splits multiple CORS origins', () => {
  const config = parseEnv({ CORS_ORIGIN: 'http://localhost:3000, https://portal.chuka.ac.ke' });

  assert.deepEqual(config.corsOrigins, ['http://localhost:3000', 'https://portal.chuka.ac.ke']);
});

test('rejects an unsupported authentication mode', () => {
  assert.throws(() => parseEnv({ BC_AUTH_MODE: 'oauth' }), /BC_AUTH_MODE/);
});

test('ntlm mode requires a password instead of an access key', () => {
  const base = {
    BC_BASE_URL: 'http://localhost:7048/BC260',
    BC_COMPANY_ID: '11111111-2222-3333-4444-555555555555',
    BC_COMPANY_NAME: 'Chuka University',
    BC_USERNAME: 'CHUKA\\svc.api',
    BC_AUTH_MODE: 'ntlm',
  };

  const withoutPassword = parseEnv(base);
  assert.equal(withoutPassword.bc.configured, false);
  assert.deepEqual(withoutPassword.bc.missing, ['BC_PASSWORD']);
  assert.equal(withoutPassword.bc.username, 'svc.api');
  assert.equal(withoutPassword.bc.domain, 'CHUKA');

  const withPassword = parseEnv({ ...base, BC_PASSWORD: 'secret', BC_DOMAIN: 'CHUKA' });
  assert.equal(withPassword.bc.configured, true);
  assert.equal(withPassword.bc.domain, 'CHUKA');
});

test('rejects conflicting NTLM username and domain settings', () => {
  assert.throws(
    () => parseEnv({
      BC_USERNAME: 'CHUKA\\svc.api',
      BC_DOMAIN: 'OTHER',
      BC_AUTH_MODE: 'ntlm',
    }),
    /BC_USERNAME: domain prefix conflicts with BC_DOMAIN/,
  );
});

test('is deeply frozen so no module can mutate configuration at runtime', () => {
  const config = parseEnv({});

  assert.throws(() => {
    'use strict';
    config.bc.api.version = 'v9.9';
  }, TypeError);
});
