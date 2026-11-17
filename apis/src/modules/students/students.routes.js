import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authorize } from '../../middleware/authorize.js';
import { ROLES } from '../../shared/constants/roles.js';
import { createStudentsController } from './students.controller.js';
import { createStudentsService } from './students.service.js';
import {
  listAllStudentsQuerySchema,
  listStudentsBodySchema,
  listStudentsQuerySchema,
  studentNoBodySchema,
} from './students.validation.js';

/**
 * Read routes for admitted students.
 *
 * A student is a standard Business Central Customer (created by the admission
 * transaction with the admission number as its No.); `CHU Student` adds the
 * programme, academic year, application and blocked state. The API joins the two
 * and never writes either: admissions happen only through the Dean approval.
 *
 * `/me` is registered before `/:no` so "me" is never parsed as an admission number.
 * It is the only student-scoped read: a student can see their own record and
 * nothing else, and every list route stays staff-only.
 */
export function createStudentsRouter({ students, customers, userRepository, logger }) {
  const router = Router();
  const controller = createStudentsController({
    service: createStudentsService({ resource: students, customers, userRepository, logger }),
  });

  const readers = [ROLES.ADMISSIONS_OFFICER, ROLES.REGISTRAR, ROLES.FINANCE, ROLES.ADMIN, ROLES.VICE_CHANCELLOR];

  router.get('/me', authorize(ROLES.STUDENT, ROLES.ADMIN), controller.me);

  // GET is the portal's read contract; the POST forms are kept as aliases.
  router.get(
    '/',
    authorize(...readers),
    validateRequest({ query: listStudentsQuerySchema }),
    controller.list,
  );

  // Registered before `/:no` so "all" is not read as an admission number. Same
  // readers as the paged list; only the paging contract differs.
  router.get(
    '/all',
    authorize(...readers),
    validateRequest({ query: listAllStudentsQuerySchema }),
    controller.listAll,
  );

  router.get(
    '/:no',
    authorize(...readers),
    validateRequest({ params: studentNoBodySchema }),
    controller.getByNo,
  );

  router.post(
    '/list',
    authorize(...readers),
    validateRequest({ body: listStudentsBodySchema }),
    controller.list,
  );
  router.post(
    '/get',
    authorize(...readers),
    validateRequest({ body: studentNoBodySchema }),
    controller.getByNo,
  );

  return router;
}
