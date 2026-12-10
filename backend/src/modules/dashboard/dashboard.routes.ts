/**
 * Dashboard API
 *
 * GET /dashboard/overview?dateFrom&dateTo
 *
 * Returns every active site's metrics for the range at one grain (site x day),
 * plus latest-state snapshots (UPS, tanks, equipment) and data coverage.
 * The frontend builds both the combined view and the per-site view from the
 * same rows, so the two always agree.
 *
 * Meter -> metric mapping (matches the Consumption summary sheet):
 *   grid    TSSPDCL-KWH incomers. A site without one uses its UTILITY incomer
 *           (HYDRB.B "UTILITY -1", HYDRB.D "UTILITY POWER"). kVAh meters and
 *           sub-feeders such as "STP Panel" are excluded so energy is never
 *           counted twice.
 *   dg      DG-n meters (kWh)
 *   solar   SOLAR meters (kWh)
 *   diesel  HSD Consumption meters (litres)
 *   demand  RMD meters (kVA). This is a peak and is never summed across days.
 */
import { Router } from 'express'
import { z } from 'zod'
import { authenticate } from '../auth/auth.middleware.js'
import { pool } from '../../database/pool.js'

export const dashboardRouter = Router()
dashboardRouter.use(authenticate)

const overviewSchema = z
  .object({ dateFrom: z.iso.date(), dateTo: z.iso.date() })
  .refine(f => f.dateFrom <= f.dateTo, { message: 'dateFrom must be on or before dateTo', path: ['dateFrom'] })

const METER_METRIC_CTE = `
  metric as (
    select m.meter_id, m.site_id,
      case
        when m.meter_name ~* 'TSSPDCL-KWH$' then 'grid'
        when m.meter_name ~* '^UTILITY'
             and not exists (select 1 from power_meter_master x
                             where x.site_id = m.site_id and x.meter_name ~* 'TSSPDCL-KWH$') then 'grid'
        when m.meter_name ~* '^DG-[0-9]+$'     then 'dg'
        when m.meter_type = 'SOLAR'            then 'solar'
        when m.meter_name ~* 'HSD Consumption' then 'diesel'
        when m.meter_name ~* 'RMD'             then 'demand'
      end as metric
    from power_meter_master m
    where m.is_active = true
  )`

const num = (v: unknown): number => (v == null ? 0 : Number(v))
const numOrNull = (v: unknown): number | null => (v == null ? null : Number(v))

