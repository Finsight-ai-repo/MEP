-- =============================================================================
-- FOMS: Seed Data
-- Migration 004: Roles, Users, Masters for all three sites
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- ROLES
-- ---------------------------------------------------------------------------

insert into role (name, description) values
  ('ADMIN',         'Full system access â€” manage users, masters, equipment, reports, audit logs'),
  ('SITE_MANAGER',  'View site data, approve entries, manage works/incidents, export reports'),
  ('SITE_OPERATOR', 'Create and update daily entries, manage works and incidents'),
  ('VIEWER',        'Read-only access to dashboard and reports')
on conflict (name) do nothing;

-- ---------------------------------------------------------------------------
-- DEFAULT ADMIN USER  (password: Admin@1234 â€” change on first login)
-- bcrypt hash of "Admin@1234" with 10 rounds
-- ---------------------------------------------------------------------------

insert into "user" (username, email, password_hash, full_name) values
  ('admin', 'admin@hydrb.local',
   '$2b$10$2DU7EKm.BCIuma/dirgqlut1lrNRj4j1Fq4Y/GF8I3IvmkFReVdR.',
   'System Administrator')
on conflict (username) do nothing;

-- Assign admin role
insert into user_role (user_id, role_id)
select u.user_id, r.role_id
from "user" u cross join role r
where u.username = 'admin' and r.name = 'ADMIN'
on conflict (user_id, role_id, site_id) do nothing;

-- ---------------------------------------------------------------------------
-- EQUIPMENT TYPES
-- ---------------------------------------------------------------------------

insert into equipment_type_master (code, name, display_order) values
  ('UPS',         'UPS',           10),
  ('TRANSFORMER', 'Transformer',   20),
  ('DG',          'DG Set',        30),
  ('HVAC',        'HVAC',          40),
  ('LIFT',        'Lift/Elevator', 50),
  ('SOLAR',       'Solar',         60),
  ('RMU',         'RMU',           70),
  ('STP',         'STP',           80),
  ('PUMP',        'Pump',          90),
  ('OTHER',       'Other',        100)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------------
-- WORK CATEGORIES
-- ---------------------------------------------------------------------------

insert into work_category (name, display_order) values
  ('Preventive Maintenance', 10),
  ('Corrective Maintenance', 20),
  ('Breakdown Repair',       30),
  ('Civil Works',            40),
  ('Electrical Works',       50),
  ('Plumbing Works',         60),
  ('HVAC Works',             70),
  ('IT & Networking',        80),
  ('Safety & Compliance',    90),
  ('Housekeeping',          100),
  ('Project Work',          110),
  ('Inspection',            120),
  ('Other',                 130)
on conflict (name) do nothing;

-- ---------------------------------------------------------------------------
-- UPS MASTERS â€” HYDRB.B
-- Groups: IT | Workstation | Emergency | Lab (250 KVA) | Lab (200 KVA)
-- ---------------------------------------------------------------------------

