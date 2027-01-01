"""Hermetic contract & smoke tests for the UprizeOS PowerShell 7 + AitherZero + Sovereign SRE layer."""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SRE_DIR = REPO_ROOT / "ops" / "sre"
CONTAINERFILE = SRE_DIR / "Containerfile.uprizeos-sre"
WHEELS_TXT = SRE_DIR / "sre-wheels.txt"
MANIFEST_JSON = SRE_DIR / "sre-manifest.json"
AWRISE_JSON = SRE_DIR / "uprize-sre-awrise.json"
SERVICE_UNIT = SRE_DIR / "uprize-sre-observe.service"
VERIFY_PY = SRE_DIR / "uprize-sre-verify.py"
SETUP_SH = SRE_DIR / "setup-sre-layer.sh"


def test_containerfile_integrity_multiarch_and_no_heredoc() -> None:
    text = CONTAINERFILE.read_text(encoding="utf-8")
    assert "\r" not in text
    assert not re.search(r"^\s*RUN\b.*<<-?\s*['\"]?[A-Za-z_]", text, re.M)
    # Multi-arch PowerShell 7.4.6 SHA-256 pins
    assert "PWSH_VERSION=7.4.6" in text
    assert "6f6015203c47806c5cc444c19d8ed019695e610fbd948154264bf9ca8e157561" in text
    assert "c0159b03e85f44ae1e7697818a011558da6c813d0aae848bf5ac13bf435d8624" in text
    # AitherZero 2.3.5 SHA-256 pin + import proof
    assert "AITHERZERO_VERSION=2.3.5" in text
    assert "3247a6fe923d15f38ec3720ee5eaac6daffdccc05ab1648bed1e1e27c7ae1d82" in text
    assert "Import-Module AitherZero -ErrorAction Stop" in text
    # Hash-pinned wheels + smoke proofs
    assert "--require-hashes" in text
    assert "pwsh --version" in text
    assert "awpatch --help" in text
    assert "uprize-sre-verify --self-test" in text
    assert "systemctl enable uprize-sre-observe.service" in text
    # All COPY sources exist relative to repo root
    for line in text.splitlines():
        if line.strip().startswith("COPY "):
            parts = [p for p in line.split()[1:] if not p.startswith("--")]
            for src in parts[:-1]:
                assert (REPO_ROOT / src).is_file(), f"missing COPY source: {src}"


def test_sre_wheels_and_manifest_complete() -> None:
    wheels_text = WHEELS_TXT.read_text(encoding="utf-8")
    assert "\r" not in wheels_text
    for pkg in ("awpatch==0.2.0", "awstorage==0.10.7", "awrecover==0.3.2", "awrise==0.6.5"):
        assert pkg in wheels_text
    assert wheels_text.count("--hash=sha256:") == 4

    manifest = json.loads(MANIFEST_JSON.read_text(encoding="utf-8"))
    assert manifest["pwsh"]["version"] == "7.4.6"
    assert manifest["aitherzero"]["version"] == "2.3.5"
    brick_names = {b["name"] for b in manifest["sre_bricks"]}
    expected = {
        "awpatch",
        "awstorage",
        "awrecover",
        "awrise",
        "awlog",
        "awsvc",
        "awnetdiag",
        "awcert",
        "awdrift",
    }
    assert expected.issubset(brick_names)


def test_systemd_unit_and_awrise_maintenance_config() -> None:
    unit = SERVICE_UNIT.read_text(encoding="utf-8")
    assert "\r" not in unit
    assert "After=local-fs.target" in unit
    assert "Before=network-online.target" in unit
    assert "Type=oneshot" in unit
    assert "DefaultDependencies=no" not in unit
    assert "Before=sysinit.target" not in unit
    assert "ExecStart=/usr/libexec/uprizeos/uprize-sre-verify" in unit

    cfg = json.loads(AWRISE_JSON.read_text(encoding="utf-8"))
    assert cfg["loopback_only"] is True
    assert cfg["policy"]["apply"] is False
    assert cfg["policy"]["dry_run_default"] is True
    assert cfg["policy"]["require_prod_approval_card"] is True
    for url in cfg["endpoints"].values():
        assert url.startswith("http://127.0.0.1:")


def test_setup_script_syntax_and_dry_run_and_verifier_selftest() -> None:
    syn = subprocess.run(["bash", "-n", str(SETUP_SH)], capture_output=True, text=True, check=False)
    assert syn.returncode == 0, syn.stderr

    dry = subprocess.run(["bash", str(SETUP_SH), "--dry-run"], capture_output=True, text=True, check=False)
    assert dry.returncode == 0, dry.stderr
    assert "pwsh: v7.4.6" in dry.stdout
    assert "aitherzero: v2.3.5" in dry.stdout
    assert "--require-hashes" in dry.stdout

    st = subprocess.run([sys.executable, str(VERIFY_PY), "--self-test"], capture_output=True, text=True, check=False)
    assert st.returncode == 0, st.stdout + st.stderr
    assert "SELF-TEST PASS" in st.stdout
