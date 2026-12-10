import { useEffect, useRef } from 'react'
import {
  Box, Button, Stack, Typography,
  Table, TableBody, TableCell, TableHead, TableRow,
  Chip, Alert, MenuItem, Select, CircularProgress, TextField,
} from '@mui/material'
import SaveIcon  from '@mui/icons-material/Save'
import CheckIcon from '@mui/icons-material/Check'
import { useForm, Controller } from 'react-hook-form'
import { useEquipmentMasters, useEquipmentStatuses, useSaveEquipmentStatus } from '../../../shared/api/hooks'
import type { EquipmentMaster, EquipmentStatus } from '../../../shared/types/api.types'
import dayjs from 'dayjs'
import { useExcelFillStore, emptySectionResult, fillField, findByName } from '../excelFillStore'

interface Props { siteId: string; date: string }

// Status values sent to the API are uppercase (backend enum).
// Labels shown to the operator match the log sheet.
const STATUS_OPTIONS = ['NORMAL', 'FAULT', 'BREAKDOWN', 'MAINTENANCE'] as const
type EquipStatus = typeof STATUS_OPTIONS[number]

const STATUS_LABEL: Record<EquipStatus, string> = {
  NORMAL: 'Normal', FAULT: 'Fault', BREAKDOWN: 'Breakdown', MAINTENANCE: 'Maintenance',
}
const STATUS_COLOR: Record<EquipStatus, 'success' | 'warning' | 'error' | 'info'> = {
  NORMAL: 'success', FAULT: 'warning', BREAKDOWN: 'error', MAINTENANCE: 'info',
}

// All possible columns in sheet order — keyed by equipment_type.
// A column is shown only if the site has a master of that type, so
// HYDRB.D shows 5 columns and HYDRB.E shows 6.
// Transformer status uses XFMR_STATUS (not TRANSFORMER) so that sites without
// transformers don't get transformer inputs in the Consumption section.
const ALL_COLUMNS: { label: string; type: string }[] = [
  { label: 'UPS',              type: 'UPS'          },
  { label: 'Transformer',      type: 'XFMR_STATUS'  },
  { label: 'Diesel Generator', type: 'DG'           },
  { label: 'HVAC High Side',   type: 'HVAC_HIGH'    },
  { label: 'HVAC Low Side',    type: 'HVAC_LOW'     },
  { label: 'Lifts',            type: 'LIFT'         },
]

// form: keyed by equipment_id
type EquipFormValues = Record<string, { status: string; remarks: string }>

