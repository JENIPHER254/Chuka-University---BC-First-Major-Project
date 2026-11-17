'use client'

/**
 * Typed endpoint functions — one per verified API operation.
 *
 * Only endpoints whose contract has been checked against the running Express
 * routes live here, so nothing in the UI can call an address the backend does not
 * serve. The remaining modules (applications, students, registration, finance)
 * are added the same way in Phase 3, as each page is connected.
 *
 * Paths are the GET read contract: `/api/v1/academic-years`, not the POST
 * `/list` alias, which is kept server-side for compatibility only.
 */

import { request, type ApiResult, type PageMeta, type Warning } from './client'

/** GET /health — public, so it works before anyone signs in. */
export type Health = {
  status: string
  environment: string
  uptimeSeconds: number
  /**
   * Whether the API has Business Central credentials loaded. `false` is not an
   * error — it means reads will fail with `BC_NOT_CONFIGURED` until apis/.env is
   * filled in.
   */
  bcConfigured: boolean
}

/** AL API page 50184 (`academicYears`, key `Code`). */
export type AcademicYear = {
  code: string
  description: string | null
  /** ISO date (YYYY-MM-DD) or null. */
  startDate: string | null
  endDate: string | null
}

/**
 * Counts derived by the API from the AL API pages (50187 applications, 50188 students).
 *
 * `truncated` is part of the contract on purpose: when Business Central's page cap
 * was reached the number is a lower bound, and the UI has to say so rather than
 * present it as a total.
 */
export type DashboardSummary = {
  academicYearCode: string | null
  applications: {
    total: number
    truncated: boolean
    byStatus: { draft: number; submitted: number; hodApproved: number; approved: number; rejected: number }
    /** Non-zero means BC holds a status this contract does not know. */
    unclassified: number
    awaitingReview: number
  }
  students: { total: number; truncated: boolean }
}

export type CashReceiptJournal = {
  id: string
  journalTemplateName: string | null
  journalBatchName: string | null
  lineNo: number | null
  postingDate: string | null
  documentType: string | null
  documentNo: string | null
  accountType: string | null
  accountNo: string | null
  description: string | null
  amount: number
  amountLcy: number | null
  balAccountType: string | null
  balAccountNo: string | null
  applied: boolean
  appliesToDocType: string | null
  appliesToDocNo: string | null
  correction: boolean
  departmentCode: string | null
  programmeCode: string | null
  applicationNo: string | null
  paymentCode: string | null
}

/** A paged collection result, with the API's paging metadata. */
export type Collection<T> = {
  items: T[]
  page?: PageMeta
  warnings?: Warning[]
}

function toCollection<T>(result: ApiResult<T[]>): Collection<T> {
  return {
    items: result.data,
    page: result.meta?.page,
    warnings: result.meta?.warnings,
  }
}

/** A portal account stored in Business Central (`CHU Portal User`, table 50176). */
export type PortalUser = {
  id: string
  email: string
  name: string
  /** AL enum 50113 name: ADMIN, HOD, DEAN, … */
  role: string
  department: string
  faculty: string
  phoneNo: string
  active: boolean
  /** Standard BC Customer No. behind a student account; null for staff accounts. */
  customerNo: string | null
  lastLoginAt: string | null
  passwordChangedAt: string | null
  /** Business Central record creation time; the UI shows it as "Created". */
  createdAt: string | null
}

export type PortalUserInput = {
  email: string
  name: string
  role: string
  department?: string
  faculty?: string
  phoneNo?: string
  customerNo?: string
  active?: boolean
}

/**
 * Public registration payload. The programme and academic year are Business Central
 * codes from the public catalogue, not display names.
 */
export type PublicApplicationInput = {
  firstName: string
  middleName?: string
  lastName: string
  dateOfBirth?: string
  gender?: 'Male' | 'Female' | 'Other' | 'Not Specified'
  nationalIdNo?: string
  passportNo?: string
  email: string
  phoneNo?: string
  parentGuardianName?: string
  parentGuardianPhone?: string
  programmeCode: string
  academicYearCode: string
}

