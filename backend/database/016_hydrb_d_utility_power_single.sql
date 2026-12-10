-- =============================================================================
-- Migration 016: HYDRB.D UTILITY POWER is a single daily value (no feeders)
-- Replaces the 4 utility feeders (TSSPDCL, DG-1, DG-2, Solar) with one meter.
-- Safety: aborts if any of those 4 meters already has readings.
-- =============================================================================

begin;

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
  where m.site_id = v_site and m.category = 'UTILITY POWER';

  if v_cnt > 0 then
    raise exception 'HYDRB.D UTILITY POWER has % existing readings. Aborting to protect data.', v_cnt;
  end if;

  delete from power_meter_master
  where site_id = v_site and category = 'UTILITY POWER';
end $$;

insert into power_meter_master
  (site_id, meter_name, meter_type, multiplier, unit, category, reading_mode, display_order)
select s.site_id, 'UTILITY POWER', 'UTILITY', 1, 'kWh', 'UTILITY POWER', 'VALUE', 10
from site s
where s.site_code = 'HYDRB.D';

-- Verify
select m.display_order, m.meter_name, m.category, m.reading_mode, m.multiplier
from power_meter_master m join site s on s.site_id = m.site_id
where s.site_code = 'HYDRB.D' order by m.display_order;

commit;
