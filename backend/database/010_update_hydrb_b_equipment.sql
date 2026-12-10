-- =============================================================================
-- Migration 010: Update HYDRB.B Equipment Masters
-- Replaces existing items with 5 category-based equipment entries
-- matching the log sheet:  UPS | TRANSFORMER | DIESEL GENERATOR | HVAC HIGH SIDE | LIFTS
-- Each entry represents the STATUS of that category for the day.
-- =============================================================================

begin;

-- Remove old statuses and masters for HYDRB.B
delete from equipment_status
where equipment_id in (
  select e.equipment_id from equipment_master e
  join site s on s.site_id = e.site_id
  where s.site_code = 'HYDRB.B'
);

delete from equipment_master
where site_id = (select site_id from site where site_code = 'HYDRB.B');

-- Insert the 5 category equipment entries
insert into equipment_master (site_id, equipment_name, equipment_type, capacity, display_order)
select s.site_id, v.name, v.etype, v.cap, v.ord
from (values
  ('UPS',              'UPS',              '',  10),
  ('Transformer',      'TRANSFORMER',      '',  20),
  ('Diesel Generator', 'DG',               '',  30),
  ('HVAC High Side',   'HVAC',             '',  40),
  ('Lifts',            'LIFT',             '',  50)
) as v(name, etype, cap, ord)
cross join site s
where s.site_code = 'HYDRB.B';

-- Verify
select e.display_order, e.equipment_name, e.equipment_type
from equipment_master e
join site s on s.site_id = e.site_id
where s.site_code = 'HYDRB.B'
order by e.display_order;

commit;
