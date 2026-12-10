# Smart Facility Daily Operations Dashboard — Solution Design

**Document status:** MVP architecture baseline  
**Audience:** Product, Facility Operations, Architecture, Engineering, Data, QA, and DevOps  
**MVP scope:** Dashboard, Upload Center, Summary Page, and Configuration only

> This design intentionally follows the current **site Excel → summary → dashboard** workflow while eliminating manual extraction and duplicate entry. It is not a generic facility-management product. Authentication, authorization, user management, approvals, notifications, Works, and Breakdown are explicitly out of scope.

---

## 1. Solution Architecture

### 1.1 Product principles

1. **Configuration over code:** Sites, source files, workbook versions, mappings, sections, KPIs, thresholds, summary layout, and dashboard placement are data-driven.
2. **No universal data-entry form:** Each site is rendered from an effective-dated site-template version.
3. **Extraction first, review second:** Users upload source files, the system extracts values, then users review a generated summary and may make controlled corrections.
4. **Trace every value:** Every reported value retains source file, worksheet/cell or row/column, extraction rule, original value, corrected value, and validation result.
5. **Immutable publication history:** Saving a draft may update it; finalizing creates a durable report revision. Later corrections create a new revision rather than rewriting history.
6. **One KPI catalog, site-specific applicability:** KPI definitions are reusable, but site-template bindings determine which KPIs appear and how they are extracted and displayed.
7. **Explicit aggregation semantics:** Each KPI declares aggregation behavior (`SUM`, `AVG`, `MAX`, `MIN`, `LAST`, `NONE`) to prevent incorrect totals.

### 1.2 Logical architecture

```mermaid
flowchart LR
    U[Site Operations User] --> SPA[React + TypeScript SPA]
    SPA --> API[ASP.NET Core 8 REST API]
    API --> PG[(PostgreSQL)]
    API --> OS[(Object Storage / File Volume)]
    API --> Q[(Durable Job Queue)]
    Q --> W[Background Processing Service]
    W --> X[Excel Parsing Service]
    W --> V[Validation Service]
    X --> OS
    X --> PG
    V --> PG
    API --> D[Dashboard Query Service]
    D --> PG
    API --> C[Configuration Service]
    C --> PG
```

### 1.3 Deployable components

| Component | Technology | Responsibility |
|---|---|---|
| Web application | React, TypeScript, Material UI, AG Grid, React Query, Recharts | Four modules, responsive UI, dark theme, review/edit experience, linked filters |
| REST API | ASP.NET Core 8 | CRUD, orchestration, report lifecycle, configuration, dashboard endpoints |
| Worker | .NET 8 BackgroundService | File jobs, retries, extraction, validation, rollups |
| Excel parser | Service/library behind an interface | `xlsx`, `xls`, and `csv`; named ranges, cells, labels, tables, and tabular filters |
| PostgreSQL | PostgreSQL 16+ | Transactional data, effective-dated configuration, audit, dashboard read models |
| File storage | S3-compatible object storage in production; mounted storage permitted for local deployment | Original uploads, checksums, retention, safe download |
| Job transport | PostgreSQL-backed durable queue for MVP; replaceable with RabbitMQ/Azure Service Bus | Reliable asynchronous processing without adding MVP infrastructure unnecessarily |
| Observability | OpenTelemetry + structured logs + metrics | Correlation from upload through extracted values and dashboard queries |

### 1.4 Bounded application areas

- **Configuration:** Site, category, section, KPI, site templates, template versions, source-file requirements, mappings, and threshold rules.
- **Ingestion:** Upload sessions, file validation, storage, queueing, extraction, retry, and diagnostics.
- **Reporting:** Daily report/revisions, details, equipment statuses, notes, edits, and finalization.
- **Validation:** Baselines, deviations, severity, mandatory remarks, and validation logs.
- **Analytics:** Summary projection, dashboard aggregates, time-series queries, and cross-filter metadata.

These are modular-monolith boundaries for MVP. They should be separate projects/modules and database schemas where useful, but deploy as one API and one worker. This avoids premature microservices while preserving extraction and analytics as independently scalable processes.

### 1.5 Primary workflow

```mermaid
sequenceDiagram
    actor User
    participant UI
    participant API
    participant DB
    participant Worker
    participant Storage

    User->>UI: Select site and report date
    UI->>API: Get active site template + required source files
    API-->>UI: Requirements and current upload state
    User->>UI: Upload required files
    UI->>API: Create upload session / stream files
    API->>Storage: Store immutable originals
    API->>DB: Persist files, checksums, template versions
    API->>Worker: Queue processing job
    Worker->>Storage: Read files
    Worker->>DB: Resolve versioned mappings
    Worker->>Worker: Parse, normalize, and extract
    Worker->>DB: Upsert draft report details + provenance
    Worker->>Worker: Calculate 10-day baseline and validate
    Worker->>DB: Save validation results and diagnostics
    UI->>API: Poll/query processing state
    API-->>UI: Ready, warning, or failed
    User->>UI: Review generated summary and edit if necessary
    UI->>API: Save draft/finalize report
    API->>DB: Validate mandatory remarks and persist revision
    API-->>UI: Finalized report
```

### 1.6 Report lifecycle

