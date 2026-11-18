# Starts the local TC Nexus backend and frontend, then opens both local sites.
# This launcher intentionally does not open VS Code.

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $repoRoot 'frontend'
$wordpressDev = Join-Path $repoRoot 'wordpress-dev'

Start-Process powershell -ArgumentList @(
  '-NoProfile', '-File', (Join-Path $repoRoot 'scripts\start-local-stack.ps1')
) -WindowStyle Normal

