import { HttpError } from '../../shared/http-error.js'
import * as repository from './site.repository.js'
import type { CreateSiteInput, Site, UpdateSiteInput } from './site.types.js'

export const getSites = repository.listSites

export async function getSite(siteId: string): Promise<Site> {
  const site = await repository.findSite(siteId)
  if (!site) throw new HttpError(404, 'SITE_NOT_FOUND', 'Site was not found')
  return site
}

export async function createSite(input: CreateSiteInput): Promise<Site> {
  try {
    return await repository.insertSite(input)
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      throw new HttpError(409, 'SITE_CODE_EXISTS', `Site code ${input.siteCode} already exists`)
    }
    throw error
  }
}

export async function changeSite(siteId: string, input: UpdateSiteInput): Promise<Site> {
  const site = await repository.updateSite(siteId, input)
  if (!site) throw new HttpError(404, 'SITE_NOT_FOUND', 'Site was not found')
  return site
}

function isUniqueViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505'
}
