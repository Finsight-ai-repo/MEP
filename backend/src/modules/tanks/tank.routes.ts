import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireAdmin, requireOperatorOrUp } from '../auth/auth.middleware.js'
import { HttpError } from '../../shared/http-error.js'
import { writeAuditLog } from '../../shared/audit.js'
import * as repo from './tank.repository.js'

export const tankRouter = Router()
tankRouter.use(authenticate)

const masterSchema = z.object({
  siteId: z.string().uuid(), tankName: z.string().min(1).max(140),
  capacity: z.number().positive(), unit: z.string().default('KL'), displayOrder: z.number().int().default(0),
})
const readingSchema = z.object({
  readingDate: z.iso.date(), tankId: z.string().uuid(),
  currentLevel: z.number().min(0), remarks: z.string().optional(),
})
const filterSchema = z.object({
  siteId: z.string().uuid().optional(), dateFrom: z.iso.date().optional(),
  dateTo: z.iso.date().optional(), activeOnly: z.coerce.boolean().default(true),
})

// Masters
tankRouter.get('/masters', async (req, res) => {
  const { siteId, activeOnly } = filterSchema.parse(req.query)
  res.json({ data: await repo.listTankMasters(siteId, activeOnly) })
})
tankRouter.get('/masters/:tankId', async (req, res) => {
  const id = z.string().uuid().parse(req.params['tankId'])
  const item = await repo.findTankMaster(id)
  if (!item) throw new HttpError(404, 'TANK_NOT_FOUND', 'Tank was not found')
  res.json({ data: item })
})
tankRouter.post('/masters', requireAdmin, async (req, res) => {
  const input = masterSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  try {
    const item = await repo.insertTankMaster(input.siteId, input.tankName, input.capacity, input.unit, input.displayOrder)
    await writeAuditLog(ctx, 'CREATE', 'TANKS', 'TANK_MASTER', item.tankId, null, item)
    res.status(201).json({ data: item })
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === '23505')
      throw new HttpError(409, 'TANK_EXISTS', 'Tank already exists for this site')
    throw err
  }
})
tankRouter.patch('/masters/:tankId', requireAdmin, async (req, res) => {
  const id = z.string().uuid().parse(req.params['tankId'])
  const input = masterSchema.partial().omit({ siteId: true }).parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const updated = await repo.updateTankMaster(id, input)
  if (!updated) throw new HttpError(404, 'TANK_NOT_FOUND', 'Tank was not found')
  await writeAuditLog(ctx, 'UPDATE', 'TANKS', 'TANK_MASTER', id, null, updated)
  res.json({ data: updated })
})

// Readings
tankRouter.get('/readings', async (req, res) => {
  const { siteId, dateFrom, dateTo } = filterSchema.parse(req.query)
  res.json({ data: await repo.listTankReadings(siteId, dateFrom, dateTo) })
})
tankRouter.post('/readings', requireOperatorOrUp, async (req, res) => {
  const input = readingSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const reading = await repo.upsertTankReading(
    input.readingDate, input.tankId, input.currentLevel, input.remarks ?? null, ctx.userId!,
  )
  await writeAuditLog(ctx, 'CREATE', 'TANKS', 'TANK_READING', reading.readingId, null, reading)
  res.status(201).json({ data: reading })
})
