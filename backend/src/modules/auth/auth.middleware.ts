import type { NextFunction, Request, Response } from 'express'
import type { UserPayload } from './auth.types.js'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Locals {
      user?: UserPayload
      correlationId?: string
    }
  }
}

/**
 * Auth is disabled for now — every request runs as the system guest with
 * full ADMIN access.  Re-enable by swapping in the JWT implementation.
 */
const GUEST_USER: UserPayload = {
  userId:   '9e4f3d8b-c230-46d0-b563-eba958a9e46f', // admin user in DB
  username: 'guest',
  email:    'guest@hydrb.local',
  fullName: 'Guest User',
  roles:    ['ADMIN'],
}

export function authenticate(_req: Request, res: Response, next: NextFunction): void {
  res.locals.user = GUEST_USER
  next()
}

export function requireRoles(..._roles: string[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    // Auth disabled — always allow
    if (!res.locals.user) res.locals.user = GUEST_USER
    next()
  }
}

/** Shorthand guards — all pass-through while auth is disabled */
export const requireAdmin        = requireRoles('ADMIN')
export const requireManagerOrUp  = requireRoles('ADMIN', 'SITE_MANAGER')
export const requireOperatorOrUp = requireRoles('ADMIN', 'SITE_MANAGER', 'SITE_OPERATOR')
