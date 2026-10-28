import { z } from 'zod';

const booleanParam = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

export const listUnitsQuerySchema = z.strictObject({
  blocked: booleanParam.optional(),
  // Substring match on the unit name
  search: z.string().trim().min(1).max(100).optional(),
  top: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const unitCodeParamSchema = z.object({
  code: z.string().trim().min(1).max(20),
});