insert into ups_master (site_id, ups_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap, 'KVA', v.ord
from (values
  ('160 KVA IT UPS-1',          160,  10),
  ('200 KVA WORKSTATION UPS-1', 200,  20),
  ('200 KVA WORKSTATION UPS-2', 200,  30),
  ('30 KVA EMERGENCY UPS',       30,  40),
  ('250 KVA LAB UPS-1',         250,  50),
  ('250 KVA LAB UPS-2',         250,  60),
  ('250 KVA LAB UPS-3',         250,  70),
  ('200 KVA LAB UPS-1',         200,  80),
  ('200 KVA LAB UPS-2',         200,  90),
  ('200 KVA LAB UPS-3',         200, 100),
  ('200 KVA LAB UPS-5',         200, 110),
  ('200 KVA LAB UPS-6',         200, 120),
  ('200 KVA LAB UPS-7',         200, 130)
) as v(name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.B'
on conflict (site_id, ups_name) do nothing;

-- ---------------------------------------------------------------------------
-- UPS MASTERS â€” HYDRB.D
-- ---------------------------------------------------------------------------

insert into ups_master (site_id, ups_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap, 'KVA', v.ord
from (values
  ('250 KVA LAB UPS',         250, 10),
  ('400 KVA DATA CENTER UPS', 400, 20),
  ('IT UPS',                  160, 30)
) as v(name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.D'
on conflict (site_id, ups_name) do nothing;

-- ---------------------------------------------------------------------------
-- UPS MASTERS â€” HYDRB.E
-- ---------------------------------------------------------------------------

insert into ups_master (site_id, ups_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap, 'KVA', v.ord
from (values
  ('350 KVA LAB UPS',         350, 10),
  ('400 KVA DATA CENTER UPS', 400, 20),
  ('160 KVA IT UPS',          160, 30),
  ('200 KVA WS UPS',          200, 40),
  ('Emergency UPS',            80, 50),
  ('LAB UPS',                 100, 60)
) as v(name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.E'
on conflict (site_id, ups_name) do nothing;

-- ---------------------------------------------------------------------------
-- TANK MASTERS â€” HYDRB.B
-- Input = Status % â†’ current_level = capacity Ã— (status% / 100)
-- ---------------------------------------------------------------------------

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
where s.site_code = 'HYDRB.B'
on conflict (site_id, tank_name) do nothing;

-- ---------------------------------------------------------------------------
-- TANK MASTERS â€” HYDRB.D
-- ---------------------------------------------------------------------------

insert into tank_master (site_id, tank_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap, 'KL', v.ord
from (values
  ('Overhead Tank-1',  60, 10),
  ('Overhead Tank-2',  60, 20),
  ('Underground Sump', 300, 30)
) as v(name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.D'
on conflict (site_id, tank_name) do nothing;

-- ---------------------------------------------------------------------------
-- TANK MASTERS â€” HYDRB.E
-- ---------------------------------------------------------------------------

insert into tank_master (site_id, tank_name, capacity, unit, display_order)
select s.site_id, v.name, v.cap, 'KL', v.ord
from (values
  ('Tank-1 (K Tower)',     100, 10),
  ('Tank-2 (K Tower)',     100, 20),
  ('Tank-3 (Utility)',      80, 30),
  ('Tank-4 (STP Feed)',     60, 40),
  ('Underground Sump-1',   400, 50)
) as v(name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.E'
on conflict (site_id, tank_name) do nothing;

-- ---------------------------------------------------------------------------
-- POWER METER MASTERS â€” HYDRB.B
-- 17 panel feeders grouped by category
-- Transformer-1 & Transformer-2 are entered in Consumption Summary, not here
-- Terminology: opening_reading = Initial, closing_reading = Final
-- Consumption = (Final - Initial) * MF
-- ---------------------------------------------------------------------------

insert into power_meter_master (site_id, meter_name, meter_type, multiplier, unit, category, display_order)
select s.site_id, v.name, v.mtype, v.mf::numeric, 'kWh', v.cat, v.ord
from (values
  ('External Utilities raw power','UTILITY -1',               'UTILITY',       1,  10),
  ('External Utilities raw power','STP Panel',                'UTILITY',       1,  20),
  ('HVAC high side',              'Chiller Panel -1',         'CHILLER',       1,  30),
  ('HVAC high side',              'Chiller Panel -2',         'CHILLER',       1,  40),
  ('Raw Power & Lighting',        'RAISING MAIN 1',           'OTHER',         1,  50),
  ('Raw Power & Lighting',        'RAISING MAIN 2',           'OTHER',         1,  60),
  ('AHU',                         'AHU',                      'AHU',           1,  70),
  ('PAC, Critical AC',            'Incomer -1 (3F)',          'PAC',        1000,  80),
  ('PAC, Critical AC',            'Incomer -2 (3F)',          'PAC',        1000,  90),
  ('PAC, Critical AC',            'Incomer -3 (2F)',          'PAC',        1000, 100),
  ('Workstation (IT UPS IDF S-2)','WORK STATION UPS I/C-1',  'WORKSTATION', 1000, 110),
  ('Workstation (IT UPS IDF S-2)','WORK STATION UPS I/C-2',  'WORKSTATION', 1000, 120),
  ('LAB UPS',                     'LAB UPS PANEL-1 I/C-1',   'LAB',           1, 130),
  ('LAB UPS',                     'LAB UPS PANEL-1 I/C-2',   'LAB',           1, 140),
  ('IT UPS (IDF) S-1',            'IT UPS S1',               'UPS_PANEL',  1000, 150),
  ('Emergency UPS',               'EMERGENCY UPS PANEL I/C-1','EMERGENCY',    1, 160),
  ('Kitchen Raw Power',           'Kitchen Panel-1F',         'KITCHEN',       1, 170)
) as v(cat, name, mtype, mf, ord)
cross join site s
where s.site_code = 'HYDRB.B'
on conflict (site_id, meter_name) do nothing;

-- ---------------------------------------------------------------------------
-- POWER METER MASTERS â€” HYDRB.D
-- ---------------------------------------------------------------------------

insert into power_meter_master (site_id, meter_name, meter_type, multiplier, display_order)
select s.site_id, v.name, v.mtype, v.mult, v.ord
from (values
  ('TSSPDCL',              'GRID',      1,   10),
  ('DG-1',                 'DG',        1,   20),
  ('DG-2',                 'DG',        1,   30),
  ('Solar',                'SOLAR',     1,   40),
  ('Lab UPS Panel',        'UPS_PANEL', 1,   50),
  ('Chiller Panel',        'CHILLER',   1,   60)
) as v(name, mtype, mult, ord)
cross join site s
where s.site_code = 'HYDRB.D'
on conflict (site_id, meter_name) do nothing;

-- ---------------------------------------------------------------------------
-- POWER METER MASTERS â€” HYDRB.E
-- ---------------------------------------------------------------------------

insert into power_meter_master (site_id, meter_name, meter_type, multiplier, display_order)
select s.site_id, v.name, v.mtype, v.mult, v.ord
from (values
  ('TSSPDCL',                  'GRID',      1,   10),
  ('DG-1',                     'DG',        1,   20),
  ('DG-2',                     'DG',        1,   30),
  ('DG-3',                     'DG',        1,   40),
  ('Solar',                    'SOLAR',     1,   50),
  ('Lab UPS Panel',            'UPS_PANEL', 1,   60),
  ('Workstation UPS Panel',    'UPS_PANEL', 1,   70),
  ('Chiller Panel',            'CHILLER',   1,   80),
  ('Utility Power',            'UTILITY',   1,   90)
) as v(name, mtype, mult, ord)
cross join site s
where s.site_code = 'HYDRB.E'
on conflict (site_id, meter_name) do nothing;

-- ---------------------------------------------------------------------------
-- EQUIPMENT MASTERS -- HYDRB.B
-- 5 category columns: UPS | TRANSFORMER | DIESEL GENERATOR | HVAC HIGH SIDE | LIFTS
-- ---------------------------------------------------------------------------

insert into equipment_master (site_id, equipment_type, equipment_name, capacity, display_order)
select s.site_id, v.etype, v.name, v.cap, v.ord
from (values
  ('UPS',         'UPS',              '', 10),
  ('TRANSFORMER', 'Transformer',      '', 20),
  ('DG',          'Diesel Generator', '', 30),
  ('HVAC',        'HVAC High Side',   '', 40),
  ('LIFT',        'Lifts',            '', 50)
) as v(etype, name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.B'
on conflict (site_id, equipment_name) do nothing;

-- ---------------------------------------------------------------------------
-- EQUIPMENT MASTERS â€” HYDRB.D
-- ---------------------------------------------------------------------------

insert into equipment_master (site_id, equipment_type, equipment_name, capacity, display_order)
select s.site_id, v.etype, v.name, v.cap, v.ord
from (values
  ('TRANSFORMER', 'Transformer-1 (1000 KVA)', '1000 KVA', 10),
  ('TRANSFORMER', 'Transformer-2 (1000 KVA)', '1000 KVA', 20),
  ('DG',          'DG Set-1 (750 KVA)',        '750 KVA',  30),
  ('DG',          'DG Set-2 (750 KVA)',        '750 KVA',  40),
  ('HVAC',        'Chiller-1',                 null,       50),
  ('HVAC',        'Chiller-2',                 null,       60),
  ('LIFT',        'Lift-1',                    null,       70),
  ('LIFT',        'Lift-2',                    null,       80),
  ('RMU',         'RMU-1',                     null,       90),
  ('SOLAR',       'Solar System (100 KWp)',    '100 KWp', 100),
  ('STP',         'STP Unit',                  null,      110)
) as v(etype, name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.D'
on conflict (site_id, equipment_name) do nothing;

-- ---------------------------------------------------------------------------
-- EQUIPMENT MASTERS â€” HYDRB.E
-- ---------------------------------------------------------------------------

insert into equipment_master (site_id, equipment_type, equipment_name, capacity, display_order)
select s.site_id, v.etype, v.name, v.cap, v.ord
from (values
  ('TRANSFORMER', 'Transformer-1 (2000 KVA)', '2000 KVA', 10),
  ('TRANSFORMER', 'Transformer-2 (2000 KVA)', '2000 KVA', 20),
  ('DG',          'DG Set-1 (1000 KVA)',       '1000 KVA', 30),
  ('DG',          'DG Set-2 (1000 KVA)',       '1000 KVA', 40),
  ('DG',          'DG Set-3 (750 KVA)',         '750 KVA', 50),
  ('HVAC',        'Chiller-1',                  null,      60),
  ('HVAC',        'Chiller-2',                  null,      70),
  ('HVAC',        'Chiller-3',                  null,      80),
  ('LIFT',        'Lift-1 (K Tower)',            null,      90),
  ('LIFT',        'Lift-2 (K Tower)',            null,     100),
  ('RMU',         'RMU-1',                       null,     110),
  ('RMU',         'RMU-2',                       null,     120),
  ('SOLAR',       'Solar System (250 KWp)',     '250 KWp', 130),
  ('STP',         'STP Unit',                    null,     140)
) as v(etype, name, cap, ord)
cross join site s
where s.site_code = 'HYDRB.E'
on conflict (site_id, equipment_name) do nothing;

-- ---------------------------------------------------------------------------
-- WORK LOCATIONS
-- ---------------------------------------------------------------------------

-- HYDRB.B
insert into work_location (site_id, name, display_order)
select s.site_id, v.name, v.ord
from (values
  ('Server Room',      10), ('UPS Room',         20),
  ('Generator Yard',   30), ('Common Area',      40),
  ('Terrace',          50), ('Basement',         60), ('Other', 70)
) as v(name, ord)
cross join site s where s.site_code = 'HYDRB.B'
on conflict (site_id, name) do nothing;

-- HYDRB.D
insert into work_location (site_id, name, display_order)
select s.site_id, v.name, v.ord
from (values
  ('Server Room',      10), ('Data Center',      20),
  ('UPS Room',         30), ('Generator Yard',   40),
  ('Chiller Plant',    50), ('Common Area',      60),
  ('Terrace',          70), ('Basement',         80), ('Other', 90)
) as v(name, ord)
cross join site s where s.site_code = 'HYDRB.D'
on conflict (site_id, name) do nothing;

-- HYDRB.E
insert into work_location (site_id, name, display_order)
select s.site_id, v.name, v.ord
from (values
  ('K Tower Server Room',  10), ('K Tower UPS Room',   20),
  ('Data Center',          30), ('Generator Yard',     40),
  ('Chiller Plant',        50), ('STP Plant',          60),
  ('Terrace',              70), ('Basement',           80),
  ('Electrical Room',      90), ('Common Area',       100), ('Other', 110)
) as v(name, ord)
cross join site s where s.site_code = 'HYDRB.E'
on conflict (site_id, name) do nothing;

commit;

