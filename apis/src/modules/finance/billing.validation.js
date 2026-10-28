import { z } from 'zod';

export const generateInvoiceBodySchema = z.strictObject({
  studentNo: z.string().trim().min(1).max(20),
  semesterCode: z.string().trim().min(1).max(10),
});

export const createCreditMemoBodySchema = z.strictObject({
  studentNo: z.string().trim().min(1).max(20),
  semesterCode: z.string().trim().min(1).max(10),
  chargeCode: z.string().trim().min(1).max(20),
});
