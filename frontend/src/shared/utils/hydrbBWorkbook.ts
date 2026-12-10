import * as XLSX from 'xlsx'

/**
 * HYDRB.B daily report parser (December-2026 workbook layout).
 *
 * Reads only the 'Summary' and 'B.Works' sheets. The workbook also contains a
 * hidden ~1M-row 'Dash board' sheet, which is skipped so the browser stays fast.
 * Values are read by label (column I / L on Summary) where a label exists, and
 * by fixed block position otherwise. Anything not found is reported as a warning.
 */

export const CONSUMPTION_FIELDS = [
  'transformer1Consumption',
  'transformer2Consumption',
  'dieselConsumption',
  'hsdStock',
  'solarGenerated',
  'waterConsumption',
  'coolingTowerConsumption',
  'stpWaterGeneration',
  'hmwsReceived',
  'foodWastage',
  'roConsumption',
] as const
export type ConsumptionField = typeof CONSUMPTION_FIELDS[number]

export const CONSUMPTION_LABELS: Record<ConsumptionField, string> = {
  transformer1Consumption: 'Transformer-1 consumption',
  transformer2Consumption: 'Transformer-2 consumption',
  dieselConsumption: 'Diesel consumption',
  hsdStock: 'HSD stock',
  solarGenerated: 'Solar generated',
  waterConsumption: 'Water consumption',
  coolingTowerConsumption: 'Cooling tower water',
  stpWaterGeneration: 'STP water generation',
  hmwsReceived: 'HMWS water received',
  foodWastage: 'Food wastage',
  roConsumption: 'RO water consumption',
}

// Summary column I label (lower-case, trimmed) → form field
const CONSUMPTION_LABEL_MAP: Record<string, ConsumptionField> = {
  'transformer-1': 'transformer1Consumption',
  'transformer-2': 'transformer2Consumption',
  'diesel consumption': 'dieselConsumption',
  'hsd stock': 'hsdStock',
  'solar generated': 'solarGenerated',
  'water consumption': 'waterConsumption',
  'cooling tower water consumption': 'coolingTowerConsumption',
  'stp water generation': 'stpWaterGeneration',
  'hmws water received': 'hmwsReceived',
  'food wastage': 'foodWastage',
  'ro water consumption': 'roConsumption',
}

// Summary row 17 header → equipment master type used by the Equipment/Consumption sections
const EQUIPMENT_HEADER_MAP: Record<string, { category: string; equipmentType: string }> = {
  'UPS': { category: 'UPS', equipmentType: 'UPS' },
  'TRANSFORMER': { category: 'Transformer', equipmentType: 'XFMR_STATUS' },
  'DIESEL GENERATOR': { category: 'Diesel Generator', equipmentType: 'DG' },
  'HVAC HIGH SIDE': { category: 'HVAC High Side', equipmentType: 'HVAC_HIGH' },
  'LIFTS': { category: 'Lifts', equipmentType: 'LIFT' },
}

export interface HydrbBDay {
  fileName: string
  /** Report date from Summary!A1, YYYY-MM-DD */
  date: string
  upsLoads: Array<{ name: string; loadKw: number }>
  tanks: Array<{ name: string; capacity: number; statusPct: number }>
  equipment: Array<{ category: string; equipmentType: string; status: string }>
  meters: Array<{ name: string; initial: number; final: number; multiplier: number }>
  consumption: Partial<Record<ConsumptionField, number>>
  /** Works text logged for the report date in 'B.Works', or null */
  works: string | null
  /** Non-blocking problems found while reading the file */
  warnings: string[]
}

export class HydrbWorkbookError extends Error {}

function cell(sheet: XLSX.WorkSheet, address: string): unknown {
  return sheet[address]?.v ?? null
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.replace(/,/g, ''))
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function text(value: unknown): string {
  return value == null ? '' : String(value).trim()
}

/** Excel date serial (1900 system) → YYYY-MM-DD. Avoids the library's SSF helper, which is not exported in every build. */
function serialToIso(serial: number): string {
  const EXCEL_EPOCH_OFFSET_DAYS = 25569 // days from 1899-12-30 to 1970-01-01
  const date = new Date(Math.round((serial - EXCEL_EPOCH_OFFSET_DAYS) * 86_400_000))
  return date.toISOString().slice(0, 10)
}

function rowsOf(from: number, to: number) {
  const rows: number[] = []
  for (let r = from; r <= to; r++) rows.push(r)
  return rows
}

function labelValues(sheet: XLSX.WorkSheet, lastRow: number): Map<string, number> {
  // Labels are in column I, values in column L, rows 2..lastRow
  const found = new Map<string, number>()
  for (const r of rowsOf(2, lastRow)) {
    const label = text(cell(sheet, `I${r}`)).toLowerCase()
    const value = num(cell(sheet, `L${r}`))
    if (label && value !== null && !found.has(label)) found.set(label, value)
  }
  return found
}

/**
 * Parse a HYDRB.B daily report workbook.
 * Throws HydrbWorkbookError when the file is clearly not a HYDRB.B report.
 */
