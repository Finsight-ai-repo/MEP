-- =============================================================================
-- Migration 022: HYDRB.E power meters use multiplier 1
-- The sheet's values are already calculated (e.g. TSSPDCL-KWH, UTILITY Source),
-- so no multiplier should be applied on entry. Consumption = entered value.
-- Safety: aborts if HYDRB.E already has power readings (stored consumption
-- would otherwise no longer match the master's multiplier).
-- =============================================================================

begin;

do $$
declare
  v_site uuid;
  v_cnt  int;
begin
  select site_id into v_site from site where site_code = 'HYDRB.E';
  if v_site is null then
    raise exception 'Site HYDRB.E not found';
  end if;

  select count(*) into v_cnt
  from power_reading r join power_meter_master m on m.meter_id = r.meter_id
  where m.site_id = v_site;

  if v_cnt > 0 then
    raise exception 'HYDRB.E has % existing power readings. Aborting to protect data.', v_cnt;
  end if;

  update power_meter_master set multiplier = 1, updated_at = now()
  where site_id = v_site and multiplier <> 1;
end $$;

-- Verify: every HYDRB.E meter should now be 1
select m.display_order, m.category, m.meter_name, m.multiplier
from power_meter_master m join site s on s.site_id = m.site_id
where s.site_code = 'HYDRB.E' and m.multiplier <> 1;

commit;