`DRAFT → PROCESSING → REVIEW_REQUIRED → READY_TO_FINALIZE → FINALIZED`

Exceptional states: `PROCESSING_FAILED`, `PARTIALLY_EXTRACTED`, `SUPERSEDED`.

- A report is uniquely identified by site, local reporting date, and revision.
- Reprocessing while draft creates a new extraction run and replaces machine-extracted draft values transactionally.
- Finalized values are never overwritten. Reopening is not part of MVP; a correction creates a higher revision.
- Cross-site summary can show `Incomplete` until required site reports for that date are finalized or explicitly saved as reviewed drafts, according to a configurable summary policy.

### 1.7 Security boundary for MVP

There is no login or authorization, per scope. The application should still implement transport encryption, file type/size controls, workbook parser hardening, malware scanning hook, parameterized queries, output encoding, rate limits, correlation IDs, and server-side validation. Audit actors use an optional operator name supplied per browser/session plus machine/request metadata; this is not an identity or security control.

### 1.8 Performance strategy

- Keep transactional details normalized; add purpose-built daily/monthly aggregate tables or materialized views for dashboard reads.
- Index report date, site, KPI, category, status, and finalized-state access paths.
- Dashboard APIs return pre-aggregated series, not raw report-detail rows.
- Cache stable configuration and finalized historical dashboard responses with short-lived in-process/distributed caching.
- Invalidate affected cache keys after report finalization or correction.
- Paginate upload history and diagnostics.
- Performance target: p95 dashboard response under 2 seconds server-side and under 3 seconds rendered for normal 5-year filters.

---

## 2. Database ERD

```mermaid
erDiagram
    SITE ||--o{ SITE_TEMPLATE : has
    SITE_TEMPLATE ||--o{ SITE_TEMPLATE_VERSION : versions
    SITE_TEMPLATE_VERSION ||--o{ SITE_TEMPLATE_SECTION : contains
    SECTION ||--o{ SITE_TEMPLATE_SECTION : configures
    SITE_TEMPLATE_SECTION ||--o{ SITE_TEMPLATE_KPI : contains
    KPI ||--o{ SITE_TEMPLATE_KPI : binds
    CATEGORY ||--o{ KPI : classifies

    SITE_TEMPLATE_VERSION ||--o{ SOURCE_FILE_REQUIREMENT : requires
    SOURCE_FILE_REQUIREMENT ||--o{ FILE_MAPPING : maps
    SITE_TEMPLATE_KPI ||--o{ FILE_MAPPING : targets
    FILE_MAPPING ||--o{ MAPPING_RULE : consists_of

    SITE ||--o{ UPLOAD_SESSION : receives
    UPLOAD_SESSION ||--o{ UPLOADED_FILE : contains
    SOURCE_FILE_REQUIREMENT ||--o{ UPLOADED_FILE : fulfills
    UPLOADED_FILE ||--o{ EXTRACTION_RUN : processed_by
    EXTRACTION_RUN ||--o{ EXTRACTION_RESULT : produces
    FILE_MAPPING ||--o{ EXTRACTION_RESULT : explains

    SITE ||--o{ DAILY_REPORT : reports
    SITE_TEMPLATE_VERSION ||--o{ DAILY_REPORT : governs
    DAILY_REPORT ||--o{ DAILY_REPORT_DETAIL : contains
    SITE_TEMPLATE_KPI ||--o{ DAILY_REPORT_DETAIL : defines
    EXTRACTION_RESULT o|--o{ DAILY_REPORT_DETAIL : supplies
    DAILY_REPORT ||--o{ EQUIPMENT_STATUS : contains
    DAILY_REPORT ||--o{ DAILY_NOTE : contains

    KPI ||--o{ THRESHOLD_RULE : evaluated_by
    SITE o|--o{ THRESHOLD_RULE : overrides
    DAILY_REPORT_DETAIL ||--o{ VALIDATION_LOG : validates
    THRESHOLD_RULE o|--o{ VALIDATION_LOG : applies

    DAILY_REPORT ||--o{ REPORT_REVISION : snapshots
    AUDIT_EVENT }o--|| SITE : concerns
```

### 2.1 Important cardinality and grain decisions

- `KPI` is the semantic metric definition; `SITE_TEMPLATE_KPI` is its site/version-specific placement and behavior.
- `DAILY_REPORT_DETAIL` grain is **report + site-template KPI + dimension set**. A dimension set supports repeatable metrics such as UPS name, floor, transformer, tank, or utility type without creating a new column per asset.
- `EQUIPMENT_STATUS` is separate because status/severity/availability is not a numeric KPI reading.
- Every mapping and threshold is effective-dated/versioned. A report references the exact site-template version used.
- Uploaded binary content is outside PostgreSQL; metadata, hash, status, and object key are stored in PostgreSQL.

---

## 3. PostgreSQL Schema

The following is the normalized logical schema to implement. Naming is `snake_case`; primary keys are UUID unless a small lookup warrants a code key. All mutable tables include `created_at`, `created_by`, `updated_at`, and `updated_by`. Times are `timestamptz`; operational dates are `date` in the site's configured timezone.

### 3.1 Configuration tables

