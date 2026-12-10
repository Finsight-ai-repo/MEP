-- =============================================================================
-- Migration 006: Update HYDRB.B Power Meter Masters
-- • Adds  `category`  column to power_meter_master
-- • Widens meter_type CHECK to include AHU, PAC, WORKSTATION, LAB, KITCHEN
-- • Replaces 4 placeholder meters with the actual 17 feeders from the log sheet
-- • Terminology aligned to operator language:
--     opening_reading = "Initial reading" (yesterday's closing)
--     closing_reading = "Final reading"   (today's reading)
--     consumption     = (closing - opening) * multiplier
-- =============================================================================

begin;

-- ── 1. Add category column ────────────────────────────────────────────────────
alter table power_meter_master
  add column if not exists category varchar(100) not null default 'Other';

-- ── 2. Widen the meter_type CHECK ─────────────────────────────────────────────
alter table power_meter_master drop constraint if exists meter_type_values;

alter table power_meter_master
  add constraint meter_type_values check (
    meter_type in (
      'GRID','DG','SOLAR','UPS_PANEL','CHILLER',
      'UTILITY','AHU','PAC','WORKSTATION','LAB',
      'KITCHEN','EMERGENCY','OTHER'
    )
  );

-- ── 3. Remove old placeholder HYDRB.B meters (cascade readings if any) ────────
delete from power_reading
where meter_id in (
  select p.meter_id
  from power_meter_master p
  join site s on s.site_id = p.site_id
  where s.site_code = 'HYDRB.B'
);

delete from power_meter_master
where site_id = (select site_id from site where site_code = 'HYDRB.B');

-- ── 4. Insert the 17 actual HYDRB.B feeders ───────────────────────────────────
-- Column order: site_id, meter_name, meter_type, multiplier, unit, category, display_order
insert into power_meter_master (site_id, meter_name, meter_type, multiplier, unit, category, display_order)
select s.site_id, v.name, v.mtype, v.mf::numeric, 'kWh', v.cat, v.ord
from (values
  -- Category                    Feeder name                  Type         MF     ord
  ('External Utilities raw power','UTILITY -1',               'UTILITY',    1,     10),
  ('External Utilities raw power','STP Panel',                'UTILITY',    1,     20),
  ('HVAC high side',              'Chiller Panel -1',         'CHILLER',    1,     30),
  ('HVAC high side',              'Chiller Panel -2',         'CHILLER',    1,     40),
  ('Raw Power & Lighting',        'RAISING MAIN 1',           'OTHER',      1,     50),
  ('Raw Power & Lighting',        'RAISING MAIN 2',           'OTHER',      1,     60),
  ('AHU',                         'AHU',                      'AHU',        1,     70),
  ('PAC, Critical AC',            'Incomer -1 (3F)',          'PAC',     1000,     80),
  ('PAC, Critical AC',            'Incomer -2 (3F)',          'PAC',     1000,     90),
  ('PAC, Critical AC',            'Incomer -3 (2F)',          'PAC',     1000,    100),
  ('Workstation (IT UPS IDF S-2)','WORK STATION UPS I/C-1',  'WORKSTATION',1000, 110),
  ('Workstation (IT UPS IDF S-2)','WORK STATION UPS I/C-2',  'WORKSTATION',1000, 120),
  ('LAB UPS',                     'LAB UPS PANEL-1 I/C-1',   'LAB',        1,    130),
  ('LAB UPS',                     'LAB UPS PANEL-1 I/C-2',   'LAB',        1,    140),
  ('IT UPS (IDF) S-1',            'IT UPS S1',               'UPS_PANEL', 1000,  150),
  ('Emergency UPS',               'EMERGENCY UPS PANEL I/C-1','EMERGENCY',  1,    160),
  ('Kitchen Raw Power',           'Kitchen Panel-1F',         'KITCHEN',    1,    170)
) as v(cat, name, mtype, mf, ord)
cross join site s
where s.site_code = 'HYDRB.B';

-- ── 5. Verify ─────────────────────────────────────────────────────────────────
select
  p.display_order  as "ord",
  p.category       as "category",
  p.meter_name     as "feeder",
  p.meter_type     as "type",
  p.multiplier     as "MF"
from power_meter_master p
join site s on s.site_id = p.site_id
where s.site_code = 'HYDRB.B'
order by p.display_order;

commit;
