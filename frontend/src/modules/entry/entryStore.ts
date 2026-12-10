import type { EntryField, SiteForm } from './siteForms'

export interface EntryRecord {
  siteCode: string
  reportDate: string
  values: Record<string, string>
  savedAt: string
}

const STORAGE_KEY = 'mep.manualEntries.v1'
const LEGACY_STORAGE_KEY = 'facilityops.manualEntries.v1'

function readAll(): Record<string, EntryRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY)
    if (raw && !localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, raw)
    return raw ? (JSON.parse(raw) as Record<string, EntryRecord>) : {}
  } catch {
    return {}
  }
}

const recordKey = (siteCode: string, reportDate: string) => `${siteCode}|${reportDate}`

export function getEntry(siteCode: string, reportDate: string): EntryRecord | null {
  return readAll()[recordKey(siteCode, reportDate)] ?? null
}

export function listEntries(siteCode: string): EntryRecord[] {
  return Object.values(readAll())
    .filter((entry) => entry.siteCode === siteCode)
    .sort((a, b) => b.reportDate.localeCompare(a.reportDate))
}

export function listEntriesForDate(reportDate: string): EntryRecord[] {
  return Object.values(readAll())
    .filter((entry) => entry.reportDate === reportDate)
    .sort((a, b) => a.siteCode.localeCompare(b.siteCode))
}

export function listReportDates(): string[] {
  return [...new Set(Object.values(readAll()).map((entry) => entry.reportDate))]
    .sort((a, b) => b.localeCompare(a))
}

export function saveEntry(siteCode: string, reportDate: string, values: Record<string, string>): EntryRecord {
  const all = readAll()
  const record: EntryRecord = { siteCode, reportDate, values, savedAt: new Date().toISOString() }
  all[recordKey(siteCode, reportDate)] = record
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  return record
}

export function deleteEntry(siteCode: string, reportDate: string): void {
  const all = readAll()
  delete all[recordKey(siteCode, reportDate)]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
}

export function validateField(field: EntryField, raw: string): string | null {
  const value = raw.trim()
  if (!value) return field.required ? `${field.label} is required` : null
  if (field.kind === 'select') return field.options?.includes(value) ? null : 'Choose one of the options'
  if (field.kind === 'text') return value.length > 300 ? 'Keep this under 300 characters' : null
  const number = Number(value)
  if (!Number.isFinite(number)) return 'Enter a valid number'
  if (field.min !== undefined && number < field.min) return `Must be ${field.min} or more`
  if (field.max !== undefined && number > field.max) return `Must be ${field.max} or less`
  return null
}

export function validateForm(form: SiteForm, values: Record<string, string>): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const section of form.sections) {
    for (const field of section.fields) {
      const message = validateField(field, values[field.key] ?? '')
      if (message) errors[field.key] = message
    }
  }
  return errors
}
