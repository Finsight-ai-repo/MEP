import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireAdmin, requireOperatorOrUp } from '../auth/auth.middleware.js'
import { HttpError } from '../../shared/http-error.js'
import { writeAuditLog } from '../../shared/audit.js'
import { pool } from '../../database/pool.js'
import { paginationSchema, paginate, offset } from '../../shared/pagination.js'

export const incidentsRouter = Router()
incidentsRouter.use(authenticate)

const incidentSchema = z.object({
  incidentDate:     z.iso.date(),
  siteId:           z.string().uuid(),
  location:         z.string().max(200).optional(),
  equipmentId:      z.string().uuid().optional(),
  equipmentFreeText:z.string().max(140).optional(),
  criticality:      z.enum(['LOW','MEDIUM','HIGH','CRITICAL']).default('LOW'),
  startTime:        z.string().datetime({ offset: true }).optional(),
  endTime:          z.string().datetime({ offset: true }).optional(),
  rootCause:        z.string().optional(),
  impact:           z.string().optional(),
  correctiveAction: z.string().optional(),
  status:           z.enum(['OPEN','IN_PROGRESS','CLOSED']).default('OPEN'),
  remarks:          z.string().optional(),
})
const filterSchema = z.object({
  siteId:      z.string().uuid().optional(),
  dateFrom:    z.iso.date().optional(),
  dateTo:      z.iso.date().optional(),
  status:      z.string().optional(),
  criticality: z.string().optional(),
})

// Breakdown view:
// Returns all OPEN/IN_PROGRESS incidents for the site (regardless of date)
// PLUS any CLOSED incidents on the given date (closed today should still show)
incidentsRouter.get('/breakdown', async (req, res) => {
  const { siteId, date } = z.object({
    siteId: z.string().uuid(),
    date:   z.iso.date(),
  }).parse(req.query)

  const result = await pool.query(
    `select i.*, s.name as site_name, e.equipment_name,
            u.full_name as created_by_name
     from incident i
     join site s on s.site_id = i.site_id
     left join equipment_master e on e.equipment_id = i.equipment_id
     left join "user" u on u.user_id = i.created_by
     where i.site_id = $1
       and (
         i.status in ('OPEN', 'IN_PROGRESS')
         or i.incident_date = $2
       )
     order by
       case i.status when 'OPEN' then 1 when 'IN_PROGRESS' then 2 else 3 end,
       i.incident_date desc,
       i.created_at desc`,
    [siteId, date],
  )
  res.json({ data: result.rows })
})

incidentsRouter.get('/', async (req, res) => {
  const filter = filterSchema.parse(req.query)
  const pagination = paginationSchema.parse(req.query)
  const params: unknown[] = []; const conds: string[] = []
  if (filter.siteId)      { params.push(filter.siteId);      conds.push(`i.site_id = $${params.length}`) }
  if (filter.dateFrom)    { params.push(filter.dateFrom);    conds.push(`i.incident_date >= $${params.length}`) }
  if (filter.dateTo)      { params.push(filter.dateTo);      conds.push(`i.incident_date <= $${params.length}`) }
  if (filter.status)      { params.push(filter.status);      conds.push(`i.status = $${params.length}`) }
  if (filter.criticality) { params.push(filter.criticality); conds.push(`i.criticality = $${params.length}`) }
  const where = conds.length ? 'where ' + conds.join(' and ') : ''
  const countResult = await pool.query<{ count: string }>(
    `select count(*) from incident i ${where}`, params,
  )
  const total = parseInt(countResult.rows[0]!.count, 10)
  const dataParams = [...params, pagination.limit, offset(pagination.page, pagination.limit)]
  const result = await pool.query(
    `select i.*, s.name as site_name, e.equipment_name,
            u.full_name as created_by_name
     from incident i
     join site s on s.site_id=i.site_id
     left join equipment_master e on e.equipment_id=i.equipment_id
     left join "user" u on u.user_id=i.created_by
     ${where} order by i.incident_date desc, i.created_at desc
     limit $${params.length+1} offset $${params.length+2}`, dataParams,
  )
  res.json(paginate(result.rows, total, pagination.page, pagination.limit))
})

incidentsRouter.post('/', requireOperatorOrUp, async (req, res) => {
  const input = incidentSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const result = await pool.query(
    `insert into incident
       (incident_date,site_id,location,equipment_id,equipment_free_text,criticality,
        start_time,end_time,root_cause,impact,corrective_action,status,remarks,created_by)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning *`,
    [input.incidentDate, input.siteId, input.location??null, input.equipmentId??null,
     input.equipmentFreeText??null, input.criticality, input.startTime??null, input.endTime??null,
     input.rootCause??null, input.impact??null, input.correctiveAction??null, input.status,
     input.remarks??null, ctx.userId],
  )
  await writeAuditLog(ctx, 'CREATE', 'INCIDENTS', 'INCIDENT', result.rows[0].incident_id, null, result.rows[0])
  res.status(201).json({ data: result.rows[0] })
})

incidentsRouter.get('/:incidentId', async (req, res) => {
  const id = z.string().uuid().parse(req.params['incidentId'])
  const result = await pool.query(
    `select i.*, s.name as site_name, e.equipment_name from incident i
     join site s on s.site_id=i.site_id left join equipment_master e on e.equipment_id=i.equipment_id
     where i.incident_id=$1`, [id],
  )
  if (!result.rows[0]) throw new HttpError(404, 'INCIDENT_NOT_FOUND', 'Incident was not found')
  res.json({ data: result.rows[0] })
})

incidentsRouter.patch('/:incidentId', requireOperatorOrUp, async (req, res) => {
  const id = z.string().uuid().parse(req.params['incidentId'])
  const input = incidentSchema.partial().parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const result = await pool.query(
    `update incident
     set incident_date=coalesce($2,incident_date), location=coalesce($3,location),
         criticality=coalesce($4,criticality), start_time=coalesce($5,start_time),
         end_time=coalesce($6,end_time), root_cause=coalesce($7,root_cause),
         impact=coalesce($8,impact), corrective_action=coalesce($9,corrective_action),
         status=coalesce($10,status), remarks=coalesce($11,remarks),
         updated_by=$12, updated_at=now() where incident_id=$1 returning *`,
    [id, input.incidentDate??null, input.location??null, input.criticality??null,
     input.startTime??null, input.endTime??null, input.rootCause??null, input.impact??null,
     input.correctiveAction??null, input.status??null, input.remarks??null, ctx.userId],
  )
  if (!result.rows[0]) throw new HttpError(404, 'INCIDENT_NOT_FOUND', 'Incident was not found')
  await writeAuditLog(ctx, 'UPDATE', 'INCIDENTS', 'INCIDENT', id, null, result.rows[0])
  res.json({ data: result.rows[0] })
})

incidentsRouter.delete('/:incidentId', requireAdmin, async (req, res) => {
  const id = z.string().uuid().parse(req.params['incidentId'])
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  await pool.query(`delete from incident where incident_id=$1`, [id])
  await writeAuditLog(ctx, 'DELETE', 'INCIDENTS', 'INCIDENT', id)
  res.json({ data: { message: 'Incident deleted' } })
})