export async function parseHydrbBWorkbook(file: File): Promise<HydrbBDay> {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array', sheets: ['Summary', 'B.Works'] })

  const summary = workbook.Sheets['Summary']
  if (!summary) {
    throw new HydrbWorkbookError('This workbook has no "Summary" sheet, so it is not a HYDRB.B daily report.')
  }
  const siteCell = text(cell(summary, 'A2')).toUpperCase()
  if (!siteCell.includes('HYDRB.B')) {
    throw new HydrbWorkbookError(`Summary!A2 says "${siteCell || '(empty)'}", not HYDRB.B. Upload stopped.`)
  }

  const warnings: string[] = []

  // ── Report date ────────────────────────────────────────────────────────────
  const dateSerial = num(cell(summary, 'A1'))
  if (dateSerial === null) {
    throw new HydrbWorkbookError('Summary!A1 has no report date.')
  }
  const date = serialToIso(dateSerial)

  // ── UPS loads: rows 3–15, name in A, present load (kW) in C ────────────────
  const upsLoads: HydrbBDay['upsLoads'] = []
  const upsWithoutLoad: string[] = []
  for (const r of rowsOf(3, 15)) {
    const name = text(cell(summary, `A${r}`))
    const load = num(cell(summary, `C${r}`))
    if (!name) continue
    if (load === null) {
      upsWithoutLoad.push(name)
      continue
    }
    upsLoads.push({ name, loadKw: load })
  }
  if (upsWithoutLoad.length > 0) {
    warnings.push(`${upsWithoutLoad.length} UPS unit${upsWithoutLoad.length === 1 ? ' has' : 's have'} no load in the file and ${upsWithoutLoad.length === 1 ? 'was' : 'were'} skipped.`)
  }

  // ── Tanks: rows 3–8, name in E, capacity in F, status fraction in G ────────
  const tanks: HydrbBDay['tanks'] = []
  for (const r of rowsOf(3, 8)) {
    const name = text(cell(summary, `E${r}`))
    const capacity = num(cell(summary, `F${r}`))
    const status = num(cell(summary, `G${r}`))
    if (!name || capacity === null || status === null) continue
    // Sheet stores 0–1 fractions; a value above 1 is already a percentage
    const statusPct = status <= 1 ? Math.round(status * 1000) / 10 : Math.round(status * 10) / 10
    tanks.push({ name, capacity, statusPct })
  }

  // ── Equipment status: header row 17, values row 18 (B–F) ───────────────────
  const equipment: HydrbBDay['equipment'] = []
  if (text(cell(summary, 'A18')).toUpperCase().includes('HYDRB.B')) {
    for (const col of ['B', 'C', 'D', 'E', 'F']) {
      const header = text(cell(summary, `${col}17`)).toUpperCase()
      const mapped = EQUIPMENT_HEADER_MAP[header]
      const status = text(cell(summary, `${col}18`))
      if (!mapped) {
        warnings.push(`Equipment column "${header || col}" is not recognised and was skipped.`)
        continue
      }
      if (status) equipment.push({ ...mapped, status: status.toUpperCase() })
    }
  } else {
    warnings.push('Equipment status row (row 18) does not start with HYDRB.B, so equipment was skipped.')
  }

  // ── Energy meters: rows 30–47, feeder name in C, initial D, final E, MF F ──
  const meters: HydrbBDay['meters'] = []
  for (const r of rowsOf(30, 47)) {
    const name = text(cell(summary, `C${r}`))
    const initial = num(cell(summary, `D${r}`))
    const final = num(cell(summary, `E${r}`))
    const multiplier = num(cell(summary, `F${r}`)) ?? 1
    if (!name || initial === null || final === null) continue
    meters.push({ name, initial, final, multiplier })
  }

  // ── Consumption: label/value pairs in I/L ──────────────────────────────────
  const labels = labelValues(summary, 24)
  const consumption: HydrbBDay['consumption'] = {}
  for (const [label, field] of Object.entries(CONSUMPTION_LABEL_MAP)) {
    const value = labels.get(label)
    if (value !== undefined) consumption[field] = value
  }
  for (const field of CONSUMPTION_FIELDS) {
    if (consumption[field] === undefined) warnings.push(`${CONSUMPTION_LABELS[field]} was not found in the file.`)
  }

  // ── Works for this report date: B.Works column A date, column B text ───────
  let works: string | null = null
  const worksSheet = workbook.Sheets['B.Works']
  if (worksSheet) {
    for (const r of rowsOf(2, 60)) {
      const rowSerial = num(cell(worksSheet, `A${r}`))
      if (rowSerial !== null && serialToIso(rowSerial) === date) {
        const body = text(cell(worksSheet, `B${r}`))
        works = body || null
        break
      }
    }
  } else {
    warnings.push('The "B.Works" sheet is missing, so works were not read.')
  }

  if (upsLoads.length === 0) warnings.push('No UPS loads were found in the file.')
  if (meters.length === 0) warnings.push('No energy meter readings were found in the file.')

  return {
    fileName: file.name,
    date,
    upsLoads,
    tanks,
    equipment,
    meters,
    consumption,
    works,
    warnings,
  }
}
