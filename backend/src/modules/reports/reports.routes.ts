import { Router } from 'express'
import { z } from 'zod'
import { authenticate } from '../auth/auth.middleware.js'
import { writeAuditLog } from '../../shared/audit.js'
import { pool } from '../../database/pool.js'

export const reportsRouter = Router()
reportsRouter.use(authenticate)

const filterSchema = z.object({
  siteId:   z.string().uuid().optional(),
  dateFrom: z.iso.date().optional(),
  dateTo:   z.iso.date().optional(),
})

type Filter = z.infer<typeof filterSchema>

/**
 * Builds a parameterised WHERE clause. Every user value goes into `params`,
 * never into the SQL text, so the report cannot be used for SQL injection.
 * `cols` names the column each filter applies to for this query.
 */
function buildWhere(
  filter: Filter,
  cols: { site?: string; dateFrom?: string; dateTo?: string },
): { where: string; params: unknown[] } {
  const params: unknown[] = []
  const conds: string[] = ['1=1']
  if (cols.site && filter.siteId) {
    params.push(filter.siteId)
    conds.push(`${cols.site} = $${params.length}`)
  }
  if (cols.dateFrom && filter.dateFrom) {
    params.push(filter.dateFrom)
    conds.push(`${cols.dateFrom} >= $${params.length}`)
  }
  if (cols.dateTo && filter.dateTo) {
    params.push(filter.dateTo)
    conds.push(`${cols.dateTo} <= $${params.length}`)
  }
  return { where: conds.join(' and '), params }
}

/** Unified Operations Report: returns aggregated data for all modules */
reportsRouter.get('/unified', async (req, res) => {
  const filter = filterSchema.parse(req.query)

  const ups   = buildWhere(filter, { site: 'u.site_id', dateFrom: 'r.reading_date', dateTo: 'r.reading_date' })
  const power = buildWhere(filter, { site: 'm.site_id', dateFrom: 'r.reading_date', dateTo: 'r.reading_date' })
  const water = buildWhere(filter, { site: 'w.site_id', dateFrom: 'w.reading_date', dateTo: 'w.reading_date' })
  const tank  = buildWhere(filter, { site: 't.site_id' })
  const equip = buildWhere(filter, { site: 'e.site_id' })
  const works = buildWhere(filter, { site: 'w.site_id', dateFrom: 'w.work_date', dateTo: 'w.work_date' })
  const inc   = buildWhere(filter, { site: 'i.site_id', dateFrom: 'i.incident_date', dateTo: 'i.incident_date' })

  const [upsResult, powerResult, waterResult, tankResult, equipResult, worksResult, incidentResult] = await Promise.all([
    pool.query(
      `select u.ups_name, s.site_code,
              avg(r.current_load / u.capacity * 100) as avg_load_pct,
              max(r.current_load / u.capacity * 100) as max_load_pct,
              count(*) as reading_count
       from ups_reading r join ups_master u on u.ups_id = r.ups_id join site s on s.site_id = u.site_id
       where ${ups.where}
       group by u.ups_name, s.site_code order by s.site_code, u.ups_name`,
      ups.params,
    ),
    pool.query(
      `select m.meter_name, m.meter_type, s.site_code,
              sum(r.consumption) as total_consumption,
              count(*) as reading_count
       from power_reading r join power_meter_master m on m.meter_id = r.meter_id
       join site s on s.site_id = m.site_id
       where ${power.where}
       group by m.meter_name, m.meter_type, s.site_code
       order by s.site_code, m.display_order`,
      power.params,
    ),
    pool.query(
      `select s.site_code, sum(w.water_consumption) as total_water,
              sum(w.cooling_tower_consumption) as cooling_tower,
              sum(w.stp_water_generation) as stp, sum(w.ro_consumption) as ro
       from water_consumption w join site s on s.site_id = w.site_id
       where ${water.where}
       group by s.site_code order by s.site_code`,
      water.params,
    ),
    pool.query(
      `select t.tank_name, s.site_code, t.capacity, t.unit,
              r.current_level, r.reading_date::text,
              round((r.current_level / t.capacity * 100)::numeric, 2) as fill_pct
       from tank_master t join site s on s.site_id = t.site_id
       left join tank_reading r on r.tank_id = t.tank_id
         and r.reading_date = (select max(reading_date) from tank_reading where tank_id = t.tank_id)
       where t.is_active = true and ${tank.where}
       order by s.site_code, t.display_order`,
      tank.params,
    ),
    pool.query(
      `select e.equipment_name, e.equipment_type, s.site_code,
              coalesce(es.status, 'NORMAL') as latest_status,
              es.status_date::text, es.remarks
       from equipment_master e join site s on s.site_id = e.site_id
       left join equipment_status es on es.equipment_id = e.equipment_id
         and es.status_date = (select max(status_date) from equipment_status where equipment_id = e.equipment_id)
       where e.is_active = true and ${equip.where}
       order by s.site_code, e.display_order`,
      equip.params,
    ),
    pool.query(
      `select s.site_code, w.status, count(*) as count
       from daily_work w join site s on s.site_id = w.site_id
       where ${works.where}
       group by s.site_code, w.status order by s.site_code`,
      works.params,
    ),
    pool.query(
      `select s.site_code, i.status, i.criticality, count(*) as count
       from incident i join site s on s.site_id = i.site_id
       where ${inc.where}
       group by s.site_code, i.status, i.criticality order by s.site_code`,
      inc.params,
    ),
  ])

  res.json({
    data: {
      upsSummary:       upsResult.rows,
      powerSummary:     powerResult.rows,
      waterSummary:     waterResult.rows,
      tankSummary:      tankResult.rows,
      equipmentSummary: equipResult.rows,
      worksSummary:     worksResult.rows,
      incidentSummary:  incidentResult.rows,
    },
    filters: filter,
  })
})

/** Log report export */
reportsRouter.post('/export-log', async (req, res) => {
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const input = z.object({
    reportType: z.string(), format: z.enum(['EXCEL', 'PDF', 'CSV']),
    filters: z.record(z.string(), z.unknown()),
  }).parse(req.body)
  const result = await pool.query(
    `insert into report_snapshot (report_date, report_type, filters_json, generated_by, format)
     values (current_date, $1, $2::jsonb, $3, $4) returning *`,
    [input.reportType, JSON.stringify(input.filters), ctx.userId, input.format],
  )
  await writeAuditLog(ctx, 'EXPORT', 'REPORTS', 'REPORT_SNAPSHOT', result.rows[0].snapshot_id, undefined, input)
  res.status(201).json({ data: result.rows[0] })
})
