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
  programmeCode: string | null
  academicYearCode: string | null
  customerNo: string | null
  applicationNo: string | null
  admissionDate: string | null
  blocked: boolean
  customer: {
    no: string
    name: string
    email: string
    phoneNo: string
    blocked: boolean
  } | null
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
  programmeCode: string | null
  academicYearCode: string | null
  applicationDate: string | null
  applicationFeeStatus: string | null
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

  dashboard: {
    async summary(query: { academicYearCode?: string } = {}): Promise<DashboardSummary> {
      return (await request<DashboardSummary>('/api/v1/dashboard/summary', { query })).data
    },
  },

  academicYears: {
    async list(query: { top?: number; skip?: number } = {}): Promise<Collection<AcademicYear>> {
      return toCollection(await request<AcademicYear[]>('/api/v1/academic-years', { query }))
    },

    async get(code: string): Promise<AcademicYear> {
      const result = await request<AcademicYear>(
        `/api/v1/academic-years/${encodeURIComponent(code)}`,
      )
      return result.data
    },
  },

  programmes: {
    async list(
      query: { search?: string; blocked?: boolean; qualificationLevel?: string; top?: number; skip?: number } = {},
    ): Promise<Collection<Programme>> {
      return toCollection(await request<Programme[]>('/api/v1/programmes', { query }))
    },
  },

  units: {
    async list(query: { search?: string; blocked?: boolean; top?: number; skip?: number } = {}): Promise<Collection<Unit>> {
      return toCollection(await request<Unit[]>('/api/v1/units', { query }))
    },
  },

  semesters: {
    async list(query: { academicYearCode?: string; top?: number; skip?: number } = {}): Promise<Collection<Semester>> {
      return toCollection(await request<Semester[]>('/api/v1/semesters', { query }))
    },
  },

  applications: {
    async list(
      query: { status?: string; programmeCode?: string; academicYearCode?: string; search?: string; top?: number; skip?: number } = {},
    ): Promise<Collection<Application>> {
      return toCollection(await request<Application[]>('/api/v1/applications', { query }))
    },
  },
}
