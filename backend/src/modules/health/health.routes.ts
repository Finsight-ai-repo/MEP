import { Router } from 'express'
import { checkDatabase } from '../../database/pool.js'

export const healthRouter = Router()

healthRouter.get('/live', (_request, response) => {
  response.json({ status: 'healthy', service: 'facility-ops-api', timestamp: new Date().toISOString() })
})

healthRouter.get('/ready', async (_request, response) => {
  await checkDatabase()
  response.json({ status: 'ready', database: 'connected', timestamp: new Date().toISOString() })
})
