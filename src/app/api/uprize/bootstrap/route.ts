import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const TRACK_REPOS: Record<string, string[]> = {
  core: [
    'https://github.com/Aitherium/uprizeos.git',
    'https://github.com/occupysaas/website.git',
    'https://github.com/occupysaas/zeroauthy.git',
  ],
  zeroauthy: [
    'https://github.com/Aitherium/uprizeos.git',
    'https://github.com/occupysaas/zeroauthy.git',
  ],
  salescompel: [
    'https://github.com/Aitherium/uprizeos.git',
    'https://github.com/occupysaas/salescompel.git',
  ],
  agents: [
    'https://github.com/Aitherium/uprizeos.git',
    'https://github.com/occupysaas/zeroauthy.git',
    'https://github.com/occupysaas/salescompel.git',
  ],
}

function sanitizeHandle(raw: string | null): string {
  const s = (raw || '').trim().replace(/^@/, '')
  return /^[a-zA-Z0-9_-]{1,39}$/.test(s) ? s : ''
}

function buildPosixScript(osKind: string, workspace: string, track: string, ghHandle: string): string {
  const repos = TRACK_REPOS[track] || TRACK_REPOS.core
  const cloneLines = repos
    .map((url) => {
      const name = url.split('/').pop()?.replace(/\.git$/, '') || 'repo'
      return `if [ ! -d "$WORK_DIR/${name}" ]; then git clone --depth 1 "${url}" "$WORK_DIR/${name}"; fi`
    })
    .join('\n')

  return `#!/usr/bin/env sh
# UprizeOS Self-Service Local Bootstrap & OccupySaaS Dev Connector (${osKind})
# Source: https://github.com/Aitherium/uprizeos (Apache-2.0)
set -eu

UPRIZE_HOME="\${UPRIZE_HOME:-\$HOME/.uprizeos}"
WORK_DIR="\${WORK_DIR:-\$HOME/occupysaas-dev}"
WORKSPACE="${workspace}"
TRACK="${track}"
GH_HANDLE="${ghHandle}"

echo "▲ UprizeOS Local Setup (${osKind}) · workspace=\${WORKSPACE} · track=\${TRACK}"
mkdir -p "\$UPRIZE_HOME" "\$WORK_DIR"

for cmd in git curl; do
  if ! command -v "\$cmd" >/dev/null 2>&1; then
    echo "Missing required tool: \$cmd — install it and re-run." >&2
    exit 1
  fi
done

echo "→ Cloning UprizeOS + OccupySaaS repos into \$WORK_DIR..."
${cloneLines}

cat > "\$UPRIZE_HOME/dev-profile.json" <<EOF
{
  "workspace": "\${WORKSPACE}",
  "repo": "https://github.com/Aitherium/uprizeos",
  "host": "https://occupysaas.aitherium.com",
  "track": "\${TRACK}",
  "github": "\${GH_HANDLE}"
}
EOF

echo ""
echo "✓ UprizeOS + OccupySaaS dev workspace ready!"
echo "  • Run locally:    cd \$WORK_DIR/uprizeos && npm install && npm run dev"
echo "  • Or Docker:      cd \$WORK_DIR/uprizeos && docker compose up --build"
echo "  • Hosted Live:    https://occupysaas.aitherium.com/"
echo "  • Discord:        https://discord.gg/zSvECrMjE"
`
}

function buildPowerShellScript(workspace: string, track: string, ghHandle: string): string {
  const repos = TRACK_REPOS[track] || TRACK_REPOS.core
  const cloneLines = repos
    .map((url) => {
      const name = url.split('/').pop()?.replace(/\.git$/, '') || 'repo'
      return `if (-not (Test-Path "$WorkDir\\${name}")) { git clone --depth 1 "${url}" "$WorkDir\\${name}" }`
    })
    .join('\n')

  return `# UprizeOS Self-Service Local Bootstrap & OccupySaaS Dev Connector (Windows PowerShell)
# Source: https://github.com/Aitherium/uprizeos (Apache-2.0)
$ErrorActionPreference = "Stop"

$UprizeHome = Join-Path $HOME ".uprizeos"
$WorkDir = Join-Path $HOME "occupysaas-dev"
$Workspace = "${workspace}"
$Track = "${track}"
$GhHandle = "${ghHandle}"

Write-Host "▲ UprizeOS Windows Setup · workspace=$Workspace · track=$Track" -ForegroundColor Green
New-Item -ItemType Directory -Force -Path $UprizeHome, $WorkDir | Out-Null

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Error "git is required. Install Git for Windows (winget install Git.Git) and re-run."
}

Write-Host "→ Cloning UprizeOS + OccupySaaS repos into $WorkDir..."
${cloneLines}

@{
  workspace = $Workspace
  repo      = "https://github.com/Aitherium/uprizeos"
  host      = "https://occupysaas.aitherium.com"
  track     = $Track
  github    = $GhHandle
} | ConvertTo-Json | Set-Content -Path (Join-Path $UprizeHome "dev-profile.json")

Write-Host ""
Write-Host "✓ UprizeOS + OccupySaaS dev workspace ready!" -ForegroundColor Green
Write-Host "  • Run locally:  cd $WorkDir\\uprizeos; npm install; npm run dev"
Write-Host "  • Hosted Live:  https://occupysaas.aitherium.com/"
Write-Host "  • Discord:      https://discord.gg/zSvECrMjE"
`
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const osKind = (url.searchParams.get('os') || 'linux').toLowerCase()
  const workspace = (url.searchParams.get('workspace') || 'ws_occupysaas').replace(/[^a-zA-Z0-9_-]/g, '') || 'ws_occupysaas'
  const track = (url.searchParams.get('track') || 'core').toLowerCase()
  const ghHandle = sanitizeHandle(url.searchParams.get('github'))
  const isWindows = osKind === 'windows' || osKind === 'win' || osKind === 'ps1'
  const wantDownload = ['1', 'true', 'yes'].includes((url.searchParams.get('download') || '').toLowerCase())

  const script = isWindows
    ? buildPowerShellScript(workspace, track, ghHandle)
    : buildPosixScript(osKind === 'macos' ? 'macOS' : 'Linux', workspace, track, ghHandle)

  return new NextResponse(script, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Disposition': `${wantDownload ? 'attachment' : 'inline'}; filename="uprizeos-setup.${isWindows ? 'ps1' : 'sh'}"`,
    },
  })
}