dashboardRouter.get('/overview', async (req, res) => {
  const { dateFrom, dateTo } = overviewSchema.parse(req.query)
  const range = [dateFrom, dateTo]

  const [sites, power, businessPower, powerBreakdown, water, ups, upsBreakdown, upsLatest, tanks, equipment, incidents, works, coverage, summaries, expected] =
    await Promise.all([
      // Sites, with which metrics each one actually meters
      pool.query(
        `with ${METER_METRIC_CTE}
         select s.site_id, s.site_code, s.name,
                coalesce(bool_or(mt.metric = 'grid'),   false) as has_grid,
                coalesce(bool_or(mt.metric = 'dg'),     false) as has_dg,
                coalesce(bool_or(mt.metric = 'solar'),  false) as has_solar,
                coalesce(bool_or(mt.metric = 'diesel'), false) as has_diesel,
                coalesce(bool_or(mt.metric = 'demand'), false) as has_demand
         from site s left join metric mt on mt.site_id = s.site_id
         where s.is_active = true
         group by s.site_id order by s.site_code`,
      ),
      // Energy, fuel and demand per site per day
      pool.query(
        `with ${METER_METRIC_CTE}
         select r.reading_date::text as date, mt.site_id,
                sum(r.consumption) filter (where mt.metric = 'grid')   as grid_kwh,
                sum(r.consumption) filter (where mt.metric = 'dg')     as dg_kwh,
                sum(r.consumption) filter (where mt.metric = 'solar')  as solar_kwh,
                sum(r.consumption) filter (where mt.metric = 'diesel') as diesel_l,
                sum(r.consumption) filter (where mt.metric = 'demand') as demand_kva
         from power_reading r join metric mt on mt.meter_id = r.meter_id
         where r.reading_date between $1 and $2 and mt.metric is not null
         group by 1, 2`,
        range,
      ),
      // Published daily power KPIs. HYDRB.B and HYDRB.D report the total of
      // their configured power rows. HYDRB.E is hierarchical, so its total is
      // the two TSSPDCL-KWH incomers; LS=Sustain and US=Qualcomm.
      pool.query(
        `select r.reading_date::text as date, m.site_id,
                case when s.site_code = 'HYDRB.E'
                     then sum(r.consumption) filter (where m.meter_name ~* 'TSSPDCL-KWH$')
                     else sum(r.consumption)
                end as total_power_kwh,
                sum(r.consumption) filter
                  (where s.site_code = 'HYDRB.E' and m.category = 'LS' and m.meter_name ~* 'TSSPDCL-KWH$') as sustain_kwh,
                sum(r.consumption) filter
                  (where s.site_code = 'HYDRB.E' and m.category = 'US' and m.meter_name ~* 'TSSPDCL-KWH$') as qualcomm_kwh
         from power_reading r
         join power_meter_master m on m.meter_id = r.meter_id
         join site s on s.site_id = m.site_id
         where r.reading_date between $1 and $2
         group by r.reading_date, m.site_id, s.site_code`,
        range,
      ),
      // Building-detail average load by operational system. Consumption is
      // converted to a 24-hour average load after grouping.
      pool.query(
        `select r.reading_date::text as date, m.site_id,
                case
                  when s.site_code = 'HYDRB.B' and m.category ~* 'HVAC|AHU|PAC' then 'HVAC'
                  when s.site_code = 'HYDRB.B' and m.category ~* 'UPS' then 'UPS'
                  when s.site_code = 'HYDRB.B' and m.category ~* 'External Utilities' then 'Utility power'
                  when s.site_code = 'HYDRB.B' and m.category ~* 'Raw Power|Kitchen' then 'Lighting and raw power'
                  when s.site_code = 'HYDRB.D' and m.category = 'DATA CENTER' then 'Data center'
                  when s.site_code = 'HYDRB.D' and m.category = 'UPS' then 'UPS'
                  when s.site_code = 'HYDRB.D' and m.category = 'UTILITY POWER' then 'Utility power'
                  when s.site_code = 'HYDRB.E' and m.category = 'LS' then 'Sustain'
                  when s.site_code = 'HYDRB.E' and m.category = 'US' then 'Qualcomm'
                  when s.site_code = 'HYDRB.E' and m.category = 'K Tower' then 'K Tower'
                  else m.category
                end as load_group,
                sum(r.consumption) / 24 as average_load_kw
         from power_reading r
         join power_meter_master m on m.meter_id = r.meter_id
         join site s on s.site_id = m.site_id
         where r.reading_date between $1 and $2
         group by r.reading_date, m.site_id, s.site_code, load_group`,
        range,
      ),
      // Water per site per day
      pool.query(
        `select reading_date::text as date, site_id,
                sum(water_consumption)         as water_kl,
                sum(cooling_tower_consumption) as cooling_tower_kl,
                sum(stp_water_generation)      as stp_kl,
                sum(ro_consumption)            as ro_kl,
                sum(hmws_received)             as hmws_kl,
                sum(tanker_water_received)     as tanker_kl
         from water_consumption
         where reading_date between $1 and $2
         group by 1, 2`,
        range,
      ),
      // UPS load per site per day (load is a state: averaged across days later, never summed)
      pool.query(
        `select r.reading_date::text as date, u.site_id,
                sum(r.current_load) as load_kw,
                sum(u.capacity)     as capacity,
                count(*)::int       as units,
                max(r.current_load / nullif(u.capacity, 0) * 100) as max_pct
         from ups_reading r join ups_master u on u.ups_id = r.ups_id
         where r.reading_date between $1 and $2
         group by 1, 2`,
        range,
      ),
      // Building-detail UPS load grouped by operational use.
      pool.query(
        `select r.reading_date::text as date, u.site_id,
                case
                  when u.ups_name ~* 'LAB' then 'LAB'
                  when u.ups_name ~* 'WORKSTATION' then 'WORKSTATION'
                  when u.ups_name ~* 'IT|IDF' then 'IT'
                  when u.ups_name ~* 'EMERGENCY' then 'EMERGENCY'
                  when u.ups_name ~* 'DATA CENTER' then 'DATA CENTER'
                  when u.ups_name ~* 'MECHANICAL' then 'MECHANICAL'
                  else 'OTHER'
                end as ups_group,
                sum(r.current_load) as load_kw
         from ups_reading r join ups_master u on u.ups_id = r.ups_id
         where r.reading_date between $1 and $2
         group by r.reading_date, u.site_id, ups_group`,
        range,
      ),
      // Latest reading per UPS unit in the range
      pool.query(
        `select distinct on (u.ups_id)
                u.site_id, u.ups_name, u.capacity, r.current_load, r.reading_date::text as reading_date,
                round((r.current_load / nullif(u.capacity, 0) * 100)::numeric, 1) as load_pct
         from ups_reading r join ups_master u on u.ups_id = r.ups_id
         where u.is_active = true and r.reading_date between $1 and $2
         order by u.ups_id, r.reading_date desc`,
        range,
      ),
      // Latest level per tank, as of the end of the range
      pool.query(
        `select t.site_id, t.tank_name, t.capacity, t.unit,
                r.current_level, r.reading_date::text as reading_date,
                round((r.current_level / nullif(t.capacity, 0) * 100)::numeric, 1) as fill_pct
         from tank_master t
         left join lateral (
           select x.current_level, x.reading_date from tank_reading x
           where x.tank_id = t.tank_id and x.reading_date <= $1
           order by x.reading_date desc limit 1
         ) r on true
         where t.is_active = true
         order by t.site_id, t.display_order`,
        [dateTo],
      ),
      // Latest status per equipment, as of the end of the range. No row = NO_DATA, not NORMAL.
      pool.query(
        `select e.site_id, e.equipment_type, e.equipment_name,
                coalesce(es.status, 'NO_DATA') as status, es.status_date::text as status_date
         from equipment_master e
         left join lateral (
           select x.status, x.status_date from equipment_status x
           where x.equipment_id = e.equipment_id and x.status_date <= $1
           order by x.status_date desc limit 1
         ) es on true
         where e.is_active = true
         order by e.site_id, e.display_order`,
        [dateTo],
      ),
      pool.query(
        `select site_id, status, criticality, count(*)::int as count
         from incident where incident_date between $1 and $2
         group by 1, 2, 3`,
        range,
      ),
      pool.query(
        `select site_id, status, count(*)::int as count
         from daily_work where work_date between $1 and $2
         group by 1, 2`,
        range,
      ),
      // Data coverage: days with entries in range, and the last entry date up to the range end
      pool.query(
        `select site_id, module,
                count(distinct d) filter (where d >= $1)::int as days,
                max(d)::text as last_date
         from (
           select m.site_id, 'power' as module, r.reading_date as d
             from power_reading r join power_meter_master m on m.meter_id = r.meter_id where r.reading_date <= $2
           union all
           select u.site_id, 'ups', r.reading_date
             from ups_reading r join ups_master u on u.ups_id = r.ups_id where r.reading_date <= $2
           union all
           select site_id, 'water', reading_date from water_consumption where reading_date <= $2
           union all
           select t.site_id, 'tanks', r.reading_date
             from tank_reading r join tank_master t on t.tank_id = r.tank_id where r.reading_date <= $2
           union all
           select e.site_id, 'equipment', es.status_date
             from equipment_status es join equipment_master e on e.equipment_id = es.equipment_id where es.status_date <= $2
         ) x
         group by site_id, module`,
        range,
      ),
      // Operator-entered daily summary is a second source of truth. It contains
      // site-specific measures (transformers, HSD stock and recorded demand)
      // that cannot be inferred reliably from the meter hierarchy.
      pool.query(
        `select summary_date::text as date, site_id,
                transformer1_consumption, transformer2_consumption, eb_consumption,
                qualcomm_rmd, total_recorded_max_demand, dg_consumption,
                diesel_consumption, hsd_stock, solar_generated
         from daily_consumption_summary
         where summary_date between $1 and $2
         order by summary_date, site_id`,
        range,
      ),
      // Days that should have data: the range, capped at today (future days aren't "missing")
      pool.query(
        `select greatest(least($2::date, current_date) - $1::date + 1, 0)::int as days`,
        range,
      ),
    ])

  // Merge power, water and UPS into one row per site per day
  type Daily = {
    date: string; siteId: string
    totalPowerKwh: number; averageLoadKw: number; sustainKwh: number | null; sustainAverageLoadKw: number | null
    qualcommKwh: number | null; qualcommAverageLoadKw: number | null
    gridKwh: number; dgKwh: number; solarKwh: number; dieselL: number; demandKva: number
    waterKl: number; coolingTowerKl: number; stpKl: number; roKl: number; hmwsKl: number; tankerKl: number
    upsLoadKw: number; upsCapacity: number; upsUnits: number; upsMaxPct: number | null
    hasPower: boolean; hasWater: boolean; hasUps: boolean
  }
  const daily = new Map<string, Daily>()
  const row = (date: string, siteId: string): Daily => {
    const key = `${date}|${siteId}`
    let d = daily.get(key)
    if (!d) {
      d = {
        date, siteId,
        totalPowerKwh: 0, averageLoadKw: 0, sustainKwh: null, sustainAverageLoadKw: null,
        qualcommKwh: null, qualcommAverageLoadKw: null,
        gridKwh: 0, dgKwh: 0, solarKwh: 0, dieselL: 0, demandKva: 0,
        waterKl: 0, coolingTowerKl: 0, stpKl: 0, roKl: 0, hmwsKl: 0, tankerKl: 0,
        upsLoadKw: 0, upsCapacity: 0, upsUnits: 0, upsMaxPct: null,
        hasPower: false, hasWater: false, hasUps: false,
      }
      daily.set(key, d)
    }
    return d
  }
  for (const r of power.rows) {
    const d = row(r.date, r.site_id)
    d.gridKwh = num(r.grid_kwh); d.dgKwh = num(r.dg_kwh); d.solarKwh = num(r.solar_kwh)
    d.dieselL = num(r.diesel_l); d.demandKva = num(r.demand_kva); d.hasPower = true
  }
  for (const r of businessPower.rows) {
    const d = row(r.date, r.site_id)
    d.totalPowerKwh = num(r.total_power_kwh)
    d.averageLoadKw = d.totalPowerKwh / 24
    d.sustainKwh = numOrNull(r.sustain_kwh)
    d.sustainAverageLoadKw = d.sustainKwh == null ? null : d.sustainKwh / 24
    d.qualcommKwh = numOrNull(r.qualcomm_kwh)
    d.qualcommAverageLoadKw = d.qualcommKwh == null ? null : d.qualcommKwh / 24
    d.hasPower = true
  }
  for (const r of water.rows) {
    const d = row(r.date, r.site_id)
    d.waterKl = num(r.water_kl); d.coolingTowerKl = num(r.cooling_tower_kl); d.stpKl = num(r.stp_kl)
    d.roKl = num(r.ro_kl); d.hmwsKl = num(r.hmws_kl); d.tankerKl = num(r.tanker_kl); d.hasWater = true
  }
  for (const r of ups.rows) {
    const d = row(r.date, r.site_id)
    d.upsLoadKw = num(r.load_kw); d.upsCapacity = num(r.capacity); d.upsUnits = num(r.units)
    d.upsMaxPct = numOrNull(r.max_pct); d.hasUps = true
  }

  res.json({
    data: {
      range: { dateFrom, dateTo, expectedDays: num(expected.rows[0]?.days) },
      sites: sites.rows.map(r => ({
        siteId: r.site_id, siteCode: r.site_code, name: r.name,
        hasGrid: r.has_grid, hasDg: r.has_dg, hasSolar: r.has_solar,
        hasDiesel: r.has_diesel, hasDemand: r.has_demand,
      })),
      daily: [...daily.values()].sort((a, b) => a.date.localeCompare(b.date)),
      powerBreakdown: powerBreakdown.rows.map(r => ({
        date: r.date, siteId: r.site_id, group: r.load_group, averageLoadKw: num(r.average_load_kw),
      })),
      upsBreakdown: upsBreakdown.rows.map(r => ({
        date: r.date, siteId: r.site_id, group: r.ups_group, loadKw: num(r.load_kw),
      })),
      ups: upsLatest.rows.map(r => ({
        siteId: r.site_id, upsName: r.ups_name, capacity: num(r.capacity),
        loadKw: num(r.current_load), loadPct: numOrNull(r.load_pct), readingDate: r.reading_date,
      })),
      tanks: tanks.rows.map(r => ({
        siteId: r.site_id, tankName: r.tank_name, capacity: num(r.capacity), unit: r.unit,
        level: numOrNull(r.current_level), fillPct: numOrNull(r.fill_pct), readingDate: r.reading_date,
      })),
      equipment: equipment.rows.map(r => ({
        siteId: r.site_id, equipmentType: r.equipment_type, equipmentName: r.equipment_name,
        status: r.status, statusDate: r.status_date,
      })),
      incidents: incidents.rows.map(r => ({
        siteId: r.site_id, status: r.status, criticality: r.criticality, count: num(r.count),
      })),
      works: works.rows.map(r => ({ siteId: r.site_id, status: r.status, count: num(r.count) })),
      coverage: coverage.rows.map(r => ({
        siteId: r.site_id, module: r.module, days: num(r.days), lastDate: r.last_date,
      })),
      summaries: summaries.rows.map(r => ({
        date: r.date, siteId: r.site_id,
        transformer1Kwh: numOrNull(r.transformer1_consumption),
        transformer2Kwh: numOrNull(r.transformer2_consumption),
        ebKwh: numOrNull(r.eb_consumption),
        qualcommRmdKva: numOrNull(r.qualcomm_rmd),
        recordedMaxDemandKva: numOrNull(r.total_recorded_max_demand),
        dgKwh: numOrNull(r.dg_consumption), dieselL: numOrNull(r.diesel_consumption),
        hsdStockL: numOrNull(r.hsd_stock), solarKwh: numOrNull(r.solar_generated),
      })),
    },
  })
})
