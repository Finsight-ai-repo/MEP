import * as XLSX from 'xlsx'

/**
 * HYDRB.B specific Excel parser
 * Handles the complex multi-section layout
 */

export interface HydrbBData {
  date: string
  site: string
  htFeeders: Array<{ name: string; reading: number }>
  tanks: Array<{ name: string; capacity: number; level: number }>
  equipment: Array<{ name: string; status: string; transformer: string; issue: string; ups: string; hsdStock: string }>
  transformers: Array<{ name: string; meterName: string; initialReading: number; finalReading: number; mf: number; consumption: number; totalConsumption: number; loadPercentage: number }>
  dailyConsumption: Record<string, number>
  upsData: Array<{ name: string; observations: string; load: number; loadPercentage: number }>
  consumptionSummary: {
    totalPowerConsumption: number
    totalWaterConsumption: number
    dgRunHours: number
    dgConsumption: number
    hsdOpeningStock: number
    hsdClosingStock: number
    hsdConsumption: number
  }
}

/**
 * Find cell value by searching for a label
 */
function findCellValue(sheet: XLSX.WorkSheet, searchText: string, offsetRow: number = 0, offsetCol: number = 1): any {
  const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1')
  
  for (let R = range.s.r; R <= range.e.r; ++R) {
    for (let C = range.s.c; C <= range.e.c; ++C) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: C })
      const cell = sheet[cellAddress]
      
      if (cell && cell.v && String(cell.v).toLowerCase().includes(searchText.toLowerCase())) {
        // Found the label, now get the value at offset
        const valueAddress = XLSX.utils.encode_cell({ r: R + offsetRow, c: C + offsetCol })
        const valueCell = sheet[valueAddress]
        return valueCell ? valueCell.v : null
      }
    }
  }
  return null
}

/**
 * Extract table data starting from a header row
 */
function extractTable(sheet: XLSX.WorkSheet, headerText: string, numColumns: number): any[][] {
  const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1')
  const rows: any[][] = []
  
  // Find header row
  let headerRow = -1
  for (let R = range.s.r; R <= range.e.r; ++R) {
    for (let C = range.s.c; C <= range.e.c; ++C) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: C })
      const cell = sheet[cellAddress]
      
      if (cell && cell.v && String(cell.v).toLowerCase().includes(headerText.toLowerCase())) {
        headerRow = R
        break
      }
    }
    if (headerRow !== -1) break
  }
  
  if (headerRow === -1) return rows
  
  // Extract data rows
  for (let R = headerRow + 1; R <= range.e.r; ++R) {
    const row: any[] = []
    let hasData = false
    
    for (let C = range.s.c; C < range.s.c + numColumns; ++C) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: C })
      const cell = sheet[cellAddress]
      const value = cell ? cell.v : null
      row.push(value)
      if (value !== null && value !== undefined && value !== '') hasData = true
    }
    
    if (hasData) {
      rows.push(row)
    } else if (rows.length > 0) {
      // Stop at first empty row after data
      break
    }
  }
  
  return rows
}

/**
 * Parse HYDRB.B Excel file
 */
