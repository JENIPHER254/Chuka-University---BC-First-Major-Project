#!/usr/bin/env node
/**
 * Sets the password credential for an EXISTING portal account in Business Central.
 *
 *   printf '%s' "$PW" | node scripts/set-portal-password.js --email admin@chuka.ac.ke
 *
 * This is the bootstrap and recovery tool, not an account creator: the account row
 * is created in Business Central (page "CHU Portal Users"), and this script only
 * writes a scrypt hash for it through AL codeunit 50193. It refuses an unknown
 * email, so a typo cannot silently create a second account.
 *
 * Why a script instead of a BC page action: BC cannot produce an scrypt hash (its
 * Cryptography Management offers SHA-family hashes only), and a BC page that accepts
 * a typed password would have to store it in plaintext. Hashing happens here, and
 * only the hash is sent.
 *
 * Requires the BC_* settings in apis/.env; the account used must hold permission
 * set 50162 "CHU Portal API".
 */
import { readFileSync } from 'node:fs';
import { config } from '../src/config/env.js';
import { hashPassword } from '../src/shared/auth/password.js';
import { createBcClient } from '../src/integrations/business-central/bc.client.js';
import { createPortalUsersResource } from '../src/integrations/business-central/resources/portal-users.resource.js';

const USAGE = `Usage:
  node scripts/set-portal-password.js --email <email> \\
       (--password <password> | --password-env <VAR> | --password-stdin)

Options:
  --email <email>          Existing portal account in Business Central
  --password <password>    Convenience only; visible in shell history and ps
  --password-env <VAR>     Read the password from an environment variable
  --password-stdin         Read the first line of stdin (recommended)

The password is hashed with scrypt here. Only the hash is sent to Business Central;
it is never printed, and the account's existing sessions are ended.`;

const quietLogger = {
  debug() {},
  info() {},
  warn(message, detail) {
    console.error(message, detail ? JSON.stringify(detail) : '');
  },
  error(message, detail) {
    console.error(message, detail ? JSON.stringify(detail) : '');
  },
};

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) throw new Error(`Unexpected argument: ${arg}`);
    if (arg === '--password-stdin') {
      args.stdin = true;
      continue;
    }
    const value = argv[i + 1];
    if (value === undefined) throw new Error(`Option ${arg} requires a value`);
    args[arg.slice(2)] = value;
    i += 1;
  }
  return args;
}

async function readPassword(args) {
  const sources = [args.password, args['password-env'], args.stdin].filter((v) => v !== undefined);
  if (sources.length === 0) throw new Error('A password source is required');
  if (sources.length > 1) throw new Error('Give only one password source');

  if (args['password-env']) {
    const value = process.env[args['password-env']];
    if (!value) throw new Error(`Environment variable ${args['password-env']} is unset or empty`);
    return value;
  }
  if (args.stdin) {
    let raw = '';
    for await (const chunk of process.stdin) raw += chunk;
    return raw.toString('utf8').split(/\r?\n/)[0];
  }
  return args.password;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.email) throw new Error(`--email is required\n\n${USAGE}`);
  if (!config.bc.configured && config.bc.missing.length > 0) {
    throw new Error(`Business Central is not configured. Missing: ${config.bc.missing.join(', ')}`);
  }

  const password = await readPassword(args);
  if (password.length < 12) throw new Error('The password must be at least 12 characters');

  const email = String(args.email).trim().toLowerCase();
  const bc = createBcClient({ bc: config.bc, logger: quietLogger });
  const resource = createPortalUsersResource({ bc, portalService: config.bc.portalService });

  const account = await resource.getByEmail(email).catch((error) => {
    if (error?.status === 404 || error?.code === 'NOT_FOUND') return null;
    throw error;
  });
  if (!account) {
    throw new Error(
      `${email} does not exist in Business Central. Create the portal user on the "CHU Portal Users" page first; this script never creates accounts.`,
    );
  }

  await resource.setPassword(email, await hashPassword(password));

  console.log(`Password set for ${email}. Every existing session for that account has ended.`);
  console.log('Business Central stores only the scrypt hash; the password cannot be read back.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
