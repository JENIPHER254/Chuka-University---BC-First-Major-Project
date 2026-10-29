/**
 * Roles used by the API, deliberately named after the Business Central
 * permission sets so there is one vocabulary across both systems.
 *
 * The API role decides what a *portal* user may ask for. It does not replace
 * Business Central permissions: the BC service account's permission sets decide
 * what the integration may touch at all. Both layers apply.
 */
export const ROLES = Object.freeze({
  ADMISSIONS_OFFICER: 'ADMISSIONS_OFFICER',
  HOD: 'HOD',
  DEAN: 'DEAN',
  REGISTRAR: 'REGISTRAR',
  FINANCE: 'FINANCE',
  ADMIN: 'ADMIN',
  STUDENT: 'STUDENT',
  // Academic and executive read-only portal roles.
  LECTURER: 'LECTURER',
  VICE_CHANCELLOR: 'VICE_CHANCELLOR',
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

/** AL permission set behind each API role (for documentation and audit). */
export const AL_PERMISSION_SETS = Object.freeze({
  [ROLES.ADMISSIONS_OFFICER]: '50169 CHU ADM OFFICER',
  [ROLES.HOD]: '50170 CHU HOD',
  [ROLES.DEAN]: '50171 CHU DEAN',
  [ROLES.REGISTRAR]: '50172 CHU REGISTRAR',
  [ROLES.FINANCE]: '50173 CHU FINANCE',
  [ROLES.ADMIN]: '50174 CHU ADMIN',
  // No AL permission set exists yet; student self-service is a documented gap.
  [ROLES.STUDENT]: '(no AL permission set yet)',
  [ROLES.LECTURER]: '(no AL permission set yet)',
  [ROLES.VICE_CHANCELLOR]: '(no AL permission set yet)',
});

/** Read-only staff roles: everything an academic-year or programme list needs. */
export const STAFF_ROLES = Object.freeze([
  ROLES.ADMISSIONS_OFFICER,
  ROLES.HOD,
  ROLES.DEAN,
  ROLES.REGISTRAR,
  ROLES.FINANCE,
  ROLES.ADMIN,
  ROLES.LECTURER,
]);

/** Executive read access. This role is intentionally absent from every write list. */
export const VC_READ_ROLES = Object.freeze([ROLES.VICE_CHANCELLOR]);

/** All roles allowed to read shared university records. */
export const UNIVERSITY_READ_ROLES = Object.freeze([
  ...STAFF_ROLES,
  ROLES.VICE_CHANCELLOR,
]);
