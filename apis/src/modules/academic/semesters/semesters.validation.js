import { z } from 'zod';
import { intParam, textParam } from '../../../shared/utils/query-params.js';

export const listSemestersBodySchema = z.strictObject({
  // Semesters belong to an academic year; the UI almost always filters by one.
  academicYearCode: z.string().trim().min(1).max(20).optional(),
  top: z.number().int().min(1).max(100).default(50),
  skip: z.number().int().min(0).max(100_000).default(0),
});

export const semesterCodeBodySchema = z.strictObject({
  code: z.string().trim().min(1).max(20),
});

/** GET twin of `listSemestersBodySchema` (see shared/utils/query-params.js). */
export const listSemestersQuerySchema = z.strictObject({
  academicYearCode: textParam(20).optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
