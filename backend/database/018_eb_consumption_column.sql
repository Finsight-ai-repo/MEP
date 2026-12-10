-- =============================================================================
-- Migration 018: EB Consumption as its own entered value
-- Sites with no transformers (HYDRB.D) enter EB directly.
-- Existing rows keep their transformer values; eb_consumption is null for them.
-- =============================================================================

begin;

alter table daily_consumption_summary
  add column if not exists eb_consumption numeric(14,3);

commit;

select column_name, data_type
from information_schema.columns
where table_name = 'daily_consumption_summary' and column_name = 'eb_consumption';
