import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

/**
 * Environment loading and validation.
 *
 * Design decisions:
 *  - `.env` is resolved from the `apis/` folder, not from process.cwd(), so the
 *    server behaves the same however it is started (npm, pm2, an IDE).
 *  - Validation happens once at boot and throws with every problem at once.
 *    A service that starts with half a configuration fails later, in a request,
 *    where it is far harder to diagnose.
 *  - Nothing else in the codebase reads process.env: modules import `config`.
 *  - Business Central credentials are allowed to be absent so the foundation can
 *    run before the connection is verified. `config.bc.configured` reports the
 *    truth, and /health exposes it. A Business Central call without them fails
 *    with a clear message instead of a 401 from the server.
 */

const ENV_FILE_PATH = fileURLToPath(new URL('../../.env', import.meta.url));

const LOG_LEVELS = ['error', 'warn', 'info', 'debug'];

/** Treat "" (a copied-but-unfilled .env line) as "not set". */
function emptyToUndefined(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());

const optionalPassword = z.preprocess(
  (value) => (typeof value === 'string' ? value : undefined),
  z.string().optional(),
);

const optionalHttpUrl = z
  .preprocess(emptyToUndefined, z.string().optional())
  .refine((value) => value === undefined || isHttpUrl(value), {
    message: 'must be an absolute http(s) URL',
  });

const withDefault = (schema, fallback) => z.preprocess(emptyToUndefined, schema.default(fallback));

const envSchema = z.object({
  NODE_ENV: withDefault(z.enum(['development', 'test', 'production']), 'development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  // Loopback by default: the API returns applicant and student personal data.
  // The bearer-token requirement is not a substitute for a network boundary, so
  // binding to 127.0.0.1 means a missing firewall rule cannot expose it to the
  // campus network by accident. Set HOST=0.0.0.0 deliberately, behind TLS.
  HOST: withDefault(z.string(), '127.0.0.1'),
  // Number of trusted reverse proxies in front of the API. Leave false when the API
  // is called directly: trusting X-Forwarded-For without a proxy lets a caller pick
  // its own `req.ip` and evade the public-registration rate limit. Set 1 behind one
  // nginx/IIS layer so that limit applies per real client.
  TRUST_PROXY: withDefault(z.enum(['false', 'true', '1', '2', '3']), 'false'),
  CORS_ORIGIN: withDefault(z.string(), 'http://localhost:3000,http://localhost:3002'),
  LOG_LEVEL: withDefault(z.enum(LOG_LEVELS), 'info'),

  BC_BASE_URL: optionalHttpUrl,
  BC_SOAP_URL: optionalHttpUrl,
  BC_ACTION_PROTOCOL: withDefault(z.enum(['odata', 'soap']), 'odata'),
  BC_COMPANY_ID: optionalString,
  BC_COMPANY_NAME: optionalString,
  // basic = web service access key (HTTP Basic); ntlm = Windows authentication.
  BC_AUTH_MODE: withDefault(z.enum(['basic', 'ntlm']), 'basic'),
  BC_USERNAME: optionalString,
  BC_ACCESS_KEY: optionalString,
  BC_PASSWORD: optionalPassword,
  BC_DOMAIN: optionalString,
  BC_WORKSTATION: optionalString,
  BC_API_PUBLISHER: withDefault(z.string(), 'chukauniversity'),
  BC_API_GROUP: withDefault(z.string(), 'admissions'),
  BC_API_VERSION: withDefault(z.string(), 'v1.0'),
  BC_ACTION_SERVICE: withDefault(z.string(), 'admissionActions'),
  // Portal account actions live on codeunit 50122 but are published as their own
  // service name, so existing portal URLs keep working.
  BC_PORTAL_SERVICE: withDefault(z.string(), 'portalUsers'),
  BC_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(15_000),
  BC_MAX_PAGES: z.coerce.number().int().min(1).max(200).default(20),

  // --- Portal authentication ---------------------------------------------
  // Required in production; when absent in development a per-process random secret
  // is used, which invalidates tokens on restart instead of shipping a weak one.
  AUTH_JWT_SECRET: optionalString,
  AUTH_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(1440).default(60),
  AUTH_ISSUER: withDefault(z.string(), 'chuka-university-api'),
  AUTH_AUDIENCE: withDefault(z.string(), 'chuka-university-portal'),
  AUTH_RESET_MAX_PER_HOUR: z.coerce.number().int().min(1).max(1000).default(5),

  SMTP_HOST: withDefault(z.string(), 'smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_SECURE: withDefault(z.enum(['true', 'false']), 'true'),
  SMTP_USER: optionalString,
  SMTP_APP_PASSWORD: optionalPassword,
  SMTP_FROM: optionalString,
  PORTAL_LOGIN_URL: optionalHttpUrl,
  STUDENT_PORTAL_URL: withDefault(optionalHttpUrl, 'http://localhost:3002'),
});

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const nested of Object.values(value)) deepFreeze(nested);
  }
  return value;
}

