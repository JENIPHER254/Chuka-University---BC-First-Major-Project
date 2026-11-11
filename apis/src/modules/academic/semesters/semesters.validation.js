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

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be an ISO date (YYYY-MM-DD)');

/**
 * Create schema for AL API page 50185 (`semester`, key `code`).
 *
 * `academicYearCode` refers to a real academic year; AL refuses a semester that
 * points at one that does not exist, so it is a plain optional code here rather
 * than a value this layer invents. An end before the start is a certain typo and
 * is refused before the round trip.
 */
export const createSemesterBodySchema = z
  .strictObject({
    code: z.string().trim().min(1).max(10),
    description: z.string().trim().max(100).optional(),
    academicYearCode: z.string().trim().min(1).max(10).optional(),
    startDate: isoDate.optional(),
    endDate: isoDate.optional(),
  })
  .refine(
    (body) => !body.startDate || !body.endDate || body.endDate >= body.startDate,
    { message: 'endDate cannot be before startDate', path: ['endDate'] },
  );

export const updateSemesterBodySchema = z.strictObject({
  description: z.string().trim().max(100).nullable().optional(),
  academicYearCode: z.string().trim().min(1).max(10).nullable().optional(),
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

/** GET twin of `listSemestersBodySchema` (see shared/utils/query-params.js). */
export const listSemestersQuerySchema = z.strictObject({
  academicYearCode: textParam(20).optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
