/**
 * The initial password an administrator's new account is created with.
 *
 * This is a *temporary* credential, not a permanent one. The API treats every
 * account that can still sign in with it as "must change password": the token it
 * issues carries `mustChange`, and the authenticated API refuses everything except
 * /auth/me, /auth/logout and /auth/password/change until the password is replaced.
 * A password change is required to be at least 12 characters, so an account cannot
 * return to this value through the normal flows.
 *
 * Kept in one place so the login check, the user-creation flow and the tests cannot
 * drift apart.
 */
export const TEMPORARY_PASSWORD = '12345678';
