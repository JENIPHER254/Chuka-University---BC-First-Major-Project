#!/usr/bin/env node
/**
 * Creates (or lists) portal users in the identity file the API reads.
 *
 *   node scripts/create-user.js --list
 *   node scripts/create-user.js --email hod@chuka.ac.ke --name "Dr. Otieno" \
 *        --role HOD --password 'a long passphrase'
 *
 * The password is hashed with scrypt before it is written; the file never holds a
 * plaintext password, and this script never prints one back.
 *
 * The file path comes from AUTH_USERS_FILE (default apis/.auth/users.json) and is
 * git-ignored: portal identities are deployment data, not source code.
 */
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { config } from '../src/config/env.js';
import { hashPassword } from '../src/shared/auth/password.js';
import { ALL_ROLES } from '../src/shared/constants/roles.js';

const USAGE = `Usage:
  node scripts/create-user.js --list
  node scripts/create-user.js --email <email> --name "<full name>" --role <ROLE> --password <password>

Roles: ${ALL_ROLES.join(', ')}

Options:
  --file <path>   Override AUTH_USERS_FILE
  --id <id>       Override the generated user id
`;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) throw new Error(`Unexpected argument: ${arg}`);

    const key = arg.slice(2);
    if (key === 'list') {
      args.list = true;
      continue;
    }

    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Option --${key} requires a value`);
    }
    args[key] = value;
    i += 1;
  }
  return args;
}

async function readUsers(file) {
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'));
    return Array.isArray(parsed?.users) ? parsed.users : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw new Error(`Cannot read users file ${file}: ${error.message}`);
  }
}

async function writeUsers(file, users) {
  await mkdir(dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  // Write then rename: a crash mid-write cannot leave a truncated identity file.
  await writeFile(temporary, `${JSON.stringify({ users }, null, 2)}\n`, 'utf8');
  await rename(temporary, file);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const file = args.file ?? config.auth.usersFile;

  if (args.list) {
    const users = await readUsers(file);
    if (users.length === 0) {
      console.log(`No users in ${file}`);
      return;
    }
    console.log(`${users.length} user(s) in ${file}:`);
    for (const user of users) {
      const state = user.active === false ? 'disabled' : 'active';
      console.log(`  ${user.email.padEnd(32)} ${String(user.role).padEnd(20)} ${state}  ${user.name ?? ''}`);
    }
    return;
  }

  const required = ['email', 'name', 'role', 'password'];
  const missing = required.filter((key) => !args[key]);
  if (missing.length > 0) {
    console.error(`Missing: ${missing.map((key) => `--${key}`).join(', ')}\n\n${USAGE}`);
    process.exitCode = 1;
    return;
  }

  const role = String(args.role).toUpperCase();
  if (!ALL_ROLES.includes(role)) {
    console.error(`Unknown role "${args.role}".\n\n${USAGE}`);
    process.exitCode = 1;
    return;
  }

  const email = String(args.email).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error('That email address does not look valid.');
    process.exitCode = 1;
    return;
  }

  if (String(args.password).length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exitCode = 1;
    return;
  }

  const users = await readUsers(file);
  if (users.some((user) => String(user.email).toLowerCase() === email)) {
    console.error(`${email} already exists. Disable or edit that entry instead of adding a duplicate.`);
    process.exitCode = 1;
    return;
  }

  const user = {
    id: args.id ?? randomUUID(),
    email,
    name: String(args.name).trim(),
    role,
    passwordHash: await hashPassword(String(args.password)),
    active: true,
    createdAt: new Date().toISOString(),
  };

  await writeUsers(file, [...users, user]);

  console.log(`Created ${user.email} (${user.role}) with id ${user.id} in ${file}`);
  console.log('The password is stored only as a scrypt hash; it cannot be read back.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
