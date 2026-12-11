$ErrorActionPreference = "Stop"

$toolsRoot = "$env:LOCALAPPDATA\Programs\GroupCartTools\pgsql"
$pgCtl = (Get-Command pg_ctl -ErrorAction SilentlyContinue).Source
$initdb = (Get-Command initdb -ErrorAction SilentlyContinue).Source
$postgres = (Get-Command postgres -ErrorAction SilentlyContinue).Source

if (-not $pgCtl -and (Test-Path "$toolsRoot\bin\pg_ctl.exe")) {
    $pgCtl = "$toolsRoot\bin\pg_ctl.exe"
    $initdb = "$toolsRoot\bin\initdb.exe"
    $postgres = "$toolsRoot\bin\postgres.exe"
}
if (-not $postgres) {
    throw "postgres.exe not found on PATH or in $toolsRoot\bin"
}

$dataDir = "$env:LOCALAPPDATA\Programs\GroupCartTools\pgsql-data"
if (-not (Test-Path "$dataDir\PG_VERSION")) {
    New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
    Write-Host "Initializing PostgreSQL 17 data directory at $dataDir ..."
    & $initdb -D $dataDir -U postgres -A trust -E UTF8 --no-locale
    if ($LASTEXITCODE -ne 0) { throw "Failed initdb." }
}

Write-Host "Starting PostgreSQL 17 on port 5432..."
& $postgres -D $dataDir -p 5432 -h 127.0.0.1
