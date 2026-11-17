import { NotFoundError } from '../../shared/errors/app-error.js';
import { allOf, equals } from '../../shared/utils/odata.js';
import { toApplicationList } from '../admissions/applications.mapper.js';
import { toStudent } from '../students/students.mapper.js';
import { toInvoiceLinkList } from '../finance/invoice-links/invoice-links.mapper.js';
import {
  toRegistrationList,
  toUnitRegistrationList,
} from '../registration/registration.mapper.js';

/**
 * Student self-service reads.
 *
 * An applicant may sign in before admission, so the portal cannot start from
 * `students`: it starts from the applications whose email matches the signed-in
 * account. Only then is an admission looked up, by application number first and
 * the account's Customer No. second, because the account's Customer No. can still
 * be the applicant's customer when the admission record was created.
 *
 * Everything returned here is scoped by `req.user.email`. There is no id in the
 * URL for a caller to tamper with, which is the point: a student cannot read
 * another applicant's file by guessing an application number.
 *
 * Fields the staff screens show but the applicant must not see are dropped:
 * HOD/Dean comments, approver names and internal audit notes. `rejectionReason` is
 * included because the applicant is entitled to know why they were refused.
 *
 * Optional sections (invoices, registrations) degrade to a warning rather than
 * failing the whole portal: an applicant whose fee section cannot be read should
 * still see their application status.
 */
