-- =============================================================================
-- Migration 008: Daily Consumption Summary
-- Stores the manual fields from the "Load Details / Consumption" log sheet.
-- Computed fields (TOTAL POWER, QUALCOMM LOAD, TOTAL PRESENT LOAD, UPS loads)
-- are derived at query time — not stored here.
-- =============================================================================

begin;

create table if not exists daily_consumption_summary (
  summary_id              uuid primary key default gen_random_uuid(),
  summary_date            date        not null,
  site_id                 uuid        not null references site(site_id),

  -- Demand
  qualcomm_rmd            numeric(12,3),   -- kWh  — recorded max demand
  total_recorded_max_demand numeric(12,3), -- kWh
  dg_consumption          numeric(12,3),   -- kWh  (manual, may differ from meter)
  diesel_consumption      numeric(12,3),   -- Ltrs
  hsd_stock               numeric(12,3),   -- Ltrs
  solar_generated         numeric(12,3),   -- KW

  remarks                 text,
  created_by              uuid references "user"(user_id),
  created_at              timestamptz default now(),
  updated_at              timestamptz default now(),

  unique (summary_date, site_id)
);

create index if not exists idx_dcs_site_date
  on daily_consumption_summary(site_id, summary_date desc);

-- Transformer readings entered directly in the summary (see migration 009).
-- Added here so both a fresh database and one that ran an earlier 008 get them.
alter table daily_consumption_summary
  add column if not exists transformer1_consumption numeric(14,3),
  add column if not exists transformer2_consumption numeric(14,3);

commit;
