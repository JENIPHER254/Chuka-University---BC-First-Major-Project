import { z } from 'zod';
import { intParam, textParam } from '../../shared/utils/query-params.js';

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

export const listApplicationsBodySchema = z.strictObject({
  status: z.enum(APPLICATION_STATUSES).optional(),
  programmeCode: z.string().trim().min(1).max(20).optional(),
  academicYearCode: z.string().trim().min(1).max(20).optional(),
  // Substring match on the surname — how staff look someone up
  search: z.string().trim().min(1).max(100).optional(),
  top: z.number().int().min(1).max(100).default(50),
  skip: z.number().int().min(0).max(100_000).default(0),
});

export const applicationNoBodySchema = z.strictObject({
  applicationNo: z.string().trim().min(1).max(20),
});

/**
 * GET twin of `listApplicationsBodySchema` (see shared/utils/query-params.js).
 * The status list is the same closed set, so an unknown status is still a 400.
 */
export const listApplicationsQuerySchema = z.strictObject({
  status: z.enum(APPLICATION_STATUSES).optional(),
  programmeCode: textParam(20).optional(),
  academicYearCode: textParam(20).optional(),
  search: textParam(100).optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