| Table | Key columns | Purpose |
|---|---|---|
| `site` | `site_id`, `site_code` unique, `name`, `timezone`, `is_active` | HYDRB.B, HYDRB.D, HYDRB.E and future sites |
| `category` | `category_id`, `code` unique, `name`, `display_order` | Energy, Water, Solar, UPS, HSD, Equipment, etc. |
| `section` | `section_id`, `code` unique, `name`, `section_type` | Reusable page sections |
| `kpi` | `kpi_id`, `code` unique, `name`, `data_type`, `unit`, `aggregation_type`, `precision`, `is_additive`, `directionality` | Canonical KPI catalog; no frontend constants |
| `site_template` | `site_template_id`, `site_id`, `name`, `is_active` | Stable template identity for a site |
| `site_template_version` | `site_template_version_id`, `site_template_id`, `version_no`, `status`, `effective_from`, `effective_to`, `published_at` | Immutable published configuration snapshot |
| `site_template_section` | `site_template_section_id`, `site_template_version_id`, `section_id`, `title_override`, `display_order`, `layout_json` | Site-specific structure and layout |
| `site_template_kpi` | `site_template_kpi_id`, `site_template_section_id`, `kpi_id`, `label_override`, `display_order`, `required`, `editable`, `summary_visible`, `dashboard_visible`, `dimension_schema_json`, `format_json` | KPI applicability and rendering metadata |
| `source_file_requirement` | `source_file_requirement_id`, `site_template_version_id`, `code`, `display_name`, `required`, `file_type`, `min_count`, `max_count`, `filename_pattern`, `sheet_rules_json` | Required uploads for that template version |
| `file_mapping` | `file_mapping_id`, `source_file_requirement_id`, `site_template_kpi_id`, `mapping_version`, `strategy`, `value_type`, `unit_conversion_json`, `effective_from`, `effective_to`, `priority`, `is_active` | Connects a source to a target KPI |
| `mapping_rule` | `mapping_rule_id`, `file_mapping_id`, `step_order`, `rule_type`, `parameters_json`, `on_missing`, `on_error` | Ordered extraction steps; validated JSON per rule type |
| `threshold_rule` | `threshold_rule_id`, `kpi_id`, `site_id` nullable, `site_template_kpi_id` nullable, `baseline_days`, `minimum_history_days`, `amber_ratio`, `red_ratio`, `lower_limit`, `upper_limit`, `effective_from`, `effective_to`, `priority` | Default and increasingly specific validation rules |
| `summary_layout` | `summary_layout_id`, `name`, `version_no`, `status`, `effective_from` | Versioned summary matrix definition |
| `summary_layout_row` | `summary_layout_row_id`, `summary_layout_id`, `kpi_id`, `label`, `display_order`, `total_mode`, `format_json` | Configurable summary rows |

### 3.2 Operational tables

| Table | Key columns | Purpose |
|---|---|---|
| `upload_session` | `upload_session_id`, `site_id`, `site_template_version_id`, `report_date`, `status`, `started_at`, `completed_at`, `attempt_no` | One user processing attempt |
| `uploaded_file` | `uploaded_file_id`, `upload_session_id`, `source_file_requirement_id`, `original_name`, `object_key`, `content_type`, `size_bytes`, `sha256`, `status`, `error_summary` | Upload metadata and requirement fulfillment |
| `processing_job` | `processing_job_id`, `upload_session_id`, `job_type`, `status`, `attempt_count`, `max_attempts`, `next_attempt_at`, `locked_at`, `correlation_id`, `error_json` | Durable queue/retry state |
| `extraction_run` | `extraction_run_id`, `uploaded_file_id`, `mapping_snapshot_json`, `parser_version`, `status`, `started_at`, `completed_at`, `error_count`, `warning_count` | Reproducible processing attempt |
| `extraction_result` | `extraction_result_id`, `extraction_run_id`, `file_mapping_id`, `raw_value`, `normalized_numeric_value`, `normalized_text_value`, `source_sheet`, `source_address`, `dimension_values_json`, `confidence`, `status`, `diagnostic` | Value-level provenance |
| `daily_report` | `daily_report_id`, `site_id`, `report_date`, `revision_no`, `site_template_version_id`, `status`, `upload_session_id`, `finalized_at`, `row_version` | Report header |
| `daily_report_detail` | `daily_report_detail_id`, `daily_report_id`, `site_template_kpi_id`, `dimension_hash`, `dimension_values_json`, `numeric_value`, `text_value`, `boolean_value`, `source_type`, `extraction_result_id`, `is_overridden`, `override_reason`, `remark`, `row_version` | Typed report values and manual corrections |
| `equipment_status` | `equipment_status_id`, `daily_report_id`, `equipment_type`, `equipment_code`, `display_name`, `status`, `severity`, `capacity`, `load`, `unit`, `remark`, `source_type` | DG/UPS/HVAC/Transformer/Lift/STP condition |
| `daily_note` | `daily_note_id`, `daily_report_id`, `note_text` | One notes section per site/date/revision; categories can be embedded as structured lines later |
| `validation_log` | `validation_log_id`, `daily_report_detail_id`, `threshold_rule_id`, `evaluated_at`, `baseline_start`, `baseline_end`, `history_count`, `baseline_value`, `current_value`, `deviation_pct`, `severity`, `remark_required`, `result_code`, `details_json` | Immutable evaluation evidence |
| `report_revision` | `report_revision_id`, `daily_report_id`, `revision_no`, `snapshot_json`, `change_reason`, `created_at` | Finalized snapshots and correction history |
| `audit_event` | `audit_event_id`, `occurred_at`, `operator_label`, `action`, `entity_type`, `entity_id`, `site_id`, `correlation_id`, `before_json`, `after_json`, `request_metadata_json` | Append-only audit trail |

