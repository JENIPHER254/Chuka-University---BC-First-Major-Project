import { DuplicateApplicationError } from '../../shared/errors/app-error.js';
import { allOf, equals, odataString } from '../../shared/utils/odata.js';
import { createApplicationActionsService } from './application-actions.service.js';
import { createAcademicYearsService } from '../academic/academic-years/academic-years.service.js';
import { createProgrammesService } from '../academic/programmes/programmes.service.js';

/**
 * Public student registration.
 *
 * The application and its pending Customer are created in one AL transaction.
 * The linked STUDENT account is provisioned inactive (it is activated after the VC
 * signs the admission letter), but a pending applicant may sign in as soon as a
 * one-time email link has let them choose a password: access to the portal is how
 * they track the application.
 *
 * The AL application is left in **Draft** on purpose. Submission requires a paid or
 * waived application fee, and AL is the authority on both — the public form cannot
 * pay a fee, so it must not pretend the application is submitted.
 *
 * Duplicate prevention here is a courtesy check; AL also guards customer IDs and
 * application/customer linkage in the atomic create operation.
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
  passwordService,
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
        throw new DuplicateApplicationError(
          `An application for this email already exists for academic year ${payload.academicYearCode}. Sign in with this email to track it, or use Forgot password to choose a password.`,
        );
      }
    }
  }

  return {
    listProgrammes,
    listAcademicYears,

    /**
     * Creates the Draft application and Customer atomically in Business Central,
     * then creates the student account and emails a password setup link.
     */
    async apply(payload) {
      const application = payload;

      await assertNotDuplicate(application);

      const created = await applicationActions.createPublicApplicant(application);
      const warnings = [...created.warnings];

      let account = {
        created: false,
        existing: false,
        customerNo: created.customerNo,
        setupEmailSent: false,
      };

      try {
        const existing = await userRepository.findByEmail(application.email);

        if (existing) {
          if (existing.role !== 'STUDENT') {
            warnings.push({
              code: 'ACCOUNT_EMAIL_IN_USE',
              message:
                'Your Customer record was created, but this email belongs to a non-student portal account. Contact admissions to link your student login.',
            });
          } else if (existing.customerNo && existing.customerNo !== created.customerNo) {
            warnings.push({
              code: 'ACCOUNT_ALREADY_LINKED',
              message:
                'Your Customer record was created, but this student portal account is linked to a different Customer. Contact admissions.',
            });
          } else {
            const linked = await userRepository.update(existing.email, {
              customerNo: created.customerNo,
              phoneNo: application.phoneNo ?? existing.phoneNo,
              active: existing.active,
            });
            account = { ...account, existing: true };
            const passwordHash = await userRepository.getPasswordHash(linked.email);
            if (!passwordHash) {
              await passwordService.sendSetupLink(linked);
              account.setupEmailSent = true;
            }
          }
        } else {
          const name = [application.firstName, application.middleName, application.lastName]
            .filter(Boolean)
            .join(' ');

          const record = await userRepository.create({
            email: application.email,
            name,
            role: 'STUDENT',
            phoneNo: application.phoneNo ?? '',
            customerNo: created.customerNo,
            // Inactive until an administrator approves the application.
            active: false,
          });

          account.created = true;
          await passwordService.sendSetupLink(record);
          account.setupEmailSent = true;
        }
      } catch (error) {
        logger.warn('public registration: portal account setup did not complete', {
          code: error?.code ?? 'ERROR',
        });
        warnings.push({
          code: 'ACCOUNT_SETUP_INCOMPLETE',
          message:
            'Your application and Customer record were created, but portal account setup could not be completed. Use Forgot password to request a setup link, or contact admissions.',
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