export function EquipmentSection({ siteId, date }: Props) {
  const { data: masters  = [] } = useEquipmentMasters(siteId)
  const { data: statuses = [], isFetched: statusesFetched } = useEquipmentStatuses(siteId, date, date)
  const save = useSaveEquipmentStatus()

  const equipList = masters as EquipmentMaster[]
  const statusList = statuses as EquipmentStatus[]

  // index by equipment_id
  const statusByEquip = Object.fromEntries(statusList.map(s => [s.equipment_id, s]))
  // index master by equipment_type for quick column lookup
  const masterByType  = Object.fromEntries(equipList.map(e => [e.equipment_type, e]))
  // Only the columns this site has a master for
  const COLUMNS = ALL_COLUMNS.filter(c => masterByType[c.type])

  const filled = equipList.filter(e => statusByEquip[e.equipment_id]).length

  const buildDefaults = (): EquipFormValues =>
    Object.fromEntries(
      equipList.map(e => [
        e.equipment_id,
        {
          status:  statusByEquip[e.equipment_id]?.status  ?? 'NORMAL',
          remarks: statusByEquip[e.equipment_id]?.remarks ?? '',
        },
      ])
    )

  const { control, register, handleSubmit, reset, getValues, setValue, formState: { isDirty, isSubmitting } } =
    useForm<EquipFormValues>({ defaultValues: buildDefaults() })

  // Reset whenever the masters or saved statuses change (not just on length),
  // so the Select never holds an undefined value after data loads.
  useEffect(() => { reset(buildDefaults()) }, [date, siteId, equipList.length, statusList.length])

  // Excel review fill: a status counts as empty when nothing is saved for the day yet
  const fill = useExcelFillStore(s => s.fill)
  const reportSection = useExcelFillStore(s => s.reportSection)
  const appliedFillId = useRef<number | null>(null)
  useEffect(() => {
    if (!fill || fill.siteId !== siteId || fill.day.date !== date) return
    if (equipList.length === 0 || !statusesFetched || appliedFillId.current === fill.id) return
    appliedFillId.current = fill.id
    const result = emptySectionResult()
    const get = (p: string) => String(getValues(p as never) ?? '')
    const set = (p: string, v: string) => setValue(p as never, v as never, { shouldDirty: true })
    for (const row of fill.day.equipment) {
      // Match by type code first, then by name, since seeded type codes vary between sites
      const master = equipList.find(e => e.equipment_type === row.equipmentType)
        ?? findByName(equipList, e => e.equipment_name, row.category)
      const label = `${row.category} status`
      if (!master) { result.unmatched.push(row.category); continue }
      if (!(STATUS_OPTIONS as readonly string[]).includes(row.status)) {
        result.notes.push(`${label}: file value "${row.status}" is not a status this app accepts`)
        continue
      }
      const saved = statusByEquip[master.equipment_id]?.status
      fillField(
        { getValue: get, setValue: set, result },
        `${master.equipment_id}.status`, label, row.status,
        // Empty = nothing saved for today yet, so the default NORMAL does not block the fill
        saved ?? '',
      )
    }
    reportSection('equipment', result)
  }, [fill, siteId, date, equipList, statusList, statusesFetched, getValues, setValue, reportSection])

  const onSubmit = async (data: EquipFormValues) => {
    await Promise.all(
      equipList.map(e =>
        save.mutateAsync({
          statusDate:  date,
          equipmentId: e.equipment_id,
          status:      data[e.equipment_id].status,
          remarks:     data[e.equipment_id].remarks || undefined,
        })
      )
    )
    reset(data)
  }

  if (equipList.length === 0)
    return <Alert severity="info">No equipment configured for this site.</Alert>

  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)}>
      {/* Summary bar */}
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Typography variant="caption" color="text.secondary">
          {filled} of {equipList.length} updated for {dayjs(date).format('DD MMM YYYY')}
        </Typography>
        {filled === equipList.length && (
          <Chip label="All Saved" color="success" size="small" icon={<CheckIcon />} />
        )}
      </Stack>

      {/* ── Grid table: columns = categories, rows = status + remarks ── */}
      <Box sx={{ overflowX: 'auto', mb: 2 }}>
        <Table
          size="small"
          sx={{
            tableLayout: 'fixed',
            minWidth: 700,
            '& th, & td': { textAlign: 'center' },
          }}
        >
          {/* Header row — blue like log sheet */}
          <TableHead>
            <TableRow>
              <TableCell
                sx={{
                  bgcolor: '#1565c0', color: '#fff',
                  fontWeight: 800, fontSize: '0.78rem',
                  letterSpacing: 0.8, width: 140,
                  textAlign: 'left !important' as 'left',
                }}
              >
                EQUIPMENT STATUS
              </TableCell>
              {COLUMNS.map(col => (
                <TableCell
                  key={col.type}
                  sx={{
                    bgcolor: '#1565c0', color: '#fff',
                    fontWeight: 800, fontSize: '0.78rem',
                    letterSpacing: 0.5,
                    textTransform: 'uppercase',
                  }}
                >
                  {col.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {/* Status row */}
            <TableRow hover>
              <TableCell
                sx={{
                  fontWeight: 700, fontSize: '0.82rem',
                  bgcolor: 'action.hover',
                  textAlign: 'left !important' as 'left',
                  pl: 2,
                }}
              >
                Status
              </TableCell>
              {COLUMNS.map(col => {
                const equip = masterByType[col.type]
                if (!equip) return <TableCell key={col.type} sx={{ color: 'text.disabled' }}>—</TableCell>
                return (
                  <TableCell key={col.type} sx={{ py: 0.5 }}>
                    <Controller
                      name={`${equip.equipment_id}.status`}
                      control={control}
                      render={({ field }) => (
                        <Select
                          {...field}
                          value={STATUS_OPTIONS.includes(field.value as EquipStatus) ? field.value : 'NORMAL'}
                          size="small"
                          fullWidth
                          sx={{ fontSize: '0.82rem' }}
                          renderValue={val => (
                            <Chip
                              size="small"
                              label={STATUS_LABEL[val as EquipStatus] ?? String(val)}
                              color={STATUS_COLOR[val as EquipStatus] ?? 'default'}
                              sx={{ fontWeight: 700, fontSize: '0.75rem', pointerEvents: 'none', width: '100%' }}
                            />
                          )}
                        >
                          {STATUS_OPTIONS.map(s => (
                            <MenuItem key={s} value={s}>
                              <Chip
                                size="small"
                                label={STATUS_LABEL[s]}
                                color={STATUS_COLOR[s]}
                                sx={{ fontSize: '0.75rem', width: '100%' }}
                              />
                            </MenuItem>
                          ))}
                        </Select>
                      )}
                    />
                  </TableCell>
                )
              })}
            </TableRow>

            {/* Remarks row */}
            <TableRow>
              <TableCell
                sx={{
                  fontWeight: 600, fontSize: '0.78rem',
                  color: 'text.secondary',
                  textAlign: 'left !important' as 'left',
                  pl: 2,
                }}
              >
                Remarks
              </TableCell>
              {COLUMNS.map(col => {
                const equip = masterByType[col.type]
                if (!equip) return <TableCell key={col.type} />
                return (
                  <TableCell key={col.type} sx={{ py: 0.5 }}>
                    <TextField
                      size="small"
                      placeholder="optional"
                      fullWidth
                      multiline
                      rows={2}
                      sx={{ fontSize: '0.78rem' }}
                      {...register(`${equip.equipment_id}.remarks`)}
                    />
                  </TableCell>
                )
              })}
            </TableRow>
          </TableBody>
        </Table>
      </Box>

      {/* Save */}
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <Button
          type="submit"
          variant="contained"
          size="medium"
          startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
          disabled={isSubmitting || !isDirty}
        >
          {isSubmitting ? 'Saving…' : 'Save Equipment Status'}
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
