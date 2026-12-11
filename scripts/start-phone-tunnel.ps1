$ErrorActionPreference = "Stop"

$toolsDir = Join-Path $env:LOCALAPPDATA "Programs\GroupCartTools"
$cf = Join-Path $toolsDir "cloudflared.exe"

if (-not (Test-Path $cf)) {
    New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null
    Write-Host "Downloading official cloudflared client..."
    curl.exe -fL "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -o $cf
}

Write-Host "Starting fresh HTTPS Quick Tunnel to http://127.0.0.1:5173 (HTTP/2)..."
& $cf tunnel --no-autoupdate --protocol http2 --url http://127.0.0.1:5173
