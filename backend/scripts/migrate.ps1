# =============================================================================
# FOMS Database Migration Runner
# Runs all SQL migration files in order: 001 -> 002 -> 003 -> 004
# Safe to re-run: all migrations use IF NOT EXISTS / ON CONFLICT DO NOTHING
# Usage:
#   .\scripts\migrate.ps1                     # prompts for password
#   .\scripts\migrate.ps1 -Password "mypass"  # non-interactive
# =============================================================================

[CmdletBinding()]
param(
    [string]$HostName = "localhost",
    [int]$Port        = 5432,
    [string]$Database = "mep_db",
    [string]$User     = "postgres",
    [string]$Password = ""
)

$ErrorActionPreference = "Stop"

# ── Locate psql ──────────────────────────────────────────────────────────────
$psqlCandidates = @(
    "C:\Program Files\PostgreSQL\17\bin\psql.exe",
    "C:\Program Files\PostgreSQL\16\bin\psql.exe",
    "C:\Program Files\PostgreSQL\15\bin\psql.exe",
    "C:\Program Files\PostgreSQL\14\bin\psql.exe"
)
$psql = $psqlCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $psql) {
    $psqlCmd = Get-Command psql -ErrorAction SilentlyContinue
    if ($psqlCmd) { $psql = $psqlCmd.Source }
}
if (-not $psql) {
    Write-Error "psql.exe not found. Install PostgreSQL or add its bin\ to PATH."
    exit 1
}
Write-Host "psql    : $psql" -ForegroundColor Cyan
Write-Host "Target  : $User@$HostName`:$Port/$Database" -ForegroundColor Cyan

# ── Password ──────────────────────────────────────────────────────────────────
if (-not $Password) {
    $securePassword = Read-Host "Password for PostgreSQL user '$User'" -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    $Password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
$env:PGPASSWORD = $Password

# ── Migration list ────────────────────────────────────────────────────────────
$dbDir = Join-Path $PSScriptRoot "..\database"
$migrations = @(
    @{ File = "001_initial_schema.sql";     Desc = "Core config schema" },
    @{ File = "002_seed_configuration.sql"; Desc = "Seed sites, KPIs, templates" },
    @{ File = "003_foms_full_schema.sql";   Desc = "Operational tables (users, UPS, power, water, works, incidents)" },
    @{ File = "004_foms_seed_data.sql";     Desc = "Seed roles, users, masters, equipment, locations" }
)

try {
    # ── Step 1: Test connection ───────────────────────────────────────────────
    Write-Host "`n[1/6] Connecting to database ..." -ForegroundColor Yellow
    & $psql --host $HostName --port $Port --username $User --dbname $Database `
            --no-password --set ON_ERROR_STOP=1 --tuples-only `
            --command "select 'OK: ' || current_user || '@' || current_database();"
    if ($LASTEXITCODE -ne 0) {
        throw "Cannot connect to ${HostName}:${Port}/${Database}. Check credentials."
    }
    Write-Host "[1/6] Connected OK" -ForegroundColor Green

    # ── Steps 2-5: Apply migrations ───────────────────────────────────────────
    $step = 2
    foreach ($m in $migrations) {
        $path = Join-Path $dbDir $m.File
        if (-not (Test-Path $path)) {
            Write-Warning "[$step/6] File not found, skipping: $($m.File)"
            $step++; continue
        }
        Write-Host "`n[$step/6] $($m.File)" -ForegroundColor Yellow
        Write-Host "         $($m.Desc)" -ForegroundColor DarkGray
        & $psql --host $HostName --port $Port --username $User --dbname $Database `
                --no-password --set ON_ERROR_STOP=1 --file "$path"
        if ($LASTEXITCODE -ne 0) {
            throw "Migration '$($m.File)' failed. Transaction was rolled back."
        }
        Write-Host "[$step/6] OK" -ForegroundColor Green
        $step++
    }

    # ── Step 6: Verify counts (write temp SQL file to avoid shell quoting issues) ────
    Write-Host "`n[6/6] Verifying row counts ..." -ForegroundColor Yellow
    $tmpSql = Join-Path $env:TEMP "foms_verify.sql"
    @"
select
  (select count(*) from site)               as sites,
  (select count(*) from "user")             as users,
  (select count(*) from role)               as roles,
  (select count(*) from ups_master)         as ups_units,
  (select count(*) from tank_master)        as tanks,
  (select count(*) from power_meter_master) as power_meters,
  (select count(*) from equipment_master)   as equipment,
  (select count(*) from work_category)      as work_categories,
  (select count(*) from work_location)      as work_locations;
"@ | Set-Content -Path $tmpSql -Encoding UTF8
    & $psql --host $HostName --port $Port --username $User --dbname $Database `
            --no-password --set ON_ERROR_STOP=1 --file $tmpSql
    Remove-Item $tmpSql -ErrorAction SilentlyContinue
    if ($LASTEXITCODE -ne 0) { throw "Verification query failed." }

    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host "  All migrations applied successfully!" -ForegroundColor Green
    Write-Host "  Default login : admin / Admin@1234" -ForegroundColor Green
    Write-Host "  Change the password after first login!" -ForegroundColor Yellow
    Write-Host "============================================================" -ForegroundColor Cyan
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
}
