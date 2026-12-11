$ErrorActionPreference = "Stop"

$repoRoot = Split-Path $PSScriptRoot -Parent
Set-Location (Join-Path $repoRoot "frontend")
if (-not (Test-Path "node_modules")) {
    npm install
}
npm run dev
