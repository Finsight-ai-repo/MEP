import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireOperatorOrUp } from '../auth/auth.middleware.js'
import * as repo from './consumption.repository.js'

export const consumptionRouter = Router()
consumptionRouter.use(authenticate)

const summarySchema = z.object({
  transformer1Consumption:  z.number().min(0).optional(),
  transformer2Consumption:  z.number().min(0).optional(),
  ebConsumption:            z.number().min(0).optional(),
  qualcommRmd:              z.number().min(0).optional(),
  totalRecordedMaxDemand:   z.number().min(0).optional(),
  dgConsumption:            z.number().min(0).optional(),
  dieselConsumption:        z.number().min(0).optional(),
  hsdStock:                 z.number().min(0).optional(),
  solarGenerated:           z.number().min(0).optional(),
  remarks:                  z.string().optional(),
})

consumptionRouter.get('/', async (req, res) => {
  const { siteId, date } = z.object({
    siteId: z.string().uuid(),
    date:   z.iso.date(),
  }).parse(req.query)
  const data = await repo.getSummary(siteId, date)
  res.json({ data: data ?? null })
})

consumptionRouter.post('/', requireOperatorOrUp, async (req, res) => {
  const { siteId, date, ...fields } = z.object({
    siteId: z.string().uuid(),
    date:   z.iso.date(),
    ...summarySchema.shape,
  }).parse(req.body)
  const userId = res.locals.user!.userId
  const data = await repo.upsertSummary(siteId, date, userId, fields)
  res.status(201).json({ data })
})
