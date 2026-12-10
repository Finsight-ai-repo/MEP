import { useEffect, useRef } from 'react'
import {
  Box, Button, Stack, TextField, Typography,
  Table, TableBody, TableCell, TableHead, TableRow,
  Alert, LinearProgress, Chip, CircularProgress,
} from '@mui/material'
import SaveIcon  from '@mui/icons-material/Save'
import CheckIcon from '@mui/icons-material/Check'
import { useForm } from 'react-hook-form'
import { useUpsMasters, useUpsReadings, useSaveUpsReading } from '../../../shared/api/hooks'
import { onGridKeyDown, handleGridPaste } from '../../../shared/grid/gridNav'
import type { UpsMaster } from '../../../shared/types/api.types'
import { useExcelFillStore, emptySectionResult, fillField, findByName } from '../excelFillStore'
import dayjs from 'dayjs'

interface Props { siteId: string; date: string }

// ── Group helpers ─────────────────────────────────────────────────────
const GROUP_COLOR: Record<string, string> = {
  'Data Center': '#29b6a6', IDF: '#26a69a', Mechanical: '#66bb6a',
  Lab: '#ab47bc', Workstation: '#42a5f5', Emergency: '#ef5350', Other: '#78909c',
}
// Group order follows the K Tower sheet
const GROUP_ORDER = ['Data Center', 'Mechanical', 'Lab', 'IDF', 'Workstation', 'Emergency', 'Other']
function getGroup(name: string): string {
  const n = name.toUpperCase()
  if (n.includes('EMERGENCY'))                        return 'Emergency'
  if (n.includes('WORKSTATION'))                      return 'Workstation'
  if (n.includes('LAB'))                             return 'Lab'
  // HYDRB.B names these "IT UPS-1"; HYDRB.E uses "IDF UPS-…"
  if (n.includes('IDF') || n.includes('IT UPS'))     return 'IDF'
  if (n.includes('MECHANICAL'))                      return 'Mechanical'
  if (n.includes('DATA CENTER'))                     return 'Data Center'
  return 'Other'
}
function groupMasters(masters: UpsMaster[]) {
  const order = GROUP_ORDER
  const map: Record<string, UpsMaster[]> = {}
  for (const m of masters) {
    const g = getGroup(m.upsName);  (map[g] ??= []).push(m)
  }
  return order.filter(g => map[g]).map(g => ({ group: g, items: map[g] }))
}

// ── Form type: keyed by upsId ──────────────────────────────────────────
type UpsFormValues = Record<string, { load: string; remarks: string }>

