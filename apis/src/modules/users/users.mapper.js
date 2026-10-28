import { ALL_ROLES } from '../../shared/constants/roles.js';

/**
 * Portal account → API contract.
 *
 * The repository already normalises the BC record; this second step exists so the
 * public shape is decided in one place and never accidentally grows. In particular
 * there is no password hash here and there never will be: the field is not even
 * read from BC by the list/get path.
 */
export function toUser(user) {
  if (!user || typeof user !== 'object' || !user.email || !user.role) {
    throw new Error('A portal user record is missing its email or role');
  }

  return {
    id: user.id ?? '',
    email: user.email,
    name: user.name ?? '',
    role: user.role,
    department: user.department ?? '',
    faculty: user.faculty ?? '',
    phoneNo: user.phoneNo ?? '',
    active: user.active !== false,
    customerNo: user.customerNo ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
    passwordChangedAt: user.passwordChangedAt ?? null,
    createdAt: user.createdAt ?? null,
  };
}

export function toUserList(users) {
  return users.map(toUser);
}

/**
 * The roles a portal account may hold. Mirrors AL enum 50113; a role AL does not
 * know is refused by BC rather than silently stored.
 */
export const PORTAL_ROLES = [...ALL_ROLES];
