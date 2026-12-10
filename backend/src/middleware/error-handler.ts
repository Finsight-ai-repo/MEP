import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'
import { HttpError } from '../shared/http-error.js'
import { logger } from '../shared/logger.js'

// Express identifies error handlers by their four-argument signature, so `_next` must stay.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  const correlationId = String(response.locals.correlationId ?? '')

  if (error instanceof ZodError) {
    response.status(400).json({
      type: 'https://facility-ops.local/problems/validation',
      title: 'Request validation failed',
      status: 400,
      code: 'VALIDATION_ERROR',
      correlationId,
      errors: error.flatten().fieldErrors,
    })
    return
  }

  if (error instanceof HttpError) {
    response.status(error.status).json({
      type: `https://facility-ops.local/problems/${error.code.toLowerCase()}`,
      title: error.message,
      status: error.status,
      code: error.code,
      correlationId,
      details: error.details,
    })
    return
  }

  logger.error('Unhandled request error', { error, correlationId })
  response.status(500).json({
    type: 'https://facility-ops.local/problems/internal-error',
    title: 'An unexpected error occurred',
    status: 500,
    code: 'INTERNAL_ERROR',
    correlationId,
  })
}