### 3.3 Constraints

- Unique: `site(site_code)` and `kpi(code)`.
- Unique: `site_template_version(site_template_id, version_no)`.
- Unique: `daily_report(site_id, report_date, revision_no)`.
- Unique: `daily_report_detail(daily_report_id, site_template_kpi_id, dimension_hash)`.
- Unique: `uploaded_file(upload_session_id, source_file_requirement_id, sha256)` where duplicate files are not permitted.
- Only one published template version can be effective for a site on a given date; enforce non-overlap with PostgreSQL exclusion constraints on date ranges.
- Published template versions and their mappings are immutable.
- Numeric KPI details cannot populate text/boolean columns, enforced by a check using a copied `value_type` or service/domain validation.
- `amber_ratio` is between 0 and 1; `red_ratio` is positive; amber boundary must not exceed red boundary.
- A finalized report must have no unresolved required mappings or errors and all mandatory remarks must be populated.

### 3.4 Index strategy

- `daily_report(site_id, report_date desc) include (status, revision_no)`.
- Partial unique index for latest finalized report according to the revision strategy.
- `daily_report_detail(site_template_kpi_id, daily_report_id)` and GIN on `dimension_values_json` only if dimension filtering requires it.
- `validation_log(severity, evaluated_at desc)` and partial index where severity is `RED` or `AMBER`.
- `uploaded_file(upload_session_id, status)` and `processing_job(status, next_attempt_at)`.
- `extraction_result(extraction_run_id, status)`.
- `threshold_rule(kpi_id, site_id, effective_from, effective_to)`.
- `audit_event(entity_type, entity_id, occurred_at desc)`.
- Partition `daily_report`, details, and validation logs by report year only when row count/query plans justify it; 50,000 daily records alone does not require premature partitioning.

### 3.5 Dashboard read model

Create refreshable/incrementally maintained read models:

- `dashboard_daily_fact(report_date, site_id, kpi_id, dimension_hash, value, severity)`
- `dashboard_monthly_fact(month_start, site_id, kpi_id, sum_value, avg_value, min_value, max_value, sample_count)`
- `latest_equipment_status(site_id, equipment_type, equipment_code, status, severity, report_date)`

Only finalized report revisions feed executive dashboard facts by default. A UI option may explicitly show reviewed drafts, visibly labeled.

---

## 4. Site Template Architecture

### 4.1 Hierarchy

`Site → Site Template → Published Version → Sections → KPI Bindings → Source File Requirements → Mappings`

A template version is a complete, effective-dated contract. HYDRB.E can contain Energy, Water, UPS, HSD, Utility, Transformer, DG, and Equipment sections, while HYDRB.B and HYDRB.D can have entirely different arrangements.

### 4.2 Template state model

`DRAFT → VALIDATED → PUBLISHED → RETIRED`

- Draft versions are editable.
- Validation checks duplicate KPI bindings, missing required mappings, overlapping effective dates, invalid JSON parameters, unsupported aggregation, and circular derived KPI dependencies.
- Publishing freezes the version and retires/schedules the predecessor.
- Existing reports retain the version used on their report date.
- Clone a published version to accommodate a changed Excel template; do not mutate it.

### 4.3 Metadata-driven rendering contract

The API returns sections and KPI bindings including:

- Label, description, unit, precision, and display order.
- Value type and editor type.
- Required/editable flags.
- Dimension schema, such as `ups_name`, `floor`, `tank_name`, or `transformer_name`.
- Summary visibility, dashboard visibility, chart role, and formatting.
- Aggregation and total behavior.
- Validation severity and remark requirement.

The frontend has generic controls for supported value types and dimensions, but never contains named business KPIs such as `Energy Consumption` in source code.

### 4.4 HYDRB.E template example

| Source requirement | Example KPI groups | Example dimensions |
|---|---|---|
| UPS Peak Load Report | LAB UPS-1/2/3, IT UPS, Workstation UPS, Emergency UPS, floor-wise load | `ups_name`, `floor` |
| K Tower Daily Report | Energy, RMD, Solar, Water, tanks, tanker, RO, cooling tower, STP, HSD, transformer, utility, UPS, DG | `meter`, `tank_name`, `transformer_name`, `dg_name` |

Named instances should normally be dimension values beneath canonical KPIs (for example `UPS Peak Load` + `ups_name=LAB UPS-1`) rather than separate schema columns. Configuration may expose each as a row/card where required by the current summary layout.

### 4.5 Derived KPI support

Derived values such as site totals use a restricted expression model referencing KPI codes and aggregation operations. Expressions are validated and executed server-side. They are versioned with the template and may not execute arbitrary code or SQL.

---

## 5. Excel Import Architecture

### 5.1 Processing pipeline

