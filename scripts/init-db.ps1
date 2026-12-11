$ErrorActionPreference = "Stop"

$toolsRoot = "$env:LOCALAPPDATA\Programs\GroupCartTools\pgsql"
$psql = (Get-Command psql -ErrorAction SilentlyContinue).Source
if (-not $psql -and (Test-Path "$toolsRoot\bin\psql.exe")) {
    $psql = "$toolsRoot\bin\psql.exe"
}
if (-not $psql) {
    throw "psql.exe not found on PATH or in $toolsRoot\bin"
}

$repoRoot = Split-Path $PSScriptRoot -Parent
$schemaPath = Join-Path $repoRoot "database\schema.sql"
$seedPath = Join-Path $repoRoot "database\seed.sql"

$dbExists = & $psql -h 127.0.0.1 -p 5432 -U postgres -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='groupcart'"
if ($dbExists -ne "1") {
    Write-Host "Creating PostgreSQL database 'groupcart'..."
    & $psql -h 127.0.0.1 -p 5432 -U postgres -d postgres -c "CREATE DATABASE groupcart;"
    if ($LASTEXITCODE -ne 0) { throw "Failed creating database 'groupcart'." }
}

Write-Host "Applying PostgreSQL schema.sql..."
& $psql -h 127.0.0.1 -p 5432 -U postgres -d groupcart -v ON_ERROR_STOP=1 -f $schemaPath
if ($LASTEXITCODE -ne 0) { throw "Failed applying schema.sql." }

Write-Host "Loading PostgreSQL seed.sql..."
& $psql -h 127.0.0.1 -p 5432 -U postgres -d groupcart -v ON_ERROR_STOP=1 -f $seedPath
if ($LASTEXITCODE -ne 0) { throw "Failed loading seed.sql." }

Write-Host "GroupCart PostgreSQL database initialized successfully."
