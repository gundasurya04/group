$ErrorActionPreference = "Stop"

$toolsRoot = "$env:LOCALAPPDATA\Programs\GroupCartTools\mysql-8.4.9-winx64"
$mysqld = (Get-Command mysqld -ErrorAction SilentlyContinue).Source
if (-not $mysqld -and (Test-Path "$toolsRoot\bin\mysqld.exe")) {
    $mysqld = "$toolsRoot\bin\mysqld.exe"
}
if (-not $mysqld) {
    throw "mysqld.exe not found on PATH or in $toolsRoot\bin"
}

$baseDir = Split-Path (Split-Path $mysqld -Parent) -Parent
$dataDir = "$env:LOCALAPPDATA\Programs\GroupCartTools\mysql-data"
if (-not (Test-Path "$dataDir\mysql")) {
    New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
    Write-Host "Initializing MySQL data directory at $dataDir ..."
    & $mysqld --initialize-insecure --basedir="$baseDir" --datadir="$dataDir"
}

Write-Host "Starting MySQL Server on port 3306..."
& $mysqld --basedir="$baseDir" --datadir="$dataDir" --port=3306 --console
