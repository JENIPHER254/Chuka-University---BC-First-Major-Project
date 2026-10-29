import { z } from 'zod';
import { createApplicationBodySchema } from './application-actions.validation.js';

/**
 * Public (unauthenticated) registration submission.
 *
 * The shape is the staff application shape plus the account password, because the
 * registration screen creates the applicant's portal sign-in at the same time. The
 * difference from the staff form:
 *
 *  - `email` is required. It is both the contact address and the account identifier,
 *    so an application without one could not be linked to a sign-in.
 *  - The password is at least 8 characters — the minimum the scrypt hasher accepts.
 *    It is hashed here and never stored or echoed in plain text.
 *
 * Deliberately absent, exactly as on the staff form: `status`, `applicationFeeStatus`
 * and any identifier that would let a client declare itself approved or paid.
 */
export const publicApplicationBodySchema = z.strictObject({
  ...createApplicationBodySchema.shape,
  email: z.string().trim().toLowerCase().email().max(80),
  password: z.string().min(8).max(200),
});
