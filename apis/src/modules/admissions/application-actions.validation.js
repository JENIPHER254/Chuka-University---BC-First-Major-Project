import { z } from 'zod';

/**
 * Write-side schemas for applications.
 *
 * These mirror what AL codeunit 50194 accepts. They validate *shape* only: the
 * business rules (programme blocked, fee paid, duplicates, status transitions)
 * live in AL and are re-checked there on every call. Duplicating them here would
 * create two versions of the truth.
 *
 * Note what is deliberately absent: `status` and `applicationFeeStatus`. A client
 * cannot declare its own application approved or its fee paid.
 */

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be an ISO date (YYYY-MM-DD)');

const paymentDate = isoDate.refine((value) => Number(value.slice(0, 4)) >= 1900, {
  message: 'Payment date must use a real calendar year',
});

const optionalText = (max) => z.string().trim().max(max).optional();

export const createApplicationBodySchema = z.strictObject({
  firstName: z.string().trim().min(1).max(50),
  middleName: optionalText(50),
  lastName: z.string().trim().min(1).max(50),
  dateOfBirth: isoDate.optional(),
  gender: z.enum(['Male', 'Female', 'Other', 'Not Specified']).optional(),
  nationalIdNo: optionalText(20),
  passportNo: optionalText(20),
  email: z.string().trim().email().max(80).optional(),
  phoneNo: optionalText(30),
  parentGuardianName: optionalText(100),
  parentGuardianPhone: optionalText(30),
  programmeCode: z.string().trim().min(1).max(10),
  academicYearCode: z.string().trim().min(1).max(10),
});

/** The application is identified in the body; the route path no longer carries it. */
export const applicationNoBodySchema = z.strictObject({
  applicationNo: z.string().trim().min(1).max(20),
});

export const applicationPaymentBodySchema = z.strictObject({
  applicationNo: z.string().trim().min(1).max(20),
  paymentCode: z.string().trim().min(1).max(50),
  paymentDate,
  paymentAmount: z.number().finite().positive().max(1_000_000_000),
});

const decisionBase = {
  applicationNo: z.string().trim().min(1).max(20),
  comments: z.string().trim().max(250).optional(),
};

export const decisionBodySchema = z
  .strictObject({
    decision: z.enum(['approve', 'reject']),
    ...decisionBase,
  })
  .refine((body) => body.decision !== 'reject' || (body.comments && body.comments.length > 0), {
    message: 'A rejection requires a reason in `comments`',
    path: ['comments'],
  });