export function createPortalService({
  applications,
  students,
  programmes,
  finance,
  registration,
  logger,
}) {
  /** Student-safe projection of AL page 50187. */
  function toPortalApplication(application) {
    return {
      applicationNo: application.applicationNo,
      firstName: application.firstName,
      middleName: application.middleName,
      lastName: application.lastName,
      dateOfBirth: application.dateOfBirth,
      gender: application.gender,
      nationalIdNo: application.nationalIdNo,
      email: application.email,
      phoneNo: application.phoneNo,
      parentGuardianName: application.parentGuardianName,
      parentGuardianPhone: application.parentGuardianPhone,
      programmeCode: application.programmeCode,
      academicYearCode: application.academicYearCode,
      applicationDate: application.applicationDate,
      applicationFeeStatus: application.applicationFeeStatus,
      paymentCode: application.paymentCode,
      paymentDate: application.paymentDate,
      paymentAmount: application.paymentAmount,
      status: application.status,
      rejectionDate: application.rejectionDate,
      rejectionReason: application.rejectionReason,
      admissionLetterIssued: application.admissionLetterIssued,
      admissionLetterIssuedDate: application.admissionLetterIssuedDate,
      admissionLetterSigned: application.admissionLetterSigned,
      admissionLetterSignedDate: application.admissionLetterSignedDate,
    };
  }

  async function programmeName(code) {
    if (!code) return null;
    try {
      const record = await programmes.getByCode(code);
      return typeof record?.name === 'string' && record.name !== '' ? record.name : null;
    } catch (error) {
      // A missing or unreadable programme must not hide the application.
      logger?.warn('portal: programme name could not be read', { code: error?.code ?? 'ERROR' });
      return null;
    }
  }

  async function loadProgrammeNames(codes) {
    const unique = [...new Set(codes.filter(Boolean))];
    const entries = await Promise.all(unique.map(async (code) => [code, await programmeName(code)]));
    return new Map(entries);
  }

  /**
   * The admission behind these applications, if there is one.
   *
   * Application number is the reliable link (AL writes it onto the student row).
   * The account's Customer No. is tried as a fallback for records created before
   * that link was populated.
   */
  async function findAdmission(applications, customerNo) {
    for (const application of applications) {
      const { items } = await students.list({
        filter: equals('applicationNo', application.applicationNo),
        top: 1,
      });
      if (items.length > 0) return items[0];
    }

    if (!customerNo) return null;

    try {
      return await students.getByNo(customerNo);
    } catch (error) {
      if (error instanceof NotFoundError) return null;
      throw error;
    }
  }

  async function loadFees({ studentNo }) {
    if (!studentNo) return { invoices: [], warnings: [] };

    try {
      const { items, truncated } = await finance.listInvoiceLinks({
        filter: equals('studentNo', studentNo),
        top: 100,
      });

      const invoices = new Map();
      for (const link of toInvoiceLinkList(items)) {
        const invoice = invoices.get(link.invoiceNo) ?? {
          invoiceNo: link.invoiceNo,
          invoiceDate: link.invoiceDate,
          items: [],
          total: 0,
        };
        invoice.items.push({
          chargeCode: link.chargeCode,
          semesterCode: link.semesterCode,
          amount: link.amount,
          credited: link.credited,
          creditMemoNo: link.creditMemoNo,
        });
        invoice.total += link.amount;
        if (!invoice.invoiceDate && link.invoiceDate) invoice.invoiceDate = link.invoiceDate;
        invoices.set(link.invoiceNo, invoice);
      }

      return {
        invoices: [...invoices.values()].sort((a, b) => b.invoiceNo.localeCompare(a.invoiceNo)),
        warnings: truncated
          ? [
              {
                code: 'INVOICES_TRUNCATED',
                message: 'Only the first 100 billing lines are shown; the list may be incomplete.',
              },
            ]
          : [],
      };
    } catch (error) {
      logger?.warn('portal: invoice links could not be read', { code: error?.code ?? 'ERROR' });
      return {
        invoices: [],
        warnings: [
          {
            code: 'FEES_UNAVAILABLE',
            message: 'Your billing records could not be read from Business Central. Try again shortly.',
          },
        ],
      };
    }
  }

  async function loadRegistrations(studentNo) {
    try {
      const { items, truncated } = await registration.listSemesterRegistrations({
        filter: equals('studentNo', studentNo),
        top: 20,
      });

      const headers = toRegistrationList(items);
      const warnings = truncated
        ? [
            {
              code: 'REGISTRATIONS_TRUNCATED',
              message: 'Only your 20 most recent semester registrations are shown.',
            },
          ]
        : [];

      const registrations = await Promise.all(
        headers.map(async (header) => {
          try {
            const units = await registration.listUnitRegistrations({
              registrationNo: header.registrationNo,
              top: 100,
            });
            return { ...header, units: toUnitRegistrationList(units.items) };
          } catch (error) {
            logger?.warn('portal: registration units could not be read', {
              code: error?.code ?? 'ERROR',
            });
            warnings.push({
              code: 'REGISTRATION_UNITS_UNAVAILABLE',
              message: `The units for registration ${header.registrationNo} could not be read.`,
            });
            return { ...header, units: [] };
          }
        }),
      );

      return { registrations, warnings };
    } catch (error) {
      logger?.warn('portal: registrations could not be read', { code: error?.code ?? 'ERROR' });
      return {
        registrations: [],
        warnings: [
          {
            code: 'REGISTRATIONS_UNAVAILABLE',
            message: 'Your semester registrations could not be read from Business Central.',
          },
        ],
      };
    }
  }

  return {
    async me(user) {
      const email = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
      const customerNo = user?.customerNo ?? null;

      const { items } = await applications.list({
        filter: equals('email', email),
        top: 50,
      });

      const studentApplications = toApplicationList(items)
        .map(toPortalApplication)
        .sort(
          (a, b) =>
            String(b.applicationDate ?? '').localeCompare(String(a.applicationDate ?? '')) ||
            b.applicationNo.localeCompare(a.applicationNo),
        );

      const names = await loadProgrammeNames(studentApplications.map((a) => a.programmeCode));
      for (const application of studentApplications) {
        application.programmeName = names.get(application.programmeCode) ?? null;
      }

      const studentRecord = await findAdmission(items, customerNo);
      const admission = studentRecord ? toStudent(studentRecord) : null;

      const studentNo = admission?.no ?? null;
      const [fees, registrationResult] = await Promise.all([
        loadFees({ studentNo }),
        studentNo
          ? loadRegistrations(studentNo)
          : Promise.resolve({ registrations: [], warnings: [] }),
      ]);

      const admissionView = admission
        ? {
            studentNo: admission.no,
            programmeCode: admission.programmeCode,
            programmeName: names.get(admission.programmeCode) ?? null,
            academicYearCode: admission.academicYearCode,
            admissionDate: admission.admissionDate,
            admissionStatus: admission.admissionStatus,
            blocked: admission.blocked,
          }
        : null;

      return {
        account: {
          email,
          name: typeof user?.name === 'string' ? user.name : '',
          customerNo,
        },
        applications: studentApplications,
        admission: admissionView,
        fees: {
          applicationFeeStatus: studentApplications[0]?.applicationFeeStatus ?? null,
          invoices: fees.invoices,
        },
        registrations: registrationResult.registrations,
        warnings: [...fees.warnings, ...registrationResult.warnings],
      };
    },
  };
}
