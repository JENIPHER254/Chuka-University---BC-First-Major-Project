import { sendSuccess } from '../../shared/responses/respond.js';

/**
 * Liveness/readiness probe. Deliberately does NOT call Business Central: a
 * health check that depends on an upstream turns a BC outage into a restart
 * loop. `bcConfigured` reports whether credentials are loaded so a deployment
 * mistake is visible without leaking anything about them.
 */
export function createHealthController({ config }) {
  return function getHealth(req, res) {
    return sendSuccess(res, {
      data: {
        status: 'ok',
        environment: config.env,
        uptimeSeconds: Math.round(process.uptime()),
        bcConfigured: config.bc.configured,
      },
      message: 'Service is healthy',
    });
  };
}
