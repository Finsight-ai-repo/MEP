-- =============================================================================
-- FOMS: Facility Operations Management System
-- Migration 003: Full Schema
-- Extends 001_initial_schema.sql (config tables) with all operational tables
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- AUTHENTICATION & AUTHORIZATION
-- ---------------------------------------------------------------------------

create table if not exists "user" (
  user_id        uuid primary key default gen_random_uuid(),
  username       varchar(60)  not null unique,
  email          varchar(200) not null unique,
  password_hash  varchar(255) not null,
  full_name      varchar(140) not null,
  is_active      boolean not null default true,
  last_login_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint user_email_format check (email ~* '^[^@]+@[^@]+\.[^@]+$')
);

create table if not exists role (
  role_id      uuid primary key default gen_random_uuid(),
  name         varchar(60) not null unique,
  description  varchar(255),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists user_role (
  user_role_id  uuid primary key default gen_random_uuid(),
  user_id       uuid not null references "user"(user_id) on delete cascade,
  role_id       uuid not null references role(role_id) on delete cascade,
  site_id       uuid references site(site_id) on delete cascade,
  granted_at    timestamptz not null default now(),
  granted_by    uuid references "user"(user_id),
  unique (user_id, role_id, site_id)
);

create table if not exists refresh_token (
  token_id    uuid primary key default gen_random_uuid(),
  user_id     uuid not null references "user"(user_id) on delete cascade,
  token_hash  varchar(255) not null unique,
  expires_at  timestamptz not null,
  revoked_at  timestamptz,
  ip_address  inet,
  user_agent  text,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- UPS MODULE
-- ---------------------------------------------------------------------------

create table if not exists ups_master (
  ups_id        uuid primary key default gen_random_uuid(),
  site_id       uuid not null references site(site_id),
  ups_name      varchar(140) not null,
  capacity      numeric(10,2) not null,
  unit          varchar(20) not null default 'KVA',
  is_active     boolean not null default true,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (site_id, ups_name),
  constraint ups_capacity_positive check (capacity > 0)
);

create table if not exists ups_reading (
  reading_id       uuid primary key default gen_random_uuid(),
  reading_date     date not null,
  ups_id           uuid not null references ups_master(ups_id),
  current_load     numeric(10,2) not null,
  load_percentage  numeric(6,2) generated always as (
    case when current_load >= 0 then round((current_load / nullif(1, 0)), 2) else null end
  ) stored,
  remarks          text,
  created_by       uuid not null references "user"(user_id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (reading_date, ups_id),
  constraint ups_load_non_negative check (current_load >= 0)
);

-- Load % is computed in application layer using capacity from ups_master
-- The generated column above is a placeholder; actual % = (current_load / ups_master.capacity) * 100

-- ---------------------------------------------------------------------------
-- TANK MODULE
-- ---------------------------------------------------------------------------

create table if not exists tank_master (
  tank_id       uuid primary key default gen_random_uuid(),
  site_id       uuid not null references site(site_id),
  tank_name     varchar(140) not null,
  capacity      numeric(12,2) not null,
  unit          varchar(20) not null default 'KL',
  is_active     boolean not null default true,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (site_id, tank_name),
  constraint tank_capacity_positive check (capacity > 0)
);

create table if not exists tank_reading (
  reading_id     uuid primary key default gen_random_uuid(),
  reading_date   date not null,
  tank_id        uuid not null references tank_master(tank_id),
  current_level  numeric(12,2) not null,
  remarks        text,
  created_by     uuid not null references "user"(user_id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (reading_date, tank_id),
  constraint tank_level_non_negative check (current_level >= 0)
);

-- ---------------------------------------------------------------------------
-- POWER MODULE
-- ---------------------------------------------------------------------------

create table if not exists power_meter_master (
  meter_id      uuid primary key default gen_random_uuid(),
  site_id       uuid not null references site(site_id),
  meter_name    varchar(140) not null,
  meter_type    varchar(40) not null default 'GRID',
  multiplier    numeric(10,4) not null default 1,
  unit          varchar(20) not null default 'kWh',
  is_active     boolean not null default true,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (site_id, meter_name),
  constraint meter_multiplier_positive check (multiplier > 0),
  constraint meter_type_values check (meter_type in (
    'GRID', 'DG', 'SOLAR', 'UPS_PANEL', 'CHILLER', 'UTILITY', 'OTHER'
  ))
);

create table if not exists power_reading (
  reading_id       uuid primary key default gen_random_uuid(),
  reading_date     date not null,
  meter_id         uuid not null references power_meter_master(meter_id),
  opening_reading  numeric(14,2) not null,
  closing_reading  numeric(14,2) not null,
  multiplier       numeric(10,4) not null default 1,
  consumption      numeric(14,2) generated always as (
    round((closing_reading - opening_reading) * multiplier, 2)
  ) stored,
  remarks          text,
  created_by       uuid not null references "user"(user_id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (reading_date, meter_id),
  constraint power_reading_closing_gt_opening check (closing_reading >= opening_reading)
);

-- ---------------------------------------------------------------------------
-- WATER MODULE
-- ---------------------------------------------------------------------------

create table if not exists water_consumption (
  water_id                  uuid primary key default gen_random_uuid(),
  reading_date              date not null,
  site_id                   uuid not null references site(site_id),
  hmws_received             numeric(12,2),
  tanker_water_received     numeric(12,2),
  water_consumption         numeric(12,2),
  cooling_tower_consumption numeric(12,2),
  stp_water_generation      numeric(12,2),
  ro_consumption            numeric(12,2),
  food_wastage              numeric(12,2),
  remarks                   text,
  created_by                uuid not null references "user"(user_id),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  unique (reading_date, site_id)
);

-- ---------------------------------------------------------------------------
-- EQUIPMENT MODULE
-- ---------------------------------------------------------------------------

create table if not exists equipment_type_master (
  equipment_type_id  uuid primary key default gen_random_uuid(),
  code               varchar(40) not null unique,
  name               varchar(100) not null,
  display_order      integer not null default 0,
  created_at         timestamptz not null default now()
);

create table if not exists equipment_master (
  equipment_id    uuid primary key default gen_random_uuid(),
  site_id         uuid not null references site(site_id),
  equipment_type  varchar(40) not null,
  equipment_name  varchar(140) not null,
  capacity        varchar(80),
  is_active       boolean not null default true,
  display_order   integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (site_id, equipment_name)
);

create table if not exists equipment_status (
  status_id       uuid primary key default gen_random_uuid(),
  status_date     date not null,
  equipment_id    uuid not null references equipment_master(equipment_id),
  status          varchar(30) not null default 'NORMAL',
  remarks         text,
  created_by      uuid not null references "user"(user_id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (status_date, equipment_id),
  constraint equipment_status_values check (status in (
    'NORMAL', 'FAULT', 'BREAKDOWN', 'MAINTENANCE'
  ))
);

-- ---------------------------------------------------------------------------
-- WORK CATEGORIES & LOCATIONS
-- ---------------------------------------------------------------------------

create table if not exists work_category (
  category_id   uuid primary key default gen_random_uuid(),
  name          varchar(100) not null unique,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists work_location (
  location_id   uuid primary key default gen_random_uuid(),
  site_id       uuid not null references site(site_id),
  name          varchar(140) not null,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (site_id, name)
);

-- ---------------------------------------------------------------------------
-- DAILY WORKS MODULE
-- ---------------------------------------------------------------------------

create table if not exists daily_work (
  work_id      uuid primary key default gen_random_uuid(),
  work_date    date not null,
  site_id      uuid not null references site(site_id),
  category_id  uuid references work_category(category_id),
  location_id  uuid references work_location(location_id),
  description  text not null,
  vendor       varchar(140),
  status       varchar(30) not null default 'OPEN',
  remarks      text,
  created_by   uuid not null references "user"(user_id),
  updated_by   uuid references "user"(user_id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint work_status_values check (status in (
    'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'
  ))
);

-- ---------------------------------------------------------------------------
-- INCIDENT MODULE
-- ---------------------------------------------------------------------------

create sequence if not exists incident_no_seq start 1001 increment 1;

create table if not exists incident (
  incident_id        uuid primary key default gen_random_uuid(),
  incident_no        varchar(20) not null unique default ('INC-' || lpad(nextval('incident_no_seq')::text, 6, '0')),
  incident_date      date not null,
  site_id            uuid not null references site(site_id),
  location           varchar(200),
  equipment_id       uuid references equipment_master(equipment_id),
  equipment_free_text varchar(140),
  criticality        varchar(20) not null default 'LOW',
  start_time         timestamptz,
  end_time           timestamptz,
  duration_minutes   integer generated always as (
    case when start_time is not null and end_time is not null
         then extract(epoch from (end_time - start_time))::integer / 60
         else null end
  ) stored,
  root_cause         text,
  impact             text,
  corrective_action  text,
  status             varchar(20) not null default 'OPEN',
  remarks            text,
  created_by         uuid not null references "user"(user_id),
  updated_by         uuid references "user"(user_id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint incident_criticality_values check (criticality in ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  constraint incident_status_values check (status in ('OPEN', 'IN_PROGRESS', 'CLOSED')),
  constraint incident_time_order check (end_time is null or start_time is null or end_time >= start_time)
);

-- ---------------------------------------------------------------------------
-- ATTACHMENTS
-- ---------------------------------------------------------------------------

create table if not exists attachment (
  attachment_id   uuid primary key default gen_random_uuid(),
  entity_type     varchar(40) not null,
  entity_id       uuid not null,
  file_name       varchar(255) not null,
  original_name   varchar(255) not null,
  content_type    varchar(100) not null,
  size_bytes      bigint not null,
  storage_path    varchar(500) not null,
  attachment_type varchar(40) not null default 'DOCUMENT',
  created_by      uuid not null references "user"(user_id),
  created_at      timestamptz not null default now(),
  constraint attachment_entity_type check (entity_type in ('WORK', 'INCIDENT', 'EQUIPMENT')),
  constraint attachment_type_values check (attachment_type in (
    'BEFORE_PHOTO', 'AFTER_PHOTO', 'DOCUMENT', 'OTHER'
  ))
);

-- ---------------------------------------------------------------------------
-- AUDIT LOG
-- ---------------------------------------------------------------------------

create table if not exists audit_log (
  audit_id      uuid primary key default gen_random_uuid(),
  occurred_at   timestamptz not null default now(),
  user_id       uuid references "user"(user_id),
  username      varchar(60),
  action        varchar(40) not null,
  module        varchar(60) not null,
  entity_type   varchar(60),
  entity_id     uuid,
  old_values    jsonb,
  new_values    jsonb,
  ip_address    inet,
  user_agent    text,
  correlation_id varchar(36),
  constraint audit_action_values check (action in (
    'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT',
    'EXPORT', 'UPLOAD', 'APPROVE', 'REJECT'
  ))
);

-- ---------------------------------------------------------------------------
-- REPORT SNAPSHOTS
-- ---------------------------------------------------------------------------

create table if not exists report_snapshot (
  snapshot_id    uuid primary key default gen_random_uuid(),
  report_date    date not null,
  site_id        uuid references site(site_id),
  report_type    varchar(60) not null,
  filters_json   jsonb not null default '{}'::jsonb,
  generated_by   uuid not null references "user"(user_id),
  generated_at   timestamptz not null default now(),
  storage_path   varchar(500),
  row_count      integer,
  format         varchar(10) not null default 'EXCEL',
  constraint report_format_values check (format in ('EXCEL', 'PDF', 'CSV'))
);

-- ---------------------------------------------------------------------------
-- INDEXES
-- ---------------------------------------------------------------------------

-- Auth
create index if not exists ix_user_role_user on user_role (user_id);
create index if not exists ix_user_role_role on user_role (role_id);
create index if not exists ix_refresh_token_user on refresh_token (user_id, expires_at);

-- UPS
create index if not exists ix_ups_reading_date on ups_reading (reading_date desc, ups_id);
create index if not exists ix_ups_reading_ups on ups_reading (ups_id, reading_date desc);
create index if not exists ix_ups_master_site on ups_master (site_id, is_active);

-- Tank
create index if not exists ix_tank_reading_date on tank_reading (reading_date desc, tank_id);
create index if not exists ix_tank_master_site on tank_master (site_id, is_active);

-- Power
create index if not exists ix_power_reading_date on power_reading (reading_date desc, meter_id);
create index if not exists ix_power_master_site on power_meter_master (site_id, is_active);

-- Water
create index if not exists ix_water_site_date on water_consumption (site_id, reading_date desc);

-- Equipment
create index if not exists ix_equipment_site on equipment_master (site_id, is_active);
create index if not exists ix_equipment_status_date on equipment_status (status_date desc, equipment_id);

-- Works
create index if not exists ix_work_site_date on daily_work (site_id, work_date desc);
create index if not exists ix_work_status on daily_work (status, work_date desc);

-- Incidents
create index if not exists ix_incident_site_date on incident (site_id, incident_date desc);
create index if not exists ix_incident_criticality on incident (criticality, status);
create index if not exists ix_incident_no on incident (incident_no);

-- Attachments
create index if not exists ix_attachment_entity on attachment (entity_type, entity_id);

-- Audit
create index if not exists ix_audit_user_date on audit_log (user_id, occurred_at desc);
create index if not exists ix_audit_entity on audit_log (entity_type, entity_id, occurred_at desc);
create index if not exists ix_audit_module on audit_log (module, occurred_at desc);

commit;
