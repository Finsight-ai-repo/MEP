import pg from 'pg'
import { env } from '../config/env.js'
import { logger } from '../shared/logger.js'

const { Pool } = pg

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DATABASE_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  application_name: 'facility-ops-api',
})

pool.on('error', (error) => {
  logger.error('Unexpected PostgreSQL pool error', { error })
})

export async function checkDatabase(): Promise<void> {
  await pool.query('select 1', [])
}

export async function closeDatabase(): Promise<void> {
  await pool.end()
}
