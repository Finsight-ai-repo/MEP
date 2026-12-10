import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireAdmin, requireOperatorOrUp } from '../auth/auth.middleware.js'
import {
  createUpsMaster, getUpsMaster, getUpsMasters, getUpsReadings,
  modifyUpsMaster, saveUpsReading,
} from './ups.service.js'

export const upsRouter = Router()
upsRouter.use(authenticate)

const masterSchema = z.object({
  siteId: z.string().uuid(), upsName: z.string().min(1).max(140),
  capacity: z.number().positive(), unit: z.string().default('KVA'), displayOrder: z.number().int().default(0),
})
const updateMasterSchema = masterSchema.partial().omit({ siteId: true })
const readingSchema = z.object({
  readingDate: z.iso.date(), upsId: z.string().uuid(),
  currentLoad: z.number().min(0), remarks: z.string().optional(),
})
const filterSchema = z.object({
  siteId: z.string().uuid().optional(), dateFrom: z.iso.date().optional(),
  dateTo: z.iso.date().optional(), activeOnly: z.coerce.boolean().default(true),
})

// Masters
upsRouter.get('/masters', async (req, res) => {
  const { siteId, activeOnly } = filterSchema.parse(req.query)
  res.json({ data: await getUpsMasters(siteId, activeOnly) })
})
upsRouter.get('/masters/:upsId', async (req, res) => {
  res.json({ data: await getUpsMaster(z.string().uuid().parse(req.params['upsId'])) })
})
upsRouter.post('/masters', requireAdmin, async (req, res) => {
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  res.status(201).json({ data: await createUpsMaster(masterSchema.parse(req.body), ctx) })
})
upsRouter.patch('/masters/:upsId', requireAdmin, async (req, res) => {
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  res.json({ data: await modifyUpsMaster(z.string().uuid().parse(req.params['upsId']), updateMasterSchema.parse(req.body), ctx) })
})

// Readings
upsRouter.get('/readings', async (req, res) => {
  const { siteId, dateFrom, dateTo } = filterSchema.parse(req.query)
  res.json({ data: await getUpsReadings(siteId, dateFrom, dateTo) })
})
upsRouter.post('/readings', requireOperatorOrUp, async (req, res) => {
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  res.status(201).json({ data: await saveUpsReading(readingSchema.parse(req.body), ctx) })
})
