import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createRegistrationResource } from '../../integrations/business-central/resources/registration.resource.js';
import { createRegistrationController } from './registration.controller.js';
import { createRegistrationService } from './registration.service.js';
import {
  createRegistrationBodySchema,
  registerUnitBodySchema,
  registrationNoBodySchema,
  studentRegistrationsBodySchema,
} from './registration.validation.js';

/**
 * Registration routes.
 *
 * Registrar (with Admin) owns registration end to end. Reads are shared with
 * Admissions Officer and Finance because all three need to see a student's
 * academic standing, but only the Registrar may change it.
 *
 * Every route is a POST with a JSON body: the registration number is a body
 * property (`registrationNo`), not a path segment.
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
  const readers = [ROLES.REGISTRAR, ROLES.ADMISSIONS_OFFICER, ROLES.FINANCE, ROLES.ADMIN, ROLES.LECTURER, ROLES.VICE_CHANCELLOR];

  router.post(
    '/',
    authorize(...writes),
    validateRequest({ body: createRegistrationBodySchema }),
    controller.create,
  );

  // GET is the portal's read contract; the POST forms below are kept as aliases.
  // Both keys are plain text, so the body schema is also the correct query schema.
  router.get(
    '/',
    authorize(...readers),
    validateRequest({ query: studentRegistrationsBodySchema }),
    controller.listForStudent,
  );
  router.get(
    '/units',
    authorize(...readers),
    validateRequest({ query: registrationNoBodySchema }),
    controller.listUnits,
  );

  router.post(
    '/list',
    authorize(...readers),
    validateRequest({ body: studentRegistrationsBodySchema }),
    controller.listForStudent,
  );

  router.post(
    '/units',
    authorize(...writes),
    validateRequest({ body: registerUnitBodySchema }),
    controller.registerUnit,
  );

  router.post(
    '/units/list',
    authorize(...readers),
    validateRequest({ body: registrationNoBodySchema }),
    controller.listUnits,
  );

  router.post(
    '/commit',
    authorize(...writes),
    validateRequest({ body: registrationNoBodySchema }),
    controller.commit,
  );

  return router;
}
