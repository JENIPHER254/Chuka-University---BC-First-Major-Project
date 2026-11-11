import { z } from 'zod';

export const loginBodySchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(200),
  // No strength rule on login: rejecting a short password here would tell an
  // attacker something about the stored one. Length is only capped to bound work.
  password: z.string().min(1).max(200),
});

export const passwordResetBodySchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(200),
});

export const passwordResetCompleteBodySchema = z.strictObject({
  token: z.string().min(1).max(4096),
  newPassword: z.string().min(12).max(200),
});

/** Authenticated change: the caller must prove the current password. */
export const passwordChangeBodySchema = z.strictObject({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(12).max(200),
});
