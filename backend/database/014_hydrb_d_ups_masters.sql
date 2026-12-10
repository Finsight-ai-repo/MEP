-- =============================================================================
-- Migration 014: HYDRB.D UPS masters aligned to the site sheet
-- Replaces the 3 placeholder UPS units with the 10 units from the sheet.
-- Capacity is the kVA rating written on the sheet.
-- Safety: aborts if HYDRB.D already has UPS readings.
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
  from ups_reading r join ups_master m on m.ups_id = r.ups_id
  where m.site_id = v_site;

  if v_cnt > 0 then
    raise exception 'HYDRB.D has % existing UPS readings. Aborting to protect data.', v_cnt;
  end if;

  delete from ups_master where site_id = v_site;
end $$;

insert into ups_master (site_id, ups_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap, 'KVA', v.ord
from site s
cross join (values
  ('400 KVA DATA CENTER UPS-1',  400::numeric,  10),
  ('400 KVA DATA CENTER UPS-2',  400::numeric,  11),
  ('400 KVA DATA CENTER UPS-3',  400::numeric,  12),
  ('400 KVA DATA CENTER UPS-4',  400::numeric,  13),
  ('350 KVA LAB UPS-1',          350::numeric,  20),
  ('350 KVA LAB UPS-2',          350::numeric,  21),
  ('350 KVA LAB UPS-3',          350::numeric,  22),
  ('150 KVA WORKSTATION UPS-1',  150::numeric,  30),
  ('150 KVA WORKSTATION UPS-2',  150::numeric,  31),
  ('40 KVA EMERGENCY UPS-1',      40::numeric,  40),
  ('40 KVA EMERGENCY UPS-2',      40::numeric,  41)
) as v(name, cap, ord)
where s.site_code = 'HYDRB.D';

-- Verify
select m.display_order, m.ups_name, m.capacity, m.unit
from ups_master m join site s on s.site_id = m.site_id
where s.site_code = 'HYDRB.D' order by m.display_order;

commit;
