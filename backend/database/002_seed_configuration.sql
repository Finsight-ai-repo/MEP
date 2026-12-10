begin;

insert into site (site_code, name) values
  ('HYDRB.B', 'HYDRB.B'), ('HYDRB.D', 'HYDRB.D'), ('HYDRB.E', 'HYDRB.E')
on conflict (site_code) do nothing;

insert into category (code, name, display_order) values
  ('ENERGY', 'Energy', 10), ('WATER', 'Water', 20), ('SOLAR', 'Solar', 30),
  ('UPS', 'UPS', 40), ('HSD', 'HSD', 50), ('EQUIPMENT', 'Equipment', 60)
on conflict (code) do nothing;

insert into section (code, name, display_order) values
  ('ENERGY', 'Energy', 10), ('WATER', 'Water', 20), ('UPS', 'UPS Loads', 30),
  ('HSD', 'HSD', 40), ('EQUIPMENT', 'Equipment Status', 50)
on conflict (code) do nothing;

insert into kpi (category_id, code, name, data_type, unit, aggregation_type, precision, is_additive)
select c.category_id, v.code, v.name, 'NUMBER', v.unit, v.aggregation, 2, v.additive
from (values
  ('ENERGY', 'ENERGY_CONSUMPTION', 'Energy Consumption', 'kWh', 'SUM', true),
  ('ENERGY', 'RMD', 'RMD', 'kW', 'MAX', false),
  ('SOLAR', 'SOLAR_GENERATION', 'Solar Generation', 'kWh', 'SUM', true),
  ('WATER', 'WATER_CONSUMPTION', 'Water Consumption', 'kL', 'SUM', true),
  ('WATER', 'TANK_LEVEL', 'Water Tank Level', '%', 'LAST', false),
  ('WATER', 'STP_GENERATION', 'STP Water Generation', 'kL', 'SUM', true),
  ('WATER', 'COOLING_TOWER_CONSUMPTION', 'Cooling Tower Consumption', 'kL', 'SUM', true),
  ('HSD', 'HSD_CONSUMPTION', 'HSD Consumption', 'L', 'SUM', true),
  ('HSD', 'HSD_STOCK', 'HSD Stock', 'L', 'LAST', false),
  ('UPS', 'UPS_PEAK_LOAD', 'UPS Peak Load', 'kW', 'MAX', false)
) as v(category_code, code, name, unit, aggregation, additive)
join category c on c.code = v.category_code
on conflict (code) do nothing;

insert into site_template (site_id, name)
select site_id, site_code || ' Daily Operations' from site
on conflict (site_id, name) do nothing;

insert into site_template_version (site_template_id, version_no, status, effective_from, published_at)
select site_template_id, 1, 'PUBLISHED', date '2025-01-01', now() from site_template
on conflict (site_template_id, version_no) do nothing;

insert into source_file_requirement (site_template_version_id, code, display_name, required, file_type, filename_pattern)
select stv.site_template_version_id, 'UPS_PEAK_LOAD_REPORT', 'UPS Peak Load Report', true, 'ANY_SUPPORTED', '(?i).*ups.*peak.*'
from site_template_version stv join site_template st on st.site_template_id = stv.site_template_id
join site s on s.site_id = st.site_id where s.site_code = 'HYDRB.E'
on conflict (site_template_version_id, code) do nothing;

insert into source_file_requirement (site_template_version_id, code, display_name, required, file_type, filename_pattern)
select stv.site_template_version_id, 'K_TOWER_REPORT', 'K Tower Daily Report', true, 'ANY_SUPPORTED', '(?i).*k.*tower.*'
from site_template_version stv join site_template st on st.site_template_id = stv.site_template_id
join site s on s.site_id = st.site_id where s.site_code = 'HYDRB.E'
on conflict (site_template_version_id, code) do nothing;

commit;
