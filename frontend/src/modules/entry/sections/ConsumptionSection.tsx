import { useEffect, useRef } from 'react'
import {
  Box, Button, Divider, Stack, TextField, Typography,
  Table, TableBody, TableCell, TableHead, TableRow,
  Chip, CircularProgress, InputAdornment,
} from '@mui/material'
import SaveIcon         from '@mui/icons-material/Save'
import CheckIcon        from '@mui/icons-material/Check'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import FunctionsIcon    from '@mui/icons-material/Functions'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { useForm }      from 'react-hook-form'
import {
  useUpsReadings,
  useConsumptionSummary,
  useSaveConsumptionSummary,
  useSaveWaterReading,
  useWaterReadings,
  usePowerReadings,
  usePowerMasters,
  useEquipmentMasters,
} from '../../../shared/api/hooks'

import { useExcelFillStore, emptySectionResult, fillField } from '../excelFillStore'
import { CONSUMPTION_FIELDS, CONSUMPTION_LABELS } from '../../../shared/utils/hydrbBWorkbook'

interface Props { siteId: string; date: string }

// ── UPS name → load group ─────────────────────────────────────────────────────
// Matches both naming styles in use: HYDRB.B ("IT UPS S1", "LAB UPS PANEL-1")
// and HYDRB.E ("600 KVA IDF UPS-1-S1", "2800 KVA LAB UPS-1").
type UpsGroup = 'DATA_CENTER' | 'LAB' | 'IDF' | 'EMERGENCY' | 'WORKSTATION'
function upsGroup(name: string): UpsGroup | null {
  const n = name.toUpperCase()
  if (n.includes('DATA CENTER'))                                 return 'DATA_CENTER'
  if (n.includes('LAB'))                                         return 'LAB'
  if (n.includes('IDF') || n.includes('IT UPS'))                 return 'IDF'
  if (n.includes('EMERGENCY'))                                   return 'EMERGENCY'
  if (n.includes('WORKSTATION') || n.includes('WORK STATION'))   return 'WORKSTATION'
  return null
}

// ── number formatting ─────────────────────────────────────────────────────────
function fmt(v: number | null | undefined, dec = 2): string {
  if (v == null || isNaN(v)) return '—'
  return v % 1 === 0
    ? v.toLocaleString('en-IN')
    : v.toLocaleString('en-IN', { maximumFractionDigits: dec })
}

// ── form ──────────────────────────────────────────────────────────────────────
// Only true inputs are in the form. Values that come from the Power, UPS
// and Equipment sections are calculated and never typed here.
interface ConsumptionForm {
  transformer1Consumption: string
  transformer2Consumption: string
  dieselConsumption:       string
  hsdStock:                string
  solarGenerated:          string
  waterConsumption:        string
  coolingTowerConsumption: string
  stpWaterGeneration:      string
  hmwsReceived:            string
  foodWastage:             string
  roConsumption:           string
  tankerWaterReceived:     string
  remarks:                 string
}

// ── row components ────────────────────────────────────────────────────────────
function InputRow({
  label, unit, name, register,
}: {
  label: string
  unit: string
  name: keyof ConsumptionForm
  register: ReturnType<typeof useForm<ConsumptionForm>>['register']
}) {
  return (
    <TableRow hover>
      <TableCell sx={{ fontSize: '0.83rem', fontWeight: 500, pl: 2 }}>
        <Stack direction="row" sx={{ alignItems: 'center' }} spacing={0.5}>
          <EditOutlinedIcon sx={{ fontSize: 13, color: 'warning.main' }} />
          <span>{label}</span>
        </Stack>
      </TableCell>
      <TableCell sx={{ color: 'text.secondary', fontSize: '0.78rem', width: 60 }}>{unit}</TableCell>
      <TableCell sx={{ width: 190, py: 0.4 }}>
        <TextField
          size="small"
          type="number"
          placeholder="0"
          fullWidth
          slotProps={{
            htmlInput: { min: 0, step: 'any' },
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <Typography variant="caption" color="text.disabled">{unit}</Typography>
                </InputAdornment>
              ),
            },
          }}
          {...register(name)}
        />
      </TableCell>
    </TableRow>
  )
}

