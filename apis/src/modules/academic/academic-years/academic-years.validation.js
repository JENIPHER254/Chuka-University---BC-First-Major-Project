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

/** GET twin of `listAcademicYearsBodySchema` (see shared/utils/query-params.js). */
export const listAcademicYearsQuerySchema = z.strictObject({
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
