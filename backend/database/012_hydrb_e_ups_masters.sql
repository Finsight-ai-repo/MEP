-- =============================================================================
-- Migration 012: HYDRB.E UPS masters aligned to the K Tower Excel
-- Replaces the 6 placeholder UPS units with the 17 units from the sheet.
-- Safety: aborts if HYDRB.E already has UPS readings.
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
  from ups_reading r join ups_master m on m.ups_id = r.ups_id
  where m.site_id = v_site;

  if v_cnt > 0 then
    raise exception 'HYDRB.E has % existing UPS readings. Aborting to protect data.', v_cnt;
  end if;

  delete from ups_master where site_id = v_site;
end $$;

-- Capacity is in kVA, as written on the sheet.
insert into ups_master (site_id, ups_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap, 'KVA', v.ord
from site s
cross join (values
  ('1600 KVA DATA CENTER UPS-1',  1600::numeric,  10),
  ('1600 KVA DATA CENTER UPS-2',  1600::numeric,  11),
  ('200 KVA MECHANICAL UPS-1',     200::numeric,  20),
  ('200 KVA MECHANICAL UPS-2',     200::numeric,  21),
  ('2800 KVA LAB UPS-1',          2800::numeric,  30),
  ('2800 KVA LAB UPS-2',          2800::numeric,  31),
  ('2400 KVA LAB UPS-3',          2400::numeric,  32),
  ('600 KVA IDF UPS-1-S1',         600::numeric,  40),
  ('600 KVA IDF UPS-2-S1',         600::numeric,  41),
  ('600 KVA IDF UPS-1-S2',         600::numeric,  42),
  ('600 KVA IDF UPS-2-S2',         600::numeric,  43),
  ('400 KVA WORKSTATION UPS-1',    400::numeric,  50),
  ('400 KVA WORKSTATION UPS-2',    400::numeric,  51),
  ('400 KVA WORKSTATION UPS-3',    400::numeric,  52),
  ('400 KVA EMERGENCY UPS-1',      400::numeric,  60),
  ('400 KVA EMERGENCY UPS-2',      400::numeric,  61),
  ('40 KVA CAFE EMERGENCY UPS',     40::numeric,  62)
) as v(name, cap, ord)
where s.site_code = 'HYDRB.E';

-- Verify
select m.display_order, m.ups_name, m.capacity, m.unit
from ups_master m join site s on s.site_id = m.site_id
where s.site_code = 'HYDRB.E' order by m.display_order;

commit;
