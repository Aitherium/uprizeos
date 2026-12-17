#!/usr/bin/env sh
# UprizeOS Self-Service Local Bootstrap & OccupySaaS Dev Connector
# Source: https://github.com/Aitherium/uprizeos (Apache-2.0)
set -eu

UPRIZE_HOME="${UPRIZE_HOME:-$HOME/.uprizeos}"
WORK_DIR="${WORK_DIR:-$HOME/occupysaas-dev}"
WORKSPACE=$(printf '%s' "${WORKSPACE:-ws_occupysaas}" | tr -cd 'a-zA-Z0-9_-' | cut -c1-64)
[ -n "$WORKSPACE" ] || WORKSPACE="ws_occupysaas"
TRACK=$(printf '%s' "${TRACK:-core}" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9_-')
[ -n "$TRACK" ] || TRACK="core"
GH_HANDLE=$(printf '%s' "${GH_HANDLE:-}" | sed 's/^@//' | tr -cd 'a-zA-Z0-9_-' | cut -c1-39)

OS_KIND=$(uname -s 2>/dev/null || echo "Linux")
case "$OS_KIND" in
  Darwin*) OS_LABEL="macOS" ;;
  *)       OS_LABEL="Linux" ;;
esac

echo "▲ UprizeOS Local Setup (${OS_LABEL}) · workspace=${WORKSPACE} · track=${TRACK}"
mkdir -p "$UPRIZE_HOME" "$WORK_DIR"

for cmd in git curl; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Missing required tool: $cmd — install it and re-run." >&2
    exit 1
  fi
done

clone_repo() {
  repo_url="$1"
  repo_name="$2"
  if [ ! -d "$WORK_DIR/$repo_name" ]; then
    git clone --depth 1 "$repo_url" "$WORK_DIR/$repo_name"
  fi
}

echo "→ Cloning UprizeOS + OccupySaaS repos into $WORK_DIR..."
clone_repo "https://github.com/Aitherium/uprizeos.git" "uprizeos"

case "$TRACK" in
  zeroauthy)
    clone_repo "https://github.com/occupysaas/zeroauthy.git" "zeroauthy"
    ;;
  salescompel)
    clone_repo "https://github.com/occupysaas/salescompel.git" "salescompel"
    ;;
  agents)
    clone_repo "https://github.com/occupysaas/zeroauthy.git" "zeroauthy"
    clone_repo "https://github.com/occupysaas/salescompel.git" "salescompel"
    ;;
  *)
    clone_repo "https://github.com/occupysaas/website.git" "website"
    clone_repo "https://github.com/occupysaas/zeroauthy.git" "zeroauthy"
    ;;
esac

cat > "$UPRIZE_HOME/dev-profile.json" <<EOF
{
  "workspace": "${WORKSPACE}",
  "repo": "https://github.com/Aitherium/uprizeos",
  "host": "https://occupysaas.aitherium.com",
  "track": "${TRACK}",
  "github": "${GH_HANDLE}"
}
EOF

echo ""
echo "✓ UprizeOS + OccupySaaS dev workspace ready!"
echo "  • Run locally:    cd $WORK_DIR/uprizeos && npm install && npm run dev"
echo "  • Or Docker:      cd $WORK_DIR/uprizeos && docker compose up --build"
echo "  • Hosted Live:    https://occupysaas.aitherium.com/"
echo "  • Discord:        https://discord.gg/zSvECrMjE"
