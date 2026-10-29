import { hashPassword } from '../../shared/auth/password.js';
import { ConflictError } from '../../shared/errors/app-error.js';
import { allOf, equals, odataString } from '../../shared/utils/odata.js';
import { createApplicationActionsService } from './application-actions.service.js';
import { createAcademicYearsService } from '../academic/academic-years/academic-years.service.js';
import { createProgrammesService } from '../academic/programmes/programmes.service.js';

/**
 * Public student registration.
 *
 * Two things happen when a student submits the registration form:
 *
 *  1. The application is created in Business Central through the *same* AL operation
 *     the staff form uses (`CreateApplication`), via the existing
 *     `application-actions.service`. There is no second intake implementation: the
 *     AL number series, programme/year checks and defaults apply exactly as before.
 *  2. An inactive STUDENT portal account is created for the applicant's chosen email,
 *     with the password they chose. It stays inactive until an administrator approves
 *     the application, which is what the confirmation screen promises.
 *
 * The AL application is left in **Draft** on purpose. Submission requires a paid or
 * waived application fee, and AL is the authority on both — the public form cannot
 * pay a fee, so it must not pretend the application is submitted.
 *
 * Duplicate prevention here is a courtesy check with a clear message. AL still
 * enforces the real rule at submission time (one active application per identifier per
 * academic year).
 *
 * @param {object} options
 * @param {ReturnType<import('../../integrations/business-central/bc.client.js').createBcClient>} options.bc
 * @param {object} options.applications Applications resource
 * @param {object} options.programmes Programmes resource
 * @param {object} options.academic Academic resource
 * @param {object} options.userRepository Portal account repository
 * @param {object} options.logger
 */
export function createPublicApplicationsService({
  bc,
  applications,
  programmes,
  academic,
  userRepository,
  logger,
}) {
  const applicationActions = createApplicationActionsService({ bc, applicationsResource: applications });
  const programmesService = createProgrammesService({ resource: programmes });
  const yearsService = createAcademicYearsService({ resource: academic });

  /** Only open programmes are offerable; a blocked programme cannot take applicants. */
  async function listProgrammes() {
    const { items, truncated } = await programmesService.list({
      blocked: false,
      top: 100,
      skip: 0,
    });

    return { items, truncated };
  }

  async function listAcademicYears() {
    // The academic-years service already maps to the public contract.
    const { items, truncated } = await yearsService.list({ top: 100, skip: 0 });
    return { items, truncated };
  }

  /** One active (non-rejected) application per identifier per academic year. */
  async function assertNotDuplicate(payload) {
    // This BC OData implementation rejects OR expressions across distinct
    // fields (email OR nationalIdNo). Query each identifier separately and
    // combine the result in the service instead of sending an unsupported
    // filter to Business Central.
    const identifiers = [
      payload.nationalIdNo ? equals('nationalIdNo', payload.nationalIdNo) : undefined,
      equals('email', payload.email),
    ].filter(Boolean);

    for (const identifier of identifiers) {
      const filter = allOf(
        identifier,
        equals('academicYearCode', payload.academicYearCode),
        `status ne ${odataString('Rejected')}`,
      );

      const { items } = await applications.list({ filter, top: 1 });
      if (items.length > 0) {
        throw new ConflictError(
          `An application for this applicant already exists for academic year ${payload.academicYearCode}. Contact the admissions office if you need to change it.`,
        );
      }
    }
  }

  return {
    listProgrammes,
    listAcademicYears,

    /**
     * Creates the Draft application, then the applicant's inactive account. A failure
     * to create the account does not discard an application Business Central already
     * committed; it is reported as a warning so the applicant is not told to start
     * over.
     */
    async apply(payload) {
      const { password, ...application } = payload;

      await assertNotDuplicate(application);

      const created = await applicationActions.create(application);
      const warnings = [...created.warnings];

      let account = { created: false, existing: false };

      try {
        const existing = await userRepository.findByEmail(application.email);

        if (existing) {
          account = { created: false, existing: true };
        } else {
          const name = [application.firstName, application.middleName, application.lastName]
            .filter(Boolean)
            .join(' ');

          const record = await userRepository.create({
            email: application.email,
            name,
            role: 'STUDENT',
            phoneNo: application.phoneNo ?? '',
            // Inactive until an administrator approves the application.
            active: false,
          });

          // The account cannot sign in until a credential exists; the applicant's
          // chosen password is stored as a scrypt hash, never in plain text.
          await userRepository.setPassword(record.email, await hashPassword(password));
          account = { created: true, existing: false };
        }
      } catch (error) {
        logger.warn('public registration: portal account was not created', {
          code: error?.code ?? 'ERROR',
        });
        warnings.push({
          code: 'ACCOUNT_NOT_CREATED',
          message:
            'Your application was received, but the portal account could not be created. The admissions office will create it for you.',
        });
      }

      logger.info('public application received', {
        applicationNo: created.applicationNo,
        accountCreated: account.created,
      });

      return {
        applicationNo: created.applicationNo,
        application: created.application,
        account,
        warnings,
      };
    },
  };
}
