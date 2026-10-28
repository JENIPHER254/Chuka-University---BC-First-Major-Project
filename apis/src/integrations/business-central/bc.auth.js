/**
 * Business Central authentication strategies.
 *
 * The verified mode for this project is a BC **Web Service Access Key**, which
 * Business Central accepts as HTTP Basic (`username:accessKey`). That is why
 * only `basic` is accepted by config validation today.
 *
 * Why not simply "whatever launch.json uses": the AL launch profile authenticates
 * with Windows/NTLM for design-time debugging, and Node's global `fetch` cannot
 * perform NTLM. A strategy has to be chosen for the *service* caller, not copied
 * from the developer profile.
 *
 * Adding a mode later (NavUserPassword, Entra ID client credentials, NTLM via a
 * dedicated agent) means adding one function here and one value to the enum in
 * config/env.js. Nothing else in the codebase knows how authentication works.
 */
export function createBasicAuthStrategy({ username, accessKey }) {
  if (!username || !accessKey) {
    throw new Error(
      'Business Central basic authentication requires BC_USERNAME and BC_ACCESS_KEY',
    );
  }

  // Built once per process: the header is derived from a secret, so it is never
  // recomputed per request, never logged, and never returned by describe().
  const header = `Basic ${Buffer.from(`${username}:${accessKey}`, 'utf8').toString('base64')}`;

  return {
    mode: 'basic',
    headers: () => ({ authorization: header }),
    /** Safe description for logs and error messages. */
    describe: () => `basic (BC user "${username}", access key hidden)`,
  };
}

const STRATEGIES = {
  basic: createBasicAuthStrategy,
};

/**
 * @param {object} bcConfig `config.bc`
 * @returns {{ mode: string, headers: () => Record<string, string>, describe: () => string }}
 */
export function createAuthStrategy(bcConfig) {
  const factory = STRATEGIES[bcConfig.authMode];
  if (!factory) {
    throw new Error(
      `Unsupported BC_AUTH_MODE "${bcConfig.authMode}". Supported: ${Object.keys(STRATEGIES).join(', ')}`,
    );
  }
  return factory(bcConfig);
}
