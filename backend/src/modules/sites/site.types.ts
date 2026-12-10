export interface Site {
  siteId: string
  siteCode: string
  name: string
  timezone: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateSiteInput {
  siteCode: string
  name: string
  timezone: string
  isActive: boolean
}

export interface UpdateSiteInput {
  name?: string | undefined
  timezone?: string | undefined
  isActive?: boolean | undefined
}
