import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z
    .string()
    .min(1)
    .default('mongodb://127.0.0.1:27017/doctor_tracker'),
  USE_MEMORY_DB: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  JWT_SECRET: z
    .string()
    .min(8)
    .default('doctor-tracker-dev-secret-key-change-in-production'),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  ADMIN_NAME: z.string().trim().min(2).default('Admin User'),
  ADMIN_EMAIL: z
    .string()
    .trim()
    .email()
    .toLowerCase()
    .optional()
    .or(z.literal('').transform(() => undefined)),
  ADMIN_PASSWORD: z
    .string()
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const allowedOrigins = env.CORS_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
