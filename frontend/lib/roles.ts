/**
 * Role definitions used to choose which dashboard and navigation to display.
 *
 * This is presentation only. Authorization is enforced by the Express API from the
 * token's role claim on every request, so a role here decides what the user *sees*,
 * never what they may *do*. The role is derived from the signed-in token (see
 * `uiRoleForApiRole` in `lib/auth.ts`) and is no longer switchable in the UI.
 */

import { deanFaculty, hodDepartment } from '@/lib/mock-data'

export const ROLES = [
  'System Administrator',
  'Admissions Officer',
  'Registrar',
  'Finance Officer',
  'Lecturer',
  'Student',
  'Vice-Chancellor',
  'Head of Department',
  'Dean',
] as const

export type Role = (typeof ROLES)[number]

/**
 * Data scope kept in the frontend so demo records are filtered to what each
 * role should see. Replace with server-side authorization when the API exists.
 */
export type RoleScope = {
  department?: string
  faculty?: string
  /** Self-scope for the student demo record. */
  selfName?: string
}

export function scopeForRole(role: Role): RoleScope {
  switch (role) {
    case 'Head of Department': return { department: hodDepartment }
    case 'Dean': return { faculty: deanFaculty }
    case 'Lecturer': return { department: hodDepartment }
    case 'Student': return { selfName: 'Amina Wanjiku' }
    default: return {}
  }
}

/** True when a scoped role sees nothing for this dataset (empty workspaces). */
export function scopeLabel(role: Role): string {
  const scope = scopeForRole(role)
  if (scope.department) return scope.department
  if (scope.faculty) return scope.faculty
  return ''
}

/** Sidebar pages each role may see. `null` means every page. */
export const roleNav: Record<Role, readonly string[] | null> = {
  'System Administrator': null,
  'Admissions Officer': [
    'Applications',
    'Application Approvals',
    'Admitted Students',
    'Admission Letters',
    'Applications Register',
    'Approval Status',
    'Admissions Report',
  ],
  Registrar: [
    'Admitted Students',
    'Admission Letters',
    'Programs',
    'Academic Years',
    'Semesters',
    'Semester Registration',
    'Unit Registration',
    'Registration Report',
  ],
  'Finance Officer': ['Student Charges', 'Fee Payments', 'Fee Balances', 'Fee Reports'],
  Lecturer: ['Dashboard', 'Programs', 'Program Units', 'Academic Years', 'Semesters', 'Unit Registration', 'Registration Report'],
  /** The student portal's own screens; it never links to staff registries. */
  Student: ['Dashboard', 'My Application', 'Registration', 'Fees'],
  'Vice-Chancellor': [
    'Dashboard',
    'Applications',
    'Admitted Students',
    'Admission Letters',
    'Lecturers',
    'Programs',
    'Program Units',
    'Academic Years',
    'Semesters',
    'Semester Registration',
    'Unit Registration',
    'VC Signatures',
    'Student Charges',
    'Fee Payments',
    'Fee Balances',
    'Applications Register',
    'Approval Status',
    'Admissions Report',
    'Registration Report',
    'Fee Reports',
  ],
  'Head of Department': [
    'Department Workspace',
    'HOD Review',
    'Applications',
    'Admitted Students',
    'Programs',
    'Program Units',
    'Academic Years',
    'Semesters',
    'Semester Registration',
    'Unit Registration',
    'Registration Report',
  ],
  Dean: [
    'Department Workspace',
    'Dean Approval',
    'Applications',
    'Admitted Students',
    'Programs',
    'Program Units',
    'Semester Registration',
    'Unit Registration',
    'Registration Report',
  ],
}

/**
 * Maps a stored role string to a supported UI role.
 *
 * Unrecognised values fall back to the least-privileged role. Defaulting to an
 * administrator view (as this used to) meant a corrupt or unexpected session
 * opened the widest navigation in the app.
 */
export function toRole(raw: string | null | undefined): Role {
  if (raw && (ROLES as readonly string[]).includes(raw)) return raw as Role
  return 'Student'
}

/** Short display name for tight spaces. */
export function roleLabel(role: Role): string {
  return role === 'System Administrator' ? 'Administrator' : role
}
