    [CmdletBinding()]
param(
    [string]$HostName = "localhost",
    [int]$Port = 5432,
    [string]$Database = "mep_db",
    [string]$User = "postgres"
)

$ErrorActionPreference = "Stop"
$psql = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
$projectRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$schemaFile = Join-Path $projectRoot "backend\database\001_initial_schema.sql"
$seedFile = Join-Path $projectRoot "backend\database\002_seed_configuration.sql"

if (-not (Test-Path $psql)) {
    throw "PostgreSQL psql was not found at $psql"
}

if (-not (Test-Path $schemaFile) -or -not (Test-Path $seedFile)) {
    throw "Database SQL files were not found under backend/database."
}

$securePassword = Read-Host "Password for PostgreSQL user '$User'" -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
    $env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)

    Write-Host "Checking connection to $HostName`:$Port/$Database..."
    & $psql --host $HostName --port $Port --username $User --dbname $Database `
        --no-password --set ON_ERROR_STOP=1 --tuples-only `
        --command "select current_database();"
    if ($LASTEXITCODE -ne 0) { throw "Unable to connect to PostgreSQL database '$Database'." }

    $siteTableExists = & $psql --host $HostName --port $Port --username $User --dbname $Database `
        --no-password --set ON_ERROR_STOP=1 --tuples-only --no-align `
        --command "select to_regclass('public.site') is not null;"
    if ($LASTEXITCODE -ne 0) { throw "Unable to inspect the database schema." }

    if ($siteTableExists.Trim() -eq "t") {
        Write-Host "The FacilityOps schema is already present; skipping initial schema creation."
    }
    else {
        Write-Host "Applying initial schema..."
        & $psql --host $HostName --port $Port --username $User --dbname $Database `
            --no-password --set ON_ERROR_STOP=1 --file $schemaFile
        if ($LASTEXITCODE -ne 0) { throw "Initial schema failed. The transaction was rolled back." }
    }

    Write-Host "Applying idempotent seed configuration..."
    & $psql --host $HostName --port $Port --username $User --dbname $Database `
        --no-password --set ON_ERROR_STOP=1 --file $seedFile
    if ($LASTEXITCODE -ne 0) { throw "Seed configuration failed. The transaction was rolled back." }

    Write-Host "Verifying configured sites..."
    & $psql --host $HostName --port $Port --username $User --dbname $Database `
        --no-password --set ON_ERROR_STOP=1 `
        --command "select site_code, name, is_active from site order by site_code;"
    if ($LASTEXITCODE -ne 0) { throw "Database verification failed." }

    Write-Host "Local database initialization completed successfully."
}
finally {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
}
