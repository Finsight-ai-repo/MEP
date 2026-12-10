/**
 * Pure functions that turn the /dashboard/overview response into what the
 * dashboard shows. No React here, so the maths can be read and checked on
 * its own.
 *
 * Aggregation rules:
 *   - Flows (kWh, kL, litres) are summed over days and sites.
 *   - States are never summed over days:
 *       UPS load %  = load-weighted (sum of load / sum of capacity), per day, then averaged
 *       Demand kVA  = peak (max) day
 *   - Averages divide by days that have data, not by calendar days, so a site
 *     that hasn't entered every day isn't shown as consuming less.
 */
import type {
  DashboardDaily, DashboardEquipment, DashboardOverview, DashboardSite, DashboardTank, DashboardUps,
} from '../../shared/types/api.types'

export type Scope = { siteIds: Set<string> }

export const scopeFor = (data: DashboardOverview, siteId: string | undefined): Scope => ({
  siteIds: new Set(siteId ? [siteId] : data.sites.map(s => s.siteId)),
})

const inScope = <T extends { siteId: string }>(rows: T[], scope: Scope) =>
  rows.filter(r => scope.siteIds.has(r.siteId))

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

// ── Headline KPIs ────────────────────────────────────────────────────────────
export interface Kpis {
  energyKwh: number          // published total power consumption
  gridKwh: number
  dgKwh: number
  solarKwh: number
  avgDailyEnergyKwh: number | null
  waterKl: number
  avgDailyWaterKl: number | null
  dieselL: number
  peakDemandKva: number | null
  upsAvgPct: number | null
  upsPeakPct: number | null
  openIncidents: number
  criticalOpen: number
  worksCompleted: number
  worksTotal: number
  energyDays: number
  waterDays: number
}

export function computeKpis(data: DashboardOverview, scope: Scope): Kpis {
  const daily = inScope(data.daily, scope)

  const energyDays = new Set(daily.filter(d => d.hasPower).map(d => d.date)).size
  const waterDays  = new Set(daily.filter(d => d.hasWater).map(d => d.date)).size

  const gridKwh = sum(daily.map(d => d.gridKwh))
  const dgKwh   = sum(daily.map(d => d.dgKwh))
  const energyKwh = sum(daily.filter(d => d.hasPower).map(d => d.totalPowerKwh))
  const waterKl = sum(daily.map(d => d.waterKl))

  // Demand: daily total across sites in scope, then the peak day
  const demandByDay = new Map<string, number>()
  for (const d of daily) if (d.demandKva > 0) demandByDay.set(d.date, (demandByDay.get(d.date) ?? 0) + d.demandKva)
  const peakDemandKva = demandByDay.size ? Math.max(...demandByDay.values()) : null

  // UPS: load-weighted % per day, then the mean and the peak of those days
  const upsByDay = new Map<string, { load: number; cap: number }>()
  for (const d of daily) {
    if (d.upsCapacity <= 0) continue
    const acc = upsByDay.get(d.date) ?? { load: 0, cap: 0 }
    acc.load += d.upsLoadKw; acc.cap += d.upsCapacity
    upsByDay.set(d.date, acc)
  }
  const upsDayPcts = [...upsByDay.values()].map(v => (v.load / v.cap) * 100)
  const unitPeaks = daily.map(d => d.upsMaxPct).filter((v): v is number => v != null)

  const incidents = inScope(data.incidents, scope)
  const works = inScope(data.works, scope)

  return {
    energyKwh, gridKwh, dgKwh,
    solarKwh: sum(daily.map(d => d.solarKwh)),
    avgDailyEnergyKwh: energyDays ? energyKwh / energyDays : null,
    waterKl,
    avgDailyWaterKl: waterDays ? waterKl / waterDays : null,
    dieselL: sum(daily.map(d => d.dieselL)),
    peakDemandKva,
    upsAvgPct: upsDayPcts.length ? sum(upsDayPcts) / upsDayPcts.length : null,
    upsPeakPct: unitPeaks.length ? Math.max(...unitPeaks) : null,
    openIncidents: sum(incidents.filter(i => i.status !== 'CLOSED').map(i => i.count)),
    criticalOpen: sum(incidents.filter(i => i.status !== 'CLOSED' && i.criticality === 'CRITICAL').map(i => i.count)),
    worksCompleted: sum(works.filter(w => w.status === 'COMPLETED').map(w => w.count)),
    worksTotal: sum(works.filter(w => w.status !== 'CANCELLED').map(w => w.count)),
    energyDays, waterDays,
  }
}

