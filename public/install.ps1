# UprizeOS Self-Service Local Bootstrap & OccupySaaS Dev Connector (Windows PowerShell)
# Source: https://github.com/Aitherium/uprizeos (Apache-2.0)
$ErrorActionPreference = "Stop"

$UprizeHome = if ($env:UPRIZE_HOME) { $env:UPRIZE_HOME } else { Join-Path $HOME ".uprizeos" }
$WorkDir = if ($env:WORK_DIR) { $env:WORK_DIR } else { Join-Path $HOME "occupysaas-dev" }
$Workspace = if ($env:WORKSPACE) { ($env:WORKSPACE -replace '[^a-zA-Z0-9_-]', '') } else { "ws_occupysaas" }
if (-not $Workspace) { $Workspace = "ws_occupysaas" }
$Track = if ($env:TRACK) { $env:TRACK.ToLowerInvariant() } else { "core" }
$GhHandle = if ($env:GH_HANDLE) { (($env:GH_HANDLE -replace '^@', '') -replace '[^a-zA-Z0-9_-]', '') } else { "" }

Write-Host "▲ UprizeOS Windows Setup · workspace=$Workspace · track=$Track" -ForegroundColor Green
New-Item -ItemType Directory -Force -Path $UprizeHome, $WorkDir | Out-Null

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Error "git is required. Install Git for Windows (winget install Git.Git) and re-run."
}

function Ensure-Repo([string]$Url, [string]$Name) {
  $Dest = Join-Path $WorkDir $Name
  if (-not (Test-Path $Dest)) {
    git clone --depth 1 $Url $Dest
  }
}

Write-Host "→ Cloning UprizeOS + OccupySaaS repos into $WorkDir..."
Ensure-Repo "https://github.com/Aitherium/uprizeos.git" "uprizeos"

switch ($Track) {
  "zeroauthy" {
    Ensure-Repo "https://github.com/occupysaas/zeroauthy.git" "zeroauthy"
  }
  "salescompel" {
    Ensure-Repo "https://github.com/occupysaas/salescompel.git" "salescompel"
  }
  "agents" {
    Ensure-Repo "https://github.com/occupysaas/zeroauthy.git" "zeroauthy"
    Ensure-Repo "https://github.com/occupysaas/salescompel.git" "salescompel"
  }
  default {
    Ensure-Repo "https://github.com/occupysaas/website.git" "website"
    Ensure-Repo "https://github.com/occupysaas/zeroauthy.git" "zeroauthy"
  }
}

@{
  workspace = $Workspace
  repo      = "https://github.com/Aitherium/uprizeos"
  host      = "https://occupysaas.aitherium.com"
  track     = $Track
  github    = $GhHandle
} | ConvertTo-Json | Set-Content -Path (Join-Path $UprizeHome "dev-profile.json")

Write-Host ""
Write-Host "✓ UprizeOS + OccupySaaS dev workspace ready!" -ForegroundColor Green
Write-Host "  • Run locally:  cd $WorkDir\uprizeos; npm install; npm run dev"
Write-Host "  • Or Docker:    cd $WorkDir\uprizeos; docker compose up --build"
Write-Host "  • Hosted Live:  https://occupysaas.aitherium.com/"
Write-Host "  • Discord:      https://discord.gg/zSvECrMjE"
