import { pool } from '../../database/pool.js'
import type { User } from './user.types.js'

interface UserRow {
  user_id: string; username: string; email: string; full_name: string
  is_active: boolean; last_login_at: Date | null
  created_at: Date; updated_at: Date; roles: string[]
}

function mapUser(row: UserRow): User {
  return {
    userId:      row.user_id,
    username:    row.username,
    email:       row.email,
    fullName:    row.full_name,
    isActive:    row.is_active,
    lastLoginAt: row.last_login_at?.toISOString() ?? null,
    roles:       row.roles ?? [],
    createdAt:   row.created_at.toISOString(),
    updatedAt:   row.updated_at.toISOString(),
  }
}

const BASE_QUERY = `
  select u.user_id, u.username, u.email, u.full_name, u.is_active,
         u.last_login_at, u.created_at, u.updated_at,
         coalesce(array_agg(r.name order by r.name) filter (where r.name is not null), '{}') as roles
  from "user" u
  left join user_role ur on ur.user_id = u.user_id
  left join role r       on r.role_id  = ur.role_id`

export async function listUsers(active?: boolean): Promise<User[]> {
  const where = active !== undefined ? `where u.is_active = ${active}` : ''
  const result = await pool.query<UserRow>(
    `${BASE_QUERY} ${where} group by u.user_id order by u.username`,
  )
  return result.rows.map(mapUser)
}

export async function countUsers(active?: boolean): Promise<number> {
  const where = active !== undefined ? `where is_active = ${active}` : ''
  const result = await pool.query<{ count: string }>(
    `select count(*) from "user" ${where}`,
  )
  return parseInt(result.rows[0]!.count, 10)
}

export async function findUserById(userId: string): Promise<User | null> {
  const result = await pool.query<UserRow>(
    `${BASE_QUERY} where u.user_id = $1 group by u.user_id`,
    [userId],
  )
  return result.rows[0] ? mapUser(result.rows[0]) : null
}

export async function insertUser(
  username: string, email: string, passwordHash: string,
  fullName: string, isActive: boolean,
): Promise<User> {
  const result = await pool.query<UserRow>(
    `insert into "user" (username, email, password_hash, full_name, is_active)
     values ($1,$2,$3,$4,$5)
     returning user_id, username, email, full_name, is_active,
               last_login_at, created_at, updated_at, '{}' as roles`,
    [username, email, passwordHash, fullName, isActive],
  )
  return mapUser(result.rows[0]!)
}

export async function updateUser(
  userId: string, fields: Partial<{ email: string; fullName: string; isActive: boolean }>,
): Promise<User | null> {
  const result = await pool.query<UserRow>(
    `update "user"
     set email     = coalesce($2, email),
         full_name = coalesce($3, full_name),
         is_active = coalesce($4, is_active),
         updated_at = now()
     where user_id = $1
     returning user_id, username, email, full_name, is_active,
               last_login_at, created_at, updated_at, '{}' as roles`,
    [userId, fields.email ?? null, fields.fullName ?? null, fields.isActive ?? null],
  )
  if (!result.rows[0]) return null
  return findUserById(userId) // reload with roles
}

export async function updatePasswordHash(userId: string, hash: string): Promise<void> {
  await pool.query(
    `update "user" set password_hash = $2, updated_at = now() where user_id = $1`,
    [userId, hash],
  )
}

export async function getPasswordHash(userId: string): Promise<string | null> {
  const result = await pool.query<{ password_hash: string }>(
    `select password_hash from "user" where user_id = $1`, [userId],
  )
  return result.rows[0]?.password_hash ?? null
}

export async function getRoleIdsByNames(names: string[]): Promise<string[]> {
  const result = await pool.query<{ role_id: string }>(
    `select role_id from role where name = any($1)`, [names],
  )
  return result.rows.map((r) => r.role_id)
}

export async function setUserRoles(userId: string, roleIds: string[]): Promise<void> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query(`delete from user_role where user_id = $1 and site_id is null`, [userId])
    if (roleIds.length > 0) {
      const values = roleIds.map((_, i) => `($1, $${i + 2})`).join(',')
      await client.query(
        `insert into user_role (user_id, role_id) values ${values}
         on conflict (user_id, role_id, site_id) do nothing`,
        [userId, ...roleIds],
      )
    }
    await client.query('commit')
  } catch (err) {
    await client.query('rollback')
    throw err
  } finally {
    client.release()
  }
}

export async function listRoles(): Promise<{ roleId: string; name: string; description: string | null }[]> {
  const result = await pool.query<{ role_id: string; name: string; description: string | null }>(
    `select role_id, name, description from role order by name`,
  )
  return result.rows.map((r) => ({ roleId: r.role_id, name: r.name, description: r.description }))
}
