import { equals } from '../../shared/utils/odata.js';
import { toApplicationList } from '../admissions/applications.mapper.js';

/**
 * Dashboard counts, derived from the same AL reads the list screens use.
 *
 * Deliberate limits, because a number on a dashboard is still a claim:
 *
 *  - Nothing is estimated. Every count is the length of records Business Central
 *    actually returned.
 *  - `truncated` says the `@odata.nextLink` safety cap was reached, so the number
 *    is a LOWER BOUND. A UI that ignores it is lying; the contract makes ignoring
 *    it a visible choice rather than an invisible mistake.
 *  - There is no "below fee threshold" count. The qualifying percentage lives in
 *    AL codeunit 50121 and is not exposed as an operation, so the only way to
 *    produce that number today would be to invent it.
 *  - No aggregate endpoint exists in AL/BC, so this reads the pages once and
 *    buckets them. That is one request per entity set, not one per status.
 */

/** AL enum "CHU Application Status" (50101), the closed set the workflow produces. */
const STATUS_KEYS = {
  Draft: 'draft',
  Submitted: 'submitted',
  'HOD Approved': 'hodApproved',
  Rejected: 'rejected',
  Approved: 'approved',
};

function emptyCounts() {
  return { draft: 0, submitted: 0, hodApproved: 0, approved: 0, rejected: 0 };
}

export function createDashboardService({ applicationsResource, studentsResource }) {
  return {
    async summary({ academicYearCode } = {}) {
      const filter = academicYearCode ? equals('academicYearCode', academicYearCode) : undefined;

      // Two independent reads, so they run together rather than in sequence.
      const [applicationRows, studentRows] = await Promise.all([
        applicationsResource.list({ filter, top: 100 }),
        studentsResource.list({ filter, top: 100 }),
      ]);

      // Mapped through the normal mapper: a malformed record is an upstream
      // contract error here too, not a quietly wrong total.
      const applications = toApplicationList(applicationRows.items);

      const byStatus = emptyCounts();
      let unclassified = 0;

      for (const application of applications) {
        const key = STATUS_KEYS[application.status];
        if (key) byStatus[key] += 1;
        else unclassified += 1; // null or a status AL added without the contract following
      }

      return {
        academicYearCode: academicYearCode ?? null,
        applications: {
          total: applications.length,
          /** True when the page cap was hit: counts are a lower bound, not the total. */
          truncated: applicationRows.truncated,
          byStatus,
          /** Non-zero means BC holds a status this contract does not know. */
          unclassified,
          /** Submitted (waiting for a HOD) + HOD Approved (waiting for the Dean). */
          awaitingReview: byStatus.submitted + byStatus.hodApproved,
        },
        students: {
          total: studentRows.items.length,
          truncated: studentRows.truncated,
        },
      };
    },
  };
}