// ── Trends ───────────────────────────────────────────────────────────────────
/** Every calendar day in the range up to today, so gaps show as gaps. */
export function rangeDays(from: string, to: string): string[] {
  const out: string[] = []
  const today = new Date().toISOString().slice(0, 10)
  const end = to < today ? to : today
  for (let d = new Date(from + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    out.push(d.toISOString().slice(0, 10))
  }
  return out
}

export type TrendPoint = { date: string } & Record<string, number | null | string>

/**
 * One point per day. `split` chooses the series: by site code (combined view)
 * or by source (single-site view). Days with no entry are null, not 0, so the
 * chart shows a gap instead of a false drop to zero.
 */
export function energyTrend(data: DashboardOverview, scope: Scope, split: 'site' | 'source'): TrendPoint[] {
  const daily = inScope(data.daily, scope)
  const sites = data.sites.filter(s => scope.siteIds.has(s.siteId))
  return rangeDays(data.range.dateFrom, data.range.dateTo).map(date => {
    const rows = daily.filter(d => d.date === date)
    const p: TrendPoint = { date }
    if (split === 'site') {
      for (const s of sites) {
        const r = rows.find(x => x.siteId === s.siteId && x.hasPower)
        p[s.siteCode] = r ? r.totalPowerKwh : null
      }
    } else {
      const observed = rows.filter(r => r.hasPower)
      const total = sum(observed.map(r => r.totalPowerKwh))
      const sustain = sum(observed.map(r => r.sustainKwh ?? 0))
      const qualcomm = sum(observed.map(r => r.qualcommKwh ?? 0))
      p['Total power'] = observed.length ? total : null
      p.Sustain = observed.some(r => r.sustainKwh != null) ? sustain : null
      p.Qualcomm = observed.some(r => r.qualcommKwh != null) ? qualcomm : null
    }
    return p
  })
}

export function waterTrend(data: DashboardOverview, scope: Scope): TrendPoint[] {
  const daily = inScope(data.daily, scope)
  return rangeDays(data.range.dateFrom, data.range.dateTo).map(date => {
    const rows = daily.filter(d => d.date === date && d.hasWater)
    const v = (f: (d: DashboardDaily) => number) => rows.length ? sum(rows.map(f)) : null
    return { date, Water: v(d => d.waterKl), 'Cooling tower': v(d => d.coolingTowerKl), STP: v(d => d.stpKl), RO: v(d => d.roKl) }
  })
}

// ── Site comparison (combined view) ──────────────────────────────────────────
export interface SiteRow {
  site: DashboardSite
  energyKwh: number
  avgDailyEnergyKwh: number | null
  waterKl: number
  upsAvgPct: number | null
  openIncidents: number
  equipmentIssues: number
  lowTanks: number
  coveragePct: number
  lastEntry: string | null
}

export function siteComparison(data: DashboardOverview): SiteRow[] {
  return data.sites.map(site => {
    const scope: Scope = { siteIds: new Set([site.siteId]) }
    const k = computeKpis(data, scope)
    const cov = data.coverage.filter(c => c.siteId === site.siteId)
    const powerDays = cov.find(c => c.module === 'power')?.days ?? 0
    const last = cov.map(c => c.lastDate).filter((d): d is string => !!d).sort().pop() ?? null
    return {
      site,
      energyKwh: k.energyKwh,
      avgDailyEnergyKwh: k.avgDailyEnergyKwh,
      waterKl: k.waterKl,
      upsAvgPct: k.upsAvgPct,
      openIncidents: k.openIncidents,
      equipmentIssues: inScope(data.equipment, scope).filter(e => e.status === 'FAULT' || e.status === 'BREAKDOWN').length,
      lowTanks: inScope(data.tanks, scope).filter(t => t.fillPct != null && t.fillPct < LOW_TANK_PCT).length,
      coveragePct: data.range.expectedDays ? Math.min(100, (powerDays / data.range.expectedDays) * 100) : 0,
      lastEntry: last,
    }
  })
}

// ── Snapshots ────────────────────────────────────────────────────────────────
export const UPS_WARN_PCT = 60
export const UPS_CRIT_PCT = 80
export const LOW_TANK_PCT = 30
export const CRIT_TANK_PCT = 15

export const upsInScope = (data: DashboardOverview, scope: Scope): DashboardUps[] =>
  inScope(data.ups, scope).sort((a, b) => (b.loadPct ?? -1) - (a.loadPct ?? -1))

export const tanksInScope = (data: DashboardOverview, scope: Scope): DashboardTank[] =>
  inScope(data.tanks, scope).sort((a, b) => (a.fillPct ?? 999) - (b.fillPct ?? 999))

export type EquipmentCounts = Record<DashboardEquipment['status'], number>
export function equipmentByType(data: DashboardOverview, scope: Scope) {
  const map = new Map<string, EquipmentCounts>()
  for (const e of inScope(data.equipment, scope)) {
    const c = map.get(e.equipmentType) ?? { NORMAL: 0, FAULT: 0, BREAKDOWN: 0, MAINTENANCE: 0, NO_DATA: 0 }
    c[e.status] += 1
    map.set(e.equipmentType, c)
  }
  return [...map.entries()].map(([type, c]) => ({ type, ...c }))
}

// ── Attention list: what an operator should look at first ────────────────────
export interface Alert { severity: 'error' | 'warning' | 'info'; siteCode: string; message: string }

export function buildAlerts(data: DashboardOverview, scope: Scope): Alert[] {
  const code = new Map(data.sites.map(s => [s.siteId, s.siteCode]))
  const alerts: Alert[] = []

  for (const u of inScope(data.ups, scope)) {
    if (u.loadPct != null && u.loadPct >= UPS_CRIT_PCT)
      alerts.push({ severity: 'error', siteCode: code.get(u.siteId) ?? '', message: `${u.upsName} at ${u.loadPct.toFixed(0)}% load` })
  }
  for (const t of inScope(data.tanks, scope)) {
    if (t.fillPct != null && t.fillPct < CRIT_TANK_PCT)
      alerts.push({ severity: 'error', siteCode: code.get(t.siteId) ?? '', message: `${t.tankName} at ${t.fillPct.toFixed(0)}%` })
    else if (t.fillPct != null && t.fillPct < LOW_TANK_PCT)
      alerts.push({ severity: 'warning', siteCode: code.get(t.siteId) ?? '', message: `${t.tankName} low at ${t.fillPct.toFixed(0)}%` })
  }
  for (const e of inScope(data.equipment, scope)) {
    if (e.status === 'BREAKDOWN' || e.status === 'FAULT')
      alerts.push({ severity: e.status === 'BREAKDOWN' ? 'error' : 'warning', siteCode: code.get(e.siteId) ?? '', message: `${e.equipmentName}: ${e.status.toLowerCase()}` })
  }
  for (const i of inScope(data.incidents, scope)) {
    if (i.status !== 'CLOSED' && (i.criticality === 'CRITICAL' || i.criticality === 'HIGH'))
      alerts.push({ severity: i.criticality === 'CRITICAL' ? 'error' : 'warning', siteCode: code.get(i.siteId) ?? '', message: `${i.count} open ${i.criticality.toLowerCase()} incident${i.count > 1 ? 's' : ''}` })
  }
  // Missing data is itself worth flagging: stale numbers look like real ones
  for (const s of data.sites.filter(x => scope.siteIds.has(x.siteId))) {
    const cov = data.coverage.filter(c => c.siteId === s.siteId)
    if (!cov.some(c => c.module === 'equipment'))
      alerts.push({ severity: 'info', siteCode: s.siteCode, message: 'No equipment status has ever been saved' })
    const last = cov.map(c => c.lastDate).filter((d): d is string => !!d).sort().pop()
    if (last && last < data.range.dateTo && daysBetween(last, todayOr(data.range.dateTo)) >= 2)
      alerts.push({ severity: 'info', siteCode: s.siteCode, message: `No entries since ${last}` })
  }

  const rank = { error: 0, warning: 1, info: 2 }
  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity])
}

