import { useCallback } from 'react'
import type { UseFormSetValue } from 'react-hook-form'
import type { ParsedExcelData } from '../../../shared/utils/excelParser'
import { normalizeFieldName, findMatchingField } from '../../../shared/utils/excelParser'
import type { PowerMeterMaster } from '../../../shared/types/api.types'

type PowerFormValues = Record<string, { initial: string; final: string; remarks: string }>

export function usePowerExcelUpload(
  masters: PowerMeterMaster[],
  setValue: UseFormSetValue<PowerFormValues>
) {
  const handleExcelData = useCallback(
    (excelData: ParsedExcelData[]) => {
      if (excelData.length === 0) return

      // Use first sheet
      const sheet = excelData[0]
      let filledCount = 0

      // Try to match each meter
      for (const meter of masters) {
        // Find row matching this meter name
        const matchingRow = sheet.rows.find(row => {
          // Check all columns for meter name match
          return Object.entries(row).some(([_header, value]) => {
            if (typeof value === 'string') {
              const normalizedValue = normalizeFieldName(value)
              const normalizedMeterName = normalizeFieldName(meter.meterName)
              
              // Exact match or contains match
              return normalizedValue === normalizedMeterName || 
                     normalizedValue.includes(normalizedMeterName) ||
                     normalizedMeterName.includes(normalizedValue)
            }
            return false
          })
        })

        if (!matchingRow) continue

        // Try to find reading columns
        const possibleReadingHeaders = [
          'reading', 'present', 'current', 'final', 'closing', 'value',
          'present reading', 'current reading', 'final reading', 'closing reading'
        ]

        const possiblePreviousHeaders = [
          'previous', 'initial', 'opening', 'last',
          'previous reading', 'initial reading', 'opening reading', 'last reading'
        ]

        const possibleRemarksHeaders = [
          'remarks', 'comment', 'comments', 'note', 'notes', 'observation'
        ]

        // Find reading value
        let readingValue: string | number | null = null
        for (const possibleHeader of possibleReadingHeaders) {
          readingValue = findMatchingField(possibleHeader, sheet.headers, matchingRow)
          if (readingValue !== null) break
        }

        // Find previous value (if not VALUE mode)
        let previousValue: string | number | null = null
        if (meter.readingMode !== 'VALUE') {
          for (const possibleHeader of possiblePreviousHeaders) {
            previousValue = findMatchingField(possibleHeader, sheet.headers, matchingRow)
            if (previousValue !== null) break
          }
        }

        // Find remarks
        let remarksValue: string | number | null = null
        for (const possibleHeader of possibleRemarksHeaders) {
          remarksValue = findMatchingField(possibleHeader, sheet.headers, matchingRow)
          if (remarksValue !== null) break
        }

        // Set values in form
        if (readingValue !== null) {
          setValue(`${meter.meterId}.final`, String(readingValue), { shouldDirty: true })
          filledCount++
        }

        if (previousValue !== null && meter.readingMode !== 'VALUE') {
          setValue(`${meter.meterId}.initial`, String(previousValue), { shouldDirty: true })
        }

        if (remarksValue !== null) {
          setValue(`${meter.meterId}.remarks`, String(remarksValue), { shouldDirty: true })
        }
      }

      // Show notification
      if (filledCount > 0) {
        console.log(`✅ Auto-filled ${filledCount} of ${masters.length} meters from Excel`)
      } else {
        console.warn('⚠️ Could not match any meters from Excel file')
      }

      return filledCount
    },
    [masters, setValue]
  )

  return { handleExcelData }
}
