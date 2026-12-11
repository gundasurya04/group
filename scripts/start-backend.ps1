$ErrorActionPreference = "Stop"

$repoRoot = Split-Path $PSScriptRoot -Parent
Set-Location (Join-Path $repoRoot "server")
if (-not (Test-Path "dist\index.js")) {
    npm run build
}
npm start
