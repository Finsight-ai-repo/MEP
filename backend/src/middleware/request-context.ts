import { randomUUID } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { logger } from '../shared/logger.js'

export function requestContext(request: Request, response: Response, next: NextFunction): void {
  const correlationId = request.header('x-correlation-id') ?? randomUUID()
  response.setHeader('x-correlation-id', correlationId)
  response.locals.correlationId = correlationId
  const startedAt = performance.now()

  response.on('finish', () => {
    logger.info('HTTP request completed', {
      correlationId,
      method: request.method,
      path: request.originalUrl,
      status: response.statusCode,
      durationMs: Math.round(performance.now() - startedAt),
    })
  })
  next()
}
