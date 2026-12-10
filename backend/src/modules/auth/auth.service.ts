import crypto from 'node:crypto'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { env } from '../../config/env.js'
import { HttpError } from '../../shared/http-error.js'
import { writeAuditLog } from '../../shared/audit.js'
import * as repo from './auth.repository.js'
import type { LoginInput, TokenPair, UserPayload } from './auth.types.js'

const ACCESS_TTL  = 15 * 60          // 15 minutes
const REFRESH_TTL = 7 * 24 * 3600    // 7 days

export async function login(
  input: LoginInput,
  ipAddress?: string,
  userAgent?: string,
): Promise<TokenPair> {
  const user = await repo.findUserByUsername(input.username)
  if (!user || !user.isActive) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Username or password is incorrect')
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash)
  if (!valid) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Username or password is incorrect')
  }

  await repo.updateLastLogin(user.userId)
  await writeAuditLog(
    { userId: user.userId, username: user.username, ipAddress, userAgent },
    'LOGIN', 'AUTH', 'USER', user.userId,
  )

  return issueTokens(user.userId, user.username, user.email, user.fullName, user.roles, ipAddress, userAgent)
}

export async function refresh(refreshToken: string): Promise<TokenPair> {
  const tokenHash = hashToken(refreshToken)
  const stored = await repo.findRefreshToken(tokenHash)
  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw new HttpError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired')
  }

  const user = await repo.findUserById(stored.userId)
  if (!user || !user.isActive) {
    throw new HttpError(401, 'USER_INACTIVE', 'User account is inactive')
  }

  await repo.revokeRefreshToken(tokenHash)
  return issueTokens(user.userId, user.username, user.email, user.fullName, user.roles)
}

export async function logout(refreshToken: string, userId: string, ipAddress?: string): Promise<void> {
  const tokenHash = hashToken(refreshToken)
  await repo.revokeRefreshToken(tokenHash)
  await writeAuditLog({ userId, ipAddress }, 'LOGOUT', 'AUTH', 'USER', userId)
}

export function verifyAccessToken(token: string): UserPayload {
  try {
    return jwt.verify(token, env.JWT_SECRET) as UserPayload
  } catch {
    throw new HttpError(401, 'INVALID_TOKEN', 'Access token is invalid or expired')
  }
}

async function issueTokens(
  userId: string, username: string, email: string,
  fullName: string, roles: string[],
  ipAddress?: string, userAgent?: string,
): Promise<TokenPair> {
  const payload: UserPayload = { userId, username, email, fullName, roles }

  const accessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: ACCESS_TTL })

  const refreshToken = crypto.randomBytes(48).toString('hex')
  const refreshHash  = hashToken(refreshToken)
  const expiresAt    = new Date(Date.now() + REFRESH_TTL * 1000)

  await repo.saveRefreshToken(userId, refreshHash, expiresAt, ipAddress, userAgent)

  return { accessToken, refreshToken, expiresIn: ACCESS_TTL }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}
