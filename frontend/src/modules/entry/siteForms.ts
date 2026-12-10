export type FieldKind = 'number' | 'select' | 'text'

export interface EntryField {
  key: string
  label: string
  kind: FieldKind
  unit?: string
  required?: boolean
  min?: number
  max?: number
  helper?: string
  options?: string[]
}

export interface EntrySection {
  code: string
  title: string
  description: string
  fields: EntryField[]
}

export interface SiteForm {
  siteCode: string
  name: string
  sections: EntrySection[]
}

const energy: EntrySection = {
  code: 'ENERGY',
  title: 'Energy',
  description: 'Daily electricity readings.',
  fields: [
    { key: 'ENERGY_CONSUMPTION', label: 'Energy consumption', kind: 'number', unit: 'kWh', required: true, min: 0 },
    { key: 'RMD', label: 'Max demand (RMD)', kind: 'number', unit: 'kW', required: true, min: 0 },
  ],
}

const water: EntrySection = {
  code: 'WATER',
  title: 'Water',
  description: 'Consumption and storage for the day.',
  fields: [
    { key: 'WATER_CONSUMPTION', label: 'Water consumption', kind: 'number', unit: 'kL', required: true, min: 0 },
    { key: 'TANK_LEVEL', label: 'Water tank level', kind: 'number', unit: '%', required: true, min: 0, max: 100, helper: 'Enter a value from 0 to 100.' },
    { key: 'STP_GENERATION', label: 'STP water generation', kind: 'number', unit: 'kL', min: 0 },
    { key: 'COOLING_TOWER_CONSUMPTION', label: 'Cooling tower consumption', kind: 'number', unit: 'kL', min: 0 },
  ],
}

const solar: EntrySection = {
  code: 'SOLAR',
  title: 'Solar',
  description: 'On-site solar generation.',
  fields: [{ key: 'SOLAR_GENERATION', label: 'Solar generation', kind: 'number', unit: 'kWh', required: true, min: 0 }],
}

const hsd: EntrySection = {
  code: 'HSD',
  title: 'HSD (diesel)',
  description: 'Generator fuel usage and remaining stock.',
  fields: [
    { key: 'HSD_CONSUMPTION', label: 'HSD consumption', kind: 'number', unit: 'L', required: true, min: 0 },
    { key: 'HSD_STOCK', label: 'HSD closing stock', kind: 'number', unit: 'L', required: true, min: 0 },
  ],
}

const ups: EntrySection = {
  code: 'UPS',
  title: 'UPS loads',
  description: 'Peak load recorded from the UPS panels.',
  fields: [{ key: 'UPS_PEAK_LOAD', label: 'UPS peak load', kind: 'number', unit: 'kW', required: true, min: 0 }],
}

const equipment: EntrySection = {
  code: 'EQUIPMENT',
  title: 'Equipment status',
  description: 'Overall state of key plant at end of day.',
  fields: [
    { key: 'CHILLER_STATUS', label: 'Chillers', kind: 'select', required: true, options: ['Normal', 'Degraded', 'Down'] },
    { key: 'DG_STATUS', label: 'Diesel generators', kind: 'select', required: true, options: ['Normal', 'Degraded', 'Down'] },
    { key: 'REMARKS', label: 'Remarks', kind: 'text', helper: 'Optional. Note any outage or unusual event.' },
  ],
}

// Each site records a different set of sections, mirroring its published template.
export const siteForms: SiteForm[] = [
  { siteCode: 'HYDRB.B', name: 'HYDRB.B', sections: [energy, water, solar] },
  { siteCode: 'HYDRB.D', name: 'HYDRB.D', sections: [energy, water, hsd] },
  { siteCode: 'HYDRB.E', name: 'HYDRB.E', sections: [energy, water, ups, hsd, equipment] },
]