const todayOr = (to: string) => { const t = new Date().toISOString().slice(0, 10); return to < t ? to : t }
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

// ── Formatting ───────────────────────────────────────────────────────────────
export function fmtNum(v: number | null | undefined, dec = 0): string {
  if (v == null || !isFinite(v)) return '—'
  const abs = Math.abs(v)
  if (abs >= 1e7) return `${(v / 1e7).toFixed(2)} Cr`
  if (abs >= 1e5) return `${(v / 1e5).toFixed(2)} L`
  return v.toLocaleString('en-IN', { maximumFractionDigits: dec })
}

// ── Analytical layer ─────────────────────────────────────────────────────────
export type FindingKind = 'risk' | 'data-quality' | 'positive' | 'context'
export interface Finding {
  kind: FindingKind
  title: string
  detail: string
  action?: string
}

/** Latest date on which every site in scope has both power and water data. */
export function latestComparableDate(data: DashboardOverview, scope: Scope): string | null {
  const sites = [...scope.siteIds]
  const dates = [...new Set(data.daily.map(d => d.date))].sort().reverse()
  return dates.find(date => sites.every(siteId => {
    const r = data.daily.find(d => d.date === date && d.siteId === siteId)
    return !!r?.hasPower && !!r?.hasWater
  })) ?? null
}

