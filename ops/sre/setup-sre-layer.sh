#!/usr/bin/env bash
# UprizeOS Sovereign SRE Setup Module — PowerShell 7 + AitherZero + Sovereign SRE Bricks
# Supports --dry-run, --wheelhouse DIR (for offline / unpublished wheels), and --verify-only.
# Apache-2.0 -- Aitherium / UprizeOS
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PWSH_VERSION="${PWSH_VERSION:-7.4.6}"
AITHERZERO_VERSION="${AITHERZERO_VERSION:-2.3.5}"
PWSH_SHA_X64="6f6015203c47806c5cc444c19d8ed019695e610fbd948154264bf9ca8e157561"
PWSH_SHA_ARM64="c0159b03e85f44ae1e7697818a011558da6c813d0aae848bf5ac13bf435d8624"
AZ_SHA="3247a6fe923d15f38ec3720ee5eaac6daffdccc05ab1648bed1e1e27c7ae1d82"

DRY_RUN=0
VERIFY_ONLY=0
WHEELHOUSE=""
STRICT_ALL=0

while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1; shift ;;
    --verify-only) VERIFY_ONLY=1; shift ;;
    --strict-all-bricks) STRICT_ALL=1; shift ;;
    --wheelhouse) WHEELHOUSE="${2:-}"; shift 2 ;;
    -h|--help)
      printf 'Usage: %s [--dry-run] [--verify-only] [--wheelhouse DIR] [--strict-all-bricks]\n' "$0"
      exit 0
      ;;
    *)
      printf 'Unknown argument: %s\n' "$1" >&2
      exit 2
      ;;
  esac
done

ARCH="$(uname -m)"
case "$ARCH" in
  x86_64|amd64) PWSH_ARCH="x64"; PWSH_SHA="$PWSH_SHA_X64" ;;
  aarch64|arm64) PWSH_ARCH="arm64"; PWSH_SHA="$PWSH_SHA_ARM64" ;;
  *) printf 'Unsupported architecture: %s\n' "$ARCH" >&2; exit 1 ;;
esac

if [ "$DRY_RUN" -eq 1 ]; then
  printf 'uprize-sre-setup [dry-run]:\n'
  printf '  pwsh: v%s (%s, sha256=%s)\n' "$PWSH_VERSION" "$PWSH_ARCH" "$PWSH_SHA"
  printf '  aitherzero: v%s (sha256=%s)\n' "$AITHERZERO_VERSION" "$AZ_SHA"
  printf '  wheels: %s/sre-wheels.txt (--require-hashes)\n' "$SCRIPT_DIR"
  printf '  wheelhouse: %s\n' "${WHEELHOUSE:-none}"
  printf '  awrise_config: %s/uprize-sre-awrise.json\n' "$SCRIPT_DIR"
  printf '  verifier: %s/uprize-sre-verify.py\n' "$SCRIPT_DIR"
  exit 0
fi

if [ "$VERIFY_ONLY" -eq 0 ]; then
  TMPD="$(mktemp -d)"
  trap 'rm -rf "$TMPD"' EXIT

  if ! command -v pwsh >/dev/null 2>&1; then
    curl -fsSL -o "$TMPD/pwsh.tar.gz" \
      "https://github.com/PowerShell/PowerShell/releases/download/v${PWSH_VERSION}/powershell-${PWSH_VERSION}-linux-${PWSH_ARCH}.tar.gz"
    printf '%s  %s/pwsh.tar.gz\n' "$PWSH_SHA" "$TMPD" | sha256sum -c -
    mkdir -p /opt/microsoft/powershell/7
    tar -xzf "$TMPD/pwsh.tar.gz" -C /opt/microsoft/powershell/7 --no-same-owner
    chmod 0755 /opt/microsoft/powershell/7/pwsh
    ln -sfn /opt/microsoft/powershell/7/pwsh /usr/bin/pwsh
  fi

  if [ ! -f /usr/local/share/powershell/Modules/AitherZero/AitherZero.psd1 ]; then
    curl -fsSL -o "$TMPD/aitherzero.zip" \
      "https://github.com/Aitherium/AitherZero/releases/download/v${AITHERZERO_VERSION}/AitherZero-${AITHERZERO_VERSION}.zip"
    printf '%s  %s/aitherzero.zip\n' "$AZ_SHA" "$TMPD" | sha256sum -c -
    mkdir -p /usr/local/share/powershell/Modules/AitherZero
    unzip -q -o "$TMPD/aitherzero.zip" -d /usr/local/share/powershell/Modules/AitherZero
  fi

  python3 -m pip install --no-cache-dir --require-hashes --only-binary=:all: \
    -r "$SCRIPT_DIR/sre-wheels.txt"

  if [ -n "$WHEELHOUSE" ] && [ -d "$WHEELHOUSE" ]; then
    python3 -m pip install --no-cache-dir --no-index --find-links "$WHEELHOUSE" \
      awlog awsvc awnetdiag awcert awdrift
  fi
fi

VERIFY_ARGS=(--awrise-config "$SCRIPT_DIR/uprize-sre-awrise.json" --json)
if [ "$STRICT_ALL" -eq 1 ]; then
  VERIFY_ARGS+=(--strict-all-bricks)
fi
python3 "$SCRIPT_DIR/uprize-sre-verify.py" "${VERIFY_ARGS[@]}"
