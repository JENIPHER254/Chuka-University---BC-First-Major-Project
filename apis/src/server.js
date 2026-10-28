import { createApp } from './app.js';
import { config } from './config/env.js';
import { createLogger } from './shared/utils/logger.js';

const logger = createLogger({
  level: config.logLevel,
  bindings: { service: 'chuka-university-api' },
});

const app = createApp({ config, logger });

const server = app.listen(config.port, config.host, () => {
  logger.info('server listening', {
    host: config.host,
    port: config.port,
    environment: config.env,
    bcConfigured: config.bc.configured,
    bcAuthMode: config.bc.authMode,
  });

  if (config.auth.ephemeralSecret) {
    logger.warn(
      'AUTH_JWT_SECRET is not set — using a random per-process secret; every restart signs all users out',
    );
  }

  if (!config.bc.configured) {
    logger.warn(
      'Business Central is not configured — endpoints that call it will fail until .env is filled in',
      { missing: config.bc.missing },
    );
  }
});

server.on('error', (error) => {
  logger.error('server failed to start', { err: error });
  process.exitCode = 1;
});

/**
 * Graceful shutdown: stop accepting connections, let in-flight requests finish,
 * then exit. Without this, a restart drops an approval that BC may already have
 * committed but whose response never reached the caller.
 */
function shutdown(signal) {
  logger.info('shutdown requested', { signal });

  const forceExit = setTimeout(() => {
    logger.error('shutdown timed out — forcing exit');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close((error) => {
    if (error) {
      logger.error('error while closing server', { err: error });
      process.exit(1);
    }
    logger.info('shutdown complete');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

