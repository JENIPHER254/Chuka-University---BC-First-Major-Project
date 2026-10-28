import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { z } from 'zod';
import { createRegistrationResource } from '../../integrations/business-central/resources/registration.resource.js';
import { createRegistrationController } from './registration.controller.js';
import { createRegistrationService } from './registration.service.js';
import {
  createRegistrationBodySchema,
  registerUnitBodySchema,
  registrationNoParamsSchema,
} from './registration.validation.js';

const studentNoParamsSchema = z.object({ no: z.string().trim().min(1).max(20) });

/**
 * Registration routes.
 *
 * Registrar (with Admin) owns registration end to end. Reads are shared with
 * Admissions Officer and Finance because all three need to see a student's
 * academic standing, but only the Registrar may change it.
 */
export function createRegistrationRouter({ bc }) {
  const router = Router();
  const controller = createRegistrationController({
    service: createRegistrationService({
      bc,
      registrationResource: createRegistrationResource({ bc }),
    }),
  });

  const writes = [ROLES.REGISTRAR, ROLES.ADMIN];

  router.post(
    '/',
    authorize(...writes),
    validateRequest({ body: createRegistrationBodySchema }),
    controller.create,
  );

  router.post(
    '/:registrationNo/units',
    authorize(...writes),
    validateRequest({ params: registrationNoParamsSchema, body: registerUnitBodySchema }),
    controller.registerUnit,
  );

  router.post(
    '/:registrationNo/commit',
    authorize(...writes),
    validateRequest({ params: registrationNoParamsSchema }),
    controller.commit,
  );

  router.get(
    '/:registrationNo/units',
    authorize(ROLES.REGISTRAR, ROLES.ADMISSIONS_OFFICER, ROLES.FINANCE, ROLES.ADMIN),
    validateRequest({ params: registrationNoParamsSchema }),
    controller.listUnits,
  );

  router.get(
    '/student/:no',
    authorize(ROLES.REGISTRAR, ROLES.ADMISSIONS_OFFICER, ROLES.FINANCE, ROLES.ADMIN),
    validateRequest({ params: studentNoParamsSchema }),
    controller.listForStudent,
  );

  return router;
}