function toCorsOrigins(value) {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/**
 * Turn a raw environment map into the frozen application config object.
 * Exported separately so it can be unit-tested without touching the process.
 *
 * @param {Record<string, unknown>} source
 */
export function parseEnv(source = process.env) {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }

  const env = result.data;
  const corsOrigins = toCorsOrigins(env.CORS_ORIGIN);
  let bcUsername = env.BC_USERNAME;
  let bcDomain = env.BC_DOMAIN;

  // @node-ntlm/core needs domain and username separately. Accept the documented
  // DOMAIN\user form and normalize it before constructing the NTLM transport.
  if (env.BC_AUTH_MODE === 'ntlm' && bcUsername) {
    const separator = bcUsername.indexOf('\\');
    if (separator !== -1) {
      const usernameDomain = bcUsername.slice(0, separator);
      bcUsername = bcUsername.slice(separator + 1);
      if (bcDomain && bcDomain.toLowerCase() !== usernameDomain.toLowerCase()) {
        throw new Error(
          'Invalid environment configuration:\n  - BC_USERNAME: domain prefix conflicts with BC_DOMAIN',
        );
      }
      bcDomain ??= usernameDomain;
    }
  }

  const bc = {
    baseUrl: env.BC_BASE_URL,
    soapUrl: env.BC_SOAP_URL,
    actionProtocol: env.BC_ACTION_PROTOCOL,
    companyId: env.BC_COMPANY_ID,
    companyName: env.BC_COMPANY_NAME,
    authMode: env.BC_AUTH_MODE,
    username: bcUsername,
    accessKey: env.BC_ACCESS_KEY,
    password: env.BC_PASSWORD,
    domain: bcDomain,
    workstation: env.BC_WORKSTATION,
    api: {
      publisher: env.BC_API_PUBLISHER,
      group: env.BC_API_GROUP,
      version: env.BC_API_VERSION,
    },
    actionService: env.BC_ACTION_SERVICE,
    portalService: env.BC_PORTAL_SERVICE,
    timeoutMs: env.BC_TIMEOUT_MS,
    maxPages: env.BC_MAX_PAGES,
  };

  // Both company identifiers are required: API pages are addressed by company
  // GUID, ODataV4 actions by company name. The credential requirement depends on
  // the auth mode: an access key for basic, a password for NTLM.
  const missing = [];
  if (!bc.baseUrl) missing.push('BC_BASE_URL');
  if (bc.actionProtocol === 'soap' && !bc.soapUrl) missing.push('BC_SOAP_URL');
  if (!bc.companyId) missing.push('BC_COMPANY_ID');
  if (!bc.companyName) missing.push('BC_COMPANY_NAME');
  if (!bc.username) missing.push('BC_USERNAME');
  if (bc.authMode === 'ntlm') {
    if (bc.password === undefined || bc.password === null) {
      missing.push('BC_PASSWORD');
    }
  } else if (!bc.accessKey) {
    missing.push('BC_ACCESS_KEY');
  }

  bc.missing = missing;
  bc.configured = missing.length === 0;

  if (env.AUTH_JWT_SECRET && env.AUTH_JWT_SECRET.length < 32) {
    throw new Error('Invalid environment configuration:\n  - AUTH_JWT_SECRET: must be at least 32 characters');
  }
  if (env.NODE_ENV === 'production' && !env.AUTH_JWT_SECRET) {
    throw new Error(
      'Invalid environment configuration:\n  - AUTH_JWT_SECRET: required in production (32+ characters)',
    );
  }

  const auth = {
    jwtSecret: env.AUTH_JWT_SECRET ?? randomBytes(32).toString('hex'),
    // Surfaced so the server can warn that tokens will not survive a restart.
    ephemeralSecret: !env.AUTH_JWT_SECRET,
    tokenTtlMinutes: env.AUTH_TOKEN_TTL_MINUTES,
    issuer: env.AUTH_ISSUER,
    audience: env.AUTH_AUDIENCE,
      resetMaxPerHour: env.AUTH_RESET_MAX_PER_HOUR,
    // Portal accounts live in Business Central (table 50176), not on disk. There is
    // deliberately no file or in-memory fallback: if BC is unreachable, sign-in
    // fails loudly instead of authenticating against a stale local copy.
  };

  const mail = {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE === 'true',
    user: env.SMTP_USER,
    appPassword: env.SMTP_APP_PASSWORD,
    // An empty SMTP_FROM means "send as the authenticated account". Using `??`
    // here kept the empty string and disabled every email, because the mailers
    // treat a missing `from` as "SMTP not configured".
    from: env.SMTP_FROM || env.SMTP_USER,
  };

  return deepFreeze({
    env: env.NODE_ENV,
    isProduction: env.NODE_ENV === 'production',
    isTest: env.NODE_ENV === 'test',
    port: env.PORT,
    host: env.HOST,
    trustProxy: env.TRUST_PROXY === 'false' ? 0 : env.TRUST_PROXY === 'true' ? 1 : Number(env.TRUST_PROXY),
    corsOrigins,
    logLevel: env.LOG_LEVEL,
    bc,
    auth,
    mail,
    portalLoginUrl: env.PORTAL_LOGIN_URL,
    studentPortalUrl: env.STUDENT_PORTAL_URL,
  });
}

loadDotenv({ path: ENV_FILE_PATH, quiet: true });

export const config = parseEnv(process.env);
