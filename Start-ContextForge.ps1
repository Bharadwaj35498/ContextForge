$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$env:CF_HOST='127.0.0.1'
$env:PORT='3002'
$env:ALLOWED_ORIGINS='http://localhost:5174'
$env:CF_PROXY='http://127.0.0.1:3002'
if (Get-NetTCPConnection -State Listen -LocalPort 5174,3002 -ErrorAction SilentlyContinue) {
  throw 'Preview ports are already in use. Check http://localhost:5174 before starting another preview.'
}
Start-Process node -ArgumentList 'server.js' -WorkingDirectory (Resolve-Path backend) -WindowStyle Hidden
Start-Process node -ArgumentList 'node_modules/vite/bin/vite.js','--port','5174','--strictPort' -WorkingDirectory (Resolve-Path frontend) -WindowStyle Hidden
Write-Output 'Starting ContextForge at http://localhost:5174'
