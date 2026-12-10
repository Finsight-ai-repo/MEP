-- =============================================================================
-- Migration 019: HYDRB.D equipment status columns aligned to the log sheet
-- Sheet columns: UPS | Transformer | Diesel Generator | HVAC High Side | Lifts
--
-- Adds the UPS, HVAC High Side and Transformer-status masters.
-- The Transformer status row uses type XFMR_STATUS, not TRANSFORMER, because
-- HYDRB.D has no transformers and the Consumption section treats any
-- TRANSFORMER master as "site has transformers".
-- Existing DG and LIFT masters are reused.
-- =============================================================================

begin;

insert into equipment_master (site_id, equipment_type, equipment_name, capacity, display_order)
select s.site_id, v.etype, v.name, null, v.ord
from site s
cross join (values
  ('UPS',         'UPS',                 150),
  ('XFMR_STATUS', 'Transformer',         151),
  ('HVAC_HIGH',   'HVAC High Side',      152)
) as v(etype, name, ord)
where s.site_code = 'HYDRB.D'
on conflict (site_id, equipment_name) do nothing;

-- Verify
select e.display_order, e.equipment_type, e.equipment_name
from equipment_master e join site s on s.site_id = e.site_id
where s.site_code = 'HYDRB.D' order by e.display_order;

commit;
