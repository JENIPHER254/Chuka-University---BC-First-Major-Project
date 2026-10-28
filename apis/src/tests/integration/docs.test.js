import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_PREFIX, createApp } from '../../app.js';
import { parseEnv } from '../../config/env.js';
import { createNullLogger } from '../../shared/utils/logger.js';

/**
 * The documentation is checked against the code, not against a list that a
 * developer has to remember to extend: the expected operations are read from the
 * router files and the mount table in app.js. A route added to a mounted router
 * without a matching spec entry therefore fails this test.
 *
 * app.js is parsed rather than introspected because Express 5 does not expose a
 * mounted router's path on its layer.
 */
const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), '../..');
const MODULES_DIR = join(SRC_DIR, 'modules');
const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'];

/** Every `*.routes.js` file below src/modules, at any depth. */
function routeFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return routeFiles(full);
    return entry.name.endsWith('.routes.js') ? [full] : [];
  });
}

/** Factory name (`createProgrammesRouter`) → the relative paths it registers. */
function routersByFactory() {
  const routers = new Map();

  for (const file of routeFiles(MODULES_DIR)) {
    const source = readFileSync(file, 'utf8');
    const factory = source.match(/export function (create\w+Router)/)?.[1];
    if (!factory) continue;

    routers.set(
      factory,
      [...source.matchAll(/router\.(get|post|put|patch|delete)\(\s*'([^']*)'/g)].map(
        ([, method, path]) => ({ method: method.toUpperCase(), path }),
      ),
    );
  }

  return routers;
}

/** Mount points declared in app.js, e.g. `api.use('/programmes', createProgrammesRouter(…)`. */
function mounts() {
  const source = readFileSync(join(SRC_DIR, 'app.js'), 'utf8');
  const pattern =
    /(app|api)\.use\(\s*(?:'([^']+)'|`\$\{API_PREFIX\}([^`]*)`)\s*,\s*(create\w+Router)\(/g;

  return [...source.matchAll(pattern)].map(([, receiver, literal, suffix, factory]) => {
    // Routers mounted on `api` are relative to API_PREFIX; routers mounted on
    // `app` carry their own absolute path (the auth router spells API_PREFIX out).
    if (literal !== undefined) {
      return { factory, prefix: receiver === 'api' ? `${API_PREFIX}${literal}` : literal };
    }
    return { factory, prefix: `${API_PREFIX}${suffix ?? ''}` };
  });
}

/** `GET /api/v1/programmes` style operations that the application really serves. */
// (Reads are POSTs now — the walker below only records the method each router declares.)
function implementedOperations() {
  const routers = routersByFactory();

  return mounts()
    // Swagger UI and the raw document are served at /docs but are not part of the
    // documented API contract.
    .filter(({ factory }) => factory !== 'createDocsRouter')
    .flatMap(({ factory, prefix }) =>
      (routers.get(factory) ?? []).map(({ method, path }) => {
        const full = path === '/' ? prefix : `${prefix}${path}`;
        return `${method} ${full.replace(/:([A-Za-z0-9_]+)/g, '{$1}')}`;
      }),
    )
    .sort();
}

function documentedOperations(spec) {
  return Object.entries(spec.paths)
    .flatMap(([path, pathItem]) =>
      HTTP_METHODS.filter((method) => pathItem[method]).map(
        (method) => `${method.toUpperCase()} ${path}`,
      ),
    )
    .sort();
}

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

    // The spec must describe exactly the routes the routers register — no more
    // (an endpoint that does not exist) and no less (a route nobody documented).
    assert.deepEqual(
      documentedOperations(spec),
      implementedOperations(),
      'the OpenAPI document and the mounted routers disagree',
    );

    assert.equal(spec.servers[0].url, 'http://localhost:3999');
    assert.ok(spec.components.securitySchemes.bearerAuth, 'bearer auth must be documented');

    // Only health and login may be anonymous; everything else inherits the global
    // bearer requirement.
    assert.deepEqual(spec.paths['/health'].get.security, []);
    assert.deepEqual(spec.paths['/api/v1/auth/login'].post.security, []);
    assert.equal(spec.paths['/api/v1/programmes/list'].post.security, undefined);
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
    for (const [path, pathItem] of Object.entries(spec.paths)) {
      for (const method of HTTP_METHODS.filter((m) => pathItem[m])) {
        const operation = pathItem[method];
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
