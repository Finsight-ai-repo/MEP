import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { apiClient } from './client'
import type {
  ApiResponse, PaginatedResponse, Site, UpsMaster, UpsReading,
  TankMaster, TankReading, PowerMeterMaster, PowerReading,
  WaterConsumption, EquipmentMaster, EquipmentStatus, DailyWork,
  Incident, User, DashboardOverview,
} from '../types/api.types'

// ---- Sites ----
export const useSites = (active?: boolean) =>
  useQuery({
    queryKey: ['sites', active],
    queryFn: () => apiClient.get<ApiResponse<Site[]>>('/sites', { params: active !== undefined ? { active } : {} })
      .then(r => r.data.data),
  })

// ---- UPS ----
export const useUpsMasters = (siteId?: string, activeOnly = true) =>
  useQuery({
    queryKey: ['ups-masters', siteId, activeOnly],
    queryFn: () => apiClient.get<ApiResponse<UpsMaster[]>>('/ups/masters', { params: { siteId, activeOnly } })
      .then(r => r.data.data),
  })

export const useUpsReadings = (siteId?: string, dateFrom?: string, dateTo?: string) =>
  useQuery({
    queryKey: ['ups-readings', siteId, dateFrom, dateTo],
    queryFn: () => apiClient.get<ApiResponse<UpsReading[]>>('/ups/readings', { params: { siteId, dateFrom, dateTo } })
      .then(r => r.data.data),
    enabled: !!(dateFrom && dateTo),
  })

export const useSaveUpsReading = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { readingDate: string; upsId: string; currentLoad: number; remarks?: string }) =>
      apiClient.post<ApiResponse<UpsReading>>('/ups/readings', data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['ups-readings'] }) },
  })
}

// ---- Tanks ----
export const useTankMasters = (siteId?: string, activeOnly = true) =>
  useQuery({
    queryKey: ['tank-masters', siteId, activeOnly],
    queryFn: () => apiClient.get<ApiResponse<TankMaster[]>>('/tanks/masters', { params: { siteId, activeOnly } })
      .then(r => r.data.data),
  })

export const useTankReadings = (siteId?: string, dateFrom?: string, dateTo?: string) =>
  useQuery({
    queryKey: ['tank-readings', siteId, dateFrom, dateTo],
    queryFn: () => apiClient.get<ApiResponse<TankReading[]>>('/tanks/readings', { params: { siteId, dateFrom, dateTo } })
      .then(r => r.data.data),
    enabled: !!(dateFrom && dateTo),
  })

export const useSaveTankReading = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { readingDate: string; tankId: string; currentLevel: number; remarks?: string }) =>
      apiClient.post<ApiResponse<TankReading>>('/tanks/readings', data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tank-readings'] }) },
  })
}

// ---- Power ----
export const usePowerMasters = (siteId?: string, activeOnly = true) =>
  useQuery({
    queryKey: ['power-masters', siteId, activeOnly],
    queryFn: () => apiClient.get<ApiResponse<PowerMeterMaster[]>>('/power/masters', { params: { siteId, activeOnly } })
      .then(r => r.data.data),
  })

export const usePowerReadings = (siteId?: string, dateFrom?: string, dateTo?: string) =>
  useQuery({
    queryKey: ['power-readings', siteId, dateFrom, dateTo],
    queryFn: () => apiClient.get<ApiResponse<PowerReading[]>>('/power/readings', { params: { siteId, dateFrom, dateTo } })
      .then(r => r.data.data),
    enabled: !!(dateFrom && dateTo),
  })

export const usePreviousPowerReadings = (siteId?: string, date?: string) =>
  useQuery({
    queryKey: ['power-prev-readings', siteId, date],
    queryFn: () => apiClient.get<{ data: Record<string, number> }>('/power/previous-readings', { params: { siteId, date } })
      .then(r => r.data.data),
    enabled: !!(siteId && date),
  })

export const useSavePowerReading = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: {
      readingDate: string; meterId: string; openingReading: number
      closingReading: number; multiplier?: number; remarks?: string
    }) => apiClient.post<ApiResponse<PowerReading>>('/power/readings', data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['power-readings'] }) },
  })
}

// ---- Water ----
export const useWaterReadings = (siteId?: string, dateFrom?: string, dateTo?: string) =>
  useQuery({
    queryKey: ['water-readings', siteId, dateFrom, dateTo],
    queryFn: () => apiClient.get<ApiResponse<WaterConsumption[]>>('/water', { params: { siteId, dateFrom, dateTo } })
      .then(r => r.data.data),
    enabled: !!(dateFrom && dateTo),
  })

export const useSaveWaterReading = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<WaterConsumption> & { readingDate: string; siteId: string }) =>
      apiClient.post('/water', data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['water-readings'] }) },
  })
}

