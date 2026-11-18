$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $repoRoot 'frontend'
$wordpressDev = Join-Path $repoRoot 'wordpress-dev'
$frontendUrl = 'http://127.0.0.1:4201/'
$backendUrl = 'http://127.0.0.1:8082/wp-json/'
$backendDashboardUrl = 'http://127.0.0.1:8082/wp-admin/'
$mockApiUrl = 'http://127.0.0.1:8787/wp-json/tcnexus/v1/courses'

$frontendPattern = [regex]::Escape($frontend)
$projectProcesses = Get-CimInstance Win32_Process | Where-Object {
  $_.CommandLine -and (
    ($_.CommandLine -match $frontendPattern -and $_.CommandLine -match 'ng\.js.*serve') -or
    ($_.CommandLine -match $frontendPattern -and $_.CommandLine -match 'mock-api[\\/]server\.js') -or
    ($_.CommandLine -match 'npm-cli\.js.*run\s+mock-api')
  )
}
foreach ($process in $projectProcesses) {
  Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
}

if (Test-Path (Join-Path $wordpressDev 'docker-compose.yml')) {
  Start-Process powershell.exe -Verb RunAs -ArgumentList @(
    '-NoProfile', '-NoExit', '-Command',
    "Set-Location '$wordpressDev'; docker compose up -d"
  ) -WorkingDirectory $wordpressDev
}

Start-Process powershell.exe -ArgumentList @(
  '-NoProfile', '-NoExit', '-Command',
  "Set-Location '$frontend'; npm run mock-api"
) -WorkingDirectory $frontend

Start-Process powershell.exe -ArgumentList @(
  '-NoProfile', '-NoExit', '-Command',
  "Set-Location '$frontend'; npm start"
) -WorkingDirectory $frontend

$ready = $false
$backendReady = $false
$mockApiReady = $false
for ($attempt = 0; $attempt -lt 90; $attempt++) {
  Start-Sleep -Milliseconds 500
  try {
    $backendResponse = Invoke-WebRequest -Uri $backendUrl -UseBasicParsing -TimeoutSec 2
    if ($backendResponse.StatusCode -ge 200 -and $backendResponse.StatusCode -lt 500) { $backendReady = $true }
  } catch { }
  try {
    $mockResponse = Invoke-WebRequest -Uri $mockApiUrl -UseBasicParsing -TimeoutSec 2
    if ($mockResponse.StatusCode -ge 200 -and $mockResponse.StatusCode -lt 500) { $mockApiReady = $true }
  } catch { }
  try {
    $response = Invoke-WebRequest -Uri $frontendUrl -UseBasicParsing -TimeoutSec 2
    if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500 -and $backendReady -and $mockApiReady) {
      $ready = $true
      break
    }
  } catch { }
}

if (-not $ready) {
  Add-Type -AssemblyName PresentationFramework
  [System.Windows.MessageBox]::Show(
    'The TC Nexus frontend or local backend did not start. Frontend: 4201, WordPress backend: 8082, local API: 8787. Check the local console windows for the error.',
    'TC Nexus Local Stack'
  ) | Out-Null
  exit 1
}

Start-Process rundll32.exe -ArgumentList @('url.dll,FileProtocolHandler', $frontendUrl)
Start-Process rundll32.exe -ArgumentList @('url.dll,FileProtocolHandler', $backendDashboardUrl)