export type PublicApplicationResult = {
  applicationNo: string
  application?: Application
  /** The Business Central customer and inactive portal account for the applicant. */
  account?: {
    created: boolean
    existing: boolean
    customerNo: string
    setupEmailSent: boolean
  }
  warnings?: Warning[]
}

/**
 * An admitted student: the academic admission record plus the standard Business
 * Central Customer that holds identity and contact details.
 */
export type Student = {
  no: string
  firstName: string
  middleName: string
  lastName: string
  dateOfBirth: string | null
  gender: string | null
  nationalIdNo: string | null
  email: string | null
  phoneNo: string | null
  parentGuardianName: string | null
  parentGuardianPhone: string | null
  programmeCode: string | null
  academicYearCode: string | null
  customerNo: string | null
  applicationNo: string | null
  admissionDate: string | null
  admissionStatus: string | null
  blocked: boolean
  customer: {
    no: string
    name: string
    email: string
    phoneNo: string
    blocked: boolean
  } | null
}

/**
 * A student's own application, as projected for the portal (`GET /api/v1/portal/me`).
 *
 * The staff view carries the HOD/Dean comments and approver names; those are
 * deliberately absent here. `rejectionReason` is present because an applicant is
 * entitled to know why their application was refused.
 */
export type PortalApplication = {
  applicationNo: string
  firstName: string
  middleName: string
  lastName: string
  dateOfBirth: string | null
  gender: string | null
  nationalIdNo: string | null
  email: string | null
  phoneNo: string | null
  parentGuardianName: string | null
  parentGuardianPhone: string | null
  programmeCode: string | null
  /** Resolved from the programme catalogue; null when it could not be read. */
  programmeName: string | null
  academicYearCode: string | null
  applicationDate: string | null
  applicationFeeStatus: string | null
  paymentCode: string | null
  paymentDate: string | null
  paymentAmount: number | null
  /** Draft | Submitted | HOD Approved | Rejected | Approved */
  status: string | null
  rejectionDate: string | null
  rejectionReason: string | null
  admissionLetterIssued: boolean
  admissionLetterIssuedDate: string | null
  admissionLetterSigned: boolean
  admissionLetterSignedDate: string | null
}

/** One invoice raised against the student, grouped from AL invoice links. */
export type PortalInvoice = {
  invoiceNo: string
  invoiceDate: string | null
  total: number
  items: {
    chargeCode: string
    semesterCode: string
    amount: number
    credited: boolean
    creditMemoNo: string | null
  }[]
}

/** A semester registration and its unit lines, read-only. */
export type PortalRegistration = {
  registrationNo: string
  semesterCode: string | null
  registrationDate: string | null
  /** Open | Registered | Cancelled */
  status: string | null
  units: UnitRegistrationLine[]
}

/**
 * `GET /api/v1/portal/me` — everything the signed-in student can see, scoped by
 * the token's email. There is no identifier in the URL to tamper with.
 */
export type PortalOverview = {
  account: {
    email: string
    name: string
    customerNo: string | null
  }
  applications: PortalApplication[]
  admission: {
    studentNo: string
    programmeCode: string | null
    programmeName: string | null
    academicYearCode: string | null
    admissionDate: string | null
    admissionStatus: string | null
    blocked: boolean
  } | null
  fees: {
    applicationFeeStatus: string | null
    /** Billing lines raised against the student account; not a payment statement. */
    invoices: PortalInvoice[]
  }
  registrations: PortalRegistration[]
  warnings?: Warning[]
}

/** AL API page 50183 (`programmes`, key `code`). */
export type Programme = {
  code: string
  name: string
  qualificationLevel: string | null
  noOfStages: number
  blocked: boolean
  upfrontPaymentPct: number
}

/** AL API page 50186 (`units`, key `code`). */
export type Unit = {
  code: string
  name: string
  creditHours: number
  blocked: boolean
}

/** AL API page 50185 (`semesters`, key `code`). */
export type Semester = {
  code: string
  description: string | null
  academicYearCode: string | null
  startDate: string | null
  endDate: string | null
}

