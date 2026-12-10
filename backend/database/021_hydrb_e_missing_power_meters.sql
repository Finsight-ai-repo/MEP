-- =============================================================================
-- Migration 021: HYDRB.E power meters missing from the site sheet
-- Adds the 6 sheet rows not yet loaded:
--   LS: TSSPDCL KVAH (x1000), RMD 9800 KVA (KVA), HSD Consumption (Liters)
--   US: TSSPDCL KVAH (x1000), RMD 9900 KVA (KVA), HSD Consumption (Liters)
-- Units follow the sheet. Demand and fuel rows are not kWh.
-- Idempotent: skips any meter that already exists for the site.
-- =============================================================================

begin;

insert into power_meter_master
  (site_id, meter_name, meter_type, multiplier, unit, category, reading_mode, display_order)
select s.site_id, v.name, v.mtype, v.mf, v.unit, v.grp, 'VALUE', v.ord
from site s
cross join (values
  ('LS TSSPDCL-KVAH',       'GRID',    1000::numeric, 'KVAH',   'LS',  15),
  ('LS RMD 9800 KVA',       'OTHER',   1::numeric,    'KVA',    'LS',  16),
  ('LS HSD Consumption',    'OTHER',   1::numeric,    'Liters', 'LS',  17),
  ('US TSSPDCL-KVAH',       'GRID',    1000::numeric, 'KVAH',   'US',  105),
  ('US RMD 9900 KVA',       'OTHER',   1::numeric,    'KVA',    'US',  106),
  ('US HSD Consumption',    'OTHER',   1::numeric,    'Liters', 'US',  107)
) as v(name, mtype, mf, unit, grp, ord)
where s.site_code = 'HYDRB.E'
  and not exists (
    select 1 from power_meter_master m
    where m.site_id = s.site_id and m.meter_name = v.name
  );

-- Verify
select m.display_order, m.category, m.meter_name, m.multiplier, m.unit
from power_meter_master m join site s on s.site_id = m.site_id
where s.site_code = 'HYDRB.E' and m.display_order in (15,16,17,105,106,107)
order by m.display_order;

commit;
