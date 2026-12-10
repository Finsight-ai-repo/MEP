import { useEffect, useRef } from 'react'
import {
  Box, Button, Stack, TextField, Typography,
  Table, TableBody, TableCell, TableHead, TableRow,
  Alert, CircularProgress, Chip,
} from '@mui/material'
import SaveIcon  from '@mui/icons-material/Save'
import CheckIcon from '@mui/icons-material/Check'
import { useForm } from 'react-hook-form'
import {
  usePowerMasters, usePowerReadings,
  useSavePowerReading, usePreviousPowerReadings,
} from '../../../shared/api/hooks'
import { onGridKeyDown, handleGridPaste } from '../../../shared/grid/gridNav'
import type { PowerMeterMaster } from '../../../shared/types/api.types'
import dayjs from 'dayjs'
import { ExcelUpload } from '../../../shared/components/ExcelUpload'
import { usePowerExcelUpload } from '../hooks/usePowerExcelUpload'
import { useExcelFillStore, emptySectionResult, fillField, findByName } from '../excelFillStore'

interface Props { siteId: string; date: string }

// ── category colours ──────────────────────────────────────────────────────────
const CAT_COLOR: Record<string, string> = {
  'UTILITY POWER':                 '#42a5f5',
  'DATA CENTER':                   '#26c6da',
  'UPS':                           '#7e57c2',
  'External Utilities raw power':  '#42a5f5',
  'HVAC high side':                '#26c6da',
  'Raw Power & Lighting':          '#ffa726',
  'AHU':                           '#66bb6a',
  'PAC, Critical AC':              '#ab47bc',
  'Workstation (IT UPS IDF S-2)':  '#29b6a6',
  'LAB UPS':                       '#7e57c2',
  'IT UPS (IDF) S-1':              '#26a69a',
  'Emergency UPS':                 '#ef5350',
  'Kitchen Raw Power':             '#ff7043',
}
const catColor = (cat: string) => CAT_COLOR[cat] ?? '#78909c'

// ── group by category, preserving display_order ───────────────────────────────
function groupByCategory(masters: PowerMeterMaster[]) {
  const map = new Map<string, PowerMeterMaster[]>()
  for (const m of masters) {
    const cat = m.category || 'Other'
    if (!map.has(cat)) map.set(cat, [])
    map.get(cat)!.push(m)
  }
  return Array.from(map.entries()).map(([cat, items]) => ({ cat, items }))
}

type PowerFormValues = Record<string, { initial: string; final: string; remarks: string }>

const fmt = (c: number) => (c % 1 === 0 ? c.toFixed(0) : parseFloat(c.toFixed(3)).toString())

// Consumption per reading mode (matches the database formula
// consumption = (closing - opening) x multiplier, with opening = 0 for VALUE)
function calcConsumption(
  mode: PowerMeterMaster['readingMode'],
  previous: number | undefined,
  present: string,
  mf: number,
): string | null {
  const p = parseFloat(present)
  if (isNaN(p)) return null
  if (mode === 'VALUE') return fmt(p * mf)
  if (previous === undefined || p < previous) return null
  return fmt((p - previous) * mf)
}

