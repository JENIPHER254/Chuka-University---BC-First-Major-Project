import { z } from 'zod';
import { PORTAL_ROLES } from './users.mapper.js';
import { booleanParam, intParam, textParam } from '../../shared/utils/query-params.js';

/**
 * Account fields, taken from the existing User Management screen: name, email,
 * role, department, faculty, phone, status, and the customer link for a student
 * account. Nothing else is accepted — an unknown key is a 400, not a silent no-op.
 */
const profile = {
  email: z.string().trim().toLowerCase().email().max(80),
  name: z.string().trim().min(2).max(100),
  role: z.enum(PORTAL_ROLES),
  department: z.string().trim().max(100).optional(),
  faculty: z.string().trim().max(100).optional(),
  phoneNo: z.string().trim().max(30).optional(),
  customerNo: z.string().trim().max(20).optional(),
  active: z.boolean().optional(),
};

/**
 * The screen makes Department mandatory for a Head of Department and Faculty
 * mandatory for a Dean; enforcing it here keeps the API and the modal in step.
 */
function requireDepartmentAndFaculty(value, ctx) {
  if (value.role === 'HOD' && !value.department) {
    ctx.addIssue({ code: 'custom', path: ['department'], message: 'A Head of Department needs a department' });
  }
  if (value.role === 'DEAN' && !value.faculty) {
    ctx.addIssue({ code: 'custom', path: ['faculty'], message: 'A Dean needs a faculty' });
  }
  if (value.customerNo === '') {
    ctx.addIssue({ code: 'custom', path: ['customerNo'], message: 'Omit the field instead of sending an empty customer number' });
  }
}

export const createUserBodySchema = z.strictObject(profile).superRefine(requireDepartmentAndFaculty);

/** Partial update; the service merges it onto the stored account. */
export const updateUserBodySchema = z
  .strictObject({
    email: profile.email.optional(),
    name: profile.name.optional(),
    role: profile.role.optional(),
    department: profile.department,
    faculty: profile.faculty,
    phoneNo: profile.phoneNo,
    customerNo: profile.customerNo,
    active: profile.active,
  })
  .refine((body) => Object.keys(body).length > 0, { message: 'Give at least one field to update' });

export const userEmailParamsSchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(80),
});

export const listUsersQuerySchema = z.strictObject({
  role: z.enum(PORTAL_ROLES).optional(),
  active: booleanParam.optional(),
  search: textParam(100).optional(),
  top: intParam(1, 100, 50),
  skip: intParam(0, 100_000, 0),
});