/** AL API page 50187 (`studentApplications`, key `applicationNo`). */
export type Application = {
  applicationNo: string
  firstName: string
  middleName: string
  lastName: string
  dateOfBirth: string | null
  gender: string | null
  nationalIdNo: string | null
  passportNo: string | null
  email: string | null
  phoneNo: string | null
  parentGuardianName: string | null
  parentGuardianPhone: string | null
  programmeCode: string | null
  academicYearCode: string | null
  applicationDate: string | null
  applicationFeeStatus: string | null
  paymentCode: string | null
  paymentDate: string | null
  paymentAmount: number | null
  /** Draft | Submitted | HOD Approved | Rejected | Approved */
  status: string | null
  hodApprovedBy: string | null
  hodApprovalDate: string | null
  hodComments: string | null
  deanApprovedBy: string | null
  deanApprovalDate: string | null
  deanComments: string | null
  rejectedBy: string | null
  rejectionDate: string | null
  rejectionReason: string | null
  admissionLetterIssued: boolean
  admissionLetterIssuedBy: string | null
  admissionLetterIssuedDate: string | null
  admissionLetterSigned: boolean
  admissionLetterSignedBy: string | null
  admissionLetterSignedDate: string | null
}

/**
 * Create payload accepted by `POST /api/v1/applications`.
 *
 * Deliberately no `status` and no `applicationFeeStatus`: a client cannot declare
 * its own application approved or its fee paid — those are AL decisions.
 */
export type ApplicationInput = {
  firstName: string
  middleName?: string
  lastName: string
  /** ISO date (YYYY-MM-DD). */
  dateOfBirth?: string
  gender?: 'Male' | 'Female' | 'Other' | 'Not Specified'
  nationalIdNo?: string
  passportNo?: string
  email?: string
  phoneNo?: string
  parentGuardianName?: string
  parentGuardianPhone?: string
  programmeCode: string
  academicYearCode: string
}

/** Create payload for a programme (AL API page 50183). */
export type ProgrammeInput = {
  code: string
  name?: string
  /** Enum "CHU Qualification Level": Certificate | Diploma | Degree | Masters | Doctorate. */
  qualificationLevel?: string
  noOfStages?: number
  blocked?: boolean
  /** 0 means "inherit the University Setup default". */
  upfrontPaymentPct?: number
}

export type ProgrammeUpdate = Omit<Partial<Omit<ProgrammeInput, 'code'>>, 'qualificationLevel'> & {
  qualificationLevel?: string | null
}

/** Create payload for a unit (AL API page 50186). `creditHours` may be fractional. */
export type UnitInput = {
  code: string
  name?: string
  creditHours?: number
  blocked?: boolean
}

export type UnitUpdate = Partial<Omit<UnitInput, 'code'>>

/** Create payload for a semester (AL API page 50185). The academic year must exist. */
export type SemesterInput = {
  code: string
  description?: string
  academicYearCode?: string
  startDate?: string
  endDate?: string
}

export type SemesterUpdate = Omit<Partial<Omit<SemesterInput, 'code'>>, 'description' | 'academicYearCode' | 'startDate' | 'endDate'> & {
  description?: string | null
  academicYearCode?: string | null
  startDate?: string | null
  endDate?: string | null
}

/** Create payload for an academic year (AL API page 50184). Dates are ISO days. */
export type AcademicYearInput = {
  code: string
  description?: string
  startDate?: string
  endDate?: string
}

export type AcademicYearUpdate = Omit<Partial<Omit<AcademicYearInput, 'code'>>, 'description' | 'startDate' | 'endDate'> & {
  description?: string | null
  startDate?: string | null
  endDate?: string | null
}

/** AL `CHU Semester Registration` (page 50189). */
export type SemesterRegistration = {
  registrationNo: string
  studentNo: string | null
  programmeCode: string | null
  customerNo: string | null
  semesterCode: string | null
  registrationDate: string | null
  /** Open | Registered | Cancelled */
  status: string | null
  registeredBy: string | null
  registeredAt: string | null
}

/** One unit line on a registration (AL page 50190). */
export type UnitRegistrationLine = {
  registrationNo: string
  lineNo: number
  unitCode: string
  stage: number
  mandatory: boolean
  status: string | null
}

/**
 * A HOD or Dean decision. `comments` is required when rejecting (AL requires a
 * reason) and optional when approving. The stage is fixed by the endpoint, not by
 * the payload — a Dean cannot record a HOD decision.
 */
