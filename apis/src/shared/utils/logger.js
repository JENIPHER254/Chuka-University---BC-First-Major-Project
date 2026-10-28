/**
 * Minimal structured JSON logger (no dependency).
 *
 * Deliberate trade-off: a ~70-line logger instead of pino keeps the dependency
 * surface small, while still producing one JSON object per line that any log
 * platform can index. If log shipping/redaction requirements grow, swapping the
 * implementation behind this same interface is a single-file change.
 *
 * Security rule: credentials, tokens and request bodies are never logged.
 * `redact()` drops any key that looks sensitive, and callers log method, path,
 * status and duration only.
 */
const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };

const SENSITIVE_KEY = /pass|secret|token|authorization|accesskey|access_key|credential|cookie/i;

function redact(value, depth = 0) {
  if (value === null || typeof value !== 'object' || depth > 4) return value;
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value instanceof Error) return { name: value.name, message: value.message };

  const output = {};
  for (const [key, nested] of Object.entries(value)) {
    output[key] = SENSITIVE_KEY.test(key) ? '[redacted]' : redact(nested, depth + 1);
  }
  return output;
}

/**
 * @param {object} [options]
 * @param {'error'|'warn'|'info'|'debug'} [options.level]
 * @param {Record<string, unknown>} [options.bindings] Context attached to every line
 * @param {(line: string) => void} [options.write] Sink, injectable for tests
 */
export function createLogger({ level = 'info', bindings = {}, write } = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;
  const sink = write ?? ((line) => process.stdout.write(line));

  function emit(levelName, message, meta) {
    if (LEVELS[levelName] > threshold) return;

    const record = {
      ts: new Date().toISOString(),
      level: levelName,
      msg: message,
      ...bindings,
      ...(meta ? redact(meta) : {}),
    };

    const error = meta?.err;
    if (error instanceof Error && process.env.NODE_ENV !== 'production') {
      record.stack = error.stack;
    }

    sink(`${JSON.stringify(record)}\n`);
  }

  return {
    error: (message, meta) => emit('error', message, meta),
    warn: (message, meta) => emit('warn', message, meta),
    info: (message, meta) => emit('info', message, meta),
    debug: (message, meta) => emit('debug', message, meta),
    child: (extraBindings) =>
      createLogger({ level, bindings: { ...bindings, ...extraBindings }, write: sink }),
  };
}

/** Silent logger for unit tests that assert on behaviour, not logging. */
export function createNullLogger() {
  const noop = () => {};
  return { error: noop, warn: noop, info: noop, debug: noop, child: () => createNullLogger() };
}
