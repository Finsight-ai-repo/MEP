import { z } from 'zod'

export const siteIdSchema = z.string().uuid()

export const createSiteSchema = z.object({
  siteCode: z.string().trim().min(2).max(30).regex(/^[A-Z0-9.-]+$/),
  name: z.string().trim().min(2).max(120),
  timezone: z.string().trim().min(3).max(80).default('Asia/Kolkata'),
  isActive: z.boolean().default(true),
})

export const updateSiteSchema = createSiteSchema
  .omit({ siteCode: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required')

export const listSiteQuerySchema = z.object({
  active: z.enum(['true', 'false']).optional(),
})
