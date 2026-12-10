import * as XLSX from 'xlsx'

export interface ExcelRow {
  [key: string]: string | number | null
}

export interface ParsedExcelData {
  rows: ExcelRow[]
  headers: string[]
  sheetName: string
}

/**
 * Parse Excel file and return structured data
 */
export async function parseExcelFile(file: File): Promise<ParsedExcelData[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const data = e.target?.result
        const workbook = XLSX.read(data, { type: 'binary' })

        const allSheets: ParsedExcelData[] = []

        workbook.SheetNames.forEach((sheetName) => {
          const worksheet = workbook.Sheets[sheetName]
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][]

          if (jsonData.length === 0) return

          // First row is headers
          const headers = jsonData[0].map((h: any) => String(h || '').trim())
          
          // Rest are data rows
          const rows: ExcelRow[] = jsonData.slice(1).map((row) => {
            const rowData: ExcelRow = {}
            headers.forEach((header, index) => {
              const value = row[index]
              rowData[header] = value !== undefined && value !== null ? value : null
            })
            return rowData
          })

          allSheets.push({
            rows: rows.filter(row => Object.values(row).some(v => v !== null)), // Remove empty rows
            headers,
            sheetName,
          })
        })

        resolve(allSheets)
      } catch (error) {
        reject(new Error(`Failed to parse Excel file: ${error}`))
      }
    }

    reader.onerror = () => {
      reject(new Error('Failed to read file'))
    }

    reader.readAsBinaryString(file)
  })
}

/**
 * Normalize field name for matching
 * Removes special characters, converts to lowercase, removes spaces
 */
export function normalizeFieldName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim()
}

/**
 * Find matching field in Excel data
 * Tries multiple matching strategies:
 * 1. Exact match (normalized)
 * 2. Contains match
 * 3. Fuzzy match (partial)
 */
export function findMatchingField(
  fieldName: string,
  excelHeaders: string[],
  excelRow: ExcelRow
): string | number | null {
  const normalizedField = normalizeFieldName(fieldName)

  // Strategy 1: Exact match
  for (const header of excelHeaders) {
    if (normalizeFieldName(header) === normalizedField) {
      return excelRow[header]
    }
  }

  // Strategy 2: Contains match
  for (const header of excelHeaders) {
    const normalizedHeader = normalizeFieldName(header)
    if (normalizedHeader.includes(normalizedField) || normalizedField.includes(normalizedHeader)) {
      return excelRow[header]
    }
  }

  // Strategy 3: Fuzzy match (check if key words match)
  const fieldWords = normalizedField.split(/\s+/)
  for (const header of excelHeaders) {
    const normalizedHeader = normalizeFieldName(header)
    const matchCount = fieldWords.filter(word => normalizedHeader.includes(word)).length
    if (matchCount >= Math.ceil(fieldWords.length / 2)) {
      return excelRow[header]
    }
  }

  return null
}

/**
 * Map Excel data to form fields
 * Returns a map of field names to values
 */
export function mapExcelToFormFields(
  excelData: ParsedExcelData,
  fieldMappings: { formField: string; excelField: string; meterName?: string }[]
): Record<string, any> {
  const result: Record<string, any> = {}

  for (const mapping of fieldMappings) {
    // If meterName is provided, find the row with matching meter name
    let targetRow: ExcelRow | undefined

    if (mapping.meterName) {
      targetRow = excelData.rows.find(row => {
        // Check all columns for meter name match
        return Object.values(row).some(value => {
          if (typeof value === 'string') {
            return normalizeFieldName(value) === normalizeFieldName(mapping.meterName!)
          }
          return false
        })
      })
    } else {
      // Use first row if no meter name specified
      targetRow = excelData.rows[0]
    }

    if (targetRow) {
      const value = findMatchingField(mapping.excelField, excelData.headers, targetRow)
      if (value !== null) {
        result[mapping.formField] = value
      }
    }
  }

  return result
}

/**
 * Auto-detect site from Excel filename or content
 */
export function detectSiteFromExcel(filename: string, excelData: ParsedExcelData[]): string | null {
  const normalizedFilename = filename.toLowerCase()

  // Check filename
  if (normalizedFilename.includes('hydrb.b') || normalizedFilename.includes('hydrbB')) return 'HYDRB.B'
  if (normalizedFilename.includes('hydrb.d') || normalizedFilename.includes('hydrbD')) return 'HYDRB.D'
  if (normalizedFilename.includes('hydrb.e') || normalizedFilename.includes('hydrbE')) return 'HYDRB.E'

  // Check content
  for (const sheet of excelData) {
    for (const row of sheet.rows) {
      for (const value of Object.values(row)) {
        if (typeof value === 'string') {
          const normalized = value.toLowerCase()
          if (normalized.includes('hydrb.b') || normalized.includes('hydrbb')) return 'HYDRB.B'
          if (normalized.includes('hydrb.d') || normalized.includes('hydrbd')) return 'HYDRB.D'
          if (normalized.includes('hydrb.e') || normalized.includes('hydrbe')) return 'HYDRB.E'
        }
      }
    }
  }

  return null
}