export interface SnapshotRow {
  site: DashboardSite
  date: string | null
  energyKwh: number | null
  solarKwh: number | null
  waterKl: number | null
  stpKl: number | null
  upsPct: number | null
  minTankPct: number | null
  openCritical: number
}

/** A fair cross-site comparison: all sites use the same observed date. */
export function commonDateSnapshot(data: DashboardOverview, scope: Scope): SnapshotRow[] {
  const date = latestComparableDate(data, scope)
  return data.sites.filter(s => scope.siteIds.has(s.siteId)).map(site => {
    const d = date ? data.daily.find(r => r.date === date && r.siteId === site.siteId) : undefined
    const tanks = data.tanks.filter(t => t.siteId === site.siteId && t.fillPct != null)
    const incidents = data.incidents.filter(i => i.siteId === site.siteId && i.status !== 'CLOSED' && i.criticality === 'CRITICAL')
    return {
      site, date,
      energyKwh: d?.hasPower ? d.totalPowerKwh : null,
      solarKwh: d?.hasPower ? d.solarKwh : null,
      waterKl: d?.hasWater ? d.waterKl : null,
      stpKl: d?.hasWater ? d.stpKl : null,
      upsPct: d?.hasUps && d.upsCapacity > 0 ? (d.upsLoadKw / d.upsCapacity) * 100 : null,
      minTankPct: tanks.length ? Math.min(...tanks.map(t => t.fillPct!)) : null,
      openCritical: sum(incidents.map(i => i.count)),
    }
  })
}

export interface BuildingBreakdownRow { name: string; value: number }
export interface BuildingDetail {
  date: string | null
  totalAverageLoadKw: number | null
  totalPowerKwh: number | null
  upsLoadKw: number | null
  upsCapacityKva: number | null
  powerGroups: BuildingBreakdownRow[]
  upsGroups: BuildingBreakdownRow[]
}

export function buildingDetail(data: DashboardOverview, scope: Scope): BuildingDetail {
  const date = latestComparableDate(data, scope)
  const siteId = [...scope.siteIds][0]
  const daily = date ? data.daily.find(d => d.siteId === siteId && d.date === date) : undefined
  const powerGroups = data.powerBreakdown
    .filter(r => r.siteId === siteId && r.date === date)
    .map(r => ({ name: r.group, value: r.averageLoadKw }))
    .sort((a, b) => b.value - a.value)
  const upsGroups = data.upsBreakdown
    .filter(r => r.siteId === siteId && r.date === date)
    .map(r => ({ name: r.group, value: r.loadKw }))
    .sort((a, b) => b.value - a.value)
  return {
    date,
    totalAverageLoadKw: daily?.hasPower ? daily.averageLoadKw : null,
    totalPowerKwh: daily?.hasPower ? daily.totalPowerKwh : null,
    upsLoadKw: daily?.hasUps ? daily.upsLoadKw : null,
    upsCapacityKva: daily?.hasUps ? daily.upsCapacity : null,
    powerGroups, upsGroups,
  }
}

