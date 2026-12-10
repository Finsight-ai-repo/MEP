import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('127.0.0.1'),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  LOG_LEVEL: z.string().default('info'),
  UPLOAD_DIRECTORY: z.string().default('./data/uploads'),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().default(25),
  JWT_SECRET: z.string().min(32).default('change-this-to-a-very-long-secret-key-for-production-use-only'),

})

const result = envSchema.safeParse(process.env)
if (!result.success) {
  console.error('Invalid environment configuration', result.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = result.data
