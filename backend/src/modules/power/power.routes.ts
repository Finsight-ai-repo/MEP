import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireAdmin, requireOperatorOrUp } from '../auth/auth.middleware.js'
import { HttpError } from '../../shared/http-error.js'
import { writeAuditLog } from '../../shared/audit.js'
import * as repo from './power.repository.js'

export const powerRouter = Router()
powerRouter.use(authenticate)

const masterSchema = z.object({
  siteId: z.string().uuid(), meterName: z.string().min(1).max(140),
  meterType: z.enum(['GRID','DG','SOLAR','UPS_PANEL','CHILLER','UTILITY','AHU','PAC','WORKSTATION','LAB','KITCHEN','EMERGENCY','OTHER']).default('GRID'),
  multiplier: z.number().positive().default(1),
  unit: z.string().max(20).default('kWh'),
  displayOrder: z.number().int().default(0),
})
const readingSchema = z.object({
  readingDate: z.iso.date(), meterId: z.string().uuid(),
  openingReading: z.number().min(0), closingReading: z.number().min(0),
  multiplier: z.number().positive().default(1), remarks: z.string().optional(),
}).refine(d => d.closingReading >= d.openingReading, { message: 'Closing reading must be >= opening reading' })
const filterSchema = z.object({
  siteId: z.string().uuid().optional(), dateFrom: z.iso.date().optional(),
  dateTo: z.iso.date().optional(), activeOnly: z.coerce.boolean().default(true),
})

powerRouter.get('/masters', async (req, res) => {
  const { siteId, activeOnly } = filterSchema.parse(req.query)
  res.json({ data: await repo.listMasters(siteId, activeOnly) })
})
powerRouter.get('/masters/:meterId', async (req, res) => {
  const id = z.string().uuid().parse(req.params['meterId'])
  const item = await repo.findMaster(id)
  if (!item) throw new HttpError(404, 'METER_NOT_FOUND', 'Meter was not found')
  res.json({ data: item })
})
powerRouter.post('/masters', requireAdmin, async (req, res) => {
  const input = masterSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  try {
    const item = await repo.insertMaster(input.siteId, input.meterName, input.meterType, input.multiplier, input.unit, input.displayOrder)
    await writeAuditLog(ctx, 'CREATE', 'POWER', 'POWER_METER', item.meterId, null, item)
    res.status(201).json({ data: item })
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: string }).code === '23505')
      throw new HttpError(409, 'METER_EXISTS', 'Meter already exists for this site')
    throw err
  }
})
powerRouter.patch('/masters/:meterId', requireAdmin, async (req, res) => {
  const id = z.string().uuid().parse(req.params['meterId'])
  const input = masterSchema.partial().omit({ siteId: true }).parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const updated = await repo.updateMaster(id, input)
  if (!updated) throw new HttpError(404, 'METER_NOT_FOUND', 'Meter was not found')
  await writeAuditLog(ctx, 'UPDATE', 'POWER', 'POWER_METER', id, null, updated)
  res.json({ data: updated })
})
powerRouter.get('/readings', async (req, res) => {
  const { siteId, dateFrom, dateTo } = filterSchema.parse(req.query)
  res.json({ data: await repo.listReadings(siteId, dateFrom, dateTo) })
})

// Returns the previous day's closing reading per meter (used as "Initial Reading")
powerRouter.get('/previous-readings', async (req, res) => {
  const schema = z.object({ siteId: z.string().uuid(), date: z.iso.date() })
  const { siteId, date } = schema.parse(req.query)
  res.json({ data: await repo.getPreviousClosingReadings(siteId, date) })
})
powerRouter.post('/readings', requireOperatorOrUp, async (req, res) => {
  const input = readingSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const reading = await repo.upsertReading(
    input.readingDate, input.meterId, input.openingReading, input.closingReading,
    input.multiplier, input.remarks ?? null, ctx.userId!,
  )
  await writeAuditLog(ctx, 'CREATE', 'POWER', 'POWER_READING', reading.readingId, null, reading)
  res.status(201).json({ data: reading })
})
