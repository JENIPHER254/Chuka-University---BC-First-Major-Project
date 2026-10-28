import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createNullLogger } from '../../shared/utils/logger.js';
import { requestId } from '../../middleware/requestId.js';
import { createErrorHandler } from '../../middleware/errorHandler.js';
import { ValidationError } from '../../shared/errors/app-error.js';
import { authHeaderFor, TEST_JWT_SECRET } from '../fixtures/auth.fixtures.js';

/** Bind the app to an ephemeral port so the tests exercise real HTTP. */
async function startServer(app) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function withApp(fn, { config = parseEnv({ AUTH_JWT_SECRET: TEST_JWT_SECRET }) } = {}) {
  const app = createApp({ config, logger: createNullLogger() });
  const server = await startServer(app);
  try {
    await fn(server.baseUrl);
  } finally {
    await server.close();
  }
}

test('GET /health reports liveness and whether BC is configured', async () => {
  await withApp(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.status, 'ok');
    assert.equal(body.data.bcConfigured, false);
    assert.equal(body.data.environment, 'development');
    assert.match(response.headers.get('x-request-id'), /^[0-9a-f-]{36}$/);
  });
});

test('echoes a valid caller correlation id and replaces an unsafe one', async () => {
  await withApp(async (baseUrl) => {
    const echoed = await fetch(`${baseUrl}/health`, {
      headers: { 'x-request-id': 'frontend-req-1234' },
    });
    assert.equal(echoed.headers.get('x-request-id'), 'frontend-req-1234');

    const replaced = await fetch(`${baseUrl}/health`, {
      headers: { 'x-request-id': 'bad id with spaces' },
    });
    assert.notEqual(replaced.headers.get('x-request-id'), 'bad id with spaces');
    assert.match(replaced.headers.get('x-request-id'), /^[0-9a-f-]{36}$/);
  });
});

test('returns the standard error envelope for an unknown route', async () => {
  await withApp(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/nope`, { headers: await authHeaderFor('ADMIN') });
    const body = await response.json();

    assert.equal(response.status, 404);
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'NOT_FOUND');
    assert.match(body.error.message, /No route matches GET \/api\/v1\/nope/);
    assert.ok(body.error.requestId);
  });
});

test('an unknown API path is a 401 without a token, so routes are not enumerable', async () => {
  await withApp(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/nope`);

    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, 'UNAUTHENTICATED');
  });
});

test('rejects malformed JSON with 400 rather than 500', async () => {
  await withApp(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"broken": ',
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.equal(body.error.message, 'The request body is not valid JSON');
  });
});

test('allows only the configured CORS origin', async () => {
  await withApp(async (baseUrl) => {
    const allowed = await fetch(`${baseUrl}/health`, {
      headers: { origin: 'http://localhost:3000' },
    });
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:3000');

    const blocked = await fetch(`${baseUrl}/health`, {
      headers: { origin: 'http://evil.example' },
    });
    assert.equal(blocked.headers.get('access-control-allow-origin'), null);
  });
});

test('an unexpected error becomes a generic 500 with no internals exposed', async () => {
  const app = express();
  app.use(requestId);
  app.get('/boom', async () => {
    throw new Error('SQL password is hunter2 on server BC260\\PROD');
  });
  app.use(createErrorHandler({ logger: createNullLogger() }));

  const server = await startServer(app);
  try {
    const response = await fetch(`${server.baseUrl}/boom`);
    const body = await response.json();

    // Proves Express 5 forwards rejected async handlers to the error middleware.
    assert.equal(response.status, 500);
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'INTERNAL_ERROR');
    assert.equal(body.error.message, 'An unexpected error occurred. Please try again later.');
    assert.doesNotMatch(JSON.stringify(body), /hunter2|BC260|SQL/);
    assert.ok(body.error.requestId);
  } finally {
    await server.close();
  }
});

test('application errors keep their status, code and field details', async () => {
  const app = express();
  app.use(requestId);
  app.get('/invalid', async () => {
    throw new ValidationError('The request contains invalid fields', [
      { field: 'programmeCode', message: 'Programme code is required' },
    ]);
  });
  app.use(createErrorHandler({ logger: createNullLogger() }));

  const server = await startServer(app);
  try {
    const response = await fetch(`${server.baseUrl}/invalid`);
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(body.error.details, [
      { field: 'programmeCode', message: 'Programme code is required' },
    ]);
  } finally {
    await server.close();
  }
});
