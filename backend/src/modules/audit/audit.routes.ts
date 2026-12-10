import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireAdmin } from '../auth/auth.middleware.js'
import { pool } from '../../database/pool.js'
import { paginationSchema, paginate, offset } from '../../shared/pagination.js'

export const auditRouter = Router()
auditRouter.use(authenticate, requireAdmin)

const filterSchema = z.object({
  userId:     z.string().uuid().optional(),
  module:     z.string().optional(),
  action:     z.string().optional(),
  entityType: z.string().optional(),
  dateFrom:   z.iso.date().optional(),
  dateTo:     z.iso.date().optional(),
})

auditRouter.get('/', async (req, res) => {
  const filter = filterSchema.parse(req.query)
  const pagination = paginationSchema.parse(req.query)
  const params: unknown[] = []; const conds: string[] = []
  if (filter.userId)     { params.push(filter.userId);     conds.push(`a.user_id = $${params.length}`) }
  if (filter.module)     { params.push(filter.module);     conds.push(`a.module = $${params.length}`) }
  if (filter.action)     { params.push(filter.action);     conds.push(`a.action = $${params.length}`) }
  if (filter.entityType) { params.push(filter.entityType); conds.push(`a.entity_type = $${params.length}`) }
  if (filter.dateFrom)   { params.push(filter.dateFrom);   conds.push(`a.occurred_at::date >= $${params.length}`) }
  if (filter.dateTo)     { params.push(filter.dateTo);     conds.push(`a.occurred_at::date <= $${params.length}`) }
  const where = conds.length ? 'where ' + conds.join(' and ') : ''
  const countResult = await pool.query<{ count: string }>(
    `select count(*) from audit_log a ${where}`, params,
  )
  const total = parseInt(countResult.rows[0]!.count, 10)
  const dataParams = [...params, pagination.limit, offset(pagination.page, pagination.limit)]
  const result = await pool.query(
    `select a.*, u.full_name as user_full_name from audit_log a
     left join "user" u on u.user_id=a.user_id
     ${where} order by a.occurred_at desc
     limit $${params.length+1} offset $${params.length+2}`, dataParams,
  )
  res.json(paginate(result.rows, total, pagination.page, pagination.limit))
})
