import { z } from 'zod';
import { PATIENT_CONDITIONS, PATIENT_GENDERS } from '../models/Patient';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const patientIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid patient ID format'),
});

const optionalEmail = z
  .string()
  .trim()
  .email('Invalid email address')
  .toLowerCase()
  .optional()
  .or(z.literal('').transform(() => undefined));

const optionalNotes = z
  .string()
  .trim()
  .max(1000, 'Notes cannot exceed 1000 characters')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const createPatientBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Patient name must be at least 2 characters')
    .max(120),
  age: z.coerce
    .number()
    .int('Age must be a whole number')
    .min(0, 'Age cannot be negative')
    .max(130, 'Age cannot exceed 130'),
  gender: z.enum(PATIENT_GENDERS),
  phone: z.string().trim().min(6, 'Phone number is too short').max(30),
  email: optionalEmail,
  condition: z.enum(PATIENT_CONDITIONS).default('Stable'),
  diagnosis: z
    .string()
    .trim()
    .min(2, 'Diagnosis is required')
    .max(200),
  notes: optionalNotes,
  visitDate: z.coerce.date().optional(),
  doctorId: z.string().regex(objectIdRegex, 'Valid doctorId is required'),
});

export const createDoctorPatientBodySchema = createPatientBodySchema.omit({
  doctorId: true,
});

export const updatePatientBodySchema = createPatientBodySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listPatientsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().max(120).optional(),
  condition: z.enum(PATIENT_CONDITIONS).optional(),
  gender: z.enum(PATIENT_GENDERS).optional(),
  doctorId: z
    .string()
    .regex(objectIdRegex, 'Invalid doctorId')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  fromDate: z.string().trim().optional(),
  toDate: z.string().trim().optional(),
  sortBy: z.enum(['visitDate', 'createdAt', 'name', 'age']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
