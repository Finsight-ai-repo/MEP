export interface ApiResponse<T> {
  data: T
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface ApiError {
  type: string
  title: string
  status: number
  code: string
  correlationId: string
  errors?: Record<string, string[]>
}

// Auth
export interface UserPayload {
  userId: string
  username: string
  email: string
  fullName: string
  roles: string[]
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

// Sites
export interface Site {
  siteId: string
  siteCode: string
  name: string
  timezone: string
  isActive: boolean
}

// UPS
export interface UpsMaster {
  upsId: string
  siteId: string
  siteName: string
  upsName: string
  capacity: number
  unit: string
  isActive: boolean
  displayOrder: number
}

export interface UpsReading {
  readingId: string
  readingDate: string
  upsId: string
  upsName: string
  siteId: string
  capacity: number
  currentLoad: number
  loadPercentage: number
  loadStatus: 'GREEN' | 'AMBER' | 'RED'
  remarks: string | null
}

// Tank
export interface TankMaster {
  tankId: string; siteId: string; siteName: string; tankName: string
  capacity: number; unit: string; isActive: boolean; displayOrder: number
  inputMode: 'PERCENT' | 'VOLUME'
}
export interface TankReading {
  readingId: string; readingDate: string; tankId: string; tankName: string
  siteId: string; capacity: number; currentLevel: number; fillPercentage: number
  tankStatus: 'NORMAL' | 'LOW' | 'CRITICAL'; remarks: string | null
}

// Power
export interface PowerMeterMaster {
  meterId: string; siteId: string; siteName: string; meterName: string
  meterType: string; multiplier: number; unit: string; isActive: boolean
  displayOrder: number; category: string; readingMode: 'INITIAL_FINAL' | 'PREVIOUS_PRESENT' | 'VALUE'
}
export interface PowerReading {
  readingId: string; readingDate: string; meterId: string; meterName: string
  siteId: string; meterType: string; openingReading: number; closingReading: number
  multiplier: number; consumption: number; remarks: string | null
}

// Water
export interface WaterConsumption {
  waterId: string; readingDate: string; siteId: string; siteName: string
  hmwsReceived: number | null; tankerWaterReceived: number | null
  waterConsumption: number | null; coolingTowerConsumption: number | null
  stpWaterGeneration: number | null; roConsumption: number | null
  foodWastage: number | null; remarks: string | null
}

// Equipment
export interface EquipmentMaster {
  equipment_id: string; site_id: string; site_name: string
  equipment_type: string; equipment_name: string; capacity: string | null
  is_active: boolean; display_order: number
}
export interface EquipmentStatus {
  status_id: string; status_date: string; equipment_id: string
  equipment_name: string; equipment_type: string; site_id: string
  status: 'NORMAL' | 'FAULT' | 'BREAKDOWN' | 'MAINTENANCE'; remarks: string | null
}

// Works
export interface DailyWork {
  work_id: string; work_date: string; site_id: string; site_name: string
  category_id: string | null; category_name: string | null
  location_id: string | null; location_name: string | null
  description: string; vendor: string | null
  status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  remarks: string | null; created_by_name: string
}

// Incidents
export interface Incident {
  incident_id: string; incident_no: string; incident_date: string
  site_id: string; site_name: string; location: string | null
  equipment_name: string | null; criticality: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  start_time: string | null; end_time: string | null; duration_minutes: number | null
  root_cause: string | null; impact: string | null; corrective_action: string | null
  status: 'OPEN' | 'IN_PROGRESS' | 'CLOSED'; remarks: string | null
}

// User
export interface User {
  userId: string; username: string; email: string; fullName: string
  isActive: boolean; lastLoginAt: string | null; roles: string[]
}

// Dashboard overview: one response holds every site's data for the range.
// The page builds the combined view and the per-site view from the same rows.
export interface DashboardSite {
  siteId: string; siteCode: string; name: string
  hasGrid: boolean; hasDg: boolean; hasSolar: boolean; hasDiesel: boolean; hasDemand: boolean
}
export interface DashboardDaily {
  date: string; siteId: string
  totalPowerKwh: number; averageLoadKw: number
  sustainKwh: number | null; sustainAverageLoadKw: number | null
  qualcommKwh: number | null; qualcommAverageLoadKw: number | null
  gridKwh: number; dgKwh: number; solarKwh: number; dieselL: number; demandKva: number
  waterKl: number; coolingTowerKl: number; stpKl: number; roKl: number; hmwsKl: number; tankerKl: number
  upsLoadKw: number; upsCapacity: number; upsUnits: number; upsMaxPct: number | null
  hasPower: boolean; hasWater: boolean; hasUps: boolean
}
export interface DashboardUps {
  siteId: string; upsName: string; capacity: number; loadKw: number
  loadPct: number | null; readingDate: string
}
export interface DashboardTank {
  siteId: string; tankName: string; capacity: number; unit: string
  level: number | null; fillPct: number | null; readingDate: string | null
}
export interface DashboardEquipment {
  siteId: string; equipmentType: string; equipmentName: string
  status: 'NORMAL' | 'FAULT' | 'BREAKDOWN' | 'MAINTENANCE' | 'NO_DATA'
  statusDate: string | null
}
export interface DashboardSummary {
  date: string; siteId: string
  transformer1Kwh: number | null; transformer2Kwh: number | null; ebKwh: number | null
  qualcommRmdKva: number | null; recordedMaxDemandKva: number | null
  dgKwh: number | null; dieselL: number | null; hsdStockL: number | null; solarKwh: number | null
}
export interface DashboardOverview {
  range: { dateFrom: string; dateTo: string; expectedDays: number }
  sites: DashboardSite[]
  daily: DashboardDaily[]
  powerBreakdown: { date: string; siteId: string; group: string; averageLoadKw: number }[]
  upsBreakdown: { date: string; siteId: string; group: string; loadKw: number }[]
  ups: DashboardUps[]
  tanks: DashboardTank[]
  equipment: DashboardEquipment[]
  incidents: { siteId: string; status: 'OPEN' | 'IN_PROGRESS' | 'CLOSED'; criticality: string; count: number }[]
  works: { siteId: string; status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'; count: number }[]
  coverage: { siteId: string; module: 'power' | 'ups' | 'water' | 'tanks' | 'equipment'; days: number; lastDate: string | null }[]
  summaries: DashboardSummary[]
}