1. **Intake:** Validate extension, MIME signature, size, checksum, filename rule, and duplicate status.
2. **Store:** Save original binary using a generated object key; never execute workbook content.
3. **Identify:** Match the upload to a required source-file type and template version.
4. **Inspect:** Read workbook metadata, sheet names, dimensions, headers, named ranges, and date markers.
5. **Verify version:** Evaluate configured fingerprints (sheet names, labels, headers, and optional marker cells).
6. **Extract:** Execute ordered mappings into raw extraction results.
7. **Normalize:** Parse locale-aware numbers/dates, trim text, standardize status values, and convert units.
8. **Reconcile:** Resolve duplicates and mapping precedence; verify report date/site markers where configured.
9. **Persist:** Transactionally create/update draft report values with full provenance.
10. **Validate:** Calculate history baseline, deviation, severity, and mandatory-remark state.
11. **Publish processing result:** Mark ready, partial, or failed and return actionable diagnostics.

### 5.2 Parser abstraction

- `XlsxParser`: Open XML, formula cached values, named ranges, tables, cells.
- `XlsParser`: legacy binary workbook parser isolated behind the same interface.
- `CsvParser`: configurable delimiter, encoding, decimal separator, header row, and quote behavior.

Macros are never run. External links are not followed. Formula mappings read cached results and warn when no cached result exists; formulas may optionally be evaluated only by a controlled library with a documented supported subset.

### 5.3 Failure model

- **File-level fatal:** corrupt/encrypted workbook, unknown version, wrong site/date, unsupported format.
- **Mapping-level error:** required label/value missing, ambiguous match, invalid type, invalid unit.
- **Mapping-level warning:** optional value absent, fallback rule used, value outside physical bound.
- **Partial extraction:** useful values are staged, but report cannot finalize until required errors are resolved.

Diagnostics expose source file, sheet, rule, expected pattern, observed value, and remediation. Users can retry the same session after replacing a file. Every attempt is retained.

### 5.4 Idempotency and concurrency

The upload-session ID plus file checksum forms an idempotency boundary. Worker jobs use leases and optimistic concurrency. Draft replacement occurs in a transaction, and a stale extraction run cannot overwrite a newer run. Duplicate Process clicks return the active job.

---

## 6. File Mapping Architecture

### 6.1 Supported mapping strategies

| Strategy | Purpose | Key parameters |
|---|---|---|
| `CELL` | Stable direct cell | sheet selector, address |
| `NAMED_RANGE` | Preferred when workbook defines names | range name |
| `LABEL_OFFSET` | Find label and read relative cell | label matcher, row/column offset, search range |
| `TABLE_COLUMN` | Read Excel table column(s) | table/header, key filter, value column |
| `HEADER_ROW` | Tabular sheet without formal table | header aliases, header row/range, row filter |
| `REGEX_LABEL` | Label variations | safe regex, search scope, offset |
| `AGGREGATE_RANGE` | Sum/avg/min/max range or matched rows | selector, aggregate |
| `FALLBACK_CHAIN` | Try mappings in priority order | ordered mapping references |
| `DERIVED` | Safe expression over extracted KPIs | expression AST |

No workbook coordinates or labels are compiled into backend or frontend code.

### 6.2 Rule parameters

Rules are stored as JSONB but validated against a versioned JSON schema per `rule_type`. Typical steps are sheet selection, anchor discovery, row filtering, value selection, parsing, unit conversion, dimension extraction, and quality checks.

### 6.3 Version detection

A source requirement can have multiple fingerprints with weighted conditions:

- Required/optional sheet names.
- Header aliases and positions.
- Marker labels or named ranges.
- Expected site code and report date location.
- Minimum score and ambiguity behavior.

If two versions exceed the match threshold without a clear winner, processing stops as ambiguous rather than guessing.

### 6.4 Mapping test bench

Configuration includes a test mode:

1. Upload a sample workbook.
2. Select a draft template/mapping version.
3. Run extraction without creating a daily report.
4. Show expected target, extracted value, source location, transformation steps, warnings, and errors.
5. Publish only after all required mappings pass and regression samples succeed.

Store sanitized regression fixtures or their expected extraction manifests according to data-retention policy.

### 6.5 Provenance

Each extracted value records workbook hash, uploaded-file ID, extraction-run ID, mapping version, source sheet/address or row, raw value, normalized value, unit conversion, dimensions, and diagnostics. A manual edit never destroys this provenance; it sets override fields and audit history.

---

## 7. Backend Folder Structure

```text
backend/
  FacilityOps.sln
  src/
    FacilityOps.Api/                 # REST endpoints, middleware, composition root
      Modules/
        Configuration/
        Uploads/
        Reports/
        Dashboard/
      Middleware/
      Contracts/
    FacilityOps.Domain/              # Entities, value objects, invariants, domain services
      Configuration/
      Ingestion/
      Reporting/
      Validation/
      Analytics/
    FacilityOps.Application/         # Use cases, commands/queries, interfaces, validators
      Configuration/
      Uploads/
      Reports/
      Dashboard/
      Common/
    FacilityOps.Infrastructure/      # EF Core, object storage, queue, cache, audit
      Persistence/
      Storage/
      Jobs/
      Observability/
    FacilityOps.FileProcessing/      # Parser adapters and mapping engine
      Parsers/
      Mapping/
      Normalization/
      VersionDetection/
      Diagnostics/
    FacilityOps.Worker/              # Background job host
  tests/
    FacilityOps.UnitTests/
    FacilityOps.IntegrationTests/
    FacilityOps.ContractTests/
    FacilityOps.FileProcessingTests/
    FacilityOps.PerformanceTests/
```

