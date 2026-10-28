import { z } from 'zod';

export const loginBodySchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(200),
  // No strength rule on login: rejecting a short password here would tell an
  // attacker something about the stored one. Length is only capped to bound work.
  password: z.string().min(1).max(200),
});

/**
 * Temporary development flow: reset for an existing account, no OTP and no prior
 * authentication. The password policy is enforced here and again in the service.
 */
export const passwordResetBodySchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(200),
  newPassword: z.string().min(12).max(200),
});

/** Authenticated change: the caller must prove the current password. */
export const passwordChangeBodySchema = z.strictObject({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(12).max(200),
});
