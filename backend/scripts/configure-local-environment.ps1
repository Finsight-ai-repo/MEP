[CmdletBinding()]
param(
    [string]$HostName = "localhost",
    [int]$DatabasePort = 5432,
    [string]$Database = "mep_db",
    [string]$User = "postgres",
    [int]$ApiPort = 5000
)

$ErrorActionPreference = "Stop"
$backendRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$environmentFile = Join-Path $backendRoot ".env"
$securePassword = Read-Host "Password for PostgreSQL user '$User'" -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
    $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    $encodedUser = [Uri]::EscapeDataString($User)
    $encodedPassword = [Uri]::EscapeDataString($plainPassword)
    $encodedDatabase = [Uri]::EscapeDataString($Database)

    $content = @"
NODE_ENV=development
PORT=$ApiPort
HOST=127.0.0.1
FRONTEND_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://${encodedUser}:${encodedPassword}@${HostName}:${DatabasePort}/${encodedDatabase}
DATABASE_POOL_MAX=10
LOG_LEVEL=info
UPLOAD_DIRECTORY=./data/uploads
MAX_UPLOAD_SIZE_MB=25
"@

    [IO.File]::WriteAllText($environmentFile, $content, [Text.UTF8Encoding]::new($false))
    Write-Host "Created backend/.env for $HostName`:$DatabasePort/$Database."
    Write-Host "The file is excluded from Git and should not be shared."
}
finally {
    $plainPassword = $null
    if ($passwordPointer -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }
}
