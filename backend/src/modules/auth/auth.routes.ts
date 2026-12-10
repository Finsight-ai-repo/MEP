import { Router } from 'express'
import { loginSchema, logoutSchema, refreshSchema } from './auth.schemas.js'
import { login, logout, refresh } from './auth.service.js'
import { authenticate } from './auth.middleware.js'

export const authRouter = Router()

authRouter.post('/login', async (req, res) => {
  const input = loginSchema.parse(req.body)
  const ipAddress = req.ip
  const userAgent = req.headers['user-agent']
  const tokens = await login(input, ipAddress, userAgent)
  res.json({ data: tokens })
})

authRouter.post('/refresh', async (req, res) => {
  const { refreshToken } = refreshSchema.parse(req.body)
  const tokens = await refresh(refreshToken)
  res.json({ data: tokens })
})

authRouter.post('/logout', authenticate, async (req, res) => {
  const { refreshToken } = logoutSchema.parse(req.body)
  const user = res.locals.user!
  await logout(refreshToken, user.userId, req.ip)
  res.json({ data: { message: 'Logged out successfully' } })
})

authRouter.get('/me', authenticate, (_req, res) => {
  res.json({ data: res.locals.user })
})
