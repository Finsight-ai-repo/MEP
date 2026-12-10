import { pool } from '../../database/pool.js'

export interface ConsumptionSummary {
  summaryId:                string
  summaryDate:              string
  siteId:                   string
  transformer1Consumption:  number | null
  transformer2Consumption:  number | null
  ebConsumption:            number | null
  qualcommRmd:              number | null
  totalRecordedMaxDemand:   number | null
  dgConsumption:            number | null
  dieselConsumption:        number | null
  hsdStock:                 number | null
  solarGenerated:           number | null
  remarks:                  string | null
}

interface SummaryRow {
  summary_id:                   string
  summary_date:                 string
  site_id:                      string
  transformer1_consumption:     string | null
  transformer2_consumption:     string | null
  eb_consumption:               string | null
  qualcomm_rmd:                 string | null
  total_recorded_max_demand:    string | null
  dg_consumption:               string | null
  diesel_consumption:           string | null
  hsd_stock:                    string | null
  solar_generated:              string | null
  remarks:                      string | null
}

function mapRow(r: SummaryRow): ConsumptionSummary {
  const n = (v: string | null) => v !== null ? parseFloat(v) : null
  return {
    summaryId:               r.summary_id,
    summaryDate:             r.summary_date,
    siteId:                  r.site_id,
    transformer1Consumption: n(r.transformer1_consumption),
    transformer2Consumption: n(r.transformer2_consumption),
    ebConsumption:           n(r.eb_consumption),
    qualcommRmd:             n(r.qualcomm_rmd),
    totalRecordedMaxDemand:  n(r.total_recorded_max_demand),
    dgConsumption:           n(r.dg_consumption),
    dieselConsumption:       n(r.diesel_consumption),
    hsdStock:                n(r.hsd_stock),
    solarGenerated:          n(r.solar_generated),
    remarks:                 r.remarks,
  }
}

export async function getSummary(
  siteId: string, date: string,
): Promise<ConsumptionSummary | null> {
  const result = await pool.query<SummaryRow>(
    `select summary_id, summary_date::text, site_id,
            transformer1_consumption, transformer2_consumption, eb_consumption,
            qualcomm_rmd, total_recorded_max_demand, dg_consumption,
            diesel_consumption, hsd_stock, solar_generated, remarks
     from daily_consumption_summary
     where site_id = $1 and summary_date = $2`,
    [siteId, date],
  )
  return result.rows[0] ? mapRow(result.rows[0]) : null
}

export async function upsertSummary(
  siteId: string, date: string, createdBy: string,
  fields: { [K in Exclude<keyof ConsumptionSummary, 'summaryId' | 'summaryDate' | 'siteId' | 'remarks'>]?: ConsumptionSummary[K] | undefined }
    & { remarks?: string | null | undefined },
): Promise<ConsumptionSummary> {
  await pool.query<{ summary_id: string }>(
      `insert into daily_consumption_summary
     (summary_date, site_id,
      transformer1_consumption, transformer2_consumption, eb_consumption,
      qualcomm_rmd, total_recorded_max_demand,
      dg_consumption, diesel_consumption, hsd_stock, solar_generated, remarks, created_by)
   values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
   on conflict (summary_date, site_id) do update set
     transformer1_consumption  = coalesce(excluded.transformer1_consumption,  daily_consumption_summary.transformer1_consumption),
     transformer2_consumption  = coalesce(excluded.transformer2_consumption,  daily_consumption_summary.transformer2_consumption),
     eb_consumption            = coalesce(excluded.eb_consumption,            daily_consumption_summary.eb_consumption),
       qualcomm_rmd              = coalesce(excluded.qualcomm_rmd,              daily_consumption_summary.qualcomm_rmd),
       total_recorded_max_demand = coalesce(excluded.total_recorded_max_demand, daily_consumption_summary.total_recorded_max_demand),
       dg_consumption            = coalesce(excluded.dg_consumption,            daily_consumption_summary.dg_consumption),
       diesel_consumption        = coalesce(excluded.diesel_consumption,        daily_consumption_summary.diesel_consumption),
       hsd_stock                 = coalesce(excluded.hsd_stock,                 daily_consumption_summary.hsd_stock),
       solar_generated           = coalesce(excluded.solar_generated,           daily_consumption_summary.solar_generated),
       remarks                   = coalesce(excluded.remarks,                   daily_consumption_summary.remarks),
       updated_at                = now()
     returning summary_id`,
    [
      date, siteId,
              fields.transformer1Consumption ?? null,
        fields.transformer2Consumption ?? null,
        fields.ebConsumption           ?? null,
        fields.qualcommRmd             ?? null,
      fields.totalRecordedMaxDemand  ?? null,
      fields.dgConsumption           ?? null,
      fields.dieselConsumption       ?? null,
      fields.hsdStock                ?? null,
      fields.solarGenerated          ?? null,
      fields.remarks                 ?? null,
      createdBy,
    ],
  )
  return getSummary(siteId, date) as Promise<ConsumptionSummary>
}
