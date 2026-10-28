import { z } from 'zod';

export const listSemestersQuerySchema = z.strictObject({
  // Semesters belong to an academic year; the UI almost always filters by one.
  academicYearCode: z.string().trim().min(1).max(20).optional(),
  top: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const semesterCodeParamSchema = z.object({
  code: z.string().trim().min(1).max(20),
});
