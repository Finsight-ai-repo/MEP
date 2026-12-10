import { Router } from 'express'
import { z } from 'zod'
import { authenticate, requireAdmin, requireOperatorOrUp } from '../auth/auth.middleware.js'
import { changePassword, createUser, getRoles, getUser, getUsers, updateUser } from './user.service.js'

export const userRouter = Router()

const createUserSchema = z.object({
  username:  z.string().min(3).max(60),
  email:     z.string().email(),
  password:  z.string().min(8).max(100),
  fullName:  z.string().min(1).max(140),
  isActive:  z.boolean().default(true),
  roleNames: z.array(z.string()).default([]),
})

const updateUserSchema = z.object({
  email:     z.string().email().optional(),
  fullName:  z.string().min(1).max(140).optional(),
  isActive:  z.boolean().optional(),
  roleNames: z.array(z.string()).optional(),
})

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword:     z.string().min(8).max(100),
})

const userIdSchema = z.string().uuid()

userRouter.use(authenticate)

userRouter.get('/', requireAdmin, async (req, res) => {
  const active = req.query['active'] === 'true' ? true
              : req.query['active'] === 'false' ? false : undefined
  res.json({ data: await getUsers(active) })
})

userRouter.get('/roles', requireAdmin, async (_req, res) => {
  res.json({ data: await getRoles() })
})

userRouter.get('/:userId', requireOperatorOrUp, async (req, res) => {
  const userId = userIdSchema.parse(req.params['userId'])
  res.json({ data: await getUser(userId) })
})

userRouter.post('/', requireAdmin, async (req, res) => {
  const input = createUserSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  const user = await createUser(input, ctx)
  res.status(201).json({ data: user })
})

userRouter.patch('/:userId', requireAdmin, async (req, res) => {
  const userId = userIdSchema.parse(req.params['userId'])
  const input  = updateUserSchema.parse(req.body)
  const ctx    = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  res.json({ data: await updateUser(userId, input, ctx) })
})

userRouter.patch('/:userId/password', authenticate, async (req, res) => {
  const userId = userIdSchema.parse(req.params['userId'])
  // Users can only change their own password unless admin
  if (userId !== res.locals.user!.userId && !res.locals.user!.roles.includes('ADMIN')) {
    throw new Error('FORBIDDEN')
  }
  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body)
  const ctx = { userId: res.locals.user!.userId, username: res.locals.user!.username, ipAddress: req.ip }
  await changePassword(userId, currentPassword, newPassword, ctx)
  res.json({ data: { message: 'Password changed successfully' } })
})
