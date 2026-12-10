import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireAdmin, requireOperatorOrUp } from '../auth/auth.middleware.js'
import { HttpError } from '../../shared/http-error.js'
import { writeAuditLog } from '../../shared/audit.js'
import { pool } from '../../database/pool.js'
import { paginationSchema, paginate, offset } from '../../shared/pagination.js'

export const worksRouter = Router()
worksRouter.use(authenticate)

const workSchema = z.object({
  workDate:    z.iso.date(),
  siteId:      z.string().uuid(),
  categoryId:  z.string().uuid().optional(),
  locationId:  z.string().uuid().optional(),
  description: z.string().min(1).max(2000),
  vendor:      z.string().max(140).optional(),
  status:      z.enum(['OPEN','IN_PROGRESS','COMPLETED','CANCELLED']).default('OPEN'),
  remarks:     z.string().optional(),
})
const updateWorkSchema = workSchema.partial()
const filterSchema = z.object({
  siteId:   z.string().uuid().optional(),
  dateFrom: z.iso.date().optional(), dateTo: z.iso.date().optional(),
  status:   z.string().optional(),
})

// ---- Categories ----
worksRouter.get('/categories', async (_req, res) => {
  const result = await pool.query(`select * from work_category order by display_order`, [])
  res.json({ data: result.rows })
})
worksRouter.post('/categories', requireAdmin, async (req, res) => {
  const input = z.object({ name: z.string().min(1).max(100), displayOrder: z.number().int().default(0) }).parse(req.body)
  const result = await pool.query(
    `insert into work_category (name, display_order) values ($1,$2)
     on conflict (name) do update set display_order=$2 returning *`, [input.name, input.displayOrder],
  )
  res.status(201).json({ data: result.rows[0] })
})

// ---- Locations ----
worksRouter.get('/locations', async (req, res) => {
  const siteId = z.string().uuid().optional().parse(req.query['siteId'])
  const params: unknown[] = []; const conds: string[] = []
  if (siteId) { params.push(siteId); conds.push(`site_id = $${params.length}`) }
  const where = conds.length ? 'where ' + conds.join(' and ') : ''
  const result = await pool.query(`select * from work_location ${where} order by display_order`, params)
  res.json({ data: result.rows })
})
worksRouter.post('/locations', requireAdmin, async (req, res) => {
  const input = z.object({ siteId: z.string().uuid(), name: z.string().min(1).max(140), displayOrder: z.number().int().default(0) }).parse(req.body)
  const result = await pool.query(
    `insert into work_location (site_id, name, display_order) values ($1,$2,$3)
     on conflict (site_id, name) do update set display_order=$3 returning *`,
    [input.siteId, input.name, input.displayOrder],
  )
  res.status(201).json({ data: result.rows[0] })
})

// ---- Works CRUD ----
worksRouter.get('/', async (req, res) => {
  const filter  = filterSchema.parse(req.query)
  const pagination = paginationSchema.parse(req.query)
  const params: unknown[] = []; const conds: string[] = []
  if (filter.siteId)   { params.push(filter.siteId);   conds.push(`w.site_id = $${params.length}`) }
  if (filter.dateFrom) { params.push(filter.dateFrom); conds.push(`w.work_date >= $${params.length}`) }
  if (filter.dateTo)   { params.push(filter.dateTo);   conds.push(`w.work_date <= $${params.length}`) }
  if (filter.status)   { params.push(filter.status);   conds.push(`w.status = $${params.length}`) }
  const where = conds.length ? 'where ' + conds.join(' and ') : ''
  const countResult = await pool.query<{ count: string }>(
    `select count(*) from daily_work w ${where}`, params,
  )
  const total = parseInt(countResult.rows[0]!.count, 10)
  const dataParams = [...params, pagination.limit, offset(pagination.page, pagination.limit)]
  const result = await pool.query(
    `select w.*, s.name as site_name, wc.name as category_name, wl.name as location_name,
            u.full_name as created_by_name
     from daily_work w
     join site s on s.site_id=w.site_id
     left join work_category wc on wc.category_id=w.category_id
     left join work_location wl on wl.location_id=w.location_id
     left join "user" u on u.user_id=w.created_by
     ${where} order by w.work_date desc, w.created_at desc
     limit $${params.length+1} offset $${params.length+2}`, dataParams,
  )
  res.json(paginate(result.rows, total, pagination.page, pagination.limit))
})

worksRouter.post('/', requireOperatorOrUp, async (req, res) => {
  const input = workSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const result = await pool.query(
    `insert into daily_work (work_date,site_id,category_id,location_id,description,vendor,status,remarks,created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
    [input.workDate, input.siteId, input.categoryId??null, input.locationId??null,
     input.description, input.vendor??null, input.status, input.remarks??null, ctx.userId],
  )
  await writeAuditLog(ctx, 'CREATE', 'WORKS', 'DAILY_WORK', result.rows[0].work_id, null, result.rows[0])
  res.status(201).json({ data: result.rows[0] })
})

worksRouter.get('/:workId', async (req, res) => {
  const id = z.string().uuid().parse(req.params['workId'])
  const result = await pool.query(
    `select w.*, s.name as site_name, wc.name as category_name, wl.name as location_name
     from daily_work w join site s on s.site_id=w.site_id
     left join work_category wc on wc.category_id=w.category_id
     left join work_location wl on wl.location_id=w.location_id where w.work_id=$1`, [id],
  )
  if (!result.rows[0]) throw new HttpError(404, 'WORK_NOT_FOUND', 'Work record was not found')
  res.json({ data: result.rows[0] })
})

worksRouter.patch('/:workId', requireOperatorOrUp, async (req, res) => {
  const id = z.string().uuid().parse(req.params['workId'])
  const input = updateWorkSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const result = await pool.query(
    `update daily_work
     set work_date=coalesce($2,work_date), category_id=coalesce($3,category_id),
         location_id=coalesce($4,location_id), description=coalesce($5,description),
         vendor=coalesce($6,vendor), status=coalesce($7,status), remarks=coalesce($8,remarks),
         updated_by=$9, updated_at=now() where work_id=$1 returning *`,
    [id, input.workDate??null, input.categoryId??null, input.locationId??null,
     input.description??null, input.vendor??null, input.status??null, input.remarks??null, ctx.userId],
  )
  if (!result.rows[0]) throw new HttpError(404, 'WORK_NOT_FOUND', 'Work record was not found')
  await writeAuditLog(ctx, 'UPDATE', 'WORKS', 'DAILY_WORK', id, null, result.rows[0])
  res.json({ data: result.rows[0] })
})

worksRouter.delete('/:workId', requireAdmin, async (req, res) => {
  const id = z.string().uuid().parse(req.params['workId'])
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  await pool.query(`delete from daily_work where work_id=$1`, [id])
  await writeAuditLog(ctx, 'DELETE', 'WORKS', 'DAILY_WORK', id)
  res.json({ data: { message: 'Work deleted' } })
})
