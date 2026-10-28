import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createNullLogger } from '../../shared/utils/logger.js';

async function withApp(fn) {
  const app = createApp({ config: parseEnv({ PORT: '3999' }), logger: createNullLogger() });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();

  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('serves a valid OpenAPI document describing the implemented endpoints', async () => {
  await withApp(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/docs/openapi.json`);
    const spec = await response.json();

    assert.equal(response.status, 200);
    assert.equal(spec.openapi, '3.0.3');

    const expectedPaths = [
      '/health',
      '/api/v1/auth/login',
      '/api/v1/auth/me',
      '/api/v1/registrations',
      '/api/v1/registrations/{registrationNo}/units',
      '/api/v1/registrations/{registrationNo}/commit',
      '/api/v1/registrations/student/{no}',
      '/api/v1/finance/invoices',
      '/api/v1/finance/credit-memos',
      '/api/v1/applications/{applicationNo}/submit',
      '/api/v1/applications/{applicationNo}/hod-decision',
      '/api/v1/applications/{applicationNo}/dean-decision',
      '/api/v1/applications/{applicationNo}/student',
      '/api/v1/programmes',
      '/api/v1/programmes/{code}',
      '/api/v1/academic-years',
      '/api/v1/academic-years/{code}',
      '/api/v1/semesters',
      '/api/v1/semesters/{code}',
      '/api/v1/units',
      '/api/v1/units/{code}',
      '/api/v1/applications',
      '/api/v1/applications/{applicationNo}',
      '/api/v1/students',
      '/api/v1/students/{no}',
      '/api/v1/charges',
      '/api/v1/charges/{chargeCode}',
      '/api/v1/invoice-links',
    ];

    assert.deepEqual(Object.keys(spec.paths).sort(), expectedPaths.sort());
    assert.equal(spec.servers[0].url, 'http://localhost:3999');
    assert.ok(spec.components.securitySchemes.bearerAuth, 'bearer auth must be documented');

    // Only health and login may be anonymous; everything else inherits the global
    // bearer requirement.
    assert.deepEqual(spec.paths['/health'].get.security, []);
    assert.deepEqual(spec.paths['/api/v1/auth/login'].post.security, []);
    assert.equal(spec.paths['/api/v1/programmes'].get.security, undefined);
    assert.deepEqual(spec.security, [{ bearerAuth: [] }]);
    for (const schema of [
      'Programme',
      'AcademicYear',
      'Semester',
      'Unit',
      'Application',
      'Student',
      'Charge',
      'InvoiceLink',
      'ErrorResponse',
    ]) {
      assert.ok(spec.components.schemas[schema], `missing schema ${schema}`);
    }

    // Every documented operation carries a summary and tags.
    for (const [path, operations] of Object.entries(spec.paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        assert.ok(operation.summary, `${method.toUpperCase()} ${path} has no summary`);
        assert.ok(operation.tags?.length, `${method.toUpperCase()} ${path} has no tag`);
        assert.ok(operation.responses, `${method.toUpperCase()} ${path} has no responses`);
      }
    }
  });
});

test('serves the Swagger UI page', async () => {
  await withApp(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/docs/`);

    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.match(await response.text(), /swagger-ui/i);
  });
});
