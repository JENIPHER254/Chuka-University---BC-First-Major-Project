import { z } from 'zod';

/**
 * Enum "CHU Application Status" (AL 50101). Filtering by status is the main way
 * the Admissions Officer, HOD and Dean dashboards work, so the values are closed
 * here: a typo must be a 400, not a silently empty list.
 */
export const APPLICATION_STATUSES = [
  'Draft',
  'Submitted',
  'HOD Approved',
  'Rejected',
  'Approved',
];

export const listApplicationsQuerySchema = z.strictObject({
  status: z.enum(APPLICATION_STATUSES).optional(),
  programmeCode: z.string().trim().min(1).max(20).optional(),
  academicYearCode: z.string().trim().min(1).max(20).optional(),
  // Substring match on the surname — how staff look someone up
  search: z.string().trim().min(1).max(100).optional(),
  top: z.coerce.number().int().min(1).max(100).default(50),
  skip: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const applicationNoParamSchema = z.object({
  applicationNo: z.string().trim().min(1).max(20),
});