export interface DailyLoadSlice { name: string; value: number; siteCode: string }

export function presentLoadSlices(data: DashboardOverview, scope: Scope): DailyLoadSlice[] {
  const date = latestComparableDate(data, scope)
  if (!date) return []
  const rows = data.daily.filter(d => d.date === date && d.hasPower && scope.siteIds.has(d.siteId))
  const code = new Map(data.sites.map(s => [s.siteId, s.siteCode]))
  const slices: DailyLoadSlice[] = []
  for (const d of rows) {
    if (d.sustainAverageLoadKw != null || d.qualcommAverageLoadKw != null) {
      if (d.sustainAverageLoadKw != null) slices.push({ name: 'Sustain', value: d.sustainAverageLoadKw, siteCode: code.get(d.siteId) ?? '' })
      if (d.qualcommAverageLoadKw != null) slices.push({ name: 'Qualcomm', value: d.qualcommAverageLoadKw, siteCode: code.get(d.siteId) ?? '' })
    } else {
      const siteCode = code.get(d.siteId) ?? ''
      slices.push({ name: siteCode, value: d.averageLoadKw, siteCode })
    }
  }
  return slices
}

export function upsLoadSlices(data: DashboardOverview, scope: Scope): DailyLoadSlice[] {
  const date = latestComparableDate(data, scope)
  if (!date) return []
  const code = new Map(data.sites.map(s => [s.siteId, s.siteCode]))
  return data.daily
    .filter(d => d.date === date && d.hasUps && scope.siteIds.has(d.siteId))
    .map(d => ({ name: code.get(d.siteId) ?? '', value: d.upsLoadKw, siteCode: code.get(d.siteId) ?? '' }))
}

export interface ConsumptionMatrixRow { metric: string; unit: string; values: Record<string, number | null> }
export function consumptionMatrix(data: DashboardOverview, scope: Scope): ConsumptionMatrixRow[] {
  const date = latestComparableDate(data, scope)
  const sites = data.sites.filter(s => scope.siteIds.has(s.siteId))
  const daily = new Map(sites.map(s => [s.siteId, date ? data.daily.find(d => d.siteId === s.siteId && d.date === date) : undefined]))
  const summaries = new Map(sites.map(s => [s.siteId, date ? data.summaries.find(d => d.siteId === s.siteId && d.date === date) : undefined]))
  const make = (metric: string, unit: string, get: (d: DashboardDaily | undefined, siteId: string) => number | null): ConsumptionMatrixRow => ({
    metric, unit, values: Object.fromEntries(sites.map(s => [s.siteCode, get(daily.get(s.siteId), s.siteId)])),
  })
  return [
    make('Energy consumption', 'kWh', d => d?.hasPower ? d.totalPowerKwh : null),
    make('Recorded maximum demand', 'kVA', (d, id) => summaries.get(id)?.recordedMaxDemandKva ?? summaries.get(id)?.qualcommRmdKva ?? (d?.demandKva || null)),
    make('Total average load', 'kW', d => d?.hasPower ? d.averageLoadKw : null),
    make('UPS load', 'kW', d => d?.hasUps ? d.upsLoadKw : null),
    make('Solar generation', 'kWh', (d, id) => summaries.get(id)?.solarKwh ?? (d?.hasPower ? d.solarKwh : null)),
    make('HSD consumption', 'L', (d, id) => summaries.get(id)?.dieselL ?? (d?.hasPower ? d.dieselL : null)),
    make('RO consumption', 'kL', d => d?.hasWater ? d.roKl : null),
    make('Water consumption', 'kL', d => d?.hasWater ? d.waterKl : null),
    make('Cooling tower consumption', 'kL', d => d?.hasWater ? d.coolingTowerKl : null),
    make('STP water generation', 'kL', d => d?.hasWater ? d.stpKl : null),
    make('HMWS water received', 'kL', d => d?.hasWater ? d.hmwsKl : null),
    make('Water tankers received', 'kL', d => d?.hasWater ? d.tankerKl : null),
  ]
}

