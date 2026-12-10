import { pool } from '../../database/pool.js'
import type { UpsMaster, UpsReading } from './ups.types.js'

// ---- UPS Master ----

interface UpsMasterRow {
  ups_id: string; site_id: string; site_name: string; ups_name: string
  capacity: string; unit: string; is_active: boolean
  display_order: number; created_at: Date; updated_at: Date
}

function mapMaster(row: UpsMasterRow): UpsMaster {
  return {
    upsId: row.ups_id, siteId: row.site_id, siteName: row.site_name,
    upsName: row.ups_name, capacity: parseFloat(row.capacity), unit: row.unit,
    isActive: row.is_active, displayOrder: row.display_order,
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
  }
}

export async function listUpsMasters(siteId?: string, activeOnly = true): Promise<UpsMaster[]> {
  const params: unknown[] = []
  const conditions: string[] = []
  if (activeOnly) { conditions.push(`u.is_active = true`) }
  if (siteId)     { params.push(siteId); conditions.push(`u.site_id = $${params.length}`) }
  const where = conditions.length ? 'where ' + conditions.join(' and ') : ''
  const result = await pool.query<UpsMasterRow>(
    `select u.ups_id, u.site_id, s.name as site_name, u.ups_name, u.capacity, u.unit,
            u.is_active, u.display_order, u.created_at, u.updated_at
     from ups_master u join site s on s.site_id = u.site_id
     ${where} order by s.site_code, u.display_order, u.ups_name`,
    params,
  )
  return result.rows.map(mapMaster)
}

export async function findUpsMaster(upsId: string): Promise<UpsMaster | null> {
  const result = await pool.query<UpsMasterRow>(
    `select u.ups_id, u.site_id, s.name as site_name, u.ups_name, u.capacity, u.unit,
            u.is_active, u.display_order, u.created_at, u.updated_at
     from ups_master u join site s on s.site_id = u.site_id
     where u.ups_id = $1`,
    [upsId],
  )
  return result.rows[0] ? mapMaster(result.rows[0]) : null
}

export async function insertUpsMaster(
  siteId: string, upsName: string, capacity: number, unit: string, displayOrder: number,
): Promise<UpsMaster> {
  const result = await pool.query<UpsMasterRow>(
    `insert into ups_master (site_id, ups_name, capacity, unit, display_order)
     values ($1,$2,$3,$4,$5)
     returning ups_id, site_id, '' as site_name, ups_name, capacity, unit,
               is_active, display_order, created_at, updated_at`,
    [siteId, upsName, capacity, unit, displayOrder],
  )
  return findUpsMaster(result.rows[0]!.ups_id) as Promise<UpsMaster>
}

export async function updateUpsMaster(
  upsId: string,
  fields: Partial<{ upsName: string | undefined; capacity: number | undefined; unit: string | undefined; isActive: boolean | undefined; displayOrder: number | undefined }>,
): Promise<UpsMaster | null> {
  await pool.query(
    `update ups_master
     set ups_name     = coalesce($2, ups_name),
         capacity     = coalesce($3, capacity),
         unit         = coalesce($4, unit),
         is_active    = coalesce($5, is_active),
         display_order= coalesce($6, display_order),
         updated_at   = now()
     where ups_id = $1`,
    [upsId, fields.upsName ?? null, fields.capacity ?? null, fields.unit ?? null,
     fields.isActive ?? null, fields.displayOrder ?? null],
  )
  return findUpsMaster(upsId)
}

// ---- UPS Readings ----

interface UpsReadingRow {
  reading_id: string; reading_date: string; ups_id: string; ups_name: string
  site_id: string; capacity: string; current_load: string
  remarks: string | null; created_by: string; created_at: Date; updated_at: Date
}

function computeLoadStatus(pct: number): 'GREEN' | 'AMBER' | 'RED' {
  if (pct > 80) return 'RED'
  if (pct > 60) return 'AMBER'
  return 'GREEN'
}

function mapReading(row: UpsReadingRow): UpsReading {
  const capacity    = parseFloat(row.capacity)
  const currentLoad = parseFloat(row.current_load)
  const pct         = capacity > 0 ? Math.round((currentLoad / capacity) * 10000) / 100 : 0
  return {
    readingId: row.reading_id, readingDate: row.reading_date,
    upsId: row.ups_id, upsName: row.ups_name, siteId: row.site_id,
    capacity, currentLoad, loadPercentage: pct,
    loadStatus: computeLoadStatus(pct),
    remarks: row.remarks, createdBy: row.created_by,
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString(),
  }
}

export async function listUpsReadings(
  siteId?: string, dateFrom?: string, dateTo?: string,
): Promise<UpsReading[]> {
  const params: unknown[] = []
  const conditions: string[] = []
  if (siteId)   { params.push(siteId);   conditions.push(`u.site_id = $${params.length}`) }
  if (dateFrom) { params.push(dateFrom); conditions.push(`r.reading_date >= $${params.length}`) }
  if (dateTo)   { params.push(dateTo);   conditions.push(`r.reading_date <= $${params.length}`) }
  const where = conditions.length ? 'where ' + conditions.join(' and ') : ''
  const result = await pool.query<UpsReadingRow>(
    `select r.reading_id, r.reading_date::text, r.ups_id, u.ups_name, u.site_id,
            u.capacity, r.current_load, r.remarks, r.created_by, r.created_at, r.updated_at
     from ups_reading r join ups_master u on u.ups_id = r.ups_id
     ${where} order by r.reading_date desc, u.display_order`,
    params,
  )
  return result.rows.map(mapReading)
}

export async function findUpsReading(readingId: string): Promise<UpsReading | null> {
  const result = await pool.query<UpsReadingRow>(
    `select r.reading_id, r.reading_date::text, r.ups_id, u.ups_name, u.site_id,
            u.capacity, r.current_load, r.remarks, r.created_by, r.created_at, r.updated_at
     from ups_reading r join ups_master u on u.ups_id = r.ups_id
     where r.reading_id = $1`,
    [readingId],
  )
  return result.rows[0] ? mapReading(result.rows[0]) : null
}

export async function upsertUpsReading(
  readingDate: string, upsId: string, currentLoad: number, remarks: string | null, createdBy: string,
): Promise<UpsReading> {
  const result = await pool.query<{ reading_id: string }>(
    `insert into ups_reading (reading_date, ups_id, current_load, remarks, created_by)
     values ($1,$2,$3,$4,$5)
     on conflict (reading_date, ups_id) do update
     set current_load = excluded.current_load,
         remarks      = excluded.remarks,
         updated_at   = now()
     returning reading_id`,
    [readingDate, upsId, currentLoad, remarks, createdBy],
  )
  return findUpsReading(result.rows[0]!.reading_id) as Promise<UpsReading>
}
