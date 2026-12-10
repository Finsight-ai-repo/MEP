import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireOperatorOrUp } from '../auth/auth.middleware.js'
import { HttpError } from '../../shared/http-error.js'
import { writeAuditLog } from '../../shared/audit.js'
import { pool } from '../../database/pool.js'

export const waterRouter = Router()
waterRouter.use(authenticate)

const waterSchema = z.object({
  readingDate:              z.iso.date(),
  siteId:                   z.string().uuid(),
  hmwsReceived:             z.number().min(0).optional(),
  tankerWaterReceived:      z.number().min(0).optional(),
  waterConsumption:         z.number().min(0).optional(),
  coolingTowerConsumption:  z.number().min(0).optional(),
  stpWaterGeneration:       z.number().min(0).optional(),
  roConsumption:            z.number().min(0).optional(),
  foodWastage:              z.number().min(0).optional(),
  remarks:                  z.string().optional(),
})

const filterSchema = z.object({
  siteId: z.string().uuid().optional(), dateFrom: z.iso.date().optional(), dateTo: z.iso.date().optional(),
})

interface WaterRow {
  water_id: string; reading_date: string; site_id: string; site_name: string
  hmws_received: string|null; tanker_water_received: string|null; water_consumption: string|null
  cooling_tower_consumption: string|null; stp_water_generation: string|null
  ro_consumption: string|null; food_wastage: string|null; remarks: string|null
  created_by: string; created_at: Date; updated_at: Date
}

function mapWater(row: WaterRow) {
  const n = (v: string|null) => v !== null ? parseFloat(v) : null
  return {
    waterId: row.water_id, readingDate: row.reading_date,
    siteId: row.site_id, siteName: row.site_name,
    hmwsReceived: n(row.hmws_received), tankerWaterReceived: n(row.tanker_water_received),
    waterConsumption: n(row.water_consumption), coolingTowerConsumption: n(row.cooling_tower_consumption),
    stpWaterGeneration: n(row.stp_water_generation), roConsumption: n(row.ro_consumption),
    foodWastage: n(row.food_wastage), remarks: row.remarks, createdBy: row.created_by,
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
  }
}

waterRouter.get('/', async (req, res) => {
  const { siteId, dateFrom, dateTo } = filterSchema.parse(req.query)
  const params: unknown[] = []; const conds: string[] = []
  if (siteId)   { params.push(siteId);   conds.push(`w.site_id = $${params.length}`) }
  if (dateFrom) { params.push(dateFrom); conds.push(`w.reading_date >= $${params.length}`) }
  if (dateTo)   { params.push(dateTo);   conds.push(`w.reading_date <= $${params.length}`) }
  const where = conds.length ? 'where ' + conds.join(' and ') : ''
  const result = await pool.query<WaterRow>(
    `select w.*, s.name as site_name from water_consumption w
     join site s on s.site_id = w.site_id ${where} order by w.reading_date desc`, params,
  )
  res.json({ data: result.rows.map(mapWater) })
})

waterRouter.post('/', requireOperatorOrUp, async (req, res) => {
  const input = waterSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const result = await pool.query<{ water_id: string }>(
    `insert into water_consumption
       (reading_date,site_id,hmws_received,tanker_water_received,water_consumption,
        cooling_tower_consumption,stp_water_generation,ro_consumption,food_wastage,remarks,created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     on conflict (reading_date,site_id) do update
     set hmws_received=$3, tanker_water_received=$4, water_consumption=$5,
         cooling_tower_consumption=$6, stp_water_generation=$7, ro_consumption=$8,
         food_wastage=$9, remarks=$10, updated_at=now()
     returning water_id`,
    [input.readingDate, input.siteId, input.hmwsReceived??null, input.tankerWaterReceived??null,
     input.waterConsumption??null, input.coolingTowerConsumption??null, input.stpWaterGeneration??null,
     input.roConsumption??null, input.foodWastage??null, input.remarks??null, ctx.userId],
  )
  await writeAuditLog(ctx, 'CREATE', 'WATER', 'WATER_CONSUMPTION', result.rows[0]!.water_id, null, input)
  const row = await pool.query<WaterRow>(
    `select w.*, s.name as site_name from water_consumption w join site s on s.site_id=w.site_id where w.water_id=$1`,
    [result.rows[0]!.water_id],
  )
  res.status(201).json({ data: mapWater(row.rows[0]!) })
})

waterRouter.get('/:waterId', async (req, res) => {
  const id = z.string().uuid().parse(req.params['waterId'])
  const row = await pool.query<WaterRow>(
    `select w.*, s.name as site_name from water_consumption w join site s on s.site_id=w.site_id where w.water_id=$1`,
    [id],
  )
  if (!row.rows[0]) throw new HttpError(404, 'WATER_NOT_FOUND', 'Water record was not found')
  res.json({ data: mapWater(row.rows[0]) })
})
