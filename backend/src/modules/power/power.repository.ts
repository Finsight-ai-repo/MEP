import { pool } from '../../database/pool.js'

export interface PowerMeterMaster {
  meterId: string; siteId: string; siteName: string; meterName: string
  meterType: string; multiplier: number; unit: string; isActive: boolean
  displayOrder: number; category: string
  readingMode: 'INITIAL_FINAL' | 'PREVIOUS_PRESENT' | 'VALUE'
  createdAt: string; updatedAt: string
}
export interface PowerReading {
  readingId: string; readingDate: string; meterId: string; meterName: string
  siteId: string; meterType: string; openingReading: number; closingReading: number
  multiplier: number; consumption: number; remarks: string | null
  createdBy: string; createdAt: string; updatedAt: string
}

interface MeterRow {
  meter_id: string; site_id: string; site_name: string; meter_name: string
  meter_type: string; multiplier: string; unit: string; is_active: boolean
  display_order: number; category: string
  reading_mode: 'INITIAL_FINAL' | 'PREVIOUS_PRESENT' | 'VALUE'
  created_at: Date; updated_at: Date
}
interface ReadingRow {
  reading_id: string; reading_date: string; meter_id: string; meter_name: string
  site_id: string; meter_type: string; opening_reading: string; closing_reading: string
  multiplier: string; consumption: string; remarks: string | null
  created_by: string; created_at: Date; updated_at: Date
}

function mapMeter(row: MeterRow): PowerMeterMaster {
  return {
    meterId: row.meter_id, siteId: row.site_id, siteName: row.site_name,
    meterName: row.meter_name, meterType: row.meter_type,
    multiplier: parseFloat(row.multiplier), unit: row.unit, isActive: row.is_active,
    displayOrder: row.display_order, category: row.category ?? 'Other',
    readingMode: row.reading_mode ?? 'INITIAL_FINAL',
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
  }
}
function mapReading(row: ReadingRow): PowerReading {
  return {
    readingId: row.reading_id, readingDate: row.reading_date,
    meterId: row.meter_id, meterName: row.meter_name, siteId: row.site_id,
    meterType: row.meter_type, openingReading: parseFloat(row.opening_reading),
    closingReading: parseFloat(row.closing_reading), multiplier: parseFloat(row.multiplier),
    consumption: parseFloat(row.consumption), remarks: row.remarks, createdBy: row.created_by,
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
  }
}

const METER_SELECT = `
  m.meter_id, m.site_id, s.name as site_name, m.meter_name, m.meter_type,
  m.multiplier, m.unit, m.is_active, m.display_order, m.category, m.reading_mode,
  m.created_at, m.updated_at
`

export async function listMasters(siteId?: string, activeOnly = true): Promise<PowerMeterMaster[]> {
  const params: unknown[] = []; const conds: string[] = []
  if (activeOnly) conds.push('m.is_active = true')
  if (siteId) { params.push(siteId); conds.push(`m.site_id = $${params.length}`) }
  const where = conds.length ? 'where ' + conds.join(' and ') : ''
  const result = await pool.query<MeterRow>(
    `select ${METER_SELECT}
     from power_meter_master m join site s on s.site_id = m.site_id
     ${where} order by s.site_code, m.display_order`, params,
  )
  return result.rows.map(mapMeter)
}

export async function findMaster(meterId: string): Promise<PowerMeterMaster | null> {
  const result = await pool.query<MeterRow>(
    `select ${METER_SELECT}
     from power_meter_master m join site s on s.site_id = m.site_id where m.meter_id = $1`, [meterId],
  )
  return result.rows[0] ? mapMeter(result.rows[0]) : null
}

// Most recent closing reading per meter from BEFORE the given date.
// Becomes the Initial / Previous reading (pre-filled, locked).
export async function getPreviousClosingReadings(
  siteId: string, date: string,
): Promise<Record<string, number>> {
  const result = await pool.query<{ meter_id: string; closing_reading: string }>(
    `select distinct on (r.meter_id)
            r.meter_id, r.closing_reading
     from power_reading r
     join power_meter_master m on m.meter_id = r.meter_id
     where m.site_id = $1
       and r.reading_date < $2
     order by r.meter_id, r.reading_date desc`,
    [siteId, date],
  )
  return Object.fromEntries(result.rows.map(r => [r.meter_id, parseFloat(r.closing_reading)]))
}