export function PowerSection({ siteId, date }: Props) {
  const { data: masters      = [] } = usePowerMasters(siteId)
  const { data: readings     = [], isFetched: readingsFetched } = usePowerReadings(siteId, date, date)
  const { data: prevReadings = {} } = usePreviousPowerReadings(siteId, date)
  const save = useSavePowerReading()

  const readingByMeter = Object.fromEntries(readings.map(r => [r.meterId, r]))
  // HYDRB.E: all VALUE → single Reading column
  const allValueMode = masters.length > 0 && masters.every(m => m.readingMode === 'VALUE')
  // Show the Previous column whenever any feeder needs it
  const hasPrevPresent = masters.some(m => m.readingMode !== 'VALUE')
  // MF is only needed when a feeder's entered value must be scaled.
  // Values already calculated on the sheet (multiplier 1 everywhere) hide it.
  const showMf = masters.some(m => m.multiplier !== 1)
  const filled = masters.filter(m => readingByMeter[m.meterId]).length
  const groups = groupByCategory(masters)

  // Previous / Initial = today's saved opening, else the last saved closing
  const getPrevious = (meterId: string): number | undefined =>
    readingByMeter[meterId]?.openingReading ?? prevReadings[meterId]

  const buildDefaults = (): PowerFormValues =>
    Object.fromEntries(
      masters.map(m => [
        m.meterId,
        {
          initial: String(readingByMeter[m.meterId]?.openingReading ?? prevReadings[m.meterId] ?? ''),
          final:   String(readingByMeter[m.meterId]?.closingReading ?? ''),
          remarks: readingByMeter[m.meterId]?.remarks ?? '',
        },
      ])
    )

  const { register, handleSubmit, reset, watch, getValues, setValue, formState: { isDirty, isSubmitting } } =
    useForm<PowerFormValues>({ defaultValues: buildDefaults() })

  // Excel review fill: applies the uploaded file to EMPTY initial/final fields only
  const fill = useExcelFillStore(s => s.fill)
  const reportSection = useExcelFillStore(s => s.reportSection)
  const appliedFillId = useRef<number | null>(null)
  useEffect(() => {
    if (!fill || fill.siteId !== siteId || fill.day.date !== date) return
    if (masters.length === 0 || !readingsFetched || appliedFillId.current === fill.id) return
    appliedFillId.current = fill.id
    const result = emptySectionResult()
    const get = (p: string) => String(getValues(p as never) ?? '')
    const set = (p: string, v: string) => setValue(p as never, v as never, { shouldDirty: true })
    for (const row of fill.day.meters) {
      const meter = findByName(masters, m => m.meterName, row.name)
      if (!meter) { result.unmatched.push(row.name); continue }
      const isValue = meter.readingMode === 'VALUE'
      // VALUE meters only use the closing reading; others also take the opening reading
      if (!isValue) {
        fillField({ getValue: get, setValue: set, result }, `${meter.meterId}.initial`, `${meter.meterName} initial`, String(row.initial))
      }
      fillField({ getValue: get, setValue: set, result }, `${meter.meterId}.final`, `${meter.meterName} final`, String(row.final))
      if (meter.multiplier !== row.multiplier) {
        result.notes.push(`${meter.meterName}: file multiplier ${row.multiplier} differs from site multiplier ${meter.multiplier}`)
      }
    }
    reportSection('power', result)
  }, [fill, siteId, date, masters, readingsFetched, getValues, setValue, reportSection])

  const { handleExcelData } = usePowerExcelUpload(masters, setValue)

  // Excel-style paste: a value pasted into row N fills rows N, N+1, ...
  // Grid row index = position in the masters list (see the input's data-row).
  const handlePaste = (event: ClipboardEvent) =>
    handleGridPaste(
      event,
      (_grid, row, _col, value) => {
        const meter = masters[row]
        if (!meter || value === '' || isNaN(Number(value))) return
        setValue(`${meter.meterId}.final`, value, { shouldDirty: true })
      },
      masters.length,
      1,
    )

  useEffect(() => { reset(buildDefaults()) }, [date, siteId, readings.length])

  const onSubmit = async (data: PowerFormValues) => {
    const tasks = masters
      .filter(m => data[m.meterId]?.final !== '')
      .map(m => {
        const isValue = m.readingMode === 'VALUE'
        const previous = getPrevious(m.meterId)
        return save.mutateAsync({
          readingDate:    date,
          meterId:        m.meterId,
          // VALUE: no previous reading — stored as opening 0, closing = the value
          openingReading: isValue ? 0 : (previous ?? parseFloat(data[m.meterId].initial || '0')),
          closingReading: parseFloat(data[m.meterId].final),
          multiplier:     m.multiplier,
          remarks:        data[m.meterId].remarks || undefined,
        })
      })
    await Promise.all(tasks)
    reset(data)
  }

  if (masters.length === 0)
    return <Alert severity="info">No power meters configured for this site.</Alert>

  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {filled} of {masters.length} feeders entered for {dayjs(date).format('DD MMM YYYY')}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <ExcelUpload
            onDataParsed={handleExcelData}
            buttonText="Upload Excel"
            buttonVariant="outlined"
            buttonSize="small"
          />
          {filled === masters.length && (
            <Chip label="All Saved" color="success" size="small" icon={<CheckIcon />} />
          )}
        </Stack>
      </Stack>

      <Box sx={{ overflowX: 'auto', mb: 2 }}>
        <Table size="small" sx={{ tableLayout: 'fixed', minWidth: 860 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: 'action.hover' }}>
              <TableCell sx={{ width: 185, fontWeight: 700 }}>Category</TableCell>
              <TableCell sx={{ width: 220, fontWeight: 700 }}>Feeder Name</TableCell>


              {hasPrevPresent && (
                <TableCell sx={{ width: 148, fontWeight: 700 }}>Previous reading</TableCell>
              )}
              <TableCell sx={{ width: 148, fontWeight: 700 }}>
                {allValueMode ? 'Reading' : 'Present Reading'}
              </TableCell>
              {showMf && <TableCell sx={{ width: 68, fontWeight: 700 }}>MF</TableCell>}
              <TableCell sx={{ width: 110, fontWeight: 700 }}>Consumption</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Remarks</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {groups.map(({ cat, items }) =>
              items.map((m, idx) => {
                const existing = readingByMeter[m.meterId]
                const isValue  = m.readingMode === 'VALUE'
                const previous = getPrevious(m.meterId)
                const locked   = previous !== undefined
                const presentVal  = (watch(`${m.meterId}.final`) as string) ?? ''
                const previousVal = (watch(`${m.meterId}.initial`) as string) ?? ''
                const effectivePrev = locked
                  ? previous
                  : (previousVal === '' ? undefined : parseFloat(previousVal))
                const preview = calcConsumption(m.readingMode, effectivePrev, presentVal, m.multiplier)
                const saved   = existing?.consumption
                const color   = catColor(cat)

                return (
                  <TableRow key={m.meterId} hover sx={{ bgcolor: existing ? 'action.selected' : undefined }}>

                    {idx === 0 && (
                      <TableCell
                        rowSpan={items.length}
                        sx={{
                          verticalAlign: 'middle', fontWeight: 700, fontSize: '0.78rem',
                          lineHeight: 1.4, borderLeft: `3px solid ${color}`,
                          bgcolor: `${color}12`, color, px: 1.5,
                        }}
                      >
                        {cat}
                      </TableCell>
                    )}

                    <TableCell sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                      {m.meterName}
                    </TableCell>

                    {/* Previous reading — only rendered when the site has previous/present feeders,
                        matching the header so columns stay aligned */}
                    {hasPrevPresent && (
                    <TableCell sx={{ bgcolor: isValue ? undefined : (locked ? 'action.hover' : undefined) }}>
                      {isValue ? (
                        <Typography variant="caption" color="text.disabled">—</Typography>
                      ) : locked ? (
                        <Typography variant="body2" sx={{
                          fontVariantNumeric: 'tabular-nums', color: 'text.secondary',
                          fontSize: '0.82rem', pl: 0.5,
                        }}>
                          {previous!.toLocaleString('en-IN', { maximumFractionDigits: 4 })}
                        </Typography>
                      ) : (
                        <TextField
                          size="small" type="number" placeholder="Enter previous"
                          sx={{ width: 136 }}
                          slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                          {...register(`${m.meterId}.initial`)}
                        />
                      )}
                    </TableCell>
                    )}

                    {/* Present reading — the single Reading for VALUE meters */}
                    <TableCell>
                      <TextField
                        size="small" type="number"
                        placeholder={isValue ? 'Enter value' : 'Enter reading'}
                        sx={{ width: 136 }}
                        slotProps={{
                          htmlInput: {
                            min: 0, step: 'any',
                            // Grid position for Enter-to-next-row and paste-down
                            'data-grid': 'power',
                            'data-row': masters.indexOf(m),
                            'data-col': 0,
                          } as React.InputHTMLAttributes<HTMLInputElement>,
                        }}
                        onKeyDown={onGridKeyDown}
                        onPaste={e => handlePaste(e.nativeEvent)}
                        {...register(`${m.meterId}.final`)}
                      />
                    </TableCell>


                    {/* MF — read-only; hidden when no feeder needs scaling, matching the header */}
                    {showMf && (
                    <TableCell sx={{ bgcolor: 'action.hover' }}>
                      <Typography variant="body2" sx={{
                        fontWeight: 700, pl: 0.5,
                        color: m.multiplier > 1 ? 'primary.main' : 'text.secondary',
                        fontVariantNumeric: 'tabular-nums',
                      }}>
                        {m.multiplier.toLocaleString()}
                      </Typography>
                    </TableCell>
                    )}

                    {/* Consumption — live preview or saved */}
                    <TableCell>
                      {preview !== null ? (
                        <Typography variant="body2" sx={{
                          fontWeight: 700, color: 'primary.main', fontVariantNumeric: 'tabular-nums',
                        }}>
                          {preview}
                        </Typography>
                      ) : saved != null ? (
                        <Typography variant="body2" sx={{
                          fontWeight: 700, color: 'text.primary', fontVariantNumeric: 'tabular-nums',
                        }}>
                          {parseFloat(saved.toFixed(3)).toString()}
                        </Typography>
                      ) : (
                        <Typography variant="caption" color="text.disabled">—</Typography>
                      )}
                    </TableCell>

                    <TableCell>
                      <TextField
                        size="small" placeholder="optional"
                        sx={{ width: '100%', minWidth: 110 }}
                        {...register(`${m.meterId}.remarks`)}
                      />
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </Box>

      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <Button
          type="submit" variant="contained" size="medium"
          startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
          disabled={isSubmitting || !isDirty}
        >
          {isSubmitting ? 'Saving…' : 'Save All Power Readings'}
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
