-- =============================================================================
-- Migration 020: HYDRB.D tank masters aligned to the site sheet
-- Replaces the 3 placeholder tanks with the 14 rows from the sheet.
-- Capacity is in KL. Status is entered as a percentage (PERCENT mode).
-- The sheet lists "OHT Fire Tank" twice; they are kept as -1 and -2.
-- Safety: aborts if HYDRB.D already has tank readings.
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
  from tank_reading r join tank_master t on t.tank_id = r.tank_id
  where t.site_id = v_site;

  if v_cnt > 0 then
    raise exception 'HYDRB.D has % existing tank readings. Aborting to protect data.', v_cnt;
  end if;

  delete from tank_master where site_id = v_site;
end $$;

insert into tank_master (site_id, tank_name, capacity, unit, input_mode, display_order)
select s.site_id, v.name, v.cap, 'KL', 'PERCENT', v.ord
from site s
cross join (values
  ('Z1 Fire Tank 1',          200::numeric, 10),
  ('Z1 Fire Tank 2',          200::numeric, 11),
  ('B2 Raw water Tank-1',     140::numeric, 20),
  ('B2 Raw water Tank-2',     170::numeric, 21),
  ('B2 Raw water Tank-3',     170::numeric, 22),
  ('B2 Treated Tank 1',       170::numeric, 30),
  ('B2 Treated Tank 2',       170::numeric, 31),
  ('Final Treated Tank',      444::numeric, 40),
  ('OHT Fire Tank-1',          25::numeric, 50),
  ('Z1 Domestic Tank-1',       60::numeric, 60),
  ('Z1 Domestic Tank-2',       60::numeric, 61),
  ('OHT Fire Tank-2',          25::numeric, 62),
  ('Z2 Domestic Tank-1',       60::numeric, 70),
  ('Z2 Domestic Tank-2',       60::numeric, 71)
) as v(name, cap, ord)
where s.site_code = 'HYDRB.D';

-- Verify
select t.display_order, t.tank_name, t.capacity, t.unit, t.input_mode
from tank_master t join site s on s.site_id = t.site_id
where s.site_code = 'HYDRB.D' order by t.display_order;

commit;
