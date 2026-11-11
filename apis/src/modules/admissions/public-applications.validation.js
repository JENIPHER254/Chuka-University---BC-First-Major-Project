import { z } from 'zod';
import { createApplicationBodySchema } from './application-actions.validation.js';

/**
 * Public (unauthenticated) registration submission.
 *
 * The shape is the staff application shape with a required email. The applicant
 * chooses their password through a short-lived link sent to that email.
 *
 *  - `email` is required. It is both the contact address and the account identifier,
 *    so an application without one could not be linked to a sign-in.
 *
 * Deliberately absent, exactly as on the staff form: `status`, `applicationFeeStatus`
 * and any identifier that would let a client declare itself approved or paid.
 */
export const publicApplicationBodySchema = z.strictObject({
  ...createApplicationBodySchema.shape,
  email: z.string().trim().toLowerCase().email().max(80),
});
