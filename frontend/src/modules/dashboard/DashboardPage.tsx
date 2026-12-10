import { Alert, Box, Grid, Stack, Typography } from '@mui/material'
import BoltIcon from '@mui/icons-material/Bolt'
import WaterDropIcon from '@mui/icons-material/WaterDrop'
import SolarPowerIcon from '@mui/icons-material/SolarPower'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import BuildIcon from '@mui/icons-material/Build'
import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull'
import DomainOutlinedIcon from '@mui/icons-material/DomainOutlined'
import dayjs from 'dayjs'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { KpiCard } from '../../shared/components/KpiCard'
import { LoadingState } from '../../shared/components/LoadingState'
import { PageHeader } from '../../shared/components/PageHeader'
import { useDashboardOverview } from '../../shared/api/hooks'
import { useFilterStore } from '../../shared/stores/filter.store'
import {
  analyticalFindings, buildAlerts, buildingDetail, commonDateSnapshot, computeKpis,
  consumptionMatrix, coverageAssessment, energyTrend, feederLoads, fmtNum, hsdStock,
  presentLoadSlices, scopeFor, upsLoadSlices, waterTrend,
} from './dashboardMetrics'
import {
  AttentionList, AvailabilityChips, BuildingSystemLoad, BuildingUpsGroups, CommonDateSnapshot,
  ConsumptionMatrix, CoveragePanel, EnergyChart, EquipmentStatusStrip, FeederLoadChart,
  FindingsPanel, HsdStockChart, InsufficientHistory, LoadDistribution, TankCapacityChart,
  TankSnapshot, UpsSnapshot, WaterChart,
} from './DashboardVisuals'

