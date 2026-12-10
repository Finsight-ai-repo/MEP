-- =============================================================================
-- Migration 011: HYDRB.E masters aligned to the K Tower daily Excel (31.10.2026)
-- Groups: LS (Low Side), US (Upper/Utility Side), K Tower
-- Safety: aborts if HYDRB.E already has readings (masters would be lost).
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

  select
    (select count(*) from power_reading r join power_meter_master m on m.meter_id = r.meter_id where m.site_id = v_site) +
    (select count(*) from tank_reading  r join tank_master  m on m.tank_id  = r.tank_id  where m.site_id = v_site)
  into v_cnt;

  if v_cnt > 0 then
    raise exception 'HYDRB.E has % existing readings. Aborting to protect data.', v_cnt;
  end if;

  -- Replace power meters and tanks
  delete from power_meter_master where site_id = v_site;
  delete from tank_master        where site_id = v_site;
end $$;

-- ---------------------------------------------------------------------------
-- POWER METERS
-- Consumption = (closing - opening) * multiplier
-- RMD (kVA demand) and HSD litres are NOT meters: RMD is entered in
-- Consumption Summary, HSD is entered in Consumption Summary.
-- ---------------------------------------------------------------------------
insert into power_meter_master (site_id, meter_name, meter_type, multiplier, unit, category, display_order)
select s.site_id, v.name, v.mtype, v.mf, 'KWH', v.grp, v.ord
from site s
cross join (values
  -- LS
  ('LS TSSPDCL-KWH',                'GRID',        1000::numeric, 'LS',       10),
  ('DG-1',                          'DG',          1::numeric,    'LS',       20),
  ('DG-2',                          'DG',          1::numeric,    'LS',       21),
  ('DG-3',                          'DG',          1::numeric,    'LS',       22),
  ('DG-4',                          'DG',          1::numeric,    'LS',       23),
  ('DG-5',                          'DG',          1::numeric,    'LS',       24),
  ('DG-6',                          'DG',          1::numeric,    'LS',       25),
  ('DG-7',                          'DG',          1::numeric,    'LS',       26),
  ('Solar 180 KW',                  'SOLAR',       1::numeric,    'LS',       30),
  ('UTILITY Source-1',              'UTILITY',     1000::numeric, 'LS',       40),
  ('UTILITY Source-2',              'UTILITY',     1000::numeric, 'LS',       41),
  ('Emergency Panel',               'EMERGENCY',   1::numeric,    'LS',       50),
  ('Fire Fighting',                 'OTHER',       1::numeric,    'LS',       51),
  ('Chiller Panel-1-S1',            'CHILLER',     1::numeric,    'LS',       60),
  ('Chiller Panel-1-S2',            'CHILLER',     1000::numeric, 'LS',       61),
  ('Chiller Panel-2',               'CHILLER',     1000::numeric, 'LS',       62),
  ('Chiller Panel-3',               'CHILLER',     1000::numeric, 'LS',       63),
  ('Raising Main A&B',              'OTHER',       1000::numeric, 'LS',       70),
  ('Raising Main C',                'OTHER',       1000::numeric, 'LS',       71),
  ('Raising Mains D',               'OTHER',       1000::numeric, 'LS',       72),
  ('Data Center Source-1 (ATS-1)',  'OTHER',       1000::numeric, 'LS',       80),
  ('Data Center Source-2 (ATS-2)',  'OTHER',       1000::numeric, 'LS',       81),
  -- US
  ('US TSSPDCL-KWH',                'GRID',        1000::numeric, 'US',      100),
  ('DG-8',                          'DG',          1::numeric,    'US',      110),
  ('DG-9',                          'DG',          1::numeric,    'US',      111),
  ('DG-10',                         'DG',          1::numeric,    'US',      112),
  ('DG-11',                         'DG',          1::numeric,    'US',      113),
  ('DG-12',                         'DG',          1::numeric,    'US',      114),
  ('DG-13',                         'DG',          1::numeric,    'US',      115),
  ('Work Station UPS I/C-1',        'WORKSTATION', 1::numeric,    'US',      120),
  ('Work Station UPS I/C-2',        'WORKSTATION', 1::numeric,    'US',      121),
  ('LAB UPS Panel-1 I/C-1',         'LAB',         1000::numeric, 'US',      122),
  ('LAB UPS Panel-1 I/C-2',         'LAB',         1::numeric,    'US',      123),
  ('LAB UPS Panel-2 I/C-1',         'LAB',         1000::numeric, 'US',      124),
  ('LAB UPS Panel-2 I/C-2',         'LAB',         1000::numeric, 'US',      125),
  ('LAB UPS Panel-3 I/C-1',         'LAB',         1000::numeric, 'US',      126),
  ('LAB UPS Panel-3 I/C-2',         'LAB',         1::numeric,    'US',      127),
  ('IT UPS S1',                     'UPS_PANEL',   1::numeric,    'US',      128),
  ('IT UPS S2',                     'UPS_PANEL',   1::numeric,    'US',      129),
  ('Emergency UPS Panel I/C-1',     'EMERGENCY',   1::numeric,    'US',      130),
  ('Emergency UPS Panel I/C-2',     'EMERGENCY',   1::numeric,    'US',      131),
  -- K Tower
  ('BTU Consumption',               'CHILLER',     1::numeric,    'K Tower', 200)
) as v(name, mtype, mf, grp, ord)
where s.site_code = 'HYDRB.E';

-- ---------------------------------------------------------------------------
-- TANKS
-- Water tanks in KL. HSD tanks stored in LITRES (Excel HSD total 70,648 L).
-- ---------------------------------------------------------------------------
insert into tank_master (site_id, tank_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap, v.unit, v.ord
from site s
cross join (values
  -- Water (KL)
  ('UG Fire Tank-1',        140::numeric,   'KL', 10),
  ('UG Fire Tank-2',        150::numeric,   'KL', 11),
  ('UG Fire Tank-3',        130::numeric,   'KL', 12),
  ('UG Fire Tank-4',        140::numeric,   'KL', 13),
  ('UG Raw Water Tank-1',   156::numeric,   'KL', 20),
  ('UG Raw Water Tank-2',   132::numeric,   'KL', 21),
  ('UG Treated Tank-1',     165::numeric,   'KL', 30),
  ('UG Treated Tank-2',     165::numeric,   'KL', 31),
  ('OH Fire Tank',           20::numeric,   'KL', 40),
  ('OH Flush Tank',         178::numeric,   'KL', 41),
  ('OH Domestic Tank',      217::numeric,   'KL', 42),
  -- HSD (Litres)
  ('HSD UG Tank 1',       50000::numeric,   'L',  100),
  ('HSD UG Tank 2',       50000::numeric,   'L',  101),
  ('HSD Day + IM Tanks',  15840::numeric,   'L',  102)
) as v(name, cap, unit, ord)
where s.site_code = 'HYDRB.E';

-- Verify
select 'power_meters' as what, count(*) from power_meter_master m join site s on s.site_id=m.site_id where s.site_code='HYDRB.E'
union all
select 'tanks', count(*) from tank_master t join site s on s.site_id=t.site_id where s.site_code='HYDRB.E';

commit;
