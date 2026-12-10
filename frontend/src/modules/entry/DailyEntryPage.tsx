/**
 * Daily Entry Page
 * ─────────────────────────────────────────────────────────────
 * One page for ALL data entry.
 * Layout:
 *   • Date picker (top — shared across all sites)
 *   • Site tabs  → HYDRB.B  |  HYDRB.D  |  HYDRB.E
 *   • Per-site accordion sections:
 *       ① UPS Readings
 *       ② Power Meter Readings
 *       ③ Water Consumption
 *       ④ Tank Levels
 *       ⑤ Equipment Status
 *       ⑥ Works / Maintenance
 *       ⑦ Incidents
 */

import { useState, type DragEvent } from 'react'
import {
  Accordion, AccordionDetails, AccordionSummary,
  Box, Button, Tab, Tabs, TextField, Typography, Chip,
} from '@mui/material'
import ExpandMoreIcon         from '@mui/icons-material/ExpandMore'
import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull'
import BoltIcon               from '@mui/icons-material/Bolt'
import OpacityIcon            from '@mui/icons-material/Opacity'
import MemoryIcon             from '@mui/icons-material/Memory'
import BuildIcon              from '@mui/icons-material/Build'
import BuildCircleIcon        from '@mui/icons-material/BuildCircle'
import SummarizeIcon          from '@mui/icons-material/Summarize'

import { useSites }  from '../../shared/api/hooks'
import { PageHeader } from '../../shared/components/PageHeader'
import { HydrbExcelUpload } from '../../shared/components/HydrbExcelUpload'
import { useExcelFillStore } from './excelFillStore'
import { ExcelFillReview } from './ExcelFillReview'
import dayjs          from 'dayjs'

// ── section sub-components ────────────────────────────────────────────────────
import { UpsSection }       from './sections/UpsSection'
import { PowerSection }     from './sections/PowerSection'
import { TanksSection }     from './sections/TanksSection'
import { EquipmentSection } from './sections/EquipmentSection'
import { WorksSection }     from './sections/WorksSection'
import { BreakdownSection }   from './sections/IncidentsSection'
import { ConsumptionSection } from './sections/ConsumptionSection'

// ─────────────────────────────────────────────────────────────────────────────

type SectionId = 'ups' | 'power' | 'consumption' | 'tanks' | 'equipment' | 'works' | 'incidents'

const SECTIONS: { id: SectionId; label: string; icon: React.ElementType; color: string }[] = [
  { id: 'ups',         label: 'UPS Readings',          icon: BatteryChargingFullIcon, color: '#29b6a6' },
  { id: 'power',       label: 'Power Meters',           icon: BoltIcon,               color: '#ffa726' },
  { id: 'consumption', label: 'Consumption Summary',    icon: SummarizeIcon,          color: '#7e57c2' },
  { id: 'tanks',       label: 'Tank Levels',            icon: OpacityIcon,            color: '#26c6da' },
  { id: 'equipment',   label: 'Equipment Status',       icon: MemoryIcon,             color: '#ab47bc' },
  { id: 'works',       label: 'Works & Maintenance',    icon: BuildIcon,              color: '#ff7043' },
  { id: 'incidents',   label: 'Breakdown',              icon: BuildCircleIcon,        color: '#ef5350' },
]

