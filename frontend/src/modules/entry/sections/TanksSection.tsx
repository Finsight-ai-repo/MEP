import { useEffect, useRef } from 'react'
import {
  Box, Button, Stack, TextField, Typography, InputAdornment,
  Table, TableBody, TableCell, TableHead, TableRow,
  Chip, Alert, LinearProgress, CircularProgress,
} from '@mui/material'
import SaveIcon  from '@mui/icons-material/Save'
import CheckIcon from '@mui/icons-material/Check'
import { useForm } from 'react-hook-form'
import { useTankMasters, useTankReadings, useSaveTankReading } from '../../../shared/api/hooks'
import { useExcelFillStore, emptySectionResult, fillField, findByName } from '../excelFillStore'
import dayjs from 'dayjs'

interface Props { siteId: string; date: string }

// Form stores status% per tank (the only thing operator enters)
type TankFormValues = Record<string, { statusPct: string; remarks: string }>

// Status% thresholds for colour
function barColor(pct: number): 'error' | 'warning' | 'success' {
  if (pct < 15) return 'error'
  if (pct < 30) return 'warning'
  return 'success'
}
function pctColor(pct: number) {
  if (pct < 15) return 'error.main'
  if (pct < 30) return 'warning.main'
  return 'success.main'
}

export function TanksSection({ siteId, date }: Props) {
  const { data: masters = [] }  = useTankMasters(siteId)
  const { data: readings = [], isFetched: readingsFetched } = useTankReadings(siteId, date, date)
  const save = useSaveTankReading()

  const readingByTank = Object.fromEntries(readings.map(r => [r.tankId, r]))
  const filled = masters.filter(m => readingByTank[m.tankId]).length
  // HYDRB.E-style sites: operator enters volume (kL) directly, not a percentage
  const allVolumeMode = masters.length > 0 && masters.every(m => m.inputMode === 'VOLUME')

  // Existing reading → show saved fill% as the default value in input
  const buildDefaults = (): TankFormValues =>
    Object.fromEntries(
      masters.map(m => [
        m.tankId,
        {
          statusPct: readingByTank[m.tankId]
            ? String(m.inputMode === 'VOLUME'
                ? readingByTank[m.tankId].currentLevel
                : readingByTank[m.tankId].fillPercentage)
            : '',
          remarks: readingByTank[m.tankId]?.remarks ?? '',
        },
      ])
    )

  const { register, handleSubmit, reset, watch, getValues, setValue, formState: { isDirty, isSubmitting } } =
    useForm<TankFormValues>({ defaultValues: buildDefaults() })

  useEffect(() => { reset(buildDefaults()) }, [date, siteId, readings.length])

  // Excel review fill: applies the uploaded file to EMPTY status fields only
  const fill = useExcelFillStore(s => s.fill)
  const reportSection = useExcelFillStore(s => s.reportSection)
  const appliedFillId = useRef<number | null>(null)
  useEffect(() => {
    if (!fill || fill.siteId !== siteId || fill.day.date !== date) return
    if (masters.length === 0 || !readingsFetched || appliedFillId.current === fill.id) return
    appliedFillId.current = fill.id
    const result = emptySectionResult()
    for (const row of fill.day.tanks) {
      const tank = findByName(masters, m => m.tankName, row.name)
      if (!tank) { result.unmatched.push(row.name); continue }
      fillField(
        { getValue: p => String(getValues(p as never) ?? ''), setValue: (p, v) => setValue(p as never, v as never, { shouldDirty: true }), result },
        `${tank.tankId}.statusPct`, `${tank.tankName} status %`, String(row.statusPct),
      )
    }
    reportSection('tanks', result)
  }, [fill, siteId, date, masters, readingsFetched, getValues, setValue, reportSection])

  const onSubmit = async (data: TankFormValues) => {
    const tasks = masters
      .filter(m => data[m.tankId]?.statusPct !== '')
      .map(m => {
        const entered = parseFloat(data[m.tankId].statusPct)
        // VOLUME tanks: operator types the volume directly (kL / L) — store as-is.
        // PERCENT tanks: convert status% to volume: capacity × (% / 100).
        const currentLevel = m.inputMode === 'VOLUME'
          ? entered
          : parseFloat(((m.capacity * entered) / 100).toFixed(2))
        return save.mutateAsync({
          readingDate:  date,
          tankId:       m.tankId,
          currentLevel,
          remarks: data[m.tankId].remarks || undefined,
        })
      })
    await Promise.all(tasks)
    reset(data)
  }

  if (masters.length === 0)
    return <Alert severity="info">No tanks configured for this site.</Alert>

  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Typography variant="caption" color="text.secondary">
          {filled} of {masters.length} tanks entered for {dayjs(date).format('DD MMM YYYY')}
        </Typography>
        {filled === masters.length && (
          <Chip label="All Saved" color="success" size="small" icon={<CheckIcon />} />
        )}
      </Stack>

      <Box sx={{ overflowX: 'auto', mb: 2 }}>
        <Table size="small" sx={{ tableLayout: 'fixed', minWidth: 640 }}>
          <TableHead>
            <TableRow sx={{ bgcolor: 'action.hover' }}>
              <TableCell sx={{ width: 200, fontWeight: 700 }}>Tank</TableCell>
              <TableCell sx={{ width: 110, fontWeight: 700 }}>Capacity</TableCell>
              <TableCell sx={{ width: 140, fontWeight: 700 }}>
                {allVolumeMode ? 'Volume Entered' : 'Status %'}
              </TableCell>
              <TableCell sx={{ width: 140, fontWeight: 700 }}>Volume (kL)</TableCell>
              <TableCell sx={{ width: 160, fontWeight: 700 }}>Level Bar</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Remarks</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {masters.map(t => {
              const existing  = readingByTank[t.tankId]
              const rawPct    = watch(`${t.tankId}.statusPct` as keyof TankFormValues) as unknown as string
              // live-computed values while typing
              const isVolume  = t.inputMode === 'VOLUME'
              const typed     = rawPct !== '' && rawPct !== undefined ? parseFloat(rawPct) : undefined
              // VOLUME: volume is typed, % is derived from capacity (for the bar only)
              // PERCENT: % is typed, volume is derived from capacity
              const livePct   = isVolume
                ? (typed !== undefined ? (typed / t.capacity) * 100
                   : existing?.fillPercentage)
                : (typed ?? existing?.fillPercentage)
              const liveVol   = isVolume
                ? (typed ?? existing?.currentLevel)
                : (livePct !== undefined ? parseFloat(((t.capacity * livePct) / 100).toFixed(2)) : undefined)
              const bc        = livePct !== undefined ? barColor(livePct) : 'success'

              return (
                <TableRow key={t.tankId} hover
                  sx={{ bgcolor: existing ? 'action.selected' : undefined }}
                >
                  {/* Tank name */}
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.83rem' }}>
                    {t.tankName}
                  </TableCell>

                  {/* Capacity — read-only */}
                  <TableCell sx={{ bgcolor: 'action.hover' }}>
                    <Typography variant="body2" sx={{
                      fontWeight: 700, color: 'primary.main',
                      fontVariantNumeric: 'tabular-nums',
                    }}>
                      {t.capacity} kL
                    </Typography>
                  </TableCell>

                  {/* Status % — the ONLY input */}
                  <TableCell>
                    <TextField
                      size="small"
                      type="number"
                      placeholder={isVolume ? 'e.g. 85.5' : 'e.g. 90'}
                      sx={{ width: 120 }}
                      slotProps={{
                        htmlInput: isVolume
                          ? { min: 0, step: 'any' }
                          : { min: 0, max: 100, step: 1 },
                        input: {
                          endAdornment: (
                            <InputAdornment position="end">
                              <Typography variant="caption" color="text.secondary">
                                {isVolume ? t.unit : '%'}
                              </Typography>
                            </InputAdornment>
                          ),
                        },
                      }}
                      {...register(`${t.tankId}.statusPct`)}
                    />
                  </TableCell>

                  {/* Volume — derived live */}
                  <TableCell sx={{ bgcolor: 'action.hover' }}>
                    {liveVol !== undefined ? (
                      <Typography variant="body2" sx={{
                        fontWeight: 700, fontVariantNumeric: 'tabular-nums',
                        color: pctColor(livePct!),
                      }}>
                        {liveVol.toLocaleString('en-IN', { maximumFractionDigits: 2 })} kL
                      </Typography>
                    ) : (
                      <Typography variant="caption" color="text.disabled">—</Typography>
                    )}
                  </TableCell>

                  {/* Fill bar */}
                  <TableCell>
                    {livePct !== undefined ? (
                      <Box sx={{ minWidth: 120 }}>
                        <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.3 }}>
                          <Typography variant="caption" color="text.secondary">
                            {livePct.toFixed(0)}%
                          </Typography>
                          <Chip
                            size="small"
                            label={livePct < 15 ? 'CRITICAL' : livePct < 30 ? 'LOW' : 'NORMAL'}
                            color={bc}
                            sx={{ height: 16, fontSize: '0.6rem' }}
                          />
                        </Stack>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(livePct, 100)}
                          color={bc}
                          sx={{ height: 7, borderRadius: 4 }}
                        />
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.disabled">—</Typography>
                    )}
                  </TableCell>

                  {/* Remarks */}
                  <TableCell>
                    <TextField
                      size="small"
                      placeholder="optional"
                      sx={{ width: '100%', minWidth: 120 }}
                      {...register(`${t.tankId}.remarks`)}
                    />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Box>

      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <Button
          type="submit"
          variant="contained"
          size="medium"
          startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
          disabled={isSubmitting || !isDirty}
        >
          {isSubmitting ? 'Saving…' : 'Save All Tank Status'}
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