// Read-only row — value comes from another section
function AutoRow({ label, unit, value, source }: { label: string; unit: string; value: string; source?: string }) {
  return (
    <TableRow sx={{ bgcolor: 'action.hover' }}>
      <TableCell sx={{ fontSize: '0.83rem', fontWeight: 500, pl: 2 }}>
        <Stack direction="row" sx={{ alignItems: 'center' }} spacing={0.5}>
          <LockOutlinedIcon sx={{ fontSize: 12, color: 'text.disabled' }} />
          <span>{label}</span>
          {source && (
            <Typography variant="caption" color="text.disabled" sx={{ ml: 0.5 }}>
              ({source})
            </Typography>
          )}
        </Stack>
      </TableCell>
      <TableCell sx={{ color: 'text.secondary', fontSize: '0.78rem' }}>{unit}</TableCell>
      <TableCell sx={{
        fontWeight: 600, color: 'text.primary',
        fontVariantNumeric: 'tabular-nums',
        fontSize: '0.9rem', pr: 2, textAlign: 'right',
      }}>
        {value}
      </TableCell>
    </TableRow>
  )
}

// Calculated row — formula
function CalcRow({
  label, unit, value, highlight = false,
}: {
  label: string; unit: string; value: string; highlight?: boolean
}) {
  return (
    <TableRow sx={{ bgcolor: highlight ? 'primary.50' : 'grey.50' }}>
      <TableCell sx={{
        fontSize: '0.83rem', fontWeight: 800, pl: 2,
        color: highlight ? 'primary.main' : 'text.primary',
      }}>
        <Stack direction="row" sx={{ alignItems: 'center' }} spacing={0.5}>
          <FunctionsIcon sx={{ fontSize: 13, color: 'primary.main' }} />
          <span>{label}</span>
        </Stack>
      </TableCell>
      <TableCell sx={{ color: 'text.secondary', fontSize: '0.78rem' }}>{unit}</TableCell>
      <TableCell sx={{
        fontWeight: 800, color: 'primary.main',
        fontVariantNumeric: 'tabular-nums',
        fontSize: '0.95rem', pr: 2, textAlign: 'right',
      }}>
        {value}
      </TableCell>
    </TableRow>
  )
}

function SectionHeader({ label, color }: { label: string; color: string }) {
  return (
    <TableRow>
      <TableCell colSpan={3} sx={{
        py: 0.5, pl: 1.5,
        bgcolor: `${color}18`,
        borderLeft: `4px solid ${color}`,
        fontWeight: 800, fontSize: '0.72rem',
        letterSpacing: 1, textTransform: 'uppercase', color,
      }}>
        {label}
      </TableCell>
    </TableRow>
  )
}