export interface HsdStock { siteCode: string; stockKl: number | null }
export function hsdStock(data: DashboardOverview, scope: Scope): HsdStock[] {
  const date = latestComparableDate(data, scope)
  return data.sites.filter(s => scope.siteIds.has(s.siteId)).map(site => {
    const value = data.summaries.find(s => s.siteId === site.siteId && s.date === date)?.hsdStockL ?? null
    // Existing source convention: HYDRB.B/D are entered in kL; HYDRB.E in litres.
    return { siteCode: site.siteCode, stockKl: value == null ? null : site.siteCode === 'HYDRB.E' ? value / 1000 : value }
  })
}

export interface FeederLoad { name: 'Sustain' | 'Qualcomm'; loadKw: number }
export function feederLoads(data: DashboardOverview, scope: Scope): FeederLoad[] {
  const date = latestComparableDate(data, scope)
  const row = data.daily.find(d => d.date === date && scope.siteIds.has(d.siteId) && (d.sustainAverageLoadKw != null || d.qualcommAverageLoadKw != null))
  if (!row) return []
  return [
    ...(row.sustainAverageLoadKw == null ? [] : [{ name: 'Sustain' as const, loadKw: row.sustainAverageLoadKw }]),
    ...(row.qualcommAverageLoadKw == null ? [] : [{ name: 'Qualcomm' as const, loadKw: row.qualcommAverageLoadKw }]),
  ]
}

export interface CoverageAssessment {
  module: string
  observedDays: number
  expectedDays: number
  coveragePct: number
  confidence: 'LOW' | 'MEDIUM' | 'HIGH'
  lastDate: string | null
}

export function coverageAssessment(data: DashboardOverview, scope: Scope): CoverageAssessment[] {
  const labels: Record<string, string> = { power: 'Power', water: 'Water', ups: 'UPS', tanks: 'Tanks', equipment: 'Equipment' }
  return Object.entries(labels).map(([module, label]) => {
    const rows = data.coverage.filter(c => scope.siteIds.has(c.siteId) && c.module === module)
    const possible = data.range.expectedDays * scope.siteIds.size
    const observed = sum(rows.map(r => r.days))
    const pct = possible ? Math.min(100, observed / possible * 100) : 0
    const lastDate = rows.map(r => r.lastDate).filter((d): d is string => !!d).sort().pop() ?? null
    return {
      module: label, observedDays: observed, expectedDays: possible, coveragePct: pct,
      confidence: pct >= 80 ? 'HIGH' : pct >= 50 ? 'MEDIUM' : 'LOW', lastDate,
    }
  })
}

/**
 * Generates conclusions supported by the actual data. It deliberately avoids
 * causal claims: the database has no weather, occupancy, area or SLA fields.
 */
