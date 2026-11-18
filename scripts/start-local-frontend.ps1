$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $repoRoot 'frontend'
$url = 'http://127.0.0.1:4201/'

function Test-FrontendReady {
  try {
    $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
    return $response.StatusCode -ge 200 -and $response.StatusCode -lt 500
  } catch {
    return $false
  }
}

if (-not (Test-FrontendReady)) {
  Start-Process powershell.exe -ArgumentList @(
    '-NoProfile', '-NoExit', '-Command',
    "Set-Location '$frontend'; npm start"
  ) -WorkingDirectory $frontend
}

$ready = $false
for ($attempt = 0; $attempt -lt 60; $attempt++) {
  Start-Sleep -Milliseconds 500
  if (Test-FrontendReady) {
    $ready = $true
    break
  }
}

if (-not $ready) {
  Add-Type -AssemblyName PresentationFramework
  [System.Windows.MessageBox]::Show(
    'The TC Nexus frontend did not start on port 4201. Check the frontend terminal for details.',
    'TC Nexus Local Frontend'
  ) | Out-Null
  exit 1
}

Start-Process $url
