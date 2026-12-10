import { pool } from '../../database/pool.js'
import type { AuthUser } from './auth.types.js'

interface UserRow {
  user_id: string
  username: string
  email: string
  full_name: string
  is_active: boolean
  password_hash: string
  roles: string[]
}

export async function findUserByUsername(username: string): Promise<AuthUser | null> {
  const result = await pool.query<UserRow>(
    `select u.user_id, u.username, u.email, u.full_name, u.is_active, u.password_hash,
            coalesce(array_agg(r.name) filter (where r.name is not null), '{}') as roles
     from "user" u
     left join user_role ur on ur.user_id = u.user_id
     left join role r       on r.role_id  = ur.role_id
     where lower(u.username) = lower($1) or lower(u.email) = lower($1)
     group by u.user_id`,
    [username],
  )
  if (!result.rows[0]) return null
  const row = result.rows[0]
  return {
    userId:       row.user_id,
    username:     row.username,
    email:        row.email,
    fullName:     row.full_name,
    isActive:     row.is_active,
    passwordHash: row.password_hash,
    roles:        row.roles,
  }
}

export async function findUserById(userId: string): Promise<AuthUser | null> {
  const result = await pool.query<UserRow>(
    `select u.user_id, u.username, u.email, u.full_name, u.is_active, u.password_hash,
            coalesce(array_agg(r.name) filter (where r.name is not null), '{}') as roles
     from "user" u
     left join user_role ur on ur.user_id = u.user_id
     left join role r       on r.role_id  = ur.role_id
     where u.user_id = $1
     group by u.user_id`,
    [userId],
  )
  if (!result.rows[0]) return null
  const row = result.rows[0]
  return {
    userId:       row.user_id,
    username:     row.username,
    email:        row.email,
    fullName:     row.full_name,
    isActive:     row.is_active,
    passwordHash: row.password_hash,
    roles:        row.roles,
  }
}

export async function saveRefreshToken(
  userId: string, tokenHash: string, expiresAt: Date,
  ipAddress?: string, userAgent?: string,
): Promise<void> {
  await pool.query(
    `insert into refresh_token (user_id, token_hash, expires_at, ip_address, user_agent)
     values ($1, $2, $3, $4::inet, $5)`,
    [userId, tokenHash, expiresAt, ipAddress ?? null, userAgent ?? null],
  )
}

export async function findRefreshToken(tokenHash: string): Promise<{
  userId: string; expiresAt: Date; revokedAt: Date | null
} | null> {
  const result = await pool.query<{
    user_id: string; expires_at: Date; revoked_at: Date | null
  }>(
    `select user_id, expires_at, revoked_at
     from refresh_token where token_hash = $1`,
    [tokenHash],
  )
  if (!result.rows[0]) return null
  const row = result.rows[0]
  return { userId: row.user_id, expiresAt: row.expires_at, revokedAt: row.revoked_at }
}

export async function revokeRefreshToken(tokenHash: string): Promise<void> {
  await pool.query(
    `update refresh_token set revoked_at = now() where token_hash = $1`,
    [tokenHash],
  )
}

export async function revokeAllUserTokens(userId: string): Promise<void> {
  await pool.query(
    `update refresh_token set revoked_at = now()
     where user_id = $1 and revoked_at is null`,
    [userId],
  )
}

export async function updateLastLogin(userId: string): Promise<void> {
  await pool.query(`update "user" set last_login_at = now() where user_id = $1`, [userId])
}
