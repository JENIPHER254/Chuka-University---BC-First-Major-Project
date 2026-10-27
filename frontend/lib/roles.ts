/**
 * Role definitions for the UI prototype.
 * NOTE: role switching is a frontend preview feature only — it drives which
 * dashboard and navigation are displayed; it performs no real authorization.
 */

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
  Lecturer: ['Programs', 'Program Units', 'Academic Years', 'Semesters', 'Registration Report'],
  Student: ['Applications', 'Semester Registration', 'Unit Registration', 'Fee Payments'],
  'Vice-Chancellor': ['VC Signatures'],
  'Head of Department': ['HOD Review'],
  Dean: ['Dean Approval'],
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
