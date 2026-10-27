/**
 * Role definitions for the UI prototype.
 * NOTE: role switching is a frontend preview feature only — it drives which
 * dashboard and navigation are displayed; it performs no real authorization.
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
  Lecturer: ['Programs', 'Program Units', 'Academic Years', 'Semesters', 'Unit Registration', 'Registration Report'],
  Student: ['Applications', 'Semester Registration', 'Unit Registration', 'Fee Payments'],
  'Vice-Chancellor': ['VC Signatures', 'Applications Register', 'Approval Status', 'Admissions Report'],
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

/** Maps any stored role string to a supported preview role. */
export function toRole(raw: string | null | undefined): Role {
  if (raw && (ROLES as readonly string[]).includes(raw)) return raw as Role
  // Legacy/demo sessions default to the admin view.
  return 'System Administrator'
}

/** Short display name for tight spaces. */
export function roleLabel(role: Role): string {
  return role === 'System Administrator' ? 'Administrator' : role
}