export function UpsSection({ siteId, date }: Props) {
  const { data: masters = [] }  = useUpsMasters(siteId)
  const { data: readings = [], isFetched: readingsFetched } = useUpsReadings(siteId, date, date)
  const save = useSaveUpsReading()

  const readingByUps = Object.fromEntries(readings.map(r => [r.upsId, r]))
  const filled = masters.filter(m => readingByUps[m.upsId]).length
  const groups = groupMasters(masters)

  // Build default values from existing readings
  const buildDefaults = (): UpsFormValues =>
    Object.fromEntries(
      masters.map(m => [
        m.upsId,
        {
          load:    String(readingByUps[m.upsId]?.currentLoad ?? ''),
          remarks: readingByUps[m.upsId]?.remarks ?? '',
        },
      ])
    )
  const { register, handleSubmit, reset, getValues, setValue, formState: { isDirty, isSubmitting } } =
    useForm<UpsFormValues>({ defaultValues: buildDefaults() })

  // Excel review fill: applies the uploaded file to EMPTY load fields only
  const fill = useExcelFillStore(s => s.fill)
  const reportSection = useExcelFillStore(s => s.reportSection)
  const appliedFillId = useRef<number | null>(null)
  useEffect(() => {
    if (!fill || fill.siteId !== siteId || fill.day.date !== date) return
    if (masters.length === 0 || !readingsFetched || appliedFillId.current === fill.id) return
    appliedFillId.current = fill.id
    const result = emptySectionResult()
    for (const row of fill.day.upsLoads) {
      const unit = findByName(masters, m => m.upsName, row.name)
      if (!unit) { result.unmatched.push(row.name); continue }
      fillField(
        { getValue: p => String(getValues(p as never) ?? ''), setValue: (p, v) => setValue(p as never, v as never, { shouldDirty: true }), result },
        `${unit.upsId}.load`, `${unit.upsName} load (kW)`, String(row.loadKw),
      )
    }
    reportSection('ups', result)
  }, [fill, siteId, date, masters, readingsFetched, getValues, setValue, reportSection])

  // Excel-style paste: a value pasted into row N fills rows N, N+1, ...
  const handlePaste = (event: ClipboardEvent) =>
    handleGridPaste(
      event,
      (_grid, row, _col, value) => {
        const unit = masters[row]
        if (!unit || value === '' || isNaN(Number(value))) return
        setValue(`${unit.upsId}.load`, value, { shouldDirty: true })
      },
      masters.length,
      1,
    )

  // Re-populate when date/site changes or data loads
  useEffect(() => { reset(buildDefaults()) }, [date, siteId, readings.length])

  const onSubmit = async (data: UpsFormValues) => {
    const tasks = masters
      .filter(m => data[m.upsId]?.load !== '')
      .map(m =>
        save.mutateAsync({
          readingDate: date,
          upsId:       m.upsId,
          currentLoad: parseFloat(data[m.upsId].load),
          remarks:     data[m.upsId].remarks || undefined,
        })
      )
    await Promise.all(tasks)
    reset(data) // clear dirty
  }

  if (masters.length === 0) return <Alert severity="info">No UPS units configured for this site.</Alert>

  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)}>
      {/* Summary bar */}
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Typography variant="caption" color="text.secondary">
          {filled} of {masters.length} units have saved readings for {dayjs(date).format('DD MMM YYYY')}
        </Typography>
        {filled === masters.length && (
          <Chip label="All Saved" color="success" size="small" icon={<CheckIcon />} />
        )}
      </Stack>

      {/* Table */}
      <Box sx={{ overflowX: 'auto', mb: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ '& th': { fontWeight: 700, bgcolor: 'action.hover' } }}>
              <TableCell sx={{ width: 260 }}>UPS Unit</TableCell>
              <TableCell sx={{ width: 100 }}>Capacity</TableCell>
              <TableCell sx={{ width: 140 }}>Load (kW)</TableCell>
              <TableCell>Remarks</TableCell>
              <TableCell sx={{ width: 90 }}>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {groups.map(({ group, items }) => (
              <>
                {/* Group header */}
                <TableRow key={`g-${group}`}>
                  <TableCell colSpan={5} sx={{
                    py: 0.5, px: 1.5,
                    bgcolor: `${GROUP_COLOR[group]}12`,
                    borderLeft: `3px solid ${GROUP_COLOR[group]}`,
                  }}>
                    <Typography variant="caption" sx={{
                      fontWeight: 800, color: GROUP_COLOR[group],
                      textTransform: 'uppercase', letterSpacing: 0.6,
                    }}>
                      {group} UPS &nbsp;
                      <Chip size="small"
                        label={`${items.filter(u => readingByUps[u.upsId]).length} / ${items.length}`}
                        sx={{ height: 16, fontSize: '0.6rem', bgcolor: `${GROUP_COLOR[group]}25`, color: GROUP_COLOR[group] }}
                      />
                    </Typography>
                  </TableCell>
                </TableRow>

                {/* Data rows */}
                {items.map(ups => {
                  const existing = readingByUps[ups.upsId]
                  const pct      = existing?.loadPercentage ?? 0
                  const barColor: 'error' | 'warning' | 'success' =
                    pct > 80 ? 'error' : pct > 60 ? 'warning' : 'success'

                  return (
                    <TableRow key={ups.upsId} hover
                      sx={{ bgcolor: existing ? 'action.selected' : undefined }}
                    >
                      <TableCell sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{ups.upsName}</TableCell>
                      <TableCell sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
                        {ups.capacity} {ups.unit}
                      </TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          type="number"
                          placeholder="e.g. 120"
                          sx={{ width: 120 }}
                          slotProps={{
                            htmlInput: {
                              min: 0, step: 0.1,
                              'data-grid': 'ups',
                              'data-row': masters.indexOf(ups),
                              'data-col': 0,
                            } as React.InputHTMLAttributes<HTMLInputElement>,
                          }}
                          onKeyDown={onGridKeyDown}
                          onPaste={e => handlePaste(e.nativeEvent)}
                          {...register(`${ups.upsId}.load`)}
                        />
                      </TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          placeholder="optional"
                          sx={{ width: '100%', minWidth: 160 }}
                          {...register(`${ups.upsId}.remarks`)}
                        />
                      </TableCell>
                      <TableCell>
                        {existing ? (
                          <Box sx={{ minWidth: 80 }}>
                            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.25 }}>
                              <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                {existing.currentLoad} kW
                              </Typography>
                              <Typography variant="caption" color={barColor === 'error' ? 'error' : barColor === 'warning' ? 'warning.main' : 'success.main'}>
                                {pct.toFixed(0)}%
                              </Typography>
                            </Stack>
                            <LinearProgress variant="determinate" value={Math.min(pct, 100)}
                              color={barColor} sx={{ height: 5, borderRadius: 3 }} />
                          </Box>
                        ) : (
                          <Typography variant="caption" color="text.disabled">—</Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </>
            ))}
          </TableBody>
        </Table>
      </Box>

      {/* Single Save button */}
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <Button
          type="submit"
          variant="contained"
          size="medium"
          startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
          disabled={isSubmitting || !isDirty}
        >
          {isSubmitting ? 'Saving…' : 'Save All UPS Readings'}
        </Button>
        {!isDirty && filled > 0 && (
          <Typography variant="caption" color="success.main" sx={{ fontWeight: 600 }}>
            ✓ All changes saved
          </Typography>
        )}
      </Stack>
    </Box>
  )
}