export function DashboardPage() {
  const { siteId, dateFrom, dateTo, setSiteId } = useFilterStore()
  const { data, isLoading, isFetching, error } = useDashboardOverview(dateFrom, dateTo)

  if (isLoading && !data) return <LoadingState message="Building operational dashboard..." />
  if (error && !data) {
    return <Alert severity="error">Dashboard data could not be loaded. Check the API and database connection.</Alert>
  }
  if (!data) return <Alert severity="info">No dashboard data is available for this range.</Alert>

  const selected = siteId ? data.sites.find(s => s.siteId === siteId) : undefined
  const scope = scopeFor(data, selected?.siteId)
  const combined = !selected
  const kpis = computeKpis(data, scope)
  const findings = analyticalFindings(data, scope)
  const coverage = coverageAssessment(data, scope)
  const snapshot = commonDateSnapshot(data, scope)
  const presentLoads = presentLoadSlices(data, scope)
  const upsLoads = upsLoadSlices(data, scope)
  const matrix = consumptionMatrix(data, scope)
  const hsd = hsdStock(data, scope)
  const feeders = feederLoads(data, scope)
  const building = buildingDetail(data, scope)
  const energy = energyTrend(data, scope, combined ? 'site' : 'source')
  const water = waterTrend(data, scope)
  const energySeries = combined
    ? data.sites.map(s => s.siteCode)
    : ['Total power', 'Sustain', 'Qualcomm'].filter(name => energy.some(p => p[name] != null))
  const alerts = buildAlerts(data, scope)
  const hasDiesel = data.sites.filter(s => scope.siteIds.has(s.siteId)).some(s => s.hasDiesel)
  const hasDemand = data.sites.filter(s => scope.siteIds.has(s.siteId)).some(s => s.hasDemand)

  const scopeName = selected?.siteCode ?? 'All Sites'
  const dates = `${dayjs(dateFrom).format('DD MMM YYYY')} — ${dayjs(dateTo).format('DD MMM YYYY')}`

  return (
    <Box>
      <PageHeader
        title={combined ? 'Portfolio Operations Dashboard' : `${scopeName} Operations Dashboard`}
        subtitle={`${dates} · ${combined ? `${data.sites.length} active sites combined` : 'site view'}`}
        breadcrumbs={[{ label: 'Dashboard' }]}
      />

      <Box sx={{
        display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, gap: 1.5,
        p: 1.25, mb: 2, border: 1, borderColor: 'divider', borderRadius: 3,
        bgcolor: 'background.paper', boxShadow: '0 8px 22px rgba(31,65,105,.06)',
      }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 0.5, minWidth: 145 }}>
          <Box sx={{ width: 34, height: 34, borderRadius: 2, bgcolor: 'primary.main', color: '#fff', display: 'grid', placeItems: 'center' }}>
            <DomainOutlinedIcon sx={{ fontSize: 19 }} />
          </Box>
          <Box>
            <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, lineHeight: 1.1 }}>Building view</Typography>
            <Typography variant="caption" color="text.secondary">Select scope</Typography>
          </Box>
        </Stack>
        <SegmentedControl
          label="Building scope"
          value={siteId ?? 'all'}
          onChange={v => setSiteId(v === 'all' ? undefined : v)}
          options={[
            { value: 'all', label: 'All Sites' },
            ...data.sites.map(s => ({ value: s.siteId, label: s.siteCode })),
          ]}
        />
      </Box>

      <Stack direction={{ xs: 'column', md: 'row' }} sx={{ justifyContent: 'space-between', gap: 1, mb: 2 }}>
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>{scopeName}</Typography>
          <Typography variant="caption" color="text.secondary">
            Total power: all configured power consumption for HYDRB.B/D; HYDRB.E uses LS + US TSSPDCL-KWH. Average load = daily kWh ÷ 24.
          </Typography>
        </Box>
        <AvailabilityChips data={data} scope={scope} />
      </Stack>

      {isFetching && <Alert severity="info" sx={{ mb: 2 }}>Updating dashboard while keeping the previous view visible...</Alert>}

      {combined ? (
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, lg: 6 }}>
            <LoadDistribution title="Total average load" subtitle="Daily total power consumption ÷ 24 hours" rows={presentLoads} />
          </Grid>
          <Grid size={{ xs: 12, lg: 6 }}>
            <LoadDistribution title="UPS load" subtitle="Sum of UPS current load by site" rows={upsLoads} />
          </Grid>
        </Grid>
      ) : (
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, lg: 6 }}><BuildingSystemLoad detail={building} /></Grid>
          <Grid size={{ xs: 12, lg: 6 }}><BuildingUpsGroups detail={building} /></Grid>
        </Grid>
      )}

      <Box sx={{ mb: 2 }}><TankCapacityChart data={data} scope={scope} /></Box>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, lg: 7 }}><ConsumptionMatrix rows={matrix} sites={data.sites.filter(s => scope.siteIds.has(s.siteId)).map(s => s.siteCode)} /></Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12 }}><HsdStockChart rows={hsd} /></Grid>
            {(combined || selected?.siteCode === 'HYDRB.E') && <Grid size={{ xs: 12 }}><FeederLoadChart rows={feeders} /></Grid>}
          </Grid>
        </Grid>
      </Grid>

      <Box sx={{ mb: 2 }}><CommonDateSnapshot rows={snapshot} /></Box>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, lg: 8 }}><FindingsPanel findings={findings} /></Grid>
        <Grid size={{ xs: 12, lg: 4 }}><CoveragePanel rows={coverage} /></Grid>
      </Grid>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <KpiCard title="Energy" value={fmtNum(kpis.energyKwh, 1)} unit="kWh" icon={<BoltIcon />} color="primary"
            subtitle={`${kpis.energyDays} day${kpis.energyDays === 1 ? '' : 's'} with entries`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <KpiCard title="Average daily energy" value={fmtNum(kpis.avgDailyEnergyKwh, 1)} unit="kWh/day" icon={<BoltIcon />} color="info"
            subtitle="Average of entered days" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <KpiCard title="Water" value={fmtNum(kpis.waterKl, 1)} unit="kL" icon={<WaterDropIcon />} color="info"
            subtitle={`${kpis.waterDays} day${kpis.waterDays === 1 ? '' : 's'} with entries`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <KpiCard title="UPS average load" value={fmtNum(kpis.upsAvgPct, 1)} unit="%" icon={<BatteryChargingFullIcon />} color="warning"
            subtitle={`Peak unit ${fmtNum(kpis.upsPeakPct, 1)}%`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <KpiCard title="Open incidents" value={kpis.openIncidents} icon={<WarningAmberIcon />} color={kpis.openIncidents ? 'error' : 'success'}
            subtitle={`${kpis.criticalOpen} critical`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
          <KpiCard title="Works completed" value={kpis.worksCompleted} icon={<BuildIcon />} color="success"
            subtitle={`${kpis.worksCompleted} of ${kpis.worksTotal}`} />
        </Grid>
      </Grid>

      {(kpis.solarKwh > 0 || hasDiesel || hasDemand) && (
        <Grid container spacing={2} sx={{ mb: 2 }}>
          {kpis.solarKwh > 0 && <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Solar generation" value={fmtNum(kpis.solarKwh, 1)} unit="kWh" icon={<SolarPowerIcon />} color="success" /></Grid>}
          {hasDiesel && <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Diesel consumption" value={fmtNum(kpis.dieselL, 1)} unit="L" color="warning" /></Grid>}
          {hasDemand && <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Peak demand" value={fmtNum(kpis.peakDemandKva, 1)} unit="kVA" color="error" subtitle="Peak day in selected range" /></Grid>}
        </Grid>
      )}

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, lg: 8 }}>
          {kpis.energyDays >= 7
            ? <EnergyChart data={energy} series={energySeries} title={combined ? 'Energy trend by site' : 'Energy trend by source'} />
            : <InsufficientHistory observedDays={kpis.energyDays} />}
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}><AttentionList alerts={alerts} /></Grid>
      </Grid>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, lg: 6 }}>
          {kpis.waterDays >= 7 ? <WaterChart data={water} /> : <InsufficientHistory observedDays={kpis.waterDays} />}
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}><EquipmentStatusStrip data={data} scope={scope} /></Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 6 }}><UpsSnapshot data={data} scope={scope} /></Grid>
        <Grid size={{ xs: 12, lg: 6 }}><TankSnapshot data={data} scope={scope} /></Grid>
      </Grid>
    </Box>
  )
}

