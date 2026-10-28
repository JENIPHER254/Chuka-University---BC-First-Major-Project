import { z } from 'zod';
import { textParam } from '../../shared/utils/query-params.js';

/**
 * The dashboard accepts one optional scope. Academic years carry no other useful
 * filter, and an unknown parameter is a 400 rather than a silently ignored typo.
 */
export const dashboardSummaryQuerySchema = z.strictObject({
  academicYearCode: textParam(20).optional(),
});