Use vertical slices inside modules, thin controllers/endpoints, explicit domain services for validation/extraction orchestration, EF Core migrations, API problem details, cancellation tokens, optimistic concurrency, and OpenTelemetry correlation.

---

## 8. Frontend Folder Structure

```text
frontend/
  src/
    app/                             # bootstrap, router, providers, theme
    modules/
      dashboard/
        api/ components/ hooks/ pages/ models/
      uploads/
        api/ components/ hooks/ pages/ models/
      summary/
        api/ components/ hooks/ pages/ models/
      configuration/
        api/ components/ hooks/ pages/ models/
    shared/
      api/                            # generated/typed client, query keys
      components/                    # filters, severity badge, charts, errors
      grid/                          # AG Grid defaults and dynamic columns
      charts/                        # Recharts wrappers and linked-filter events
      formatting/                    # units, numbers, dates
      types/
      utils/
    assets/
  tests/
    unit/
    integration/
    e2e/
```

React Query owns server state; URL query parameters own dashboard filters; lightweight context owns linked chart selections. Configuration metadata drives summary rows, dynamic sections, editors, units, and charts. AG Grid enterprise features must be licensed if used; otherwise validate required features against the community edition.

---

## 9. API Design

Base path: `/api/v1`. JSON uses camelCase. Errors use RFC 9457 Problem Details with `correlationId` and field/mapping diagnostics. List endpoints use cursor or page pagination as appropriate. Writes accept an idempotency key; editable records expose ETags/row versions.

### 9.1 Site/template APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/sites?active=true` | Site selector |
| GET | `/sites/{siteId}/template?reportDate=YYYY-MM-DD` | Effective rendering/upload contract |
| GET/POST/PUT | `/configuration/sites` | Site master |
| GET/POST/PUT | `/configuration/categories` | Category master |
| GET/POST/PUT | `/configuration/sections` | Section master |
| GET/POST/PUT | `/configuration/kpis` | KPI master |
| POST | `/configuration/site-templates` | Create template |
| POST | `/configuration/site-templates/{id}/versions/{version}/clone` | Clone immutable version |
| POST | `/configuration/site-templates/{id}/versions/{version}/validate` | Configuration diagnostics |
| POST | `/configuration/site-templates/{id}/versions/{version}/publish` | Publish effective version |
| GET/POST/PUT | `/configuration/threshold-rules` | Threshold configuration |
| GET/POST/PUT | `/configuration/file-mappings` | Mapping configuration |
| POST | `/configuration/file-mappings/test` | Mapping test bench |

### 9.2 Upload APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/upload-sessions` | Create session for site/date |
| GET | `/upload-sessions/{id}` | Requirements, files, progress, diagnostics |
| POST | `/upload-sessions/{id}/files` | Multipart upload fulfilling a requirement |
| DELETE | `/upload-sessions/{id}/files/{fileId}` | Remove before processing |
| POST | `/upload-sessions/{id}/process` | Queue idempotent processing |
| POST | `/upload-sessions/{id}/retry` | Retry failed/partial jobs |
| GET | `/upload-sessions?siteId=&from=&to=&status=` | Upload history |
| GET | `/upload-sessions/{id}/diagnostics` | File and mapping errors/warnings |

### 9.3 Summary/report APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/summaries/daily?date=YYYY-MM-DD` | Cross-site summary matrix and completeness |
| GET | `/reports?siteId=&date=` | Latest report metadata |
| GET | `/reports/{reportId}` | Dynamic report sections/details/validation |
| PATCH | `/reports/{reportId}/details/{detailId}` | Correct value and/or remark using ETag |
| PUT | `/reports/{reportId}/notes` | Single daily notes section |
| POST | `/reports/{reportId}/validate` | Re-run validation after edits |
| POST | `/reports/{reportId}/finalize` | Enforce required values/remarks and finalize |
| GET | `/reports/{reportId}/revisions` | Revision history |
| GET | `/reports/{reportId}/audit` | Value/file/config audit trail |

### 9.4 Dashboard APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/dashboard/filter-options?from=&to=` | Valid site/date/year/month/week options |
| POST | `/dashboard/query` | One batched response for cards and sections |
| GET | `/dashboard/notes?siteIds=&from=&to=&limit=` | Latest operational updates |
| GET | `/dashboard/equipment?siteIds=&date=` | Latest equipment matrix |

`POST /dashboard/query` accepts site IDs, date range, calendar grain, selected KPI/dimensions, and linked selections. It returns executive cards, chart series, comparison data, applied filter metadata, data freshness, and completeness. One batched endpoint avoids a waterfall while preserving server-side query control.

### 9.5 Validation response contract

Each value returns `baselineValue`, `historyCount`, `deviationPct`, `severity`, `thresholdPct`, `remarkRequired`, and `resultCode`. If baseline is zero or history is insufficient, severity is `NO_BASELINE` (neutral, not green) and configuration determines whether review is required.

---

