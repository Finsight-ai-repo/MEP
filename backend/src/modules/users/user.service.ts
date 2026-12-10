import bcrypt from 'bcrypt'
import { HttpError } from '../../shared/http-error.js'
import { writeAuditLog } from '../../shared/audit.js'
import type { AuditContext } from '../../shared/audit.js'
import * as repo from './user.repository.js'
import type { CreateUserInput, UpdateUserInput, User } from './user.types.js'

const SALT_ROUNDS = 10

export async function getUsers(active?: boolean): Promise<User[]> {
  return repo.listUsers(active)
}

export async function getUser(userId: string): Promise<User> {
  const user = await repo.findUserById(userId)
  if (!user) throw new HttpError(404, 'USER_NOT_FOUND', 'User was not found')
  return user
}

export async function createUser(input: CreateUserInput, ctx: AuditContext): Promise<User> {
  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS)
  let user: User
  try {
    user = await repo.insertUser(input.username, input.email, passwordHash, input.fullName, input.isActive)
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      throw new HttpError(409, 'USER_EXISTS', 'Username or email already exists')
    }
    throw err
  }

  if (input.roleNames.length > 0) {
    const roleIds = await repo.getRoleIdsByNames(input.roleNames)
    await repo.setUserRoles(user.userId, roleIds)
    user = await repo.findUserById(user.userId) as User
  }

  await writeAuditLog(ctx, 'CREATE', 'USERS', 'USER', user.userId, null, { username: user.username, roles: input.roleNames })
  return user
}

export async function updateUser(userId: string, input: UpdateUserInput, ctx: AuditContext): Promise<User> {
  const existing = await getUser(userId)
  const updated = await repo.updateUser(userId, {
    ...(input.email     !== undefined && { email:     input.email }),
    ...(input.fullName  !== undefined && { fullName:  input.fullName }),
    ...(input.isActive  !== undefined && { isActive:  input.isActive }),
  })
  if (!updated) throw new HttpError(404, 'USER_NOT_FOUND', 'User was not found')

  if (input.roleNames !== undefined) {
    const roleIds = await repo.getRoleIdsByNames(input.roleNames)
    await repo.setUserRoles(userId, roleIds)
  }

  const final = await repo.findUserById(userId) as User
  await writeAuditLog(ctx, 'UPDATE', 'USERS', 'USER', userId, existing, final)
  return final
}

export async function changePassword(
  userId: string, currentPassword: string, newPassword: string, ctx: AuditContext,
): Promise<void> {
  const hash = await repo.getPasswordHash(userId)
  if (!hash) throw new HttpError(404, 'USER_NOT_FOUND', 'User was not found')

  const valid = await bcrypt.compare(currentPassword, hash)
  if (!valid) throw new HttpError(400, 'WRONG_PASSWORD', 'Current password is incorrect')

  const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS)
  await repo.updatePasswordHash(userId, newHash)
  await writeAuditLog(ctx, 'UPDATE', 'USERS', 'USER', userId, null, { action: 'PASSWORD_CHANGED' })
}

export async function getRoles() {
  return repo.listRoles()
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === '23505'
}
