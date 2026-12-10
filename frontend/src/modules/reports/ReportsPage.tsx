import { useState } from 'react'
import {
  Box, Button, Card, CardContent, CardHeader, Divider, Stack,
  Tab, Tabs, Typography, Grid,
} from '@mui/material'
import DownloadIcon from '@mui/icons-material/Download'
import PrintIcon from '@mui/icons-material/Print'
import { PageHeader } from '../../shared/components/PageHeader'
import { LoadingState } from '../../shared/components/LoadingState'
import { useUnifiedReport } from '../../shared/api/hooks'
import { useFilterStore } from '../../shared/stores/filter.store'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-material.css'
import dayjs from 'dayjs'
import { apiClient } from '../../shared/api/client'

type TabValue = 'ups' | 'power' | 'water' | 'tanks' | 'equipment' | 'works' | 'incidents'

export function ReportsPage() {
  const [tab, setTab] = useState<TabValue>('power')
  const { siteId, dateFrom, dateTo } = useFilterStore()
  const { data: report, isLoading } = useUnifiedReport(siteId, dateFrom, dateTo)

  const logExport = async (format: 'EXCEL' | 'PDF' | 'CSV') => {
    await apiClient.post('/reports/export-log', {
      reportType: `UNIFIED_${tab.toUpperCase()}`,
      format,
      filters: { siteId, dateFrom, dateTo, tab },
    })
  }

  // ---- Column Definitions per tab ----
  const upsCols: ColDef[] = [
    { field: 'site_code',    headerName: 'Site',      width: 110 },
    { field: 'ups_name',     headerName: 'UPS Name',  flex: 1 },
    { field: 'avg_load_pct', headerName: 'Avg Load %', width: 130, valueFormatter: p => `${parseFloat(p.value).toFixed(1)}%` },
    { field: 'max_load_pct', headerName: 'Max Load %', width: 130, valueFormatter: p => `${parseFloat(p.value).toFixed(1)}%` },
    { field: 'reading_count',headerName: 'Readings',  width: 110 },
  ]
  const powerCols: ColDef[] = [
    { field: 'site_code',         headerName: 'Site',        width: 110 },
    { field: 'meter_name',        headerName: 'Meter',       flex: 1 },
    { field: 'meter_type',        headerName: 'Type',        width: 110 },
    { field: 'total_consumption', headerName: 'Consumption', width: 150, valueFormatter: p => `${parseFloat(p.value).toFixed(1)} kWh` },
    { field: 'reading_count',     headerName: 'Readings',    width: 110 },
  ]
  const waterCols: ColDef[] = [
    { field: 'site_code',       headerName: 'Site',         width: 110 },
    { field: 'total_water',     headerName: 'Total Water',  width: 140, valueFormatter: p => `${parseFloat(p.value ?? 0).toFixed(1)} kL` },
    { field: 'cooling_tower',   headerName: 'Cooling Tower',width: 140, valueFormatter: p => `${parseFloat(p.value ?? 0).toFixed(1)} kL` },
    { field: 'stp',             headerName: 'STP',          width: 110, valueFormatter: p => `${parseFloat(p.value ?? 0).toFixed(1)} kL` },
    { field: 'ro',              headerName: 'RO',           width: 110, valueFormatter: p => `${parseFloat(p.value ?? 0).toFixed(1)} kL` },
  ]
  const tankCols: ColDef[] = [
    { field: 'site_code',    headerName: 'Site',      width: 110 },
    { field: 'tank_name',    headerName: 'Tank',      flex: 1 },
    { field: 'capacity',     headerName: 'Capacity',  width: 110, valueFormatter: p => `${p.value} ${(report?.data as { tankSummary: { unit: string }[] })?.tankSummary?.[0]?.unit ?? 'kL'}` },
    { field: 'current_level',headerName: 'Level',     width: 110 },
    { field: 'fill_pct',     headerName: 'Fill %',    width: 110, valueFormatter: p => `${parseFloat(p.value ?? 0).toFixed(1)}%` },
    { field: 'reading_date', headerName: 'As of Date',width: 120 },
  ]
  const equipCols: ColDef[] = [
    { field: 'site_code',       headerName: 'Site',      width: 110 },
    { field: 'equipment_type',  headerName: 'Type',      width: 120 },
    { field: 'equipment_name',  headerName: 'Equipment', flex: 1 },
    { field: 'latest_status',   headerName: 'Status',    width: 120 },
    { field: 'status_date',     headerName: 'As of',     width: 110 },
    { field: 'remarks',         headerName: 'Remarks',   flex: 1 },
  ]
  const worksCols: ColDef[] = [
    { field: 'site_code', headerName: 'Site',   width: 110 },
    { field: 'status',    headerName: 'Status', width: 130 },
    { field: 'count',     headerName: 'Count',  width: 100 },
  ]
  const incidentCols: ColDef[] = [
    { field: 'site_code',   headerName: 'Site',        width: 110 },
    { field: 'criticality', headerName: 'Criticality', width: 120 },
    { field: 'status',      headerName: 'Status',      width: 120 },
    { field: 'count',       headerName: 'Count',       width: 100 },
  ]

  const tabData: Record<TabValue, { cols: ColDef[]; data: unknown[] }> = {
    ups:       { cols: upsCols,      data: report?.data?.upsSummary      ?? [] },
    power:     { cols: powerCols,    data: report?.data?.powerSummary    ?? [] },
    water:     { cols: waterCols,    data: report?.data?.waterSummary    ?? [] },
    tanks:     { cols: tankCols,     data: report?.data?.tankSummary     ?? [] },
    equipment: { cols: equipCols,    data: report?.data?.equipmentSummary?? [] },
    works:     { cols: worksCols,    data: report?.data?.worksSummary    ?? [] },
    incidents: { cols: incidentCols, data: report?.data?.incidentSummary ?? [] },
  }

  const current = tabData[tab]

  return (
    <Box>
      <PageHeader
        title="Unified Operations Report"
        subtitle={`${dayjs(dateFrom).format('DD MMM YYYY')} — ${dayjs(dateTo).format('DD MMM YYYY')} ${siteId ? '' : '— All Sites'}`}
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Reports' }]}
        actions={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<PrintIcon />} onClick={() => window.print()}>Print</Button>
            <Button variant="contained" startIcon={<DownloadIcon />}
              onClick={async () => { await logExport('EXCEL'); alert('Export logged. Implement XLSX generation.') }}>
              Export Excel
            </Button>
          </Stack>
        }
      />

      {/* Executive KPI Summary */}
      {isLoading ? <LoadingState /> : (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          {[
            { label: 'UPS Units Monitored',   value: (report?.data?.upsSummary ?? []).length },
            { label: 'Power Meters Tracked',  value: (report?.data?.powerSummary ?? []).length },
            { label: 'Sites Reporting Water', value: (report?.data?.waterSummary ?? []).length },
            { label: 'Tanks Monitored',       value: (report?.data?.tankSummary ?? []).length },
            { label: 'Equipment Tracked',     value: (report?.data?.equipmentSummary ?? []).length },
            { label: 'Work Orders',           value: (report?.data?.worksSummary as { count: string }[] ?? []).reduce((a, b) => a + parseInt(b.count), 0) },
            { label: 'Incidents Logged',      value: (report?.data?.incidentSummary as { count: string }[] ?? []).reduce((a, b) => a + parseInt(b.count), 0) },
          ].map(kpi => (
            <Grid key={kpi.label} size={{ xs: 6, sm: 4, md: 3, lg: 12/7 }}>
              <Card>
                <CardContent sx={{ py: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">{kpi.label}</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800 }}>{kpi.value}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Tabbed Report Sections */}
      <Card>
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
            <Tab label="UPS Summary"       value="ups"       />
            <Tab label="Power Summary"     value="power"     />
            <Tab label="Water Summary"     value="water"     />
            <Tab label="Tank Summary"      value="tanks"     />
            <Tab label="Equipment Summary" value="equipment" />
            <Tab label="Works Summary"     value="works"     />
            <Tab label="Incident Summary"  value="incidents" />
          </Tabs>
        </Box>
        <CardHeader
          title={`${tab.charAt(0).toUpperCase() + tab.slice(1)} — ${current.data.length} records`}
          slotProps={{ title: { variant: 'body2', color: 'text.secondary' } }}
        />
        <Divider />
        <Box className="ag-theme-material" sx={{ height: 420, '& .ag-root-wrapper': { border: 'none' } }}>
          {isLoading ? <LoadingState /> : (
            <AgGridReact
              rowData={current.data as Record<string, unknown>[]}
              columnDefs={current.cols}
              defaultColDef={{ resizable: true, sortable: true, filter: true }}
              pagination paginationPageSize={20}
              domLayout="normal"
              enableCellTextSelection
            />
          )}
        </Box>
      </Card>
    </Box>
  )
}
