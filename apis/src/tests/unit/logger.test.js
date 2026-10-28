import test from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from '../../shared/utils/logger.js';

function capture(level) {
  const lines = [];
  const logger = createLogger({ level, write: (line) => lines.push(JSON.parse(line)) });
  return { logger, lines };
}

test('writes one JSON object per line with the bound context', () => {
  const { logger, lines } = capture('info');

  logger.child({ requestId: 'abc' }).info('hello', { status: 200 });

  assert.equal(lines.length, 1);
  assert.equal(lines[0].level, 'info');
  assert.equal(lines[0].msg, 'hello');
  assert.equal(lines[0].requestId, 'abc');
  assert.equal(lines[0].status, 200);
  assert.ok(lines[0].ts);
});

test('redacts anything that looks like a credential', () => {
  const { logger, lines } = capture('info');

  logger.info('auth', {
    password: 'p',
    accessKey: 'k',
    authorization: 'Basic xyz',
    clientSecret: 's',
    nested: { token: 't', safe: 'ok' },
  });

  assert.equal(lines[0].password, '[redacted]');
  assert.equal(lines[0].accessKey, '[redacted]');
  assert.equal(lines[0].authorization, '[redacted]');
  assert.equal(lines[0].clientSecret, '[redacted]');
  assert.equal(lines[0].nested.token, '[redacted]');
  assert.equal(lines[0].nested.safe, 'ok');
});

test('drops lines below the configured level', () => {
  const { logger, lines } = capture('warn');

  logger.debug('noise');
  logger.info('noise');
  logger.warn('kept');

  assert.equal(lines.length, 1);
  assert.equal(lines[0].msg, 'kept');
});