export async function insertMaster(
  siteId: string, meterName: string, meterType: string,
  multiplier: number, unit: string, displayOrder: number,
): Promise<PowerMeterMaster> {
  const result = await pool.query<{ meter_id: string }>(
    `insert into power_meter_master (site_id, meter_name, meter_type, multiplier, unit, display_order)
     values ($1,$2,$3,$4,$5,$6) returning meter_id`,
    [siteId, meterName, meterType, multiplier, unit, displayOrder],
  )
  return findMaster(result.rows[0]!.meter_id) as Promise<PowerMeterMaster>
}

export async function updateMaster(
  meterId: string,
  fields: Partial<{
    meterName: string | undefined; meterType: string | undefined
    multiplier: number | undefined; unit: string | undefined
    isActive: boolean | undefined; displayOrder: number | undefined
  }>,
): Promise<PowerMeterMaster | null> {
  await pool.query(
    `update power_meter_master
     set meter_name=coalesce($2,meter_name), meter_type=coalesce($3,meter_type),
         multiplier=coalesce($4,multiplier), unit=coalesce($5,unit),
         is_active=coalesce($6,is_active), display_order=coalesce($7,display_order),
         updated_at=now()
     where meter_id=$1`,
    [meterId, fields.meterName ?? null, fields.meterType ?? null, fields.multiplier ?? null,
     fields.unit ?? null, fields.isActive ?? null, fields.displayOrder ?? null],
  )
  return findMaster(meterId)
}

export async function listReadings(siteId?: string, dateFrom?: string, dateTo?: string): Promise<PowerReading[]> {
  const params: unknown[] = []; const conds: string[] = []
  if (siteId)   { params.push(siteId);   conds.push(`m.site_id = $${params.length}`) }
  if (dateFrom) { params.push(dateFrom); conds.push(`r.reading_date >= $${params.length}`) }
  if (dateTo)   { params.push(dateTo);   conds.push(`r.reading_date <= $${params.length}`) }
  const where = conds.length ? 'where ' + conds.join(' and ') : ''
  const result = await pool.query<ReadingRow>(
    `select r.reading_id, r.reading_date::text, r.meter_id, m.meter_name, m.site_id, m.meter_type,
            r.opening_reading, r.closing_reading, r.multiplier, r.consumption, r.remarks, r.created_by,
            r.created_at, r.updated_at
     from power_reading r join power_meter_master m on m.meter_id = r.meter_id
     ${where} order by r.reading_date desc, m.display_order`, params,
  )
  return result.rows.map(mapReading)
}

export async function findReading(readingId: string): Promise<PowerReading | null> {
  const result = await pool.query<ReadingRow>(
    `select r.reading_id, r.reading_date::text, r.meter_id, m.meter_name, m.site_id, m.meter_type,
            r.opening_reading, r.closing_reading, r.multiplier, r.consumption, r.remarks, r.created_by,
            r.created_at, r.updated_at
     from power_reading r join power_meter_master m on m.meter_id = r.meter_id where r.reading_id = $1`,
    [readingId],
  )
  return result.rows[0] ? mapReading(result.rows[0]) : null
}

export async function upsertReading(
  readingDate: string, meterId: string, openingReading: number, closingReading: number,
  multiplier: number, remarks: string | null, createdBy: string,
): Promise<PowerReading> {
  const result = await pool.query<{ reading_id: string }>(
    `insert into power_reading (reading_date, meter_id, opening_reading, closing_reading, multiplier, remarks, created_by)
     values ($1,$2,$3,$4,$5,$6,$7) on conflict (reading_date, meter_id) do update
     set opening_reading=excluded.opening_reading, closing_reading=excluded.closing_reading,
         multiplier=excluded.multiplier, remarks=excluded.remarks, updated_at=now()
     returning reading_id`,
    [readingDate, meterId, openingReading, closingReading, multiplier, remarks, createdBy],
  )
  return findReading(result.rows[0]!.reading_id) as Promise<PowerReading>
}