// ── main component ────────────────────────────────────────────────────────────
export function ConsumptionSection({ siteId, date }: Props) {
  const { data: upsReadings      = [] } = useUpsReadings(siteId, date, date)
  const { data: saved, isFetched: summaryFetched } = useConsumptionSummary(siteId, date)
  const { data: waterReadings = [], isFetched: waterFetched } = useWaterReadings(siteId, date, date)
  const { data: powerReadings    = [] } = usePowerReadings(siteId, date, date)
  const { data: powerMasters     = [] } = usePowerMasters(siteId)
  const { data: equipmentMasters = [] } = useEquipmentMasters(siteId)
  const saveSummary                     = useSaveConsumptionSummary()
  const saveWater                       = useSaveWaterReading()

  const existingWater   = waterReadings[0]
  // Transformer kWh inputs are shown only for sites that enter transformer
  // energy directly. A site fed by TSSPDCL/UTILITY meters (HYDRB.E, HYDRB.D)
  // takes its energy from those meters, so the transformer rows are hidden.
  const hasTransformers = equipmentMasters.some(e => e.equipment_type === 'TRANSFORMER')
  const hasUtilityFeed  = powerMasters.some(m => /TSSPDCL|UTILITY/i.test(m.meterName))
  const showTransformerInputs = hasTransformers && !hasUtilityFeed

  // ── Power meter values (from the Power section, by meter name) ──────────────
  const meterValue = (name: string) =>
    powerReadings.find(r => r.meterName === name)?.consumption ?? 0
  const sumMeters = (pred: (name: string) => boolean) =>
    powerReadings
      .filter(r => pred(r.meterName))
      .reduce((acc, r) => acc + (r.consumption ?? 0), 0)

  // Sustain (LS) and Qualcomm (US) main incomer kWh, DG, and HSD
  // Sustain incomer: LS TSSPDCL-KWH on HYDRB.E/B; HYDRB.D has only UTILITY POWER
  const hasLsIncomer = powerReadings.some(r => r.meterName === 'LS TSSPDCL-KWH')
  const sustainKwh   = hasLsIncomer
    ? meterValue('LS TSSPDCL-KWH')
    : meterValue('UTILITY POWER')
  const sustainSource = hasLsIncomer ? 'LS TSSPDCL-KWH' : 'UTILITY POWER'
  const qualcommKwh  = meterValue('US TSSPDCL-KWH')
  const dgKwh        = sumMeters(n => /^DG-\d+$/.test(n))
  const sustainRmd   = meterValue('LS RMD 9800 KVA')
  const qualcommRmd  = meterValue('US RMD 9900 KVA')
  const hsdFromMeters = meterValue('LS HSD Consumption') + meterValue('US HSD Consumption')


  // ── UPS loads (from the UPS section) ────────────────────────────────────────
  const upsLoads: Record<UpsGroup, number> = {
    DATA_CENTER: 0, LAB: 0, IDF: 0, EMERGENCY: 0, WORKSTATION: 0,
  }
  for (const r of upsReadings) {
    const g = upsGroup(r.upsName)
    if (g) upsLoads[g] += r.currentLoad
  }
  const hasUps = upsReadings.length > 0

  // ── form defaults ───────────────────────────────────────────────────────────
  const buildDefaults = (): ConsumptionForm => ({
    transformer1Consumption: String(saved?.transformer1Consumption ?? ''),
    transformer2Consumption: String(saved?.transformer2Consumption ?? ''),
    dieselConsumption:       String(saved?.dieselConsumption       ?? ''),
    hsdStock:                String(saved?.hsdStock                ?? ''),
    solarGenerated:          String(saved?.solarGenerated          ?? ''),
    waterConsumption:        String(existingWater?.waterConsumption        ?? ''),
    coolingTowerConsumption: String(existingWater?.coolingTowerConsumption ?? ''),
    stpWaterGeneration:      String(existingWater?.stpWaterGeneration      ?? ''),
    hmwsReceived:            String(existingWater?.hmwsReceived            ?? ''),
    foodWastage:             String(existingWater?.foodWastage             ?? ''),
    roConsumption:           String(existingWater?.roConsumption           ?? ''),
    tankerWaterReceived:     String(existingWater?.tankerWaterReceived     ?? ''),
    remarks:                 saved?.remarks ?? existingWater?.remarks ?? '',
  })

  const {
    register, handleSubmit, reset, watch, getValues, setValue,
    formState: { isDirty, isSubmitting },
  } = useForm<ConsumptionForm>({ defaultValues: buildDefaults() })

  useEffect(() => {
    reset(buildDefaults())
  }, [date, siteId, saved?.summaryId, existingWater?.waterId])

  // Excel review fill: applies the uploaded file to EMPTY inputs only
  const fill = useExcelFillStore(s => s.fill)
  const reportSection = useExcelFillStore(s => s.reportSection)
  const appliedFillId = useRef<number | null>(null)
  useEffect(() => {
    if (!fill || fill.siteId !== siteId || fill.day.date !== date) return
    if (appliedFillId.current === fill.id) return
    // Wait for today's saved values so "empty" is judged against real data
    if (!summaryFetched || !waterFetched) return
    appliedFillId.current = fill.id
    const result = emptySectionResult()
    const get = (p: string) => String(getValues(p as never) ?? '')
    const set = (p: string, v: string) => setValue(p as never, v as never, { shouldDirty: true })
    for (const field of CONSUMPTION_FIELDS) {
      const incoming = fill.day.consumption[field]
      if (incoming === undefined) continue
      fillField({ getValue: get, setValue: set, result }, field, CONSUMPTION_LABELS[field], String(incoming))
    }
    reportSection('consumption', result)
  }, [fill, siteId, date, summaryFetched, waterFetched, getValues, setValue, reportSection])

  // ── live calculations (sheet formulas) ──────────────────────────────────────
  const t1Val = parseFloat(watch('transformer1Consumption') || '0') || 0
  const t2Val = parseFloat(watch('transformer2Consumption') || '0') || 0


  // Demand (kVA) — only sites with RMD meters (HYDRB.E) show or save it
  const hasRmd  = powerMasters.some(m => /RMD/i.test(m.meterName))
  const totalRmd = sustainRmd + qualcommRmd

  // Power (kWh)
  // Transformer sites: EB = T1 + T2. Others: EB = the TSSPDCL incomers.
  // Meter first (matches the sheet). Transformers are used only when the site
  // has no TSSPDCL/UTILITY meter to read from.
  const hasUtilityMeter = hasLsIncomer || powerReadings.some(r => r.meterName === 'UTILITY POWER')
  const sustainRmu1  = hasUtilityMeter ? sustainKwh  : t1Val
  const qualcommRmu2 = qualcommKwh > 0 ? qualcommKwh : t2Val
  const useTransformerInputs = showTransformerInputs && !hasUtilityMeter
  const totalPower = sustainRmu1 + qualcommRmu2 + dgKwh

  // Loads (kW) = energy / 24
  const sustainLoad     = sustainKwh  / 24
  const qualcommLoad    = qualcommKwh / 24
  const totalAvgLoad    = totalPower  / 24

  // Fuel
  const dieselFromMeters = hsdFromMeters

  // ── submit ──────────────────────────────────────────────────────────────────
  const onSubmit = async (data: ConsumptionForm) => {
    const n = (s: string) => s !== '' ? parseFloat(s) : undefined
    await Promise.all([
      saveSummary.mutateAsync({
        siteId, date,
        qualcommRmd:             qualcommRmd || undefined,
        totalRecordedMaxDemand:  totalRmd || undefined,
        dgConsumption:           dgKwh || undefined,

        // Diesel is always the LS + US HSD meter sum, never a typed value
        dieselConsumption:       dieselFromMeters || undefined,
        hsdStock:                n(data.hsdStock),
        solarGenerated:          n(data.solarGenerated),
        remarks:                 data.remarks || undefined,
      }),
      saveWater.mutateAsync({
        readingDate:             date,
        siteId,
        waterConsumption:        n(data.waterConsumption),
        coolingTowerConsumption: n(data.coolingTowerConsumption),
        stpWaterGeneration:      n(data.stpWaterGeneration),
        hmwsReceived:            n(data.hmwsReceived),
        foodWastage:             n(data.foodWastage),
        roConsumption:           n(data.roConsumption),
        tankerWaterReceived:     n(data.tankerWaterReceived),
      }),
    ])
    reset(data)
  }

  const isSaving = isSubmitting || saveSummary.isPending || saveWater.isPending
  const isSaved  = !isDirty && (!!saved || !!existingWater)

  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)}>
      {/* Legend */}
      <Stack direction="row" spacing={1.5} sx={{ flexWrap: 'wrap', mb: 2 }}>
        <Chip size="small" icon={<EditOutlinedIcon />} label="Enter value"  color="warning" variant="outlined" sx={{ fontSize: '0.7rem' }} />
        <Chip size="small" icon={<FunctionsIcon />}    label="Calculated"   color="primary" variant="outlined" sx={{ fontSize: '0.7rem' }} />
        <Chip size="small" icon={<LockOutlinedIcon />} label="From other sections" variant="outlined" sx={{ fontSize: '0.7rem', color: 'text.secondary' }} />
      </Stack>

      <Box sx={{ overflowX: 'auto', mb: 2 }}>
        <Table size="small" sx={{ tableLayout: 'fixed', minWidth: 520 }}>

          <TableHead>
            <TableRow sx={{ bgcolor: '#fffde7' }}>
              <TableCell sx={{ fontWeight: 800, fontSize: '0.82rem', pl: 2, color: '#795548' }}>
                LOAD DETAILS
              </TableCell>
              <TableCell sx={{ fontWeight: 800, fontSize: '0.82rem', color: '#1565c0', width: 60 }}>
                UOM
              </TableCell>
              <TableCell sx={{
                fontWeight: 800, fontSize: '0.82rem', color: '#1565c0',
                textAlign: 'right', pr: 2, width: 190,
              }}>
                VALUE
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>

            {/* DEMAND — only for sites that record RMD (HYDRB.E). HYDRB.B / HYDRB.D have none. */}
            {hasRmd && (
              <>
                <SectionHeader label="Demand" color="#1565c0" />
                <AutoRow label="SUSTAIN RMD"  unit="kVA" value={fmt(sustainRmd)}  source="RMD 9800 KVA" />
                <AutoRow label="QUALCOMM RMD" unit="kVA" value={fmt(qualcommRmd)} source="RMD 9900 KVA" />
                <CalcRow label="TOTAL RECORDED MAX DEMAND" unit="kVA" value={totalRmd > 0 ? fmt(totalRmd) : '—'} />
              </>
            )}

            {/* POWER */}
            <SectionHeader label="Power Consumption" color="#e65100" />
            {showTransformerInputs && (
              <>
                <InputRow label="Transformer-1" unit="kWh" name="transformer1Consumption" register={register} />
                <InputRow label="Transformer-2" unit="kWh" name="transformer2Consumption" register={register} />
              </>
            )}
            <AutoRow
              label="SUSTAIN RMU-1"
              unit="kWh" value={fmt(sustainRmu1)} source={useTransformerInputs ? 'transformers' : sustainSource}
            />
            <AutoRow
              label="QUALCOMM RMU-2" unit="kWh" value={fmt(qualcommRmu2)}
              source={qualcommKwh > 0 ? 'US TSSPDCL-KWH' : 'transformers'}
            />
            <AutoRow label="DG CONSUMPTION" unit="kWh" value={fmt(dgKwh)} source="sum of all DG" />
            <CalcRow label="TOTAL POWER CONSUMPTION" unit="kWh" value={totalPower > 0 ? fmt(totalPower) : '—'} highlight />

            {/* FUEL */}
            <SectionHeader label="Fuel" color="#bf360c" />
            <AutoRow label="DIESEL CONSUMPTION" unit="Ltrs" value={fmt(dieselFromMeters)} source="LS + US HSD" />
            <InputRow label="HSD STOCK" unit="KL" name="hsdStock" register={register} />

            {/* WATER */}
            <SectionHeader label="Water" color="#0277bd" />
            <InputRow label="WATER CONSUMPTION"       unit="KL"  name="waterConsumption"        register={register} />
            <InputRow label="COOLING TOWER WATER"     unit="KL"  name="coolingTowerConsumption" register={register} />
            <InputRow label="STP WATER GENERATION"    unit="KL"  name="stpWaterGeneration"      register={register} />
            <InputRow label="HMW WATER RECEIVED"      unit="KL"  name="hmwsReceived"            register={register} />
            <InputRow label="TANKER WATER RECEIVED"   unit="KL"  name="tankerWaterReceived"     register={register} />
            <InputRow label="RO WATER CONSUMPTION"    unit="KL"  name="roConsumption"           register={register} />
            <InputRow label="FOOD WASTAGE"            unit="KGS" name="foodWastage"             register={register} />

            {/* LOAD */}
            <SectionHeader label="Load (kW)" color="#6a1b9a" />
            <CalcRow label="SUSTAIN LOAD"       unit="kW" value={sustainKwh > 0 ? fmt(sustainLoad) : '—'} />
            <CalcRow label="QUALCOMM LOAD"      unit="kW" value={qualcommKwh > 0 ? fmt(qualcommLoad) : '—'} />
            <CalcRow label="TOTAL AVERAGE LOAD" unit="kW" value={totalPower > 0 ? fmt(totalAvgLoad) : '—'} highlight />

            {/* UPS LOADS — from UPS readings */}
            <SectionHeader label="UPS Loads (from UPS Readings)" color="#4527a0" />
            {!hasUps && (
              <TableRow>
                <TableCell colSpan={3} sx={{
                  py: 0.5, pl: 2, fontSize: '0.78rem',
                  color: 'text.secondary', fontStyle: 'italic',
                }}>
                  Enter UPS readings first to see load values here.
                </TableCell>
              </TableRow>
            )}
            <AutoRow label="DATA CENTER LOAD"  unit="kW" value={hasUps ? fmt(upsLoads.DATA_CENTER, 2) : '—'} />
            <AutoRow label="LAB TOTAL LOAD"    unit="kW" value={hasUps ? fmt(upsLoads.LAB,         2) : '—'} />
            <AutoRow label="IDF TOTAL LOAD"    unit="kW" value={hasUps ? fmt(upsLoads.IDF,         2) : '—'} />
            <AutoRow label="EMERGENCY LOAD"    unit="kW" value={hasUps ? fmt(upsLoads.EMERGENCY,   2) : '—'} />
            <AutoRow label="WORK STATION LOAD" unit="kW" value={hasUps ? fmt(upsLoads.WORKSTATION, 2) : '—'} />

            {/* RENEWABLES */}
            <SectionHeader label="Renewables" color="#2e7d32" />
            <InputRow label="SOLAR GENERATION" unit="kWh" name="solarGenerated" register={register} />

            {/* REMARKS */}
            <TableRow>
              <TableCell colSpan={3} sx={{ pt: 1.5, pb: 1 }}>
                <TextField
                  label="Remarks"
                  fullWidth
                  multiline
                  rows={2}
                  size="small"
                  {...register('remarks')}
                />
              </TableCell>
            </TableRow>

          </TableBody>
        </Table>
      </Box>

      <Divider sx={{ mb: 2 }} />

      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <Button
          type="submit"
          variant="contained"
          size="medium"
          startIcon={isSaving
            ? <CircularProgress size={16} color="inherit" />
            : <SaveIcon />}
          disabled={isSaving || !isDirty}
        >
          {isSaving ? 'Saving…' : 'Save Consumption Summary'}
        </Button>
        {isSaved && (
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
            <CheckIcon sx={{ fontSize: 16, color: 'success.main' }} />
            <Typography variant="caption" sx={{ color: 'success.main', fontWeight: 600 }}>
              All changes saved
            </Typography>
          </Stack>
        )}
      </Stack>
    </Box>
  )
}
