import { z } from 'zod';

export const loginBodySchema = z.strictObject({
  email: z.string().trim().toLowerCase().email().max(200),
  // No strength rule on login: rejecting a short password here would tell an
  // attacker something about the stored one. Length is only capped to bound work.
  password: z.string().min(1).max(200),
});
