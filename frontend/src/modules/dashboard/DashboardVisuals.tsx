import {
  Alert, Box, Card, CardContent, CardHeader, Chip, Divider, Grid, LinearProgress,
  Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography, useTheme,
} from '@mui/material'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import dayjs from 'dayjs'
import type { DashboardOverview } from '../../shared/types/api.types'
import type {
  Alert as OpsAlert, BuildingDetail, ConsumptionMatrixRow, CoverageAssessment, DailyLoadSlice,
  FeederLoad, Finding, HsdStock, Scope, SiteRow, SnapshotRow, TrendPoint,
} from './dashboardMetrics'
import {
  CRIT_TANK_PCT, LOW_TANK_PCT, UPS_CRIT_PCT, UPS_WARN_PCT,
  equipmentByType, fmtNum, tanksInScope, upsInScope,
} from './dashboardMetrics'

const COLORS = ['#29b6a6', '#79a7ff', '#ff9f40', '#ab47bc', '#ef5350', '#66bb6a']
const axis = (dark: boolean) => ({ fontSize: 10, fill: dark ? '#ffffffb3' : '#00000099' })
const dateTick = (d: string) => dayjs(d).format('DD MMM')

export function EnergyChart({ data, series, title }: { data: TrendPoint[]; series: string[]; title: string }) {
  const dark = useTheme().palette.mode === 'dark'
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title={title} subheader="Missing entry days are shown as gaps, not zero"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        <ResponsiveContainer width="100%" height={285}>
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff15' : '#00000010'} />
            <XAxis dataKey="date" tick={axis(dark)} tickFormatter={dateTick} />
            <YAxis tick={axis(dark)} tickFormatter={v => fmtNum(Number(v))} />
            <Tooltip labelFormatter={dateTick} formatter={(v: number | null) => [v == null ? 'No entry' : `${fmtNum(v, 1)} kWh`]} />
            <Legend />
            {series.map((name, i) => (
              <Area key={name} type="monotone" dataKey={name} connectNulls={false}
                stroke={COLORS[i % COLORS.length]} fill={`${COLORS[i % COLORS.length]}20`} strokeWidth={2} />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

export function WaterChart({ data }: { data: TrendPoint[] }) {
  const dark = useTheme().palette.mode === 'dark'
  const series = ['Water', 'Cooling tower', 'STP', 'RO']
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Water trend" subheader="Consumption and treatment flows (kL)"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        <ResponsiveContainer width="100%" height={285}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff15' : '#00000010'} />
            <XAxis dataKey="date" tick={axis(dark)} tickFormatter={dateTick} />
            <YAxis tick={axis(dark)} />
            <Tooltip labelFormatter={dateTick} formatter={(v: number | null) => [v == null ? 'No entry' : `${fmtNum(v, 1)} kL`]} />
            <Legend />
            {series.map((name, i) => (
              <Line key={name} type="monotone" dataKey={name} connectNulls={false}
                stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

export function SiteComparison({ rows }: { rows: SiteRow[] }) {
  return (
    <Card>
      <CardHeader title="Site comparison" subheader="Comparable site-level totals; sub-feeders are excluded from energy"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead><TableRow>
            <TableCell>Site</TableCell><TableCell align="right">Energy</TableCell><TableCell align="right">Avg/day</TableCell>
            <TableCell align="right">Water</TableCell><TableCell align="right">UPS avg</TableCell>
            <TableCell align="right">Open incidents</TableCell><TableCell align="right">Issues</TableCell>
            <TableCell sx={{ minWidth: 130 }}>Power coverage</TableCell><TableCell>Latest entry</TableCell>
          </TableRow></TableHead>
          <TableBody>{rows.map(r => (
            <TableRow key={r.site.siteId} hover>
              <TableCell><Typography variant="body2" sx={{ fontWeight: 700 }}>{r.site.siteCode}</Typography></TableCell>
              <TableCell align="right">{fmtNum(r.energyKwh, 1)} kWh</TableCell>
              <TableCell align="right">{fmtNum(r.avgDailyEnergyKwh, 1)} kWh</TableCell>
              <TableCell align="right">{fmtNum(r.waterKl, 1)} kL</TableCell>
              <TableCell align="right">{fmtNum(r.upsAvgPct, 1)}%</TableCell>
              <TableCell align="right">{r.openIncidents}</TableCell>
              <TableCell align="right">{r.equipmentIssues + r.lowTanks}</TableCell>
              <TableCell>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <LinearProgress variant="determinate" value={r.coveragePct} color={r.coveragePct < 70 ? 'warning' : 'success'} sx={{ width: 70, height: 6, borderRadius: '4px' }} />
                  <Typography variant="caption">{r.coveragePct.toFixed(0)}%</Typography>
                </Stack>
              </TableCell>
              <TableCell>{r.lastEntry ? dayjs(r.lastEntry).format('DD MMM YYYY') : 'No data'}</TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
      </Box>
    </Card>
  )
}

export function AttentionList({ alerts }: { alerts: OpsAlert[] }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title={`Attention required (${alerts.length})`} slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }} />
      <Divider />
      <CardContent>
        <Stack spacing={1} sx={{ maxHeight: 300, overflowY: 'auto' }}>
          {alerts.length === 0 && <Alert severity="success">No operational exceptions in this view.</Alert>}
          {alerts.slice(0, 15).map((a, i) => (
            <Alert key={`${a.siteCode}-${i}`} severity={a.severity} sx={{ py: 0 }}>
              <strong>{a.siteCode}</strong> — {a.message}
            </Alert>
          ))}
        </Stack>
      </CardContent>
    </Card>
  )
}

export function UpsSnapshot({ data, scope }: { data: DashboardOverview; scope: Scope }) {
  const rows = upsInScope(data, scope)
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="UPS load snapshot" subheader="Latest unit reading in the selected range"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent><Stack spacing={1.2} sx={{ maxHeight: 300, overflowY: 'auto' }}>
        {rows.slice(0, 15).map(u => {
          const pct = u.loadPct ?? 0
          const color = pct >= UPS_CRIT_PCT ? 'error' : pct >= UPS_WARN_PCT ? 'warning' : 'success'
          return <Box key={`${u.siteId}-${u.upsName}`}>
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
              <Typography variant="caption" sx={{ fontWeight: 650 }}>{u.upsName}</Typography>
              <Typography variant="caption">{fmtNum(u.loadKw, 1)} kW · {fmtNum(u.loadPct, 1)}%</Typography>
            </Stack>
            <LinearProgress variant="determinate" value={Math.min(100, pct)} color={color} sx={{ height: 6, borderRadius: '4px', mt: 0.4 }} />
          </Box>
        })}
        {rows.length === 0 && <Typography color="text.secondary">No UPS readings in the range.</Typography>}
      </Stack></CardContent>
    </Card>
  )
}

export function TankSnapshot({ data, scope }: { data: DashboardOverview; scope: Scope }) {
  const rows = tanksInScope(data, scope)
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Tank levels" subheader="Lowest levels first, as of range end"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent><Stack spacing={1.2} sx={{ maxHeight: 300, overflowY: 'auto' }}>
        {rows.slice(0, 15).map(t => {
          const pct = t.fillPct ?? 0
          const color = t.fillPct == null ? 'inherit' : pct < CRIT_TANK_PCT ? 'error' : pct < LOW_TANK_PCT ? 'warning' : 'primary'
          return <Box key={`${t.siteId}-${t.tankName}`}>
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
              <Typography variant="caption" sx={{ fontWeight: 650 }}>{t.tankName}</Typography>
              <Typography variant="caption">{t.fillPct == null ? 'No reading' : `${fmtNum(pct, 0)}%`}</Typography>
            </Stack>
            <LinearProgress variant="determinate" value={Math.min(100, pct)} color={color === 'inherit' ? 'inherit' : color}
              sx={{ height: 6, borderRadius: '4px', mt: 0.4 }} />
          </Box>
        })}
      </Stack></CardContent>
    </Card>
  )
}

export function EquipmentStatusStrip({ data, scope }: { data: DashboardOverview; scope: Scope }) {
  const rows = data.equipment.filter(e => scope.siteIds.has(e.siteId))
  const color = (status: string) => status === 'NORMAL' ? 'success' : status === 'FAULT' || status === 'BREAKDOWN' ? 'error' : status === 'MAINTENANCE' ? 'warning' : 'default'
  return (
    <Card>
      <CardHeader title="Equipment status" subheader="Latest declared daily status; missing submissions are not assumed normal"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        <Stack spacing={2}>
          {data.sites.filter(s => scope.siteIds.has(s.siteId)).map(site => (
            <Box key={site.siteId}>
              <Typography variant="caption" sx={{ fontWeight: 800, display: 'block', mb: 0.75 }}>{site.siteCode}</Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                {rows.filter(e => e.siteId === site.siteId).map(e => (
                  <Chip key={e.equipmentName} color={color(e.status)} variant={e.status === 'NO_DATA' ? 'outlined' : 'filled'}
                    label={`${e.equipmentName}: ${e.status === 'NO_DATA' ? 'Not submitted' : e.status.toLowerCase()}`} />
                ))}
              </Stack>
            </Box>
          ))}
          {!rows.length && <Alert severity="info">No equipment masters are configured for this scope.</Alert>}
        </Stack>
      </CardContent>
    </Card>
  )
}

export function EquipmentHealth({ data, scope }: { data: DashboardOverview; scope: Scope }) {
  const dark = useTheme().palette.mode === 'dark'
  const rows = equipmentByType(data, scope)
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Equipment health" subheader="Latest status as of range end; missing is not treated as normal"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={rows} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff15' : '#00000010'} />
            <XAxis type="number" allowDecimals={false} tick={axis(dark)} />
            <YAxis type="category" dataKey="type" width={90} tick={axis(dark)} />
            <Tooltip /><Legend />
            <Bar dataKey="NORMAL" stackId="a" fill="#29b6a6" name="Normal" />
            <Bar dataKey="FAULT" stackId="a" fill="#ff9f40" name="Fault" />
            <Bar dataKey="BREAKDOWN" stackId="a" fill="#ef5350" name="Breakdown" />
            <Bar dataKey="MAINTENANCE" stackId="a" fill="#79a7ff" name="Maintenance" />
            <Bar dataKey="NO_DATA" stackId="a" fill="#90a4ae" name="No data" />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

export function SiteEnergyBars({ rows }: { rows: SiteRow[] }) {
  const dark = useTheme().palette.mode === 'dark'
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Energy by site" subheader="Grid incomer + DG; no downstream meter double-counting"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent><ResponsiveContainer width="100%" height={285}>
        <BarChart data={rows.map(r => ({ site: r.site.siteCode, energy: r.energyKwh }))}>
          <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff15' : '#00000010'} />
          <XAxis dataKey="site" tick={axis(dark)} /><YAxis tick={axis(dark)} tickFormatter={v => fmtNum(Number(v))} />
          <Tooltip formatter={(v: number) => [`${fmtNum(v, 1)} kWh`, 'Energy']} />
          <Bar dataKey="energy" radius={[8, 8, 0, 0]}>{rows.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar>
        </BarChart>
      </ResponsiveContainer></CardContent>
    </Card>
  )
}

export function BuildingSystemLoad({ detail }: { detail: BuildingDetail }) {
  const dark = useTheme().palette.mode === 'dark'
  const pct = detail.totalAverageLoadKw && detail.totalPowerKwh
    ? detail.totalAverageLoadKw / detail.totalPowerKwh * 100 : null
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Average load by system"
        subheader={detail.date ? `${fmtNum(detail.totalAverageLoadKw, 1)} kW from ${fmtNum(detail.totalPowerKwh, 1)} kWh on ${dayjs(detail.date).format('DD MMM YYYY')}${pct == null ? '' : ` · ${pct.toFixed(1)}% hourly equivalent`}` : 'No building power data'}
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        {detail.powerGroups.length ? <ResponsiveContainer width="100%" height={260}>
          <BarChart data={detail.powerGroups} layout="vertical" margin={{ left: 45, right: 25 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff15' : '#00000010'} />
            <XAxis type="number" tick={axis(dark)} /><YAxis type="category" dataKey="name" width={115} tick={axis(dark)} />
            <Tooltip formatter={(v: number) => [`${fmtNum(v, 1)} kW`, 'Average load']} />
            <Bar dataKey="value" fill="#5e35b1" radius={[0, 8, 8, 0]} label={{ position: 'right', fontSize: 11 }} />
          </BarChart>
        </ResponsiveContainer> : <Alert severity="info">No system breakdown is available.</Alert>}
      </CardContent>
    </Card>
  )
}

export function BuildingUpsGroups({ detail }: { detail: BuildingDetail }) {
  const dark = useTheme().palette.mode === 'dark'
  const utilization = detail.upsLoadKw != null && detail.upsCapacityKva
    ? detail.upsLoadKw / detail.upsCapacityKva * 100 : null
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="UPS load by group"
        subheader={detail.date ? `${fmtNum(detail.upsLoadKw, 1)} kW / ${fmtNum(detail.upsCapacityKva, 1)} kVA (${fmtNum(utilization, 1)}%) on ${dayjs(detail.date).format('DD MMM YYYY')}` : 'No UPS data'}
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        {detail.upsGroups.length ? <ResponsiveContainer width="100%" height={260}>
          <BarChart data={detail.upsGroups} margin={{ top: 15, right: 10, bottom: 45, left: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff15' : '#00000010'} />
            <XAxis dataKey="name" angle={-28} textAnchor="end" height={60} tick={axis(dark)} />
            <YAxis tick={axis(dark)} scale="sqrt" /><Tooltip formatter={(v: number) => [`${fmtNum(v, 1)} kW`, 'UPS load']} />
            <Bar dataKey="value" fill="#5e35b1" radius={[8, 8, 0, 0]} label={{ position: 'top', fontSize: 11 }} />
          </BarChart>
        </ResponsiveContainer> : <Alert severity="info">No UPS-group data is available.</Alert>}
      </CardContent>
    </Card>
  )
}

export function LoadDistribution({ title, subtitle, rows }: { title: string; subtitle: string; rows: DailyLoadSlice[] }) {
  const total = rows.reduce((n, r) => n + r.value, 0)
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title={title} subheader={subtitle}
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        {rows.length ? <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={1}
              label={({ name, value }) => `${name} ${fmtNum(Number(value), 0)}`}>
              {rows.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip formatter={(v: number) => [`${fmtNum(v, 1)} kW`, 'Load']} />
            <Legend />
            <text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" fontSize="12" fill="currentColor">Total</text>
            <text x="50%" y="56%" textAnchor="middle" dominantBaseline="middle" fontSize="16" fontWeight="700" fill="currentColor">{fmtNum(total, 0)} kW</text>
          </PieChart>
        </ResponsiveContainer> : <Alert severity="info">No comparable daily load data.</Alert>}
      </CardContent>
    </Card>
  )
}

export function ConsumptionMatrix({ rows, sites }: { rows: ConsumptionMatrixRow[]; sites: string[] }) {
  return (
    <Card>
      <CardHeader title="Daily consumption analysis" subheader="Same-date comparison across sites; dash means the measure was not submitted"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <Box sx={{ overflowX: 'auto', maxHeight: 480 }}>
        <Table size="small" stickyHeader>
          <TableHead><TableRow>
            <TableCell>Description</TableCell><TableCell>Unit</TableCell>
            {sites.map(site => <TableCell key={site} align="right">{site}</TableCell>)}
          </TableRow></TableHead>
          <TableBody>{rows.map(row => (
            <TableRow key={row.metric} hover>
              <TableCell sx={{ fontWeight: 650 }}>{row.metric}</TableCell>
              <TableCell>{row.unit}</TableCell>
              {sites.map(site => <TableCell key={site} align="right">{fmtNum(row.values[site], 1)}</TableCell>)}
            </TableRow>
          ))}</TableBody>
        </Table>
      </Box>
    </Card>
  )
}

export function HsdStockChart({ rows }: { rows: HsdStock[] }) {
  const dark = useTheme().palette.mode === 'dark'
  const available = rows.filter(r => r.stockKl != null)
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="HSD closing stock" subheader="Normalized from litres to kL"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        {available.length ? <ResponsiveContainer width="100%" height={260}>
          <BarChart data={available}>
            <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff15' : '#00000010'} />
            <XAxis dataKey="siteCode" tick={axis(dark)} /><YAxis tick={axis(dark)} />
            <Tooltip formatter={(v: number) => [`${fmtNum(v, 3)} kL`, 'HSD stock']} />
            <Bar dataKey="stockKl" radius={[8, 8, 0, 0]}>
              {available.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer> : <Alert severity="info">HSD stock was not submitted for this date.</Alert>}
      </CardContent>
    </Card>
  )
}

export function FeederLoadChart({ rows }: { rows: FeederLoad[] }) {
  const dark = useTheme().palette.mode === 'dark'
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="HYDRB.E feeder average load" subheader="LS = Sustain · US = Qualcomm · feeder energy ÷ 24 hours"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        {rows.length ? <ResponsiveContainer width="100%" height={260}>
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#ffffff15' : '#00000010'} />
            <XAxis dataKey="name" tick={axis(dark)} /><YAxis tick={axis(dark)} tickFormatter={v => fmtNum(Number(v))} />
            <Tooltip formatter={(v: number) => [`${fmtNum(v, 1)} kW`, 'Average load']} />
            <Bar dataKey="loadKw" radius={[8, 8, 0, 0]}>
              {rows.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer> : <Alert severity="info">Sustain/Qualcomm feeder data is available only for HYDRB.E.</Alert>}
      </CardContent>
    </Card>
  )
}

type TankGroup = { label: string; color: string; pale: string }

const TANK_GROUPS: Record<'fire' | 'raw' | 'treated' | 'flush' | 'other', TankGroup> = {
  fire:    { label: 'Fire', color: '#e53935', pale: '#e5393522' },
  raw:     { label: 'Raw / domestic', color: '#1e88e5', pale: '#1e88e522' },
  treated: { label: 'Treated', color: '#43a047', pale: '#43a04722' },
  flush:   { label: 'Flush / final', color: '#f9a825', pale: '#f9a82522' },
  other:   { label: 'Other', color: '#78909c', pale: '#78909c22' },
}

/** Matches the Power BI Tank Group rules while tolerating case, hyphens and site suffixes. */
function tankGroup(name: string): TankGroup {
  const n = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  if (/\bfire\b/.test(n)) return TANK_GROUPS.fire
  if (/\b(raw water|domestic)\b/.test(n)) return TANK_GROUPS.raw
  if (/\btreated\b/.test(n) && !/\bfinal\b/.test(n)) return TANK_GROUPS.treated
  if (/\b(flush|final treated)\b/.test(n)) return TANK_GROUPS.flush
  return TANK_GROUPS.other
}

function tankGroupRank(name: string): number {
  const group = tankGroup(name)
  if (group === TANK_GROUPS.fire) return 1
  if (group === TANK_GROUPS.raw) return 2
  if (group === TANK_GROUPS.treated) return 3
  if (group === TANK_GROUPS.flush) return 4
  return 5
}

function TankSiteCard({ siteCode, rows }: { siteCode: string; rows: DashboardOverview['tanks'] }) {
  // Stable sort keeps the configured master order inside each color group.
  const orderedRows = rows
    .map((tank, index) => ({ tank, index }))
    .sort((a, b) => tankGroupRank(a.tank.tankName) - tankGroupRank(b.tank.tankName) || a.index - b.index)
    .map(({ tank }) => tank)
  const maxCapacity = Math.max(...orderedRows.map(t => t.capacity), 1)
  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardHeader title={siteCode} subheader={`${rows.length} water tank${rows.length === 1 ? '' : 's'}`}
        slotProps={{ title: { variant: 'subtitle2', fontWeight: 800 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent sx={{ overflowX: 'auto', pb: 1 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-end', minWidth: Math.max(280, rows.length * 76), height: 310 }}>
          {orderedRows.map(t => {
            const group = tankGroup(t.tankName)
            const pct = t.fillPct == null ? 0 : Math.max(0, Math.min(100, t.fillPct))
            const tankHeight = 72 + (t.capacity / maxCapacity) * 128
            return (
              <Stack key={`${t.siteId}-${t.tankName}`} sx={{ alignItems: 'center', justifyContent: 'flex-end', width: 66, height: '100%' }}>
                <Typography variant="caption" sx={{ fontWeight: 750, mb: 0.5, whiteSpace: 'nowrap' }}>
                  {fmtNum(t.capacity, 0)} kL
                </Typography>
                <Box title={`${t.tankName}: ${fmtNum(t.level, 1)} of ${fmtNum(t.capacity, 1)} kL (${fmtNum(t.fillPct, 1)}%)`}
                  sx={{
                    position: 'relative', width: 44, height: tankHeight, overflow: 'hidden',
                    border: `2px solid ${group.color}`, borderRadius: '8px 8px 4px 4px',
                    bgcolor: group.pale,
                    '&::before': { content: '""', position: 'absolute', top: 5, left: 7, right: 7, height: 3, borderRadius: 2, bgcolor: group.color, opacity: 0.28 },
                  }}>
                  <Box sx={{
                    position: 'absolute', left: 0, right: 0, bottom: 0, height: `${pct}%`,
                    bgcolor: group.color, opacity: 0.9, transition: 'height 400ms ease',
                    '&::before': { content: '""', position: 'absolute', top: -3, left: 0, right: 0, height: 6, borderRadius: '50%', bgcolor: group.color },
                  }} />
                  <Typography variant="caption" sx={{
                    position: 'absolute', left: 0, right: 0, bottom: pct > 18 ? `calc(${pct}% / 2 - 8px)` : 4,
                    textAlign: 'center', fontWeight: 800, color: pct > 35 ? '#fff' : 'text.primary', zIndex: 1,
                    textShadow: pct > 35 ? '0 1px 2px #0008' : 'none',
                  }}>
                    {t.level == null ? '—' : fmtNum(t.level, 0)}
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ mt: 0.6, width: 70, height: 34, textAlign: 'center', lineHeight: 1.1 }}>
                  {t.tankName}
                </Typography>
                <Typography variant="caption" sx={{ color: group.color, fontWeight: 750 }}>
                  {t.fillPct == null ? 'No data' : `${fmtNum(t.fillPct, 0)}%`}
                </Typography>
              </Stack>
            )
          })}
        </Stack>
      </CardContent>
    </Card>
  )
}

export function TankCapacityChart({ data, scope }: { data: DashboardOverview; scope: Scope }) {
  const sites = data.sites.filter(s => scope.siteIds.has(s.siteId))
  return (
    <Card>
      <CardHeader title="Water tank capacity vs current level"
        subheader="Tank outline/height = capacity · colored water mark = current level · HSD tanks excluded"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', mb: 2 }}>
          {Object.values(TANK_GROUPS).slice(0, 4).map(g => (
            <Stack key={g.label} direction="row" spacing={0.6} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: g.color }} />
              <Typography variant="caption">{g.label}</Typography>
            </Stack>
          ))}
        </Stack>
        <Grid container spacing={2}>
          {sites.map(site => {
            const rows = data.tanks.filter(t => t.siteId === site.siteId && t.unit.toUpperCase() === 'KL')
            return <Grid key={site.siteId} size={{ xs: 12, lg: sites.length === 1 ? 12 : 4 }}>
              <TankSiteCard siteCode={site.siteCode} rows={rows} />
            </Grid>
          })}
        </Grid>
      </CardContent>
    </Card>
  )
}

export function FindingsPanel({ findings }: { findings: Finding[] }) {
  const severity = (kind: Finding['kind']) => kind === 'risk' ? 'error' : kind === 'data-quality' ? 'warning' : kind === 'positive' ? 'success' : 'info'
  return (
    <Card>
      <CardHeader title="Analyst findings" subheader="Conclusions supported by the selected data; data limitations are stated explicitly"
        slotProps={{ title: { variant: 'h6', fontWeight: 800 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent>
        <Stack spacing={1.25}>
          {findings.map((f, i) => (
            <Alert key={`${f.title}-${i}`} severity={severity(f.kind)}>
              <Typography variant="body2" sx={{ fontWeight: 750 }}>{f.title}</Typography>
              <Typography variant="caption" component="div">{f.detail}</Typography>
              {f.action && <Typography variant="caption" component="div" sx={{ mt: 0.5, fontWeight: 700 }}>Action: {f.action}</Typography>}
            </Alert>
          ))}
        </Stack>
      </CardContent>
    </Card>
  )
}

export function CoveragePanel({ rows }: { rows: CoverageAssessment[] }) {
  const color = (c: CoverageAssessment['confidence']) => c === 'HIGH' ? 'success' : c === 'MEDIUM' ? 'warning' : 'error'
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Data confidence" subheader="Observed site-days ÷ expected site-days"
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <CardContent><Stack spacing={1.4}>
        {rows.map(r => (
          <Box key={r.module}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.4 }}>
              <Typography variant="caption" sx={{ fontWeight: 700 }}>{r.module}</Typography>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="caption">{r.observedDays}/{r.expectedDays} site-days</Typography>
                <Chip size="small" color={color(r.confidence)} label={`${r.confidence} · ${r.coveragePct.toFixed(1)}%`} />
              </Stack>
            </Stack>
            <LinearProgress variant="determinate" value={r.coveragePct} color={color(r.confidence)} sx={{ height: 7, borderRadius: '4px' }} />
          </Box>
        ))}
      </Stack></CardContent>
    </Card>
  )
}

export function CommonDateSnapshot({ rows }: { rows: SnapshotRow[] }) {
  const date = rows[0]?.date
  return (
    <Card>
      <CardHeader title="Latest comparable site snapshot"
        subheader={date ? `${dayjs(date).format('DD MMM YYYY')} — same observation date and definitions across sites` : 'No date has complete power and water observations for all selected sites'}
        slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 }, subheader: { variant: 'caption' } }} />
      <Divider />
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead><TableRow>
            <TableCell>Site</TableCell><TableCell align="right">Energy</TableCell><TableCell align="right">Water</TableCell>
            <TableCell align="right">STP output</TableCell><TableCell align="right">UPS utilization</TableCell>
            <TableCell align="right">Lowest tank</TableCell><TableCell align="right">Critical incidents</TableCell>
          </TableRow></TableHead>
          <TableBody>{rows.map(r => (
            <TableRow key={r.site.siteId} hover>
              <TableCell><Typography variant="body2" sx={{ fontWeight: 700 }}>{r.site.siteCode}</Typography></TableCell>
              <TableCell align="right">{fmtNum(r.energyKwh, 1)} kWh</TableCell>
              <TableCell align="right">{fmtNum(r.waterKl, 1)} kL</TableCell>
              <TableCell align="right">{fmtNum(r.stpKl, 1)} kL</TableCell>
              <TableCell align="right">{fmtNum(r.upsPct, 1)}%</TableCell>
              <TableCell align="right">{fmtNum(r.minTankPct, 1)}%</TableCell>
              <TableCell align="right">
                <Chip size="small" color={r.openCritical ? 'error' : 'success'} label={r.openCritical} />
              </TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
      </Box>
    </Card>
  )
}

export function InsufficientHistory({ observedDays }: { observedDays: number }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardHeader title="Trend analysis unavailable" slotProps={{ title: { variant: 'subtitle1', fontWeight: 700 } }} />
      <Divider />
      <CardContent>
        <Alert severity="warning">
          Only {observedDays} observed day{observedDays === 1 ? '' : 's'} exist in the selected scope. At least 7 aligned daily observations are required for direction, volatility and anomaly analysis.
        </Alert>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Until then, use the common-date snapshot and operational exceptions. A line chart over one day would imply a trend that the data cannot support.
        </Typography>
      </CardContent>
    </Card>
  )
}

export function AvailabilityChips({ data, scope }: { data: DashboardOverview; scope: Scope }) {
  const sites = data.sites.filter(s => scope.siteIds.has(s.siteId))
  const all = (k: 'hasGrid' | 'hasDg' | 'hasSolar' | 'hasDiesel' | 'hasDemand') => sites.some(s => s[k])
  const chips = [
    ['Grid', all('hasGrid')], ['DG', all('hasDg')], ['Solar', all('hasSolar')],
    ['Diesel', all('hasDiesel')], ['Demand', all('hasDemand')],
  ] as const
  return <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
    {chips.map(([name, yes]) => <Chip key={name} size="small" variant={yes ? 'filled' : 'outlined'} color={yes ? 'primary' : 'default'} label={`${name}: ${yes ? 'metered' : 'not metered'}`} />)}
  </Stack>
}