## 10. Dashboard Wireframe

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Smart Facility Operations       [Site ▾] [Date range] [Month] [Year] [Week] │
│ Data through 12 Mar 2026  •  3/3 sites complete                  [Dark ◐]   │
├──────────────────────────────────────────────────────────────────────────────┤
│ Energy       Water        Solar        HSD          RMD          Alerts       │
│ 124 MWh      480 kL       18 MWh       620 L        3.8 MW       5            │
│ ▲ 4.2%       ▼ 2.1%       ▲ 8.0%       RED          —            2 red        │
├───────────────────────────────────────┬──────────────────────────────────────┤
│ ENERGY                               │ SITE COMPARISON                      │
│ [Daily | Monthly] line/area trend    │ grouped bars: B / D / E             │
│ click point to filter date           │ click site to cross-filter          │
├───────────────────────────────────────┼──────────────────────────────────────┤
│ UPS                                  │ WATER                                │
│ Load trend + capacity reference      │ Consumption / Received / STP / CT   │
│ Distribution by UPS/floor            │ Tank-level cards and trend          │
├───────────────────────────────────────┼──────────────────────────────────────┤
│ HSD                                  │ EQUIPMENT                            │
│ Stock, consumption, trend            │ DG UPS HVAC Transformer Lift STP    │
│                                      │ colored status cards                │
├───────────────────────────────────────┴──────────────────────────────────────┤
│ LATEST DAILY NOTES                                                           │
│ HYDRB.E • 12 Mar • Generator testing completed; Tank-2 observation...       │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 10.1 Interaction rules

- Global filters are reflected in the URL and apply to all widgets.
- Clicking a site, date point, severity, equipment type, or chart legend emits a linked filter applied to every compatible widget.
- An active-filter ribbon shows cross-filters with individual clear actions.
- Executive cards compare with the equivalent previous period and expose a tooltip with aggregation semantics.
- Red/amber chart points drill to report detail, validation baseline, remark, and provenance.
- Missing and incomplete data are shown as gray/hatched, never as zero.
- Charts offer table views and accessible labels; color is never the only status indicator.

---

## 11. Summary Page Wireframe

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Daily Summary                         [Date: 12 Mar 2026] [Refresh] [Export] │
│ Site readiness: HYDRB.B ✓  HYDRB.D ✓  HYDRB.E Review required              │
├───────────────────────┬─────────────┬─────────────┬─────────────┬────────────┤
│ KPI / Unit            │ HYDRB.B     │ HYDRB.D     │ HYDRB.E     │ TOTAL      │
├───────────────────────┼─────────────┼─────────────┼─────────────┼────────────┤
│ ENERGY                                                                    ▾ │
│ Energy Consumption kWh│ 42,100  G   │ 37,800  G   │ 44,200  A   │ 124,100    │
│ RMD kW                │ 1,120   G   │ 980     G   │ 1,700   R   │ —          │
│ Solar Generation kWh  │ 5,400   G   │ 4,900   G   │ 7,700   G   │ 18,000     │
├───────────────────────┼─────────────┼─────────────┼─────────────┼────────────┤
│ WATER                                                                     ▾ │
│ Consumption kL        │ 150     G   │ 140     G   │ 190     R   │ 480        │
│ Tank Levels           │ [View 3]    │ [View 2]    │ [View 5]    │ —          │
├───────────────────────┼─────────────┼─────────────┼─────────────┼────────────┤
│ UPS LOADS                                                                  ▾ │
│ Peak Load             │ [Details]   │ [Details]   │ [6 UPS / floors]         │
├───────────────────────┴─────────────┴─────────────┴─────────────┴────────────┤
│ Selected: HYDRB.E / Water Consumption                                      │
│ Extracted 190 kL | 10-day avg 147 kL | Deviation +29.3% | Threshold ±25%   │
│ Corrected value [190____]  Remark* [Maintenance flushing________________]   │
│ Source: K Tower Report.xlsx › Water › label “Total Consumption” › F18      │
├──────────────────────────────────────────────────────────────────────────────┤
│ DAILY NOTES — HYDRB.E                                                        │
│ [Completed activities / observations / maintenance / important remarks...]  │
│                                               [Save Draft] [Finalize Report] │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 11.1 Summary behavior

- AG Grid generates rows and grouped sections from `summary_layout` and the effective template.
- Cells show value, unit, severity icon/label, source state, and edit state.
- Total is calculated only for additive KPIs; non-additive KPIs display blank, weighted average, max, or another configured total mode.
- Selecting a cell opens an inline side panel with source, baseline, deviation, history count, mapping, and edit controls.
- An override requires a reason and is audited. A red validation requires a remark before finalization; an override does not automatically clear validation.
- Notes are stored per site/date/report revision. Cross-site view lets the user select the site whose notes are being edited.
- Finalize remains disabled with a visible checklist of missing files, required values, unresolved extraction errors, and mandatory remarks.

---

