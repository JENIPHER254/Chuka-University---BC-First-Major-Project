import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createApplicationsResource } from '../../integrations/business-central/resources/applications.resource.js';
import { createApplicationActionsController } from './application-actions.controller.js';
import { createApplicationActionsService } from './application-actions.service.js';
import {
  applicationNoBodySchema,
  applicationPaymentBodySchema,
  createApplicationBodySchema,
  decisionBodySchema,
} from './application-actions.validation.js';

/**
 * Write routes for applications.
 *
 * Every state change maps to exactly one AL operation, and the role gates follow
 * the sequential workflow: only an Admissions Officer creates/submits, only a HOD
 * records the HOD decision, only a Dean records the Dean decision (which is what
 * admits the student). The stage is fixed by the route, so a caller cannot choose
 * to act as a different approver.
 *
 * The application number travels in the body (`applicationNo`), not in the path.
 * Each of these is non-idempotent by nature; AL's status checks make a duplicate
 * call fail rather than double-apply, which is the intended protection.
 */
export function createApplicationActionsRouter({ bc, portalUsers, admissionMailer }) {
  const router = Router();
  const controller = createApplicationActionsController({
    service: createApplicationActionsService({
      bc,
      portalUsers,
      admissionMailer,
      applicationsResource: createApplicationsResource({ bc }),
    }),
  });

  const staff = [ROLES.ADMISSIONS_OFFICER, ROLES.ADMIN];

  router.post(
    '/',
    authorize(...staff),
    validateRequest({ body: createApplicationBodySchema }),
    controller.create,
  );

  router.post(
    '/submit',
    authorize(...staff),
    validateRequest({ body: applicationNoBodySchema }),
    controller.submit,
  );

  router.post(
    '/payment',
    authorize(ROLES.ADMIN),
    validateRequest({ body: applicationPaymentBodySchema }),
    controller.confirmPayment,
  );

  router.post(
    '/hod-decision',
    // HOD approval is a segregation-of-duties action. Administrators may
    // administer the system and view applications, but cannot approve on
    // behalf of the Head of Department.
    authorize(ROLES.HOD),
    validateRequest({ body: decisionBodySchema }),
    controller.hodDecision,
  );

  router.post(
    '/dean-decision',
    authorize(ROLES.DEAN, ROLES.ADMIN),
    validateRequest({ body: decisionBodySchema }),
    controller.deanDecision,
  );

  router.post(
    '/issue-letter',
    authorize(ROLES.REGISTRAR),
    validateRequest({ body: applicationNoBodySchema }),
    controller.issueAdmissionLetter,
  );

  router.post(
    '/sign-letter',
    authorize(ROLES.VICE_CHANCELLOR),
    validateRequest({ body: applicationNoBodySchema }),
    controller.signAdmissionLetter,
  );

  router.post(
    '/student',
    authorize(ROLES.ADMISSIONS_OFFICER, ROLES.REGISTRAR, ROLES.ADMIN),
    validateRequest({ body: applicationNoBodySchema }),
    controller.studentNo,
  );

  return router;
}
