import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireAdmin, requireOperatorOrUp } from '../auth/auth.middleware.js'
import { HttpError } from '../../shared/http-error.js'
import { writeAuditLog } from '../../shared/audit.js'
import { pool } from '../../database/pool.js'

export const equipmentRouter = Router()
equipmentRouter.use(authenticate)

const masterSchema = z.object({
  siteId: z.string().uuid(), equipmentType: z.string().min(1).max(40),
  equipmentName: z.string().min(1).max(140), capacity: z.string().optional(),
  isActive: z.boolean().default(true), displayOrder: z.number().int().default(0),
})
const statusSchema = z.object({
  statusDate: z.iso.date(), equipmentId: z.string().uuid(),
  status: z.enum(['NORMAL','FAULT','BREAKDOWN','MAINTENANCE']), remarks: z.string().optional(),
})
const filterSchema = z.object({
  siteId: z.string().uuid().optional(), dateFrom: z.iso.date().optional(),
  dateTo: z.iso.date().optional(), activeOnly: z.coerce.boolean().default(true),
})

// ---- Equipment Types ----
equipmentRouter.get('/types', async (_req, res) => {
  const result = await pool.query(`select * from equipment_type_master order by display_order`, [])
  res.json({ data: result.rows })
})

// ---- Equipment Masters ----
equipmentRouter.get('/masters', async (req, res) => {
  const { siteId, activeOnly } = filterSchema.parse(req.query)
  const params: unknown[] = []; const conds: string[] = []
  if (activeOnly) conds.push('e.is_active = true')
  if (siteId) { params.push(siteId); conds.push(`e.site_id = $${params.length}`) }
  const where = conds.length ? 'where ' + conds.join(' and ') : ''
  const result = await pool.query(
    `select e.*, s.name as site_name from equipment_master e join site s on s.site_id=e.site_id
     ${where} order by s.site_code, e.display_order`, params,
  )
  res.json({ data: result.rows })
})

equipmentRouter.post('/masters', requireAdmin, async (req, res) => {
  const input = masterSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  try {
    const result = await pool.query(
      `insert into equipment_master (site_id,equipment_type,equipment_name,capacity,is_active,display_order)
       values ($1,$2,$3,$4,$5,$6) returning *`,
      [input.siteId, input.equipmentType, input.equipmentName, input.capacity??null, input.isActive, input.displayOrder],
    )
    await writeAuditLog(ctx, 'CREATE', 'EQUIPMENT', 'EQUIPMENT_MASTER', result.rows[0].equipment_id, null, result.rows[0])
    res.status(201).json({ data: result.rows[0] })
  } catch (err: unknown) {
    if (typeof err==='object'&&err!==null&&'code' in err&&(err as { code: string }).code==='23505')
      throw new HttpError(409, 'EQUIPMENT_EXISTS', 'Equipment already exists')
    throw err
  }
})

equipmentRouter.patch('/masters/:equipmentId', requireAdmin, async (req, res) => {
  const id = z.string().uuid().parse(req.params['equipmentId'])
  const input = masterSchema.partial().omit({ siteId: true }).parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const result = await pool.query(
    `update equipment_master
     set equipment_type=$2,equipment_name=$3,capacity=$4,is_active=$5,display_order=$6,updated_at=now()
     where equipment_id=$1 returning *`,
    [id, input.equipmentType??null, input.equipmentName??null, input.capacity??null, input.isActive??null, input.displayOrder??null],
  )
  if (!result.rows[0]) throw new HttpError(404, 'EQUIPMENT_NOT_FOUND', 'Equipment was not found')
  await writeAuditLog(ctx, 'UPDATE', 'EQUIPMENT', 'EQUIPMENT_MASTER', id, null, result.rows[0])
  res.json({ data: result.rows[0] })
})

// ---- Equipment Status ----
equipmentRouter.get('/status', async (req, res) => {
  const { siteId, dateFrom, dateTo } = filterSchema.parse(req.query)
  const params: unknown[] = []; const conds: string[] = []
  if (siteId)   { params.push(siteId);   conds.push(`e.site_id = $${params.length}`) }
  if (dateFrom) { params.push(dateFrom); conds.push(`es.status_date >= $${params.length}`) }
  if (dateTo)   { params.push(dateTo);   conds.push(`es.status_date <= $${params.length}`) }
  const where = conds.length ? 'where ' + conds.join(' and ') : ''
  const result = await pool.query(
    `select es.*, e.equipment_name, e.equipment_type, e.site_id, s.name as site_name
     from equipment_status es join equipment_master e on e.equipment_id=es.equipment_id
     join site s on s.site_id=e.site_id ${where} order by es.status_date desc, e.display_order`, params,
  )
  res.json({ data: result.rows })
})

equipmentRouter.post('/status', requireOperatorOrUp, async (req, res) => {
  const input = statusSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const result = await pool.query(
    `insert into equipment_status (status_date, equipment_id, status, remarks, created_by)
     values ($1,$2,$3,$4,$5) on conflict (status_date,equipment_id) do update
     set status=excluded.status, remarks=excluded.remarks, updated_at=now()
     returning *`,
    [input.statusDate, input.equipmentId, input.status, input.remarks??null, ctx.userId],
  )
  await writeAuditLog(ctx, 'CREATE', 'EQUIPMENT', 'EQUIPMENT_STATUS', result.rows[0].status_id, null, result.rows[0])
  res.status(201).json({ data: result.rows[0] })
})
