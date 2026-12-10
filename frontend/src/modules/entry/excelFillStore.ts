import { create } from 'zustand'
import type { HydrbBDay } from '../../shared/utils/hydrbBWorkbook'

/**
 * Holds one uploaded HYDRB.B workbook while the employee reviews the form.
 * Sections apply their part of the file to EMPTY fields only, record what
 * conflicted with existing values, and report back here. Nothing is saved.
 */

export type FillSection = 'ups' | 'power' | 'tanks' | 'equipment' | 'consumption' | 'works'

export const FILL_SECTION_LABELS: Record<FillSection, string> = {
  ups: 'UPS Readings',
  power: 'Power Meters',
  tanks: 'Tank Levels',
  equipment: 'Equipment Status',
  consumption: 'Consumption Summary',
  works: 'Works & Maintenance',
}

export interface FillConflict {
  field: string
  current: string
  incoming: string
}

export interface SectionFillResult {
  filled: string[]
  sameAsFile: number
  conflicts: FillConflict[]
  unmatched: string[]
  notes: string[]
}

export interface ExcelFill {
  id: number
  siteId: string
  day: HydrbBDay
}

interface ExcelFillState {
  fill: ExcelFill | null
  results: Partial<Record<FillSection, SectionFillResult>>
  startFill: (siteId: string, day: HydrbBDay) => void
  reportSection: (section: FillSection, result: SectionFillResult) => void
  clearFill: () => void
}

let nextFillId = 1

export const useExcelFillStore = create<ExcelFillState>((set) => ({
  fill: null,
  results: {},
  startFill: (siteId, day) => set({ fill: { id: nextFillId++, siteId, day }, results: {} }),
  reportSection: (section, result) =>
    set((state) => ({ results: { ...state.results, [section]: result } })),
  clearFill: () => set({ fill: null, results: {} }),
}))

export function emptySectionResult(): SectionFillResult {
  return { filled: [], sameAsFile: 0, conflicts: [], unmatched: [], notes: [] }
}

/** Lower-case, drop unit words and punctuation, so "160 KVA IT UPS-1" == "160 IT UPS-1". */
export function normalizeName(value: string): string {
  return value
    .toLowerCase()
    // unit words, also when glued to a number ("30Kva") or standing alone ("250 kva")
    .replace(/(\d)\s*(kva|kwh|kw|kl|ltrs?)\b/g, '$1 ')
    .replace(/\b(kva|kwh|kw|kl|ltrs?)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '')
}

/** Exact match on normalised name only, so no near-miss matches are made silently. */
export function findByName<T>(items: T[], nameOf: (item: T) => string, query: string): T | undefined {
  const wanted = normalizeName(query)
  if (!wanted) return undefined
  return items.find((item) => normalizeName(nameOf(item)) === wanted)
}

function sameValue(a: string, b: string): boolean {
  if (a.trim() === b.trim()) return true
  const na = Number(a)
  const nb = Number(b)
  return a.trim() !== '' && b.trim() !== '' && Number.isFinite(na) && Number.isFinite(nb) && na === nb
}

interface FillContext {
  /** Current form value for a field path */
  getValue: (path: string) => string
  setValue: (path: string, value: string) => void
  result: SectionFillResult
}

/**
 * Fill one field if it is empty, count it as already matching, or record a conflict.
 * `current` overrides the form value when the emptiness test is against saved data.
 */
export function fillField(
  ctx: FillContext,
  path: string,
  label: string,
  incoming: string,
  current?: string,
): void {
  const existing = current ?? ctx.getValue(path)
  if (existing.trim() === '') {
    ctx.setValue(path, incoming)
    ctx.result.filled.push(label)
  } else if (sameValue(existing, incoming)) {
    ctx.result.sameAsFile += 1
  } else {
    ctx.result.conflicts.push({ field: label, current: existing, incoming })
  }
}
