begin;

create extension if not exists pgcrypto;

create table if not exists site (
  site_id uuid primary key default gen_random_uuid(),
  site_code varchar(30) not null unique,
  name varchar(120) not null,
  timezone varchar(80) not null default 'Asia/Kolkata',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_code_format check (site_code ~ '^[A-Z0-9.-]+$')
);

create table if not exists category (
  category_id uuid primary key default gen_random_uuid(),
  code varchar(40) not null unique,
  name varchar(100) not null,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists section (
  section_id uuid primary key default gen_random_uuid(),
  code varchar(40) not null unique,
  name varchar(100) not null,
  section_type varchar(30) not null default 'KPI_GROUP',
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists kpi (
  kpi_id uuid primary key default gen_random_uuid(),
  category_id uuid not null references category(category_id),
  code varchar(60) not null unique,
  name varchar(140) not null,
  data_type varchar(20) not null,
  unit varchar(30),
  aggregation_type varchar(20) not null default 'NONE',
  precision smallint not null default 2,
  is_additive boolean not null default false,
  directionality varchar(20) not null default 'NEUTRAL',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint kpi_data_type check (data_type in ('NUMBER', 'TEXT', 'BOOLEAN', 'STATUS')),
  constraint kpi_aggregation check (aggregation_type in ('SUM', 'AVG', 'MAX', 'MIN', 'LAST', 'NONE'))
);

create table if not exists site_template (
  site_template_id uuid primary key default gen_random_uuid(),
  site_id uuid not null references site(site_id),
  name varchar(140) not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, name)
);

create table if not exists site_template_version (
  site_template_version_id uuid primary key default gen_random_uuid(),
  site_template_id uuid not null references site_template(site_template_id),
  version_no integer not null,
  status varchar(20) not null default 'DRAFT',
  effective_from date,
  effective_to date,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_template_id, version_no),
  constraint template_status check (status in ('DRAFT', 'VALIDATED', 'PUBLISHED', 'RETIRED')),
  constraint template_dates check (effective_to is null or effective_from <= effective_to)
);

create table if not exists site_template_section (
  site_template_section_id uuid primary key default gen_random_uuid(),
  site_template_version_id uuid not null references site_template_version(site_template_version_id),
  section_id uuid not null references section(section_id),
  title_override varchar(120),
  display_order integer not null,
  layout_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_template_version_id, section_id)
);

create table if not exists site_template_kpi (
  site_template_kpi_id uuid primary key default gen_random_uuid(),
  site_template_section_id uuid not null references site_template_section(site_template_section_id),
  kpi_id uuid not null references kpi(kpi_id),
  label_override varchar(140),
  display_order integer not null,
  required boolean not null default true,
  editable boolean not null default true,
  summary_visible boolean not null default true,
  dashboard_visible boolean not null default true,
  dimension_schema_json jsonb not null default '{}'::jsonb,
  format_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_template_section_id, kpi_id)
);

create table if not exists source_file_requirement (
  source_file_requirement_id uuid primary key default gen_random_uuid(),
  site_template_version_id uuid not null references site_template_version(site_template_version_id),
  code varchar(60) not null,
  display_name varchar(140) not null,
  required boolean not null default true,
  file_type varchar(20) not null,
  min_count integer not null default 1,
  max_count integer not null default 1,
  filename_pattern varchar(250),
  sheet_rules_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_template_version_id, code),
  constraint source_file_counts check (min_count >= 0 and max_count >= min_count),
  constraint source_file_type check (file_type in ('XLSX', 'XLS', 'CSV', 'ANY_SUPPORTED'))
);

create table if not exists threshold_rule (
  threshold_rule_id uuid primary key default gen_random_uuid(),
  kpi_id uuid not null references kpi(kpi_id),
  site_id uuid references site(site_id),
  site_template_kpi_id uuid references site_template_kpi(site_template_kpi_id),
  baseline_days integer not null default 10,
  minimum_history_days integer not null default 5,
  amber_ratio numeric(6,4) not null default 0.8,
  red_ratio numeric(8,4) not null,
  lower_limit numeric(20,6),
  upper_limit numeric(20,6),
  effective_from date not null,
  effective_to date,
  priority integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint threshold_ratios check (amber_ratio between 0 and 1 and red_ratio > 0),
  constraint threshold_dates check (effective_to is null or effective_from <= effective_to)
);

create index if not exists ix_template_effective on site_template_version (site_template_id, status, effective_from, effective_to);
create index if not exists ix_template_section_order on site_template_section (site_template_version_id, display_order);
create index if not exists ix_template_kpi_order on site_template_kpi (site_template_section_id, display_order);
create index if not exists ix_threshold_resolution on threshold_rule (kpi_id, site_id, effective_from, effective_to);

commit;