export function parseHydrbBExcel(file: File): Promise<HydrbBData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const data = e.target?.result
        const workbook = XLSX.read(data, { type: 'binary' })
        const sheet = workbook.Sheets[workbook.SheetNames[0]]

        // Extract date (from top)
        const date = findCellValue(sheet, 'HYDRB', 0, 0) || new Date().toISOString().split('T')[0]

        // Extract HT Feeders
        const htFeedersData = extractTable(sheet, 'HT Feeders', 2)
        const htFeeders = htFeedersData.map(row => ({
          name: String(row[0] || ''),
          reading: Number(row[1]) || 0,
        }))

        // Extract Tanks
        const tanksData = extractTable(sheet, 'TANKS', 3)
        const tanks = tanksData.map(row => ({
          name: String(row[0] || ''),
          capacity: Number(row[1]) || 0,
          level: Number(row[2]) || 0,
        }))

        // Extract Equipment Status
        const equipmentData = extractTable(sheet, 'EQUIPMENT STATUS', 6)
        const equipment = equipmentData.map(row => ({
          name: String(row[0] || ''),
          status: String(row[1] || ''),
          transformer: String(row[2] || ''),
          issue: String(row[3] || ''),
          ups: String(row[4] || ''),
          hsdStock: String(row[5] || ''),
        }))

        // Extract Transformer readings
        const transformerData = extractTable(sheet, 'Feeder name', 8)
        const transformers = transformerData.map(row => ({
          name: String(row[0] || ''),
          meterName: String(row[1] || ''),
          initialReading: Number(row[2]) || 0,
          finalReading: Number(row[3]) || 0,
          mf: Number(row[4]) || 1,
          consumption: Number(row[5]) || 0,
          totalConsumption: Number(row[6]) || 0,
          loadPercentage: Number(row[7]) || 0,
        }))

        // Extract Daily Consumption
        const dailyConsumption: Record<string, number> = {}
        const consumptionItems = [
          'DG CONSUMPTION',
          'TOTAL POWER CONSUMPTION',
          'TOTAL WATER CONSUMPTION',
          'Cooling tower water',
          'Domestic water',
          'WATER CONSUMPTION',
          'HYDRB.B DG RUN HRS',
          'HSD STOCK',
          'DG CONSUMPTION',
          'TOTAL POWER LOAD',
          'LAB TOTAL LOAD',
          'RAW TOOL LOAD',
          'TREATED TOOL LOAD',
          'WATER TESTING LOAD',
          'STP Consumed',
        ]

        consumptionItems.forEach(item => {
          const value = findCellValue(sheet, item)
          if (value !== null) {
            dailyConsumption[item] = Number(value) || 0
          }
        })

        // Extract UPS Data
        const upsData = extractTable(sheet, 'UPS', 4).map(row => ({
          name: String(row[0] || ''),
          observations: String(row[1] || ''),
          load: Number(row[2]) || 0,
          loadPercentage: Number(row[3]) || 0,
        }))

        // Extract Consumption Summary
        const consumptionSummary = {
          totalPowerConsumption: Number(findCellValue(sheet, 'TOTAL POWER CONSUMPTION')) || 0,
          totalWaterConsumption: Number(findCellValue(sheet, 'TOTAL WATER CONSUMPTION')) || 0,
          dgRunHours: Number(findCellValue(sheet, 'DG RUN HRS')) || 0,
          dgConsumption: Number(findCellValue(sheet, 'DG CONSUMPTION')) || 0,
          hsdOpeningStock: Number(findCellValue(sheet, 'HSD OPENING STOCK')) || 0,
          hsdClosingStock: Number(findCellValue(sheet, 'HSD CLOSING STOCK')) || 0,
          hsdConsumption: Number(findCellValue(sheet, 'HSD CONSUMPTION')) || 0,
        }

        resolve({
          date,
          site: 'HYDRB.B',
          htFeeders,
          tanks,
          equipment,
          transformers,
          dailyConsumption,
          upsData,
          consumptionSummary,
        })
      } catch (error) {
        reject(new Error(`Failed to parse HYDRB.B Excel: ${error}`))
      }
    }

    reader.onerror = () => {
      reject(new Error('Failed to read file'))
    }

    reader.readAsBinaryString(file)
  })
}

/**
 * Convert HYDRB.B data to form values for Power Section
 */
export function hydrbBToPowerForm(data: HydrbBData): Record<string, { initial: string; final: string; remarks: string }> {
  const formValues: Record<string, { initial: string; final: string; remarks: string }> = {}

  // Map transformers to power meters
  data.transformers.forEach(transformer => {
    // Use meter name or feeder name as key
    const key = transformer.meterName || transformer.name
    formValues[key] = {
      initial: String(transformer.initialReading),
      final: String(transformer.finalReading),
      remarks: transformer.loadPercentage ? `Load: ${transformer.loadPercentage}%` : '',
    }
  })

  return formValues
}

/**
 * Convert HYDRB.B data to form values for UPS Section
 */
export function hydrbBToUpsForm(data: HydrbBData): Record<string, { load: string; remarks: string }> {
  const formValues: Record<string, { load: string; remarks: string }> = {}

  data.upsData.forEach(ups => {
    formValues[ups.name] = {
      load: String(ups.load),
      remarks: ups.observations || '',
    }
  })

  return formValues
}

/**
 * Convert HYDRB.B data to form values for Tank Section
 */
export function hydrbBToTankForm(data: HydrbBData): Record<string, { level: string; remarks: string }> {
  const formValues: Record<string, { level: string; remarks: string }> = {}

  data.tanks.forEach(tank => {
    const percentage = tank.capacity > 0 ? (tank.level / tank.capacity) * 100 : 0
    formValues[tank.name] = {
      level: String(tank.level),
      remarks: `${percentage.toFixed(1)}% full`,
    }
  })

  return formValues
}

/**
 * Convert HYDRB.B data to form values for Equipment Section
 */
export function hydrbBToEquipmentForm(data: HydrbBData): Record<string, { status: string; remarks: string }> {
  const formValues: Record<string, { status: string; remarks: string }> = {}

  data.equipment.forEach(equip => {
    formValues[equip.name] = {
      status: equip.status.toUpperCase(),
      remarks: equip.issue || '',
    }
  })

  return formValues
}

/**
 * Convert HYDRB.B data to form values for Consumption Section
 */
export function hydrbBToConsumptionForm(data: HydrbBData) {
  return {
    totalPowerConsumption: String(data.consumptionSummary.totalPowerConsumption),
    totalWaterConsumption: String(data.consumptionSummary.totalWaterConsumption),
    dgRunHours: String(data.consumptionSummary.dgRunHours),
    dgConsumption: String(data.consumptionSummary.dgConsumption),
    hsdOpeningStock: String(data.consumptionSummary.hsdOpeningStock),
    hsdClosingStock: String(data.consumptionSummary.hsdClosingStock),
    coolingTowerWater: String(data.dailyConsumption['Cooling tower water'] || 0),
    domesticWater: String(data.dailyConsumption['Domestic water'] || 0),
    stpOutput: String(data.dailyConsumption['STP Consumed'] || 0),
  }
}
