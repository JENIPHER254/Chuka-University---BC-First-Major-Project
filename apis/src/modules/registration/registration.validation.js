import { z } from 'zod';

export const createRegistrationBodySchema = z.strictObject({
  studentNo: z.string().trim().min(1).max(20),
  semesterCode: z.string().trim().min(1).max(10),
});

export const registrationNoBodySchema = z.strictObject({
  registrationNo: z.string().trim().min(1).max(20),
});

export const registerUnitBodySchema = z.strictObject({
  registrationNo: z.string().trim().min(1).max(20),
  unitCode: z.string().trim().min(1).max(10),
  // Stages are 1-based; AL validates the stage against the programme's stage count.
  stage: z.number().int().min(1).max(20),
});

export const studentRegistrationsBodySchema = z.strictObject({
  studentNo: z.string().trim().min(1).max(20),
});
