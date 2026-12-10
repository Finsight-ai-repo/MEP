import { pool } from '../../database/pool.js'
import type { CreateSiteInput, Site, UpdateSiteInput } from './site.types.js'

interface SiteRow {
  site_id: string
  site_code: string
  name: string
  timezone: string
  is_active: boolean
  created_at: Date
  updated_at: Date
}

const selectColumns = 'site_id, site_code, name, timezone, is_active, created_at, updated_at'

function mapSite(row: SiteRow): Site {
  return {
    siteId: row.site_id,
    siteCode: row.site_code,
    name: row.name,
    timezone: row.timezone,
    isActive: row.is_active,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  }
}

export async function listSites(active?: boolean): Promise<Site[]> {
  const result = active === undefined
    ? await pool.query<SiteRow>(`select ${selectColumns} from site order by site_code`)
    : await pool.query<SiteRow>(`select ${selectColumns} from site where is_active = $1 order by site_code`, [active])
  return result.rows.map(mapSite)
}

export async function findSite(siteId: string): Promise<Site | null> {
  const result = await pool.query<SiteRow>(`select ${selectColumns} from site where site_id = $1`, [siteId])
  return result.rows[0] ? mapSite(result.rows[0]) : null
}

export async function insertSite(input: CreateSiteInput): Promise<Site> {
  const result = await pool.query<SiteRow>(
    `insert into site (site_code, name, timezone, is_active)
     values ($1, $2, $3, $4)
     returning ${selectColumns}`,
    [input.siteCode, input.name, input.timezone, input.isActive],
  )
  return mapSite(result.rows[0]!)
}

export async function updateSite(siteId: string, input: UpdateSiteInput): Promise<Site | null> {
  const result = await pool.query<SiteRow>(
    `update site
     set name = coalesce($2, name), timezone = coalesce($3, timezone),
         is_active = coalesce($4, is_active), updated_at = now()
     where site_id = $1
     returning ${selectColumns}`,
    [siteId, input.name ?? null, input.timezone ?? null, input.isActive ?? null],
  )
  return result.rows[0] ? mapSite(result.rows[0]) : null
}
