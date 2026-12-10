-- =============================================================================
-- Migration 017: HYDRB.D has no transformers
-- Removes the 2 stale TRANSFORMER equipment rows for HYDRB.D.
-- EB for HYDRB.D comes from the UTILITY POWER meter instead.
-- Safety: aborts if any of those rows has an equipment status or incident.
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
  from equipment_status s
  join equipment_master e on e.equipment_id = s.equipment_id
  where e.site_id = v_site and e.equipment_type = 'TRANSFORMER';

  select v_cnt + count(*) into v_cnt
  from incident i
  join equipment_master e on e.equipment_id = i.equipment_id
  where e.site_id = v_site and e.equipment_type = 'TRANSFORMER';

  if v_cnt > 0 then
    raise exception 'HYDRB.D transformers have % linked records. Aborting to protect data.', v_cnt;
  end if;

  delete from equipment_master
  where site_id = v_site and equipment_type = 'TRANSFORMER';
end $$;

-- Verify
select e.display_order, e.equipment_type, e.equipment_name
from equipment_master e join site s on s.site_id = e.site_id
where s.site_code = 'HYDRB.D' order by e.display_order;

commit;