export type DecisionInput = {
  applicationNo: string
  decision: 'approve' | 'reject'
  comments?: string
}

/** What a decision answers: the re-read application, plus the new student number on admission. */
export type DecisionResult = {
  applicationNo: string
  stage: 'hod' | 'dean'
  decision: 'approve' | 'reject'
  application?: Application
  studentNo?: string
}

/** What a create/submit answers: the AL-assigned number and the stored record. */
export type CreatedApplication = {
  applicationNo: string
  /** Absent when the action succeeded but the read-back failed (see `meta.warnings`). */
  application?: Application
}

export const api = {
  /** Unwrapped like every other endpoint here: callers get domain data, not an envelope. */
  async health(): Promise<Health> {
    return (await request<Health>('/health')).data
  },

  /**
   * Portal account management. Every call is ADMIN-gated server-side; hiding the
   * screen is not what protects these operations.
   */
  users: {
    async list(query: { search?: string; role?: string; active?: boolean; top?: number } = {}): Promise<Collection<PortalUser>> {
      return toCollection(await request<PortalUser[]>('/api/v1/users', { query }))
    },

    async get(email: string): Promise<PortalUser> {
      return (await request<PortalUser>(`/api/v1/users/${encodeURIComponent(email)}`)).data
    },

    /** Creates the account with the temporary initial password. Nothing is emailed. */
    async create(payload: PortalUserInput): Promise<PortalUser> {
      return (await request<PortalUser>('/api/v1/users', { method: 'POST', body: payload })).data
    },

    /** Partial update: only the fields present are changed. */
    async update(email: string, patch: Partial<PortalUserInput>): Promise<PortalUser> {
      return (
        await request<PortalUser>(`/api/v1/users/${encodeURIComponent(email)}`, {
          method: 'POST',
          body: patch,
        })
      ).data
    },
  },

  /**
   * Public registration. These are the only endpoints reachable without signing in:
   * the open programme catalogue, academic years, and one rate-limited application
   * create. No applicant data is readable here.
   */
  public: {
    async programmes(): Promise<Collection<Programme>> {
      return toCollection(await request<Programme[]>('/api/v1/public/programmes'))
    },

    async academicYears(): Promise<Collection<AcademicYear>> {
      return toCollection(await request<AcademicYear[]>('/api/v1/public/academic-years'))
    },

    async apply(input: PublicApplicationInput): Promise<PublicApplicationResult> {
      const result = await request<PublicApplicationResult>('/api/v1/public/applications', {
        method: 'POST',
        body: input,
      })

      return {
        ...result.data,
        // Warnings arrive in `meta`, not in `data` (see the API envelope).
        warnings: result.meta?.warnings,
      }
    },
  },

  /**
   * Students. The record comes from Business Central: the admission row, joined to
   * the standard Customer that represents the person.
   */
  students: {
    async list(query: { search?: string; programmeCode?: string; top?: number } = {}): Promise<Collection<Student>> {
      return toCollection(await request<Student[]>('/api/v1/students', { query }))
    },

    async get(no: string): Promise<Student> {
      return (await request<Student>(`/api/v1/students/${encodeURIComponent(no)}`)).data
    },

    /** The signed-in student's own record (404 when the account has no customer link). */
    async me(): Promise<Student> {
      return (await request<Student>('/api/v1/students/me')).data
    },
  },

  /**
   * Student self-service. STUDENT-only server-side, and scoped to the signed-in
   * account's email, so the browser cannot ask for another applicant's file.
   */
  portal: {
    async overview(): Promise<PortalOverview> {
      const result = await request<PortalOverview>('/api/v1/portal/me')
      return { ...result.data, warnings: result.meta?.warnings }
    },
  },

  dashboard: {
    async summary(query: { academicYearCode?: string } = {}): Promise<DashboardSummary> {
      return (await request<DashboardSummary>('/api/v1/dashboard/summary', { query })).data
    },
  },

  cashReceiptJournals: {
    async list(query: { applicationNo?: string; paymentCode?: string; top?: number; skip?: number } = {}): Promise<Collection<CashReceiptJournal>> {
      return toCollection(await request<CashReceiptJournal[]>('/api/v1/cash-receipt-journals', { query }))
    },
  },

  academicYears: {
    async list(query: { top?: number; skip?: number } = {}): Promise<Collection<AcademicYear>> {
      return toCollection(await request<AcademicYear[]>('/api/v1/academic-years', { query }))
    },

    async create(input: AcademicYearInput): Promise<AcademicYear> {
      return (await request<AcademicYear>('/api/v1/academic-years', { method: 'POST', body: input })).data
    },

    async get(code: string): Promise<AcademicYear> {
      const result = await request<AcademicYear>(
        `/api/v1/academic-years/${encodeURIComponent(code)}`,
      )
      return result.data
    },

    async update(code: string, input: AcademicYearUpdate): Promise<AcademicYear> {
      return (await request<AcademicYear>(
        `/api/v1/academic-years/${encodeURIComponent(code)}`,
        { method: 'PATCH', body: input },
      )).data
    },

    async delete(code: string): Promise<void> {
      await request<never>(`/api/v1/academic-years/${encodeURIComponent(code)}`, { method: 'DELETE' })
    },
  },

  programmes: {
    async list(
      query: { search?: string; blocked?: boolean; qualificationLevel?: string; top?: number; skip?: number } = {},
    ): Promise<Collection<Programme>> {
      return toCollection(await request<Programme[]>('/api/v1/programmes', { query }))
    },

    /** Inserts through AL API page 50183; answers the record Business Central stored. */
    async create(input: ProgrammeInput): Promise<Programme> {
      return (await request<Programme>('/api/v1/programmes', { method: 'POST', body: input })).data
    },

    async update(code: string, input: ProgrammeUpdate): Promise<Programme> {
      return (await request<Programme>(
        `/api/v1/programmes/${encodeURIComponent(code)}`,
        { method: 'PATCH', body: input },
      )).data
    },

    async delete(code: string): Promise<void> {
      await request<never>(`/api/v1/programmes/${encodeURIComponent(code)}`, { method: 'DELETE' })
    },
  },

  units: {
    async list(query: { search?: string; blocked?: boolean; top?: number; skip?: number } = {}): Promise<Collection<Unit>> {
      return toCollection(await request<Unit[]>('/api/v1/units', { query }))
    },

    async create(input: UnitInput): Promise<Unit> {
      return (await request<Unit>('/api/v1/units', { method: 'POST', body: input })).data
    },

    async update(code: string, input: UnitUpdate): Promise<Unit> {
      return (await request<Unit>(
        `/api/v1/units/${encodeURIComponent(code)}`,
        { method: 'PATCH', body: input },
      )).data
    },

    async delete(code: string): Promise<void> {
      await request<never>(`/api/v1/units/${encodeURIComponent(code)}`, { method: 'DELETE' })
    },
  },

  semesters: {
    async list(query: { academicYearCode?: string; top?: number; skip?: number } = {}): Promise<Collection<Semester>> {
      return toCollection(await request<Semester[]>('/api/v1/semesters', { query }))
    },

    async create(input: SemesterInput): Promise<Semester> {
      return (await request<Semester>('/api/v1/semesters', { method: 'POST', body: input })).data
    },

    async update(code: string, input: SemesterUpdate): Promise<Semester> {
      return (await request<Semester>(
        `/api/v1/semesters/${encodeURIComponent(code)}`,
        { method: 'PATCH', body: input },
      )).data
    },

    async delete(code: string): Promise<void> {
      await request<never>(`/api/v1/semesters/${encodeURIComponent(code)}`, { method: 'DELETE' })
    },
  },

  /**
   * Registration: the three AL steps in the only order that works —
   * CreateSemesterRegistration → RegisterUnit (repeat) → CommitRegistration.
   * Each is its own AL transaction; a failure leaves the registration Open.
   */
  registrations: {
    async create(input: { studentNo: string; semesterCode: string }): Promise<{
      registrationNo: string
      registration?: SemesterRegistration
    }> {
      return (
        await request<{ registrationNo: string; registration?: SemesterRegistration }>(
          '/api/v1/registrations',
          { method: 'POST', body: input },
        )
      ).data
    },

    async registerUnit(input: { registrationNo: string; unitCode: string; stage: number }): Promise<{
      registrationNo: string
      units?: UnitRegistrationLine[]
    }> {
      return (
        await request<{ registrationNo: string; units?: UnitRegistrationLine[] }>(
          '/api/v1/registrations/units',
          { method: 'POST', body: input },
        )
      ).data
    },

    /** The registrations a student holds. The API lists them per student, not college-wide. */
    async listForStudent(studentNo: string): Promise<{ registrations: SemesterRegistration[]; truncated: boolean }> {
      return (
        await request<{ registrations: SemesterRegistration[]; truncated: boolean }>(
          '/api/v1/registrations',
          { query: { studentNo } },
        )
      ).data
    },

    /** The unit lines on one registration. */
    async listUnits(registrationNo: string): Promise<{ units: UnitRegistrationLine[]; truncated: boolean }> {
      return (
        await request<{ units: UnitRegistrationLine[]; truncated: boolean }>(
          '/api/v1/registrations/units',
          { query: { registrationNo } },
        )
      ).data
    },

    async commit(registrationNo: string): Promise<{
      registrationNo: string
      registration?: SemesterRegistration
    }> {
      return (
        await request<{ registrationNo: string; registration?: SemesterRegistration }>(
          '/api/v1/registrations/commit',
          { method: 'POST', body: { registrationNo } },
        )
      ).data
    },
  },

  /**
   * Applications. Reads come from AL API page 50187; every write is an operation on
   * codeunit 50122 (never a PATCH), so the AL status gates stay the authority.
   */
  applications: {
    async list(
      query: { status?: string; programmeCode?: string; academicYearCode?: string; search?: string; top?: number; skip?: number } = {},
    ): Promise<Collection<Application>> {
      return toCollection(await request<Application[]>('/api/v1/applications', { query }))
    },

    async get(applicationNo: string): Promise<Application> {
      return (
        await request<Application>(`/api/v1/applications/${encodeURIComponent(applicationNo)}`)
      ).data
    },

    /** `POST /api/v1/applications` → AL `CreateApplication`; AL numbers it and leaves it Draft. */
    async create(input: ApplicationInput): Promise<CreatedApplication> {
      return (
        await request<CreatedApplication>('/api/v1/applications', { method: 'POST', body: input })
      ).data
    },

    /** AL `ApproveAsHOD` / `RejectAsHOD`. Only a Submitted application is accepted. */
    async hodDecision(input: DecisionInput): Promise<DecisionResult> {
      return (
        await request<DecisionResult>('/api/v1/applications/hod-decision', {
          method: 'POST',
          body: input,
        })
      ).data
    },

    /** AL `ApproveAsDean` / `RejectAsDean`. Approval creates the student record. */
    async deanDecision(input: DecisionInput): Promise<DecisionResult> {
      return (
        await request<DecisionResult>('/api/v1/applications/dean-decision', {
          method: 'POST',
          body: input,
        })
      ).data
    },

    async issueAdmissionLetter(applicationNo: string): Promise<CreatedApplication> {
      return (await request<CreatedApplication>('/api/v1/applications/issue-letter', {
        method: 'POST', body: { applicationNo },
      })).data
    },

    async signAdmissionLetter(applicationNo: string): Promise<CreatedApplication> {
      return (await request<CreatedApplication>('/api/v1/applications/sign-letter', {
        method: 'POST', body: { applicationNo },
      })).data
    },

    /** AL `SubmitApplication`: Draft only. */
    async submit(applicationNo: string): Promise<CreatedApplication> {
      return (
        await request<CreatedApplication>('/api/v1/applications/submit', {
          method: 'POST',
          body: { applicationNo },
        })
      ).data
    },

    /** `POST /api/v1/applications/payment` → AL `ConfirmApplicationPayment`. */
    async confirmPayment(input: {
      applicationNo: string
      paymentCode: string
      paymentDate: string
      paymentAmount: number
    }): Promise<CreatedApplication> {
      return (
        await request<CreatedApplication>('/api/v1/applications/payment', {
          method: 'POST',
          body: input,
        })
      ).data
    },
  },
}
