import { pool } from '../database/pool.js'

export interface AuditContext {
  userId?: string | undefined
  username?: string | undefined
  ipAddress?: string | undefined
  userAgent?: string | undefined
  correlationId?: string | undefined
}

export type AuditAction =
  | 'CREATE' | 'UPDATE' | 'DELETE'
  | 'LOGIN'  | 'LOGOUT'
  | 'EXPORT' | 'UPLOAD'
  | 'APPROVE'| 'REJECT'

export async function writeAuditLog(
  ctx: AuditContext,
  action: AuditAction,
  module: string,
  entityType?: string,
  entityId?: string,
  oldValues?: unknown,
  newValues?: unknown,
): Promise<void> {
  try {
    await pool.query(
      `insert into audit_log
         (user_id, username, action, module, entity_type, entity_id,
          old_values, new_values, ip_address, user_agent, correlation_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9::inet,$10,$11)`,
      [
        ctx.userId   ?? null,
        ctx.username ?? null,
        action,
        module,
        entityType ?? null,
        entityId   ?? null,
        oldValues  ? JSON.stringify(oldValues) : null,
        newValues  ? JSON.stringify(newValues) : null,
        ctx.ipAddress ?? null,
        ctx.userAgent ?? null,
        ctx.correlationId ?? null,
      ],
    )
  } catch {
    // Audit failures must never block the main operation
  }
}