// ---- Equipment ----
export const useEquipmentMasters = (siteId?: string, activeOnly = true) =>
  useQuery({
    queryKey: ['equipment-masters', siteId, activeOnly],
    queryFn: () => apiClient.get<ApiResponse<EquipmentMaster[]>>('/equipment/masters', { params: { siteId, activeOnly } })
      .then(r => r.data.data),
  })

export const useEquipmentStatuses = (siteId?: string, dateFrom?: string, dateTo?: string) =>
  useQuery({
    queryKey: ['equipment-statuses', siteId, dateFrom, dateTo],
    queryFn: () => apiClient.get<ApiResponse<EquipmentStatus[]>>('/equipment/status', { params: { siteId, dateFrom, dateTo } })
      .then(r => r.data.data),
    enabled: !!(dateFrom && dateTo),
  })

export const useSaveEquipmentStatus = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { statusDate: string; equipmentId: string; status: string; remarks?: string }) =>
      apiClient.post('/equipment/status', data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['equipment-statuses'] }) },
  })
}

// ---- Works ----
export const useWorks = (params: {
  siteId?: string; dateFrom?: string; dateTo?: string; status?: string; page?: number; limit?: number
}) =>
  useQuery({
    queryKey: ['works', params],
    queryFn: () => apiClient.get<PaginatedResponse<DailyWork>>('/works', { params }).then(r => r.data),
    enabled: !!(params.dateFrom && params.dateTo),
  })

export const useCreateWork = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<DailyWork> & { workDate: string; siteId: string; description: string }) =>
      apiClient.post('/works', data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['works'] }) },
  })
}

export const useUpdateWork = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ workId, ...data }: Partial<DailyWork> & { workId: string }) =>
      apiClient.patch(`/works/${workId}`, data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['works'] }) },
  })
}

// ---- Incidents ----
export const useIncidents = (params: {
  siteId?: string; dateFrom?: string; dateTo?: string
  status?: string; criticality?: string; page?: number; limit?: number
}) =>
  useQuery({
    queryKey: ['incidents', params],
    queryFn: () => apiClient.get<PaginatedResponse<Incident>>('/incidents', { params }).then(r => r.data),
    enabled: !!(params.dateFrom && params.dateTo),
  })

// Breakdown view — OPEN/IN_PROGRESS from any date + today's closed
export const useBreakdowns = (siteId?: string, date?: string) =>
  useQuery({
    queryKey: ['breakdowns', siteId, date],
    queryFn: () => apiClient.get<{ data: Incident[] }>('/incidents/breakdown', { params: { siteId, date } })
      .then(r => r.data.data),
    enabled: !!(siteId && date),
  })

export const useCreateIncident = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Partial<Incident> & { incidentDate: string; siteId: string }) =>
      apiClient.post('/incidents', data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['incidents'] }) },
  })
}

export const useUpdateIncident = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ incident_id, ...data }: Partial<Incident> & { incident_id: string }) =>
      apiClient.patch(`/incidents/${incident_id}`, data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['incidents'] }) },
  })
}

// ---- Dashboard ----
// One request returns every site for the range. The page derives both the
// combined and the per-site views from it, so switching site needs no refetch.
export const useDashboardOverview = (dateFrom?: string, dateTo?: string) =>
  useQuery({
    queryKey: ['dashboard-overview', dateFrom, dateTo],
    queryFn: () => apiClient.get<ApiResponse<DashboardOverview>>('/dashboard/overview', { params: { dateFrom, dateTo } })
      .then(r => r.data.data),
    enabled: !!(dateFrom && dateTo),
    placeholderData: keepPreviousData,
  })

// ---- Users ----
export const useUsers = () =>
  useQuery({
    queryKey: ['users'],
    queryFn: () => apiClient.get<ApiResponse<User[]>>('/users').then(r => r.data.data),
  })

export const useRoles = () =>
  useQuery({
    queryKey: ['roles'],
    queryFn: () => apiClient.get<ApiResponse<{ roleId: string; name: string; description: string | null }[]>>('/users/roles')
      .then(r => r.data.data),
  })

// ---- Consumption Summary ----
export const useConsumptionSummary = (siteId?: string, date?: string) =>
  useQuery({
    queryKey: ['consumption-summary', siteId, date],
    queryFn: () => apiClient.get('/consumption', { params: { siteId, date } }).then(r => r.data.data),
    enabled: !!(siteId && date),
  })

export const useSaveConsumptionSummary = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      apiClient.post('/consumption', data).then(r => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['consumption-summary'] }) },
  })
}

// ---- Reports ----
export const useUnifiedReport = (siteId?: string, dateFrom?: string, dateTo?: string) =>
  useQuery({
    queryKey: ['unified-report', siteId, dateFrom, dateTo],
    queryFn: () => apiClient.get('/reports/unified', { params: { siteId, dateFrom, dateTo } })
      .then(r => r.data),
    enabled: !!(dateFrom && dateTo),
  })
