-- =============================================================================
-- Migration 005: Update HYDRB.B UPS Masters
-- Replaces 3 placeholder UPS entries with the actual 13 UPS units
-- grouped by category: IT, Workstation, Emergency, Lab
-- =============================================================================

begin;

-- ── Step 1: Remove old placeholder HYDRB.B UPS masters ───────────────────────
-- (safe only if no readings exist — delete readings first if any)
delete from ups_reading
where ups_id in (
  select u.ups_id
  from ups_master u
  join site s on s.site_id = u.site_id
  where s.site_code = 'HYDRB.B'
);

delete from ups_master
where site_id = (select site_id from site where site_code = 'HYDRB.B');

-- ── Step 2: Insert correct HYDRB.B UPS units ─────────────────────────────────
-- Categories / Groups:
--   IT          : 160 IT UPS-1
--   Workstation : 200 Kva WORKSTATION UPS-1, UPS-2
--   Emergency   : 30 Kva EMERGENCY UPS
--   Lab (250)   : 250 Kva LAB UPS-1, UPS-2, UPS-3
--   Lab (200)   : 200 Kva LAB UPS-1, UPS-2, UPS-3, UPS-5, UPS-6, UPS-7

insert into ups_master (site_id, ups_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap::numeric, 'KVA', v.ord
from (values
  ('160 KVA IT UPS-1',          160, 10),
  ('200 KVA WORKSTATION UPS-1', 200, 20),
  ('200 KVA WORKSTATION UPS-2', 200, 30),
  ('30 KVA EMERGENCY UPS',       30, 40),
  ('250 KVA LAB UPS-1',         250, 50),
  ('250 KVA LAB UPS-2',         250, 60),
  ('250 KVA LAB UPS-3',         250, 70),
  ('200 KVA LAB UPS-1',         200, 80),
  ('200 KVA LAB UPS-2',         200, 90),
  ('200 KVA LAB UPS-3',         200,100),
  ('200 KVA LAB UPS-5',         200,110),
  ('200 KVA LAB UPS-6',         200,120),
  ('200 KVA LAB UPS-7',         200,130)
) as v(name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.B';

-- ── Step 3: Verify ────────────────────────────────────────────────────────────
select u.display_order as "ord", u.ups_name, u.capacity, u.unit
from ups_master u
join site s on s.site_id = u.site_id
where s.site_code = 'HYDRB.B'
order by u.display_order;

commit;
