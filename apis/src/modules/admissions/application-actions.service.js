import { NotFoundError } from '../../shared/errors/app-error.js';
import { toApplication } from './applications.mapper.js';

/**
 * Application write operations — every one of them is an AL operation, called as
 * an ODataV4 action on codeunit 50193. Nothing here writes a table or a page.
 *
 * Two rules shape this service:
 *
 * 1. **No invented state.** After an action succeeds we re-read the record so the
 *    caller sees what Business Central actually stored. Nothing is assumed from
 *    the request.
 * 2. **Honest partial failure.** The action and the read-back are separate calls,
 *    so the action can succeed and the read-back fail. That is reported as success
 *    with a `warnings` entry, never as a failed approval — telling a Dean their
 *    approval failed when AL committed it would be actively dangerous.
 *
 * No retries here. These operations are not idempotent in the retryable sense;
 * AL's own status gates and duplicate rules are the protection (see
 * docs/business-central-connection.md §6).
 */
export function createApplicationActionsService({ bc, applicationsResource }) {
  /** Run a read-back, turning its failure into a warning instead of an error. */
  async function readBack(description, fn) {
    try {
      return { value: await fn(), warnings: [] };
    } catch (error) {
      return {
        value: undefined,
        warnings: [
          {
            code: 'READ_BACK_FAILED',
            message: `The operation succeeded, but ${description} could not be read back (${error.code ?? 'ERROR'}). Reload to see the current state.`,
          },
        ],
      };
    }
  }

  async function loadApplication(applicationNo) {
    return toApplication(await applicationsResource.getByApplicationNo(applicationNo));
  }

  return {
    /** Creates a Draft application; AL generates the number from the setup series. */
    async create(payload) {
      // The AL procedure takes one JSON string: unbound OData actions only accept
      // simple parameter types, so a structured payload travels as JSON.
      const result = await bc.postAction('CreateApplication', {
        payloadJson: JSON.stringify(payload),
      });

      const applicationNo = result.value;
      const { value, warnings } = await readBack('the application', () =>
        loadApplication(applicationNo),
      );

      return { applicationNo, application: value, warnings };
    },

    async submit(applicationNo) {
      const existing = await loadApplication(applicationNo);
      const canonicalApplicationNo = existing.applicationNo.trim();
      await bc.postAction('SubmitApplication', { applicationNo: canonicalApplicationNo });

      const { value, warnings } = await readBack('the application', () =>
        loadApplication(applicationNo),
      );

      return { applicationNo, application: value, warnings };
    },

    async confirmPayment({ applicationNo, paymentCode, paymentDate, paymentAmount }) {
      // Re-read first and use Business Central's canonical key. This prevents a
      // stale or padded value from the browser popup from reaching the action.
      const existing = await loadApplication(applicationNo);
      const canonicalApplicationNo = existing.applicationNo.trim();
      await bc.postAction('ConfirmApplicationPayment', {
        applicationNo: canonicalApplicationNo,
        paymentCode,
        paymentDate,
        paymentAmount,
      });

      const { value, warnings } = await readBack('the application', () =>
        loadApplication(applicationNo),
      );

      return { applicationNo, application: value, warnings };
    },

    /**
     * Approve/reject at one stage. The stage is chosen by the route (and gated by
     * role), never by a `stage` field in the body — a Dean must not be able to
     * record a HOD decision.
     */
    async decide({ applicationNo, stage, decision, comments }) {
      const procedure =
        stage === 'hod'
          ? decision === 'approve'
            ? 'ApproveAsHOD'
            : 'RejectAsHOD'
          : decision === 'approve'
            ? 'ApproveAsDean'
            : 'RejectAsDean';

      // AL names the parameter `comments` for approvals and `reason` for
      // rejections; both are Text[250] on the same audit field.
      const payload =
        decision === 'approve'
          ? { applicationNo, comments: comments ?? '' }
          : { applicationNo, reason: comments ?? '' };

      await bc.postAction(procedure, payload);

      const { value, warnings } = await readBack('the application', () =>
        loadApplication(applicationNo),
      );

      // Dean approval is the operation that creates the student; surface the
      // admission number when it can be read, without failing the whole call.
      let studentNo;
      if (stage === 'dean' && decision === 'approve') {
        try {
          studentNo = (await bc.postAction('StudentNoForApplication', { applicationNo })).value;
        } catch {
          warnings.push({
            code: 'STUDENT_NO_UNAVAILABLE',
            message:
              'The application was admitted, but the admission number could not be read back. Reload the student list to find it.',
          });
        }
      }

      return { applicationNo, stage, decision, application: value, studentNo, warnings };
    },

    async studentNoForApplication(applicationNo) {
      const { value } = await bc.postAction('StudentNoForApplication', { applicationNo });

      if (!value) {
        throw new NotFoundError(
          `No student has been admitted for application ${applicationNo} yet`,
        );
      }

      return { applicationNo, studentNo: value };
    },
  };
}
