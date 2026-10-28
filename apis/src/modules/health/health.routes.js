import { Router } from 'express';
import { createHealthController } from './health.controller.js';

/** GET /health — no authentication: it exposes only readiness, no data. */
export function createHealthRouter({ config }) {
  const router = Router();
  router.get('/', createHealthController({ config }));
  return router;
}
