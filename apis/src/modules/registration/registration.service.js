import { equals } from '../../shared/utils/odata.js';
import {
  toRegistrationList,
  toSemesterRegistration,
  toUnitRegistrationList,
} from './registration.mapper.js';

/**
 * Registration operations, in the only order AL permits:
 *   CreateSemesterRegistration → RegisterUnit (repeated) → CommitRegistration
 *
 * This is NOT a transaction across the three calls. Each is a separate AL
 * transaction, and the sequence is enforced by AL itself: `RegisterUnit` refuses a
 * header that is not Open, `CommitRegistration` re-checks the payment threshold at
 * commit time. A failure in the middle leaves the registration Open with the units
 * added so far — recoverable, but never "half committed".
 *
 * The API does not pre-check the payment threshold. Only AL can answer that
 * correctly (it reads linked invoices and the customer ledger), and a stale
 * pre-check would be worse than none.
 */
export function createRegistrationService({ bc, registrationResource }) {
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

  return {
    async createSemesterRegistration({ studentNo, semesterCode }) {
      const registrationNo = (
        await bc.postAction('CreateSemesterRegistration', { studentNo, semesterCode })
      ).value;

      const { value, warnings } = await readBack('the registration', () =>
        registrationResource.getSemesterRegistration(registrationNo),
      );

      return {
        registrationNo,
        registration: value ? toSemesterRegistration(value) : undefined,
        warnings,
      };
    },

    async registerUnit({ registrationNo, unitCode, stage }) {
      await bc.postAction('RegisterUnit', { registrationNo, unitCode, stage });

      // Return the full set of lines rather than only the one just added: this is
      // what the UI needs to redraw, and it proves what AL actually accepted.
      const { value, warnings } = await readBack('the registered units', () =>
        registrationResource.listUnitRegistrations({ registrationNo }),
      );

      return {
        registrationNo,
        units: value ? toUnitRegistrationList(value.items) : undefined,
        warnings,
      };
    },

    async commit(registrationNo) {
      await bc.postAction('CommitRegistration', { registrationNo });

      const { value, warnings } = await readBack('the registration', () =>
        registrationResource.getSemesterRegistration(registrationNo),
      );

      return {
        registrationNo,
        registration: value ? toSemesterRegistration(value) : undefined,
        warnings,
      };
    },

    /** Read helper used by the route that lists what has been registered. */
    async listUnits({ registrationNo, top = 100 }) {
      const { items, truncated } = await registrationResource.listUnitRegistrations({
        registrationNo,
        top,
      });

      return { units: toUnitRegistrationList(items), truncated };
    },

    async listForStudent({ studentNo, top = 50 }) {
      const { items, truncated } = await registrationResource.listSemesterRegistrations({
        filter: equals('studentNo', studentNo),
        top,
      });

      return { registrations: toRegistrationList(items), truncated };
    },
  };
}