## 12. Upload Center Wireframe

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Upload Center                                                               │
│ Site [HYDRB.E ▾]   Report date [12 Mar 2026]   Template [v4 • effective]   │
├──────────────────────────────────────────────────────────────────────────────┤
│ REQUIRED FILES                                                              │
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ ✓ UPS Peak Load Report  ups_peak_120326.xlsx   1.8 MB  Validated       │ │
│ │   [Replace] [Remove]  fingerprint: UPS-v3                              │ │
│ ├──────────────────────────────────────────────────────────────────────────┤ │
│ │ ! K Tower Report       k_tower.xlsx          4.2 MB  Date mismatch     │ │
│ │   Expected 12 Mar; found 11 Mar                     [Replace] [Details] │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
│ Optional files: none                                                        │
│                                                        [Process files]       │
├──────────────────────────────────────────────────────────────────────────────┤
│ PROCESSING                                                                  │
│ Upload ✓  Identify ✓  Extract 68%  Normalize ○  Validate ○                 │
│ 41 values extracted • 2 warnings • 0 errors                                │
├──────────────────────────────────────────────────────────────────────────────┤
│ DIAGNOSTICS                                                                 │
│ Amber │ Cooling Tower Consumption │ fallback label used │ Sheet Utility F24│
│       │ [Open mapping detail] [Download diagnostics]                        │
├──────────────────────────────────────────────────────────────────────────────┤
│ UPLOAD HISTORY                                                              │
│ Date       Site      Attempt   Files   Result       Duration   Action         │
│ 11 Mar     HYDRB.E   2         2/2     Completed    00:18      [View]         │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 12.1 Upload behavior

- Site/date selection loads the effective template and required source cards.
- Drag/drop is accepted only onto a known requirement; automatic matching may suggest but never silently assign an ambiguous file.
- Process is enabled when all required file rules pass initial validation.
- Progress reports named stages, not a fake percentage.
- Errors are actionable and mapping-specific. Users can replace one file and retry without re-uploading valid files.
- Completed processing links directly to the generated Summary review state.

---

## 13. Development Roadmap

### Phase 0 — Discovery and data contract (2 weeks)

- Inventory current files for HYDRB.B, HYDRB.D, and HYDRB.E, including representative historical variants.
- Catalogue summary rows, units, dimensions, formulas, source locations, and current Power BI calculations.
- Define reporting date/timezone rules, totals, status vocabulary, retention, and finalization policy.
- Establish KPI dictionary and acceptance datasets with Operations owners.
- Exit: approved workflow map, source-file catalog, KPI catalog, and golden sample outputs.

### Phase 1 — Foundation and configuration core (3 weeks)

- Establish React/.NET/PostgreSQL solution, CI checks, observability, error contracts, migrations, and test harness.
- Implement Site, Category, Section, KPI, Template, Template Version, and Threshold configuration.
- Implement effective dating, template clone/validate/publish, and generic metadata contracts.
- Exit: HYDRB.E template can be configured without code changes and passes validation.

### Phase 2 — Upload and mapping engine (4 weeks)

- Implement upload sessions, object storage, file safeguards, durable jobs, retries, and history.
- Implement `xlsx`, `xls`, and `csv` parser abstraction.
- Implement cell, named range, label-offset, table/header, aggregation, dimensions, transformations, fingerprints, and diagnostics.
- Build mapping test bench and regression fixtures.
- Exit: HYDRB.E golden UPS and K Tower files produce expected normalized values and provenance.

### Phase 3 — Daily report, validation, and summary (4 weeks)

- Implement draft report generation, details, equipment status, notes, edits, revisions, and audit.
- Implement previous-10-valid-day average, site/KPI threshold resolution, severity, and mandatory remarks.
- Build dynamic AG Grid summary and review side panel.
- Exit: users can replace the manual summary process end to end for HYDRB.E.

### Phase 4 — Dashboard (3 weeks)

- Implement daily/monthly facts, batched dashboard query, cache invalidation, executive cards, linked filters, energy/UPS/water/HSD/equipment sections, and notes.
- Add accessibility, responsive layouts, dark theme, drill-through, missing-data behavior, and freshness/completeness labels.
- Exit: agreed dashboard scenarios render under 3 seconds using five years of representative data.

### Phase 5 — Remaining sites and hardening (3 weeks)

- Configure HYDRB.B and HYDRB.D through the UI; no KPI-specific source changes.
- Run reconciliation against historical Excel summaries and current Power BI outputs.
- Complete concurrency, recovery, malformed-file, security, accessibility, browser, load, and backup/restore tests.
- Produce runbooks and configuration guidance.
- Exit: all three sites meet accuracy and operational acceptance criteria.

### Phase 6 — Pilot and production rollout (2 weeks)

- Parallel-run web and Excel processes for an agreed period.
- Track extraction accuracy, override rate, processing time, alert precision, completeness, and dashboard latency.
- Resolve discrepancies, train operators/configurators, and cut over with rollback plan.

### MVP acceptance metrics

- At least 99.5% value-level extraction accuracy on approved template versions.
- 100% provenance for machine-extracted values and audit history for overrides.
- Zero finalized red deviations without remarks.
- No duplicate daily finalized report revision for the same site/date.
- Typical file processing under 60 seconds; dashboard under 3 seconds at p95 target load.
- A trained configurator can add a site, KPI, threshold, template version, and mapping without a deployment.
- Historical reconciliation differences are documented and approved, not silently ignored.

### Explicitly deferred

Login, authentication, authorization, user management, approval workflows, email/Teams notifications, Works, and Breakdown remain outside MVP. The architecture preserves extension points but no hidden MVP screens, tables, or workflows should simulate these features.
