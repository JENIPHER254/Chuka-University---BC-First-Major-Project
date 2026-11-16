#!/usr/bin/env node
/**
 * Read-only Business Central probe (Phase 3).
 *
 * Verifies connectivity and the *actual* contract of the BC260 instance before
 * any endpoint depends on it. It performs reads only — no action is invoked, no
 * record is written — so it is safe to run against a live company at any time.
 *
 *   node scripts/bc-probe.js
 *
 * Steps:
 *   1. configuration summary (no secrets printed)
 *   2. authentication scheme the server offers (unauthenticated request)
 *   3. custom API metadata  → do the 10 expected entity sets exist?
 *   4. company discovery    → what is the real BC_COMPANY_ID?
 *   5. custom API pages     → does `programmes` answer?
 *   6. ODataV4 metadata     → is codeunit 50122 published as a web service?
 *
 * Exit codes: 0 = all critical checks passed, 1 = a critical check failed.
 */
import http from 'node:http';
import https from 'node:https';
import { config } from '../src/config/env.js';
import { createNullLogger } from '../src/shared/utils/logger.js';
import { createBcClient } from '../src/integrations/business-central/bc.client.js';

const EXPECTED_ENTITY_SETS = [
  'programmes',
  'academicYears',
  'semesters',
  'units',
  'studentApplications',
  'students',
  'semesterRegistrations',
  'unitRegistrations',
  'studentCharges',
  'invoiceLinks',
];

// The probe prints its own human-readable report, so client logging is silenced
// rather than mixing JSON log lines into the output.
const bc = createBcClient({ bc: config.bc, logger: createNullLogger() });

let failures = 0;

function heading(text) {
  console.log(`\n${text}\n${'-'.repeat(text.length)}`);
}

function pass(message) {
  console.log(`  PASS  ${message}`);
}

function info(message) {
  console.log(`  INFO  ${message}`);
}

function warn(message) {
  console.log(`  WARN  ${message}`);
}

function fail(message) {
  failures += 1;
  console.log(`  FAIL  ${message}`);
}

function describeError(error) {
  const detail = error?.details?.bcMessage ?? error?.details?.reason ?? '';
  return `${error.code ?? error.name}: ${error.message}${detail ? ` — ${detail}` : ''}`;
}

/** Unauthenticated request, only to read WWW-Authenticate. Never sends credentials. */
function probeChallenge(url) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const lib = target.protocol === 'https:' ? https : http;

    const request = lib.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port,
        path: `${target.pathname}${target.search}`,
        method: 'GET',
      },
      (response) => {
        resolve({ status: response.statusCode, challenge: response.headers['www-authenticate'] });
        response.resume();
      },
    );

    request.setTimeout(5000, () => {
      request.destroy(new Error('timed out after 5000 ms'));
    });
    request.on('error', reject);
    request.end();
  });
}

/** Pull `EntitySet Name="..."` values out of an OData $metadata document. */
function readEntitySets(xml) {
  return [...xml.matchAll(/EntitySet\s+Name="([^"]+)"/g)].map((match) => match[1]);
}

async function probeConfiguration() {
  heading('1. Configuration');
  console.log(`  INFO  base URL        ${config.bc.baseUrl ?? '(not set)'}`);
  console.log(`  INFO  auth mode       ${config.bc.authMode}`);

  try {
    bc.assertConfigured();
  } catch (error) {
    fail('Business Central is not configured in apis/.env');
    console.log(`        Missing: ${(error.details?.missing ?? []).join(', ')}`);
    return false;
  }

  pass(`company id        ${config.bc.companyId}`);
  pass(`company name      ${config.bc.companyName}`);
  pass(`credentials       user "${config.bc.username}" (${config.bc.authMode === 'ntlm' ? 'password' : 'access key'} hidden)`);
  pass(`api path          /api/${config.bc.api.publisher}/${config.bc.api.group}/${config.bc.api.version}`);
  pass(`action service    ${config.bc.actionService}`);
  return true;
}

/**
 * Which authentication the server will actually accept. This is the check that
 * would have saved a day of guessing: a BC instance configured for Windows
 * rejects Basic credentials before Business Central ever sees them.
 */
async function probeAuthScheme() {
  heading('2. Authentication scheme offered by the server');

  const url = bc.urls.apiMetadataUrl();

  try {
    const { status, challenge } = await probeChallenge(url);
    console.log(`  INFO  GET ${url} → ${status}`);
    console.log(`  INFO  WWW-Authenticate: ${challenge ?? '(none)'}`);

    if (/Basic/i.test(challenge ?? '')) {
      pass('the server accepts HTTP Basic — BC_AUTH_MODE=basic (web service access key)');
      if (config.bc.authMode !== 'basic') {
        warn(`BC_AUTH_MODE is "${config.bc.authMode}" but the server challenges with Basic`);
      }
      return;
    }

    if (/Negotiate/i.test(challenge ?? '')) {
      info('the server accepts Windows authentication (Negotiate)');
      if (/^Negotiate \S+/i.test(challenge ?? '') || /,\s*NTLM/i.test(challenge ?? '')) {
        info('a Type-2 token is offered directly — BC_AUTH_MODE=ntlm with a Windows account');
      } else {
        info('BC_AUTH_MODE=ntlm: this client carries the NTLM token under the Negotiate scheme, which this server accepts');
      }
      if (config.bc.authMode !== 'ntlm') {
        warn(`BC_AUTH_MODE is "${config.bc.authMode}" but the server challenges with Negotiate`);
      }
      return;
    }

    warn('no recognised challenge — the endpoint may be anonymous or unreachable');
  } catch (error) {
    fail(`could not read the authentication challenge — ${describeError(error)}`);
    console.log('        Is the Business Central service tier running on that URL and port?');
  }
}

