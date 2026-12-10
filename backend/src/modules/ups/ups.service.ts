import { HttpError } from '../../shared/http-error.js'
import { writeAuditLog } from '../../shared/audit.js'
import type { AuditContext } from '../../shared/audit.js'
import * as repo from './ups.repository.js'
import type {
  CreateUpsMasterInput, CreateUpsReadingInput,
  UpdateUpsMasterInput,
  UpsMaster, UpsReading,
} from './ups.types.js'

// ---- Masters ----
export const getUpsMasters = (siteId?: string, activeOnly?: boolean) =>
  repo.listUpsMasters(siteId, activeOnly)

export async function getUpsMaster(upsId: string): Promise<UpsMaster> {
  const item = await repo.findUpsMaster(upsId)
  if (!item) throw new HttpError(404, 'UPS_NOT_FOUND', 'UPS unit was not found')
  return item
}

export async function createUpsMaster(input: CreateUpsMasterInput, ctx: AuditContext): Promise<UpsMaster> {
  try {
    const item = await repo.insertUpsMaster(
      input.siteId, input.upsName, input.capacity, input.unit ?? 'KVA', input.displayOrder ?? 0,
    )
    await writeAuditLog(ctx, 'CREATE', 'UPS', 'UPS_MASTER', item.upsId, null, item)
    return item
  } catch (err: unknown) {
    if (isUniqueViolation(err)) throw new HttpError(409, 'UPS_EXISTS', `UPS "${input.upsName}" already exists for this site`)
    throw err
  }
}

export async function modifyUpsMaster(upsId: string, input: UpdateUpsMasterInput, ctx: AuditContext): Promise<UpsMaster> {
  const existing = await getUpsMaster(upsId)
  const updated  = await repo.updateUpsMaster(upsId, input)
  if (!updated) throw new HttpError(404, 'UPS_NOT_FOUND', 'UPS unit was not found')
  await writeAuditLog(ctx, 'UPDATE', 'UPS', 'UPS_MASTER', upsId, existing, updated)
  return updated
}

// ---- Readings ----
export const getUpsReadings = (siteId?: string, dateFrom?: string, dateTo?: string) =>
  repo.listUpsReadings(siteId, dateFrom, dateTo)

export async function saveUpsReading(input: CreateUpsReadingInput, ctx: AuditContext): Promise<UpsReading> {
  await getUpsMaster(input.upsId) // validate UPS exists
  const reading = await repo.upsertUpsReading(
    input.readingDate, input.upsId, input.currentLoad, input.remarks ?? null, ctx.userId!,
  )
  await writeAuditLog(ctx, 'CREATE', 'UPS', 'UPS_READING', reading.readingId, null, reading)
  return reading
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === '23505'
}
