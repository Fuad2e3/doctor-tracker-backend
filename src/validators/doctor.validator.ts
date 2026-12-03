import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const doctorIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid doctor ID format'),
});

export const doctorPatientParamsSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid doctor ID format'),
  patientId: z.string().regex(objectIdRegex, 'Invalid patient ID format'),
});

export const createDoctorSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Doctor name must be at least 2 characters')
    .max(120, 'Doctor name cannot exceed 120 characters'),
  specialization: z
    .string()
    .trim()
    .min(2, 'Specialization is required')
    .max(100),
  hospital: z.string().trim().min(2, 'Hospital name is required').max(150),
  phone: z
    .string()
    .trim()
    .min(6, 'Phone number is too short')
    .max(30, 'Phone number is too long'),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
});

export const updateDoctorSchema = createDoctorSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided for update' }
);

export const listDoctorsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().max(120).optional(),
  specialization: z.string().trim().max(100).optional(),
  hospital: z.string().trim().max(150).optional(),
  fromDate: z.string().trim().optional(),
  toDate: z.string().trim().optional(),
  sortBy: z.enum(['createdAt', 'name', 'patientCount']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
