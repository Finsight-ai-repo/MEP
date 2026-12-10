export interface UpsMaster {
  upsId: string
  siteId: string
  siteName?: string
  upsName: string
  capacity: number
  unit: string
  isActive: boolean
  displayOrder: number
  createdAt: string
  updatedAt: string
}

export interface UpsReading {
  readingId: string
  readingDate: string
  upsId: string
  upsName?: string
  siteId?: string
  capacity?: number
  currentLoad: number
  loadPercentage: number
  loadStatus: 'GREEN' | 'AMBER' | 'RED'
  remarks: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface CreateUpsMasterInput {
  siteId: string
  upsName: string
  capacity: number
  unit?: string
  displayOrder?: number
}

export interface UpdateUpsMasterInput {
  upsName?: string | undefined
  capacity?: number | undefined
  unit?: string | undefined
  isActive?: boolean | undefined
  displayOrder?: number | undefined
}

export interface CreateUpsReadingInput {
  readingDate: string
  upsId: string
  currentLoad: number
  remarks?: string | undefined
}
