-- =============================================================================
-- Migration 013: HYDRB.E equipment status columns aligned to the log sheet
-- Sheet columns: UPS | Transformer | Diesel Generator | HVAC High Side |
--                HVAC Low Side | Lifts
-- Adds the UPS, HVAC High Side and HVAC Low Side masters that the sheet needs.
-- Existing Transformer, DG, Chiller and Lift masters are kept untouched.
-- =============================================================================

begin;

insert into equipment_master (site_id, equipment_type, equipment_name, capacity, display_order)
select s.site_id, v.etype, v.name, v.cap, v.ord
from site s
cross join (values
  ('UPS',       'UPS',              null::varchar, 150),
  ('HVAC_HIGH', 'HVAC High Side',   null::varchar, 151),
  ('HVAC_LOW',  'HVAC Low Side',    null::varchar, 152)
) as v(etype, name, cap, ord)
where s.site_code = 'HYDRB.E'
on conflict (site_id, equipment_name) do nothing;

-- Verify the six sheet columns each have a master row
select e.display_order, e.equipment_type, e.equipment_name
from equipment_master e join site s on s.site_id = e.site_id
where s.site_code = 'HYDRB.E'
  and e.equipment_type in ('UPS','TRANSFORMER','DG','HVAC','LIFT')
  and e.equipment_name in ('UPS','HVAC High Side','HVAC Low Side','Transformer-1 (2000 KVA)','DG Set-1 (1000 KVA)','Lift-1 (K Tower)')
order by e.display_order;

commit;
