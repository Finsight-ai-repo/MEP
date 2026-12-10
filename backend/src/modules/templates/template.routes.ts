import { Router } from 'express'
import { z } from 'zod'
import { HttpError } from '../../shared/http-error.js'
import { siteIdSchema } from '../sites/site.schemas.js'
import { findEffectiveTemplate } from './template.repository.js'

export const templateRouter = Router({ mergeParams: true })
const routeParamsSchema = z.object({ siteId: siteIdSchema })
const querySchema = z.object({ reportDate: z.iso.date() })

templateRouter.get('/', async (request, response) => {
  const { siteId } = routeParamsSchema.parse(request.params)
  const { reportDate } = querySchema.parse(request.query)
  const template = await findEffectiveTemplate(siteId, reportDate)
  if (!template) throw new HttpError(404, 'TEMPLATE_NOT_FOUND', 'No published site template is effective for the report date')
  response.json({ data: template })
})
