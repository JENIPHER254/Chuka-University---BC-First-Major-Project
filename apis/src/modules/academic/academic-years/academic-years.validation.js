import { z } from 'zod';

/** Academic years carry no useful filters — the set is small and ordered by code. */
export const listAcademicYearsQuerySchema = z.strictObject({
  top: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const academicYearCodeParamSchema = z.object({
  code: z.string().trim().min(1).max(20),
});
