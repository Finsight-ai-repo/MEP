-- =============================================================================
-- Migration 007: Update HYDRB.B Tank Masters
-- Replaces 2 placeholder tanks with 6 actual tanks from the log sheet
-- Input field: Status % → current_level = capacity × (status / 100)
-- =============================================================================

begin;

-- ── 1. Remove old placeholder readings + masters ──────────────────────────────
delete from tank_reading
where tank_id in (
  select t.tank_id from tank_master t
  join site s on s.site_id = t.site_id
  where s.site_code = 'HYDRB.B'
);

delete from tank_master
where site_id = (select site_id from site where site_code = 'HYDRB.B');

-- ── 2. Insert actual 6 tanks ──────────────────────────────────────────────────
insert into tank_master (site_id, tank_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap::numeric, 'KL', v.ord
from (values
  ('UG fire tank-1',      240, 10),
  ('UG Raw water tank-1',  40, 20),
  ('UG domestic tank',    200, 30),
  ('OH fire tank',         40, 40),
  ('OH flush tank',        20, 50),
  ('OH domestic tank',     40, 60)
) as v(name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.B';

-- ── 3. Verify ─────────────────────────────────────────────────────────────────
select t.display_order as ord, t.tank_name, t.capacity, t.unit
from tank_master t
join site s on s.site_id = t.site_id
where s.site_code = 'HYDRB.B'
order by t.display_order;

commit;