export function analyticalFindings(data: DashboardOverview, scope: Scope): Finding[] {
  const findings: Finding[] = []
  const sites = data.sites.filter(s => scope.siteIds.has(s.siteId))
  const code = new Map(sites.map(s => [s.siteId, s.siteCode]))
  const coverage = coverageAssessment(data, scope)
  const commonDate = latestComparableDate(data, scope)

  const critical = inScope(data.incidents, scope)
    .filter(i => i.status !== 'CLOSED' && i.criticality === 'CRITICAL')
  const criticalCount = sum(critical.map(i => i.count))
  if (criticalCount) findings.push({
    kind: 'risk', title: `${criticalCount} critical incident${criticalCount > 1 ? 's' : ''} remain open`,
    detail: critical.map(i => `${code.get(i.siteId)} (${i.count})`).join(', '),
    action: 'Prioritize incident closure and record root cause and corrective action.',
  })

  const lowCoverage = coverage.filter(c => c.confidence === 'LOW' && c.module !== 'Equipment')
  if (lowCoverage.length) findings.push({
    kind: 'data-quality', title: 'Period analytics have low confidence',
    detail: lowCoverage.map(c => `${c.module} ${c.coveragePct.toFixed(1)}%`).join(' | '),
    action: 'Complete daily entries before using month-to-date totals or averages for decisions.',
  })

  if (commonDate) {
    findings.push({
      kind: 'context', title: `Cross-site comparison is valid only for ${commonDate}`,
      detail: 'This is the latest date where every selected site has both power and water observations.',
    })
  } else {
    findings.push({
      kind: 'data-quality', title: 'No common comparison date exists',
      detail: 'Selected sites do not share a date with both power and water observations.',
      action: 'Align daily submissions across sites.',
    })
  }

  // STP > water consumed is a definition/source validation issue, not an efficiency gain.
  for (const d of inScope(data.daily, scope).filter(d => d.hasWater && d.waterKl > 0 && d.stpKl > d.waterKl)) {
    findings.push({
      kind: 'data-quality', title: `${code.get(d.siteId)} water balance requires validation`,
      detail: `${d.date}: STP generation ${fmtNum(d.stpKl, 1)} kL exceeds recorded water consumption ${fmtNum(d.waterKl, 1)} kL.`,
      action: 'Confirm whether consumption excludes recycled water or whether the STP value uses a different basis.',
    })
  }

  if (inScope(data.equipment, scope).length > 0 && inScope(data.equipment, scope).every(e => e.status === 'NO_DATA')) findings.push({
    kind: 'data-quality', title: 'Equipment health is not measurable',
    detail: 'No equipment-status records exist; equipment must not be classified as normal.',
    action: 'Start daily equipment status submission.',
  })

  // Reconcile summary solar with the meter source where both exist.
  for (const s of data.summaries.filter(s => scope.siteIds.has(s.siteId) && s.solarKwh != null)) {
    const d = data.daily.find(x => x.siteId === s.siteId && x.date === s.date && x.hasPower)
    if (d && d.solarKwh > 0) {
      const variance = Math.abs(d.solarKwh - s.solarKwh!)
      findings.push({
        kind: variance <= 0.01 ? 'positive' : 'data-quality',
        title: `${code.get(s.siteId)} solar ${variance <= 0.01 ? 'reconciles' : 'does not reconcile'}`,
        detail: `${s.date}: meter ${fmtNum(d.solarKwh, 1)} kWh vs summary ${fmtNum(s.solarKwh, 1)} kWh.`,
        action: variance > 0.01 ? 'Review meter and summary inputs.' : undefined,
      })
    }
  }

  // HYDRB.B summary transformers are an independent check against published
  // total power consumption. A <=5% difference is treated as reconciled.
  for (const s of data.summaries.filter(s => scope.siteIds.has(s.siteId) && s.transformer1Kwh != null && s.transformer2Kwh != null)) {
    const d = data.daily.find(x => x.siteId === s.siteId && x.date === s.date && x.hasPower)
    const transformer = s.transformer1Kwh! + s.transformer2Kwh!
    if (d && d.totalPowerKwh > 0) {
      const variancePct = Math.abs(transformer - d.totalPowerKwh) / d.totalPowerKwh * 100
      findings.push({
        kind: variancePct <= 5 ? 'positive' : 'data-quality',
        title: `${code.get(s.siteId)} power ${variancePct <= 5 ? 'reconciles' : 'requires reconciliation'}`,
        detail: `${s.date}: transformers ${fmtNum(transformer, 1)} kWh vs total power ${fmtNum(d.totalPowerKwh, 1)} kWh (${variancePct.toFixed(1)}% variance).`,
        action: variancePct > 5 ? 'Review missing meters, transformer scope and reading periods.' : undefined,
      })
    }
  }

  const ups = upsInScope(data, scope).filter(u => u.loadPct != null)
  if (ups.length && Math.max(...ups.map(u => u.loadPct!)) < UPS_WARN_PCT) findings.push({
    kind: 'positive', title: 'UPS capacity headroom is adequate',
    detail: `Highest latest unit load is ${fmtNum(Math.max(...ups.map(u => u.loadPct!)), 1)}%, below the ${UPS_WARN_PCT}% watch threshold.`,
  })
  const tanks = tanksInScope(data, scope).filter(t => t.fillPct != null)
  if (tanks.length && Math.min(...tanks.map(t => t.fillPct!)) >= LOW_TANK_PCT) findings.push({
    kind: 'positive', title: 'No low tank condition detected',
    detail: `Lowest latest tank level is ${fmtNum(Math.min(...tanks.map(t => t.fillPct!)), 1)}%.`,
  })

  const rank: Record<FindingKind, number> = { risk: 0, 'data-quality': 1, context: 2, positive: 3 }
  return findings.sort((a, b) => rank[a.kind] - rank[b.kind])
}