async function probeApiMetadata() {
  heading('3. Custom API metadata (authoritative contract)');

  const url = bc.urls.apiMetadataUrl();

  try {
    const { status, text } = await bc.getText(url);
    pass(`GET ${url} → ${status}`);

    const entitySets = readEntitySets(text);
    if (entitySets.length === 0) {
      fail('metadata contained no entity sets — is the AL extension published to this company?');
      return;
    }

    const found = EXPECTED_ENTITY_SETS.filter((name) => entitySets.includes(name));
    const missing = EXPECTED_ENTITY_SETS.filter((name) => !entitySets.includes(name));

    console.log(`        entity sets in metadata: ${entitySets.join(', ')}`);
    if (missing.length === 0) {
      pass(`all ${EXPECTED_ENTITY_SETS.length} expected entity sets are published`);
    } else {
      warn(`missing from metadata: ${missing.join(', ')}`);
      console.log(`        found: ${found.length}/${EXPECTED_ENTITY_SETS.length}`);
    }
  } catch (error) {
    fail(`metadata request failed — ${describeError(error)}`);
    if (error.code === 'BC_AUTH_FAILED') {
      console.log('        The credentials were rejected, or the user cannot access this company.');
    }
    if (error.code === 'BC_AUTH_HANDSHAKE_FAILED') {
      console.log('        The server did not offer an NTLM challenge; see step 2.');
    }
  }
}

async function probeCompanies() {
  heading('4. Company discovery');

  const url = bc.urls.companiesCollectionUrl();

  try {
    const { body } = await bc.request({ url });
    const companies = Array.isArray(body?.value) ? body.value : [];

    pass(`GET ${url} → ${companies.length} company(ies)`);
    for (const company of companies) {
      const marker = company.id === config.bc.companyId ? '  <-- BC_COMPANY_ID' : '';
      console.log(`        ${company.id}  ${company.name}${marker}`);
    }

    if (!companies.some((company) => company.id === config.bc.companyId)) {
      warn('configured BC_COMPANY_ID does not appear in this list');
    }
    if (!companies.some((company) => company.name === config.bc.companyName)) {
      warn('configured BC_COMPANY_NAME does not appear in this list (needed for action URLs)');
    }
  } catch (error) {
    fail(`company discovery failed — ${describeError(error)}`);
  }
}

async function probeProgrammes() {
  heading('5. Read-only API page read (programmes)');

  try {
    const result = await bc.getAll('programmes', { query: { $top: 1 } });

    pass(`GET programmes?$top=1 → ${result.items.length} record(s)`);
    if (result.items.length > 0) {
      console.log(`        properties: ${Object.keys(result.items[0]).join(', ')}`);
      console.log(`        sample:     ${JSON.stringify(result.items[0]).slice(0, 300)}`);
    } else {
      warn('the entity set answered but contains no programmes');
    }
  } catch (error) {
    fail(`programmes read failed — ${describeError(error)}`);
    if (error.code === 'NOT_FOUND') {
      console.log('        A 404 here usually means the company id is wrong.');
    }
  }
}

async function probeActionService() {
  heading('6. Operations codeunit published as a web service?');

  try {
    const { text } = await bc.getText(bc.urls.odataMetadataUrl());
    const published = text.includes(`${config.bc.actionService}_`);

    if (published) {
      pass(`service "${config.bc.actionService}" appears in ODataV4 metadata`);
    } else {
      warn(`service "${config.bc.actionService}" is NOT in ODataV4 metadata`);
      console.log('        Publish codeunit 50122 on the Web Services page (Object Type: Code Unit,');
      console.log(`        Object ID: 50122, Service Name: ${config.bc.actionService}) to enable write operations.`);
    }
  } catch (error) {
    fail(`ODataV4 metadata request failed — ${describeError(error)}`);
  }
}

async function main() {
  console.log('Chuka University — Business Central probe (read-only)');

  if (!(await probeConfiguration())) {
    console.log('\nNothing else to probe. Fill apis/.env first.\n');
    process.exitCode = 1;
    return;
  }

  await probeAuthScheme();
  await probeApiMetadata();
  await probeCompanies();
  await probeProgrammes();
  await probeActionService();

  heading(
    failures === 0 ? 'Result: critical checks passed' : `Result: ${failures} critical check(s) failed`,
  );
  console.log('  Actions were not invoked: this probe only reads.\n');
  process.exitCode = failures === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error('Probe crashed:', error);
  process.exitCode = 1;
});
