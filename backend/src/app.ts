import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler } from './middleware/error-handler.js'
import { requestContext } from './middleware/request-context.js'
import { healthRouter } from './modules/health/health.routes.js'
import { configurationSiteRouter, siteRouter } from './modules/sites/site.routes.js'
import { templateRouter } from './modules/templates/template.routes.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { userRouter } from './modules/users/user.routes.js'
import { upsRouter } from './modules/ups/ups.routes.js'
import { tankRouter } from './modules/tanks/tank.routes.js'
import { powerRouter } from './modules/power/power.routes.js'
import { waterRouter } from './modules/water/water.routes.js'
import { equipmentRouter } from './modules/equipment/equipment.routes.js'
import { worksRouter } from './modules/works/works.routes.js'
import { incidentsRouter } from './modules/incidents/incident.routes.js'
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js'
import { auditRouter } from './modules/audit/audit.routes.js'
import { reportsRouter } from './modules/reports/reports.routes.js'
import { consumptionRouter } from './modules/consumption/consumption.routes.js'
import { HttpError } from './shared/http-error.js'

export function createApp(): express.Express {
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    origin: env.FRONTEND_ORIGIN,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'If-Match', 'X-Correlation-Id'],
  }))
  app.use(express.json({ limit: '5mb' }))
  app.use(requestContext)

  app.get('/api/v1', (_request, response) => response.json({ name: 'FOMS API', version: '1.0.0' }))
  app.use('/api/v1/health', healthRouter)
  app.use('/api/v1/auth', authRouter)
  app.use('/api/v1/users', userRouter)
  app.use('/api/v1/sites', siteRouter)
  app.use('/api/v1/sites/:siteId/template', templateRouter)
  app.use('/api/v1/configuration/sites', configurationSiteRouter)
  app.use('/api/v1/ups', upsRouter)
  app.use('/api/v1/tanks', tankRouter)
  app.use('/api/v1/power', powerRouter)
  app.use('/api/v1/water', waterRouter)
  app.use('/api/v1/equipment', equipmentRouter)
  app.use('/api/v1/works', worksRouter)
  app.use('/api/v1/incidents', incidentsRouter)
  app.use('/api/v1/dashboard', dashboardRouter)
  app.use('/api/v1/audit', auditRouter)
  app.use('/api/v1/reports', reportsRouter)
  app.use('/api/v1/consumption', consumptionRouter)

  app.use((_request, _response, next) => next(new HttpError(404, 'ROUTE_NOT_FOUND', 'API route was not found')))
  app.use(errorHandler)
  return app
}
