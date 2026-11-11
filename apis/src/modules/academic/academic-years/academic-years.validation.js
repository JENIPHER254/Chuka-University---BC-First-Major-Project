import { z } from 'zod';
import { intParam } from '../../../shared/utils/query-params.js';

/** Academic years carry no useful filters — the set is small and ordered by code. */
export const listAcademicYearsBodySchema = z.strictObject({
  top: z.number().int().min(1).max(100).default(50),
  skip: z.number().int().min(0).max(100_000).default(0),
});

export const academicYearCodeBodySchema = z.strictObject({
  code: z.string().trim().min(1).max(20),
});

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be an ISO date (YYYY-MM-DD)');

/**
 * Create schema for AL API page 50184 (`academicYear`, key `code`).
 *
 * Dates are `Edm.Date` in the page, so an ISO day is the only accepted form. An
 * end before the start is rejected here because it is certainly a typo — unlike
 * the intake/registration rules, which stay in AL.
 */
export const createAcademicYearBodySchema = z
  .strictObject({
    code: z.string().trim().min(1).max(10),
    description: z.string().trim().max(100).optional(),
    startDate: isoDate.optional(),
    endDate: isoDate.optional(),
  })
  .refine(
    (body) => !body.startDate || !body.endDate || body.endDate >= body.startDate,
    { message: 'endDate cannot be before startDate', path: ['endDate'] },
  );

export const updateAcademicYearBodySchema = z.strictObject({
  description: z.string().trim().max(100).nullable().optional(),
  startDate: isoDate.nullable().optional(),
  endDate: isoDate.nullable().optional(),
})
  .refine((body) => Object.keys(body).length > 0, {
    message: 'Give at least one field to update',
  })
  .refine(
    (body) => !body.startDate || !body.endDate || body.endDate >= body.startDate,
    { message: 'endDate cannot be before startDate', path: ['endDate'] },
  );

/** GET twin of `listAcademicYearsBodySchema` (see shared/utils/query-params.js). */
export const listAcademicYearsQuerySchema = z.strictObject({
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
