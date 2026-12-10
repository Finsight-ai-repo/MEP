-- =============================================================================
-- Migration 015: HYDRB.D power meters aligned to the site sheet
--
-- Reading modes (power_meter_master.reading_mode):
--   VALUE            one daily value; consumption = value x MF
--   PREVIOUS_PRESENT previous + present reading; consumption = (present - previous) x MF
--
-- Formulas from the sheet:
--   Data Center / Workstation / Emergency UPS : (present - previous) x 1
--   Lab UPS panel                             : (present - previous) x 1000
--   Utility power                             : single daily value
--
-- Safety: aborts if HYDRB.D already has power readings.
-- =============================================================================

begin;

-- 1. Allow the new reading mode
alter table power_meter_master drop constraint if exists power_meter_reading_mode_values;
alter table power_meter_master add constraint power_meter_reading_mode_values
  check (reading_mode in ('INITIAL_FINAL','PREVIOUS_PRESENT','VALUE'));

-- 2. Replace HYDRB.D meters (only if no readings exist)
do $$
declare
  v_site uuid;
  v_cnt  int;
begin
  select site_id into v_site from site where site_code = 'HYDRB.D';
  if v_site is null then
    raise exception 'Site HYDRB.D not found';
  end if;

  select count(*) into v_cnt
  from power_reading r join power_meter_master m on m.meter_id = r.meter_id
  where m.site_id = v_site;

  if v_cnt > 0 then
    raise exception 'HYDRB.D has % existing power readings. Aborting to protect data.', v_cnt;
  end if;

  delete from power_meter_master where site_id = v_site;
end $$;

-- 3. Insert the sheet's meters
insert into power_meter_master
  (site_id, meter_name, meter_type, multiplier, unit, category, reading_mode, display_order)
select s.site_id, v.name, v.mtype, v.mf, 'kWh', v.grp, v.mode, v.ord
from site s
cross join (values
  -- UTILITY POWER: single daily value
  ('TSSPDCL',                    'GRID',        1::numeric,    'UTILITY POWER',  'VALUE',            10),
  ('DG-1',                       'DG',          1::numeric,    'UTILITY POWER',  'VALUE',            20),
  ('DG-2',                       'DG',          1::numeric,    'UTILITY POWER',  'VALUE',            21),
  ('Solar',                      'SOLAR',       1::numeric,    'UTILITY POWER',  'VALUE',            22),
  -- DATA CENTER: server PDUs
  ('Server PDU S1',              'OTHER',       1::numeric,    'DATA CENTER',    'PREVIOUS_PRESENT', 50),
  ('Server PDU S2',              'OTHER',       1::numeric,    'DATA CENTER',    'PREVIOUS_PRESENT', 51),
  -- UPS: workstation, lab, emergency panels
  ('WORK STATION UPS I/C-1',     'WORKSTATION', 1::numeric,    'UPS',            'PREVIOUS_PRESENT', 70),
  ('WORK STATION UPS I/C-2',     'WORKSTATION', 1::numeric,    'UPS',            'PREVIOUS_PRESENT', 71),
  ('LAB UPS PANEL-1 I/C-1',      'LAB',         1000::numeric, 'UPS',            'PREVIOUS_PRESENT', 72),
  ('LAB UPS PANEL-2 I/C-1',      'LAB',         1000::numeric, 'UPS',            'PREVIOUS_PRESENT', 73),
  ('LAB UPS PANEL-3 I/C-1',      'LAB',         1000::numeric, 'UPS',            'PREVIOUS_PRESENT', 74),
  ('EMERGENCY UPS PANEL I/C-1',  'EMERGENCY',   1::numeric,    'UPS',            'PREVIOUS_PRESENT', 75),
  ('EMERGENCY UPS PANEL I/C-2',  'EMERGENCY',   1::numeric,    'UPS',            'PREVIOUS_PRESENT', 76)
) as v(name, mtype, mf, grp, mode, ord)
where s.site_code = 'HYDRB.D';

-- Verify
select m.display_order, m.meter_name, m.category, m.reading_mode, m.multiplier
from power_meter_master m join site s on s.site_id = m.site_id
where s.site_code = 'HYDRB.D' order by m.display_order;

commit;