export function DailyEntryPage() {
  const today = dayjs().format('YYYY-MM-DD')
  const [entryDate, setEntryDate]       = useState(today)
  const [siteTabIndex, setSiteTabIndex] = useState(0)
  const [expanded, setExpanded]         = useState<SectionId | false>('ups')

  const { data: sites = [], isLoading: sitesLoading } = useSites(true)

  const activeSite = sites[siteTabIndex]
  const hydrbBIndex = sites.findIndex(s => s.siteCode === 'HYDRB.B')
  const hydrbBSiteId = hydrbBIndex >= 0 ? sites[hydrbBIndex].siteId : undefined

  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const startFill = useExcelFillStore(s => s.startFill)

  const openUpload = (file: File | null) => {
    setUploadFile(file)
    setUploadOpen(true)
  }

  // Drop a HYDRB.B workbook anywhere on the page. Switches to the HYDRB.B tab first.
  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setDragActive(true)
  }
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    setDragActive(false)
    const file = event.dataTransfer.files?.[0]
    if (!file) return
    if (hydrbBIndex >= 0 && siteTabIndex !== hydrbBIndex) {
      setSiteTabIndex(hydrbBIndex)
      setExpanded('ups')
    }
    openUpload(file)
  }

  const handleFill = (day: Parameters<typeof startFill>[1]) => {
    if (!hydrbBSiteId) return
    startFill(hydrbBSiteId, day)
  }

  const handleAccordion = (id: SectionId) =>
    setExpanded(prev => (prev === id ? false : id))

  if (sitesLoading) return null

  return (
    <Box
      onDragOver={handleDragOver}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
      sx={dragActive ? { outline: 2, outlineStyle: 'dashed', outlineColor: 'primary.main', borderRadius: 2 } : undefined}
    >
      <PageHeader
        title="Daily Entry"
        subtitle="Enter all site readings and activities for a given date"
        breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Daily Entry' }]}
      />

      {/* ── Date Picker ───────────────────────────────────────────────────── */}
      <Box
        sx={{
          display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap',
          mb: 2, p: 2,
          bgcolor: 'background.paper',
          border: 1, borderColor: 'divider', borderRadius: 2,
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
          Entry Date
        </Typography>
        <TextField
          type="date"
          size="small"
          value={entryDate}
          onChange={e => setEntryDate(e.target.value)}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
          sx={{ width: 180 }}
        />
        {entryDate === today && (
          <Chip label="Today" color="primary" size="small" sx={{ fontWeight: 700 }} />
        )}
        {entryDate < today && (
          <Chip
            label={`Back-entry: ${dayjs(entryDate).format('DD MMM YYYY')}`}
            color="warning" size="small" variant="outlined"
          />
        )}
        <Box sx={{ flex: 1 }} />
        {hydrbBSiteId && (
          <Button
            variant="contained"
            size="small"
            onClick={() => openUpload(null)}
            sx={{ borderRadius: '8px' }}
          >
            Upload HYDRB.B Excel
          </Button>
        )}
      </Box>

      {hydrbBSiteId && (
        <HydrbExcelUpload
          open={uploadOpen}
          file={uploadFile}
          onPickFile={setUploadFile}
          onClose={() => { setUploadOpen(false); setUploadFile(null) }}
          onFill={handleFill}
        />
      )}

      <ExcelFillReview
        entryDate={entryDate}
        onSwitchDate={setEntryDate}
      />

      {/* ── Site Tabs ─────────────────────────────────────────────────────── */}
      <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
        <Tabs
          value={siteTabIndex}
          onChange={(_, v) => { setSiteTabIndex(v); setExpanded('ups') }}
          variant="fullWidth"
          sx={{
            borderBottom: 1, borderColor: 'divider',
            '& .MuiTab-root': { fontWeight: 700, fontSize: '0.95rem', py: 1.5 },
            '& .Mui-selected': { color: 'primary.main' },
          }}
        >
          {sites.map(s => (
            <Tab key={s.siteId} label={s.siteCode} />
          ))}
        </Tabs>

        {/* ── Sections ──────────────────────────────────────────────────── */}
        {activeSite && (
          <Box sx={{ p: { xs: 1, md: 2 } }}>
            {SECTIONS.map(sec => (
              <Accordion
                key={sec.id}
                expanded={expanded === sec.id}
                onChange={() => handleAccordion(sec.id)}
                disableGutters
                elevation={0}
                sx={{
                  mb: 1,
                  border: 1,
                  borderColor: expanded === sec.id ? 'primary.main' : 'divider',
                  borderRadius: '8px !important',
                  overflow: 'hidden',
                  '&::before': { display: 'none' },
                  transition: 'border-color 0.2s',
                }}
              >
                <AccordionSummary
                  expandIcon={<ExpandMoreIcon />}
                  sx={{
                    bgcolor: expanded === sec.id ? 'action.selected' : 'background.paper',
                    minHeight: 52,
                    '& .MuiAccordionSummary-content': { alignItems: 'center', gap: 1.5 },
                  }}
                >
                  <sec.icon sx={{ fontSize: 20, color: sec.color }} />
                  <Typography sx={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    {sec.label}
                  </Typography>
                </AccordionSummary>

                <AccordionDetails sx={{ p: { xs: 1.5, md: 2 }, bgcolor: 'background.default' }}>
                  {sec.id === 'ups'         && <UpsSection         siteId={activeSite.siteId} date={entryDate} />}
                  {sec.id === 'power'       && <PowerSection       siteId={activeSite.siteId} date={entryDate} />}
                  {sec.id === 'consumption' && <ConsumptionSection  siteId={activeSite.siteId} date={entryDate} />}
                  {sec.id === 'tanks'       && <TanksSection       siteId={activeSite.siteId} date={entryDate} />}
                  {sec.id === 'equipment'   && <EquipmentSection   siteId={activeSite.siteId} date={entryDate} />}
                  {sec.id === 'works'       && <WorksSection       siteId={activeSite.siteId} date={entryDate} />}
                  {sec.id === 'incidents'   && <BreakdownSection   siteId={activeSite.siteId} date={entryDate} />}
                </AccordionDetails>
              </Accordion>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  )
}
