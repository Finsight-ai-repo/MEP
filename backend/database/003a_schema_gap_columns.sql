-- =============================================================================
-- Migration 003a: Columns and constraints the seed and later migrations need
-- Runs after the base schema (003) and before the seed data (004).
--
-- Each change was previously only in a later migration (006, 015, 020), so a
-- fresh database failed at 004 or 015. Every statement here is idempotent, so
-- existing databases that already have these columns are unaffected.
-- =============================================================================

begin;

-- Power meter category (006) and reading mode (used by 015, 016, 021)
alter table power_meter_master
  add column if not exists category     varchar(100) not null default 'Other';
alter table power_meter_master
  add column if not exists reading_mode varchar(20)  not null default 'INITIAL_FINAL';

-- Meter types used by 004 and 006 (006 widens the same list)
alter table power_meter_master drop constraint if exists meter_type_values;
alter table power_meter_master
  add constraint meter_type_values check (
    meter_type in (
      'GRID','DG','SOLAR','UPS_PANEL','CHILLER',
      'UTILITY','AHU','PAC','WORKSTATION','LAB',
      'KITCHEN','EMERGENCY','OTHER'
    )
  );

-- Tank input mode (used by 020 and tank.repository.ts)
alter table tank_master
  add column if not exists input_mode varchar(10) not null default 'PERCENT';

commit;
