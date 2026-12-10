import { pool } from '../../database/pool.js'

export interface TankMaster {
  tankId: string; siteId: string; siteName: string; tankName: string
  capacity: number; unit: string; isActive: boolean; displayOrder: number
  inputMode: 'PERCENT' | 'VOLUME'
  createdAt: string; updatedAt: string
}
export interface TankReading {
  readingId: string; readingDate: string; tankId: string; tankName: string
  siteId: string; capacity: number; currentLevel: number; fillPercentage: number
  tankStatus: 'NORMAL' | 'LOW' | 'CRITICAL'; remarks: string | null
  createdBy: string; createdAt: string; updatedAt: string
}

function computeTankStatus(pct: number): 'NORMAL' | 'LOW' | 'CRITICAL' {
  if (pct < 15) return 'CRITICAL'
  if (pct < 30) return 'LOW'
  return 'NORMAL'
}

interface TankMasterRow {
  tank_id: string; site_id: string; site_name: string; tank_name: string
  capacity: string; unit: string; is_active: boolean; display_order: number
  input_mode: 'PERCENT' | 'VOLUME'
  created_at: Date; updated_at: Date
}
interface TankReadingRow {
  reading_id: string; reading_date: string; tank_id: string; tank_name: string
  site_id: string; capacity: string; current_level: string
  remarks: string | null; created_by: string; created_at: Date; updated_at: Date
}

function mapMaster(row: TankMasterRow): TankMaster {
  return {
    tankId: row.tank_id, siteId: row.site_id, siteName: row.site_name,
    tankName: row.tank_name, capacity: parseFloat(row.capacity), unit: row.unit,
    isActive: row.is_active, displayOrder: row.display_order,
    inputMode: row.input_mode ?? 'PERCENT',
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
  }
}
function mapReading(row: TankReadingRow): TankReading {
  const capacity = parseFloat(row.capacity)
  const level    = parseFloat(row.current_level)
  const pct      = capacity > 0 ? Math.round((level / capacity) * 10000) / 100 : 0
  return {
    readingId: row.reading_id, readingDate: row.reading_date,
    tankId: row.tank_id, tankName: row.tank_name, siteId: row.site_id,
    capacity, currentLevel: level, fillPercentage: pct,
    tankStatus: computeTankStatus(pct),
    remarks: row.remarks, createdBy: row.created_by,
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
  }
}

export async function listTankMasters(siteId?: string, activeOnly = true): Promise<TankMaster[]> {
  const params: unknown[] = []; const conditions: string[] = []
  if (activeOnly) conditions.push(`t.is_active = true`)
  if (siteId) { params.push(siteId); conditions.push(`t.site_id = $${params.length}`) }
  const where = conditions.length ? 'where ' + conditions.join(' and ') : ''
  const result = await pool.query<TankMasterRow>(
    `select t.tank_id, t.site_id, s.name as site_name, t.tank_name, t.capacity, t.unit,
            t.is_active, t.display_order, t.input_mode, t.created_at, t.updated_at
     from tank_master t join site s on s.site_id = t.site_id
     ${where} order by s.site_code, t.display_order`, params,
  )
  return result.rows.map(mapMaster)
}

export async function findTankMaster(tankId: string): Promise<TankMaster | null> {
  const result = await pool.query<TankMasterRow>(
    `select t.tank_id, t.site_id, s.name as site_name, t.tank_name, t.capacity, t.unit,
            t.is_active, t.display_order, t.input_mode, t.created_at, t.updated_at
     from tank_master t join site s on s.site_id = t.site_id where t.tank_id = $1`, [tankId],
  )
  return result.rows[0] ? mapMaster(result.rows[0]) : null
}

export async function insertTankMaster(siteId: string, tankName: string, capacity: number, unit: string, displayOrder: number): Promise<TankMaster> {
  const result = await pool.query<{ tank_id: string }>(
    `insert into tank_master (site_id, tank_name, capacity, unit, display_order)
     values ($1,$2,$3,$4,$5) returning tank_id`,
    [siteId, tankName, capacity, unit, displayOrder],
  )
  return findTankMaster(result.rows[0]!.tank_id) as Promise<TankMaster>
}

export async function updateTankMaster(tankId: string, fields: Partial<{ tankName: string | undefined; capacity: number | undefined; unit: string | undefined; isActive: boolean | undefined; displayOrder: number | undefined }>): Promise<TankMaster | null> {
  await pool.query(
    `update tank_master set tank_name=$2,capacity=$3,unit=$4,is_active=$5,display_order=$6,updated_at=now()
     where tank_id=$1`,
    [tankId, fields.tankName??null, fields.capacity??null, fields.unit??null, fields.isActive??null, fields.displayOrder??null],
  )
  return findTankMaster(tankId)
}

export async function listTankReadings(siteId?: string, dateFrom?: string, dateTo?: string): Promise<TankReading[]> {
  const params: unknown[] = []; const conditions: string[] = []
  if (siteId)   { params.push(siteId);   conditions.push(`t.site_id = $${params.length}`) }
  if (dateFrom) { params.push(dateFrom); conditions.push(`r.reading_date >= $${params.length}`) }
  if (dateTo)   { params.push(dateTo);   conditions.push(`r.reading_date <= $${params.length}`) }
  const where = conditions.length ? 'where ' + conditions.join(' and ') : ''
  const result = await pool.query<TankReadingRow>(
    `select r.reading_id, r.reading_date::text, r.tank_id, t.tank_name, t.site_id,
            t.capacity, r.current_level, r.remarks, r.created_by, r.created_at, r.updated_at
     from tank_reading r join tank_master t on t.tank_id = r.tank_id
     ${where} order by r.reading_date desc, t.display_order`, params,
  )
  return result.rows.map(mapReading)
}

export async function findTankReading(readingId: string): Promise<TankReading | null> {
  const result = await pool.query<TankReadingRow>(
    `select r.reading_id, r.reading_date::text, r.tank_id, t.tank_name, t.site_id,
            t.capacity, r.current_level, r.remarks, r.created_by, r.created_at, r.updated_at
     from tank_reading r join tank_master t on t.tank_id = r.tank_id where r.reading_id = $1`, [readingId],
  )
  return result.rows[0] ? mapReading(result.rows[0]) : null
}

export async function upsertTankReading(readingDate: string, tankId: string, currentLevel: number, remarks: string | null, createdBy: string): Promise<TankReading> {
  const result = await pool.query<{ reading_id: string }>(
    `insert into tank_reading (reading_date, tank_id, current_level, remarks, created_by)
     values ($1,$2,$3,$4,$5) on conflict (reading_date, tank_id) do update
     set current_level=excluded.current_level,remarks=excluded.remarks,updated_at=now()
     returning reading_id`,
    [readingDate, tankId, currentLevel, remarks, createdBy],
  )
  return findTankReading(result.rows[0]!.reading_id) as Promise<TankReading>
}
