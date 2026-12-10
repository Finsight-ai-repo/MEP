import { Router } from 'express'
import { createSiteSchema, listSiteQuerySchema, siteIdSchema, updateSiteSchema } from './site.schemas.js'
import { changeSite, createSite, getSite, getSites } from './site.service.js'

export const siteRouter = Router()
export const configurationSiteRouter = Router()

siteRouter.get('/', async (request, response) => {
  const query = listSiteQuerySchema.parse(request.query)
  const active = query.active === undefined ? undefined : query.active === 'true'
  response.json({ data: await getSites(active) })
})

siteRouter.get('/:siteId', async (request, response) => {
  const siteId = siteIdSchema.parse(request.params.siteId)
  response.json({ data: await getSite(siteId) })
})

configurationSiteRouter.get('/', async (_request, response) => {
  response.json({ data: await getSites() })
})

configurationSiteRouter.post('/', async (request, response) => {
  const input = createSiteSchema.parse(request.body)
  response.status(201).json({ data: await createSite(input) })
})

configurationSiteRouter.patch('/:siteId', async (request, response) => {
  const siteId = siteIdSchema.parse(request.params.siteId)
  const input = updateSiteSchema.parse(request.body)
  response.json({ data: await changeSite(siteId, input) })
})
