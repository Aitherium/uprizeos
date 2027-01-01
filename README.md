# UprizeOS — Enterprise Workstation OS

**Enterprise Workstation OS enrolled in FAIRIES Server OS** — delivering full **WorkOS Parity** (SSO/SAML/OIDC, Organization Domain Verification, Self-Serve IT Admin Portal, Directory Sync + `awiam`, RBAC/FGA + `awbac`/`awpermit`, `AitherSecrets` Vault + `awseal`/`awshare`, and `awdit` OCSF/CEF Audit & SIEM Log Streams) alongside clean OS basics, dynamic **A2UI v0.9 / MCP-to-UI** apps generated on demand, 1M-particle WebGL2 swarm canvas, interactive 3D Planet Earth globe, live Agent Swarm view, and built-in **OccupySaaS** dev onboarding.

- **4-Tier OS Ladder:** Tier 1 **HomeOS** (Families · Calm Local) · Tier 2 **AitherOS** (Developers & AI Operators) · Tier 3 **UprizeOS** (Enterprise & SMB Workstation) · Tier 4 **FAIRIES** (Server OS Control Plane + HPC Supercomputer Cluster OS)
- **License:** Apache-2.0 (100% clean-room open source, zero proprietary backend dependencies)
- **Live Demo:** https://uprize.aitherium.com/
- **OccupySaaS Workspace:** https://occupysaas.aitherium.com/
- **Community Discord:** https://discord.gg/zSvECrMjE

---

## Enterprise Identity & Trust (WorkOS Parity)

UprizeOS ships a first-class **Enterprise Identity & Trust** console wired to the local loopback desktop bridge (`:47940`, `/api/workos/*`) and enrolled **FAIRIES Server OS** (`AitherIdentity` + `AitherSecrets` + `RBAC`), with seamless offline fallback to local sovereign `aw*` bricks:

- **SSO & Admin Portal:** SAML 2.0 / OIDC connection management, `_aither-verify` DNS TXT Organization Domain Verification, and 1-click signed Self-Serve IT Admin Portal links (`sso`, `dsync`, `domain_verification`, `audit_logs`, `log_streams`, `certificate_renewal`).
- **Directory & IAM (`SCIM` + `awiam`):** Directory Sync snapshots into the local offline-capable `awiam` principal store with live Sync / Add / Revoke controls.
- **RBAC & FGA (`awbac` + `awpermit`):** Interactive `awbac explain` policy evaluator, Fine-Grained Authorization (ReBAC) relationship warrants, and active time-bound `awpermit` capability grants.
- **Vault & Trust (`AitherSecrets` + `awseal` + `awshare`):** Zero-secret-leak scoped metadata & rotation status, Ed25519 `awseal` directory/artifact signature verification, and `awshare` sealed bundle snapshots.
- **Audit & SIEM (`awdit` + OCSF/CEF):** Live `awdit verify` hash-chain integrity attestation, searchable audit log tail, and SIEM log streams status.

---

## Core Architecture

UprizeOS starts radically simple and expands on demand:

1. **Clean OS Basics Only** — Browser, Terminal, Files, Notes, Settings, and ArtCraft out of the box. Everything else is generated dynamically by AI as interactive **A2UI v0.9** windows.
2. **Voice + Keyboard First** — Zero-mouse desktop driving:
   - `Alt+V` — Live Voice Command Router (`<15ms` deterministic OS shell routing + dynamic app generation)
   - `Alt+R` — 3D Spatial Rolodex (`←/→` flip cards, `↑/↓` switch decks, `Enter` launch)
   - `Alt+Space` — Telescoping Concentric Radial Quick Menu
   - `Alt+K` — Native Spatial Copilot Drawer (with live AG-UI event trace)
   - `Alt+G` — Interactive 3D Planet Earth Globe
   - `Alt+B` — Live Agent Swarm Graph
   - `Alt+1..4` — Switch Workspaces (`1 Home · 2 Earth · 3 Agents · 4 Desk`)
   - `F1–F10` — Context-adaptive Action Bar (dynamically projects buttons from the active A2UI window)
3. **Standard Open Protocols Only** — OpenAI-compatible `/v1/chat/completions`, A2UI v0.9, AG-UI event bus, MCP (`Streamable HTTP` + `ui://`), and optional OIDC / ZeroAuthy connect.
4. **Native Desktop + Mobile Touch UX** — Responsive bottom dock and swipeable 11-verb activity strip on handheld/mobile screens, plus built-in 5-step Orientation Tour and Self-Service Download modal.

---

## Quick Start (Local)

```bash
git clone https://github.com/Aitherium/uprizeos.git
cd uprizeos
cp .env.example .env.local
npm install
npm run dev
```

Open **http://localhost:3000**.

### Connect Any OpenAI-Compatible Local or Cloud Model

UprizeOS works out-of-the-box with zero API keys (using its deterministic A2UI v0.9 compiler). To power dynamic UI synthesis with a local LLM (Ollama, llama.cpp, vLLM, LM Studio) or hosted OpenAI-compatible endpoint, set in `.env.local`:

```bash
OPENAI_BASE_URL=http://127.0.0.1:11434
UPRIZE_MODEL=qwen2.5-coder:14b
# OPENAI_API_KEY=... # optional for hosted APIs
```

### Run with Docker (UprizeOS + Built-in `urbot` Discord Bot)

```bash
# UprizeOS web shell only
docker compose up --build

# UprizeOS + urbot Discord companion
DISCORD_BOT_TOKEN=<your-bot-token> docker compose --profile bot up --build -d
```

---

## Clean-Room Agent Pack (`agent-pack/`)

`agent-pack/uprize_agent_pack/` ships a lightweight, vendor-neutral Python package for driving UprizeOS from any MCP or OpenAI-compatible agent harness:

- `route_voice_command(utterance)` — deterministic local shell intent router
- `generate_ui(prompt, uprize_url)` — calls `POST /api/uprize/generate-ui` to compile live A2UI v0.9 surfaces
- `check_health(uprize_url, llm_url)` — verifies UprizeOS UI and OpenAI-compatible backend reachability

---

## Sovereign SRE Layer (`ops/sre/`)

`ops/sre/` ships an immutable, multi-arch (`amd64`/`arm64`), SHA-256-verified image layer (`ops/sre/Containerfile.uprizeos-sre`) and host setup module (`ops/sre/setup-sre-layer.sh`) bundling:

- **PowerShell 7 (`pwsh 7.4.6`)** and **AitherZero (`v2.3.5`)** in `/usr/local/share/powershell/Modules/AitherZero`
- **Sovereign SRE Brick Suite**: hash-pinned published wheels (`awpatch`, `awstorage`, `awrecover`, `awrise` in `ops/sre/sre-wheels.txt`) plus optional offline `--wheelhouse` overlay for `awlog`, `awsvc`, `awnetdiag`, `awcert`, and `awdrift`
- **Local `awrise` Observability & Smoke Verifier**: loopback-only dry-run maintenance policy (`ops/sre/uprize-sre-awrise.json`), `uprize-sre-observe.service`, and `ops/sre/uprize-sre-verify.py` (`pwsh --version`, `Import-Module AitherZero`, `awpatch --help`, brick imports)

```bash
# Preview pinned versions & SHA-256 digests without mutating the host
bash ops/sre/setup-sre-layer.sh --dry-run

# Run self-contained verifier self-test
python3 ops/sre/uprize-sre-verify.py --self-test
```

---

## Contributing (OccupySaaS)

1. Join the OccupySaaS Discord (`https://discord.gg/zSvECrMjE`) and run `/uprize onboard`.
2. Pick a track (`core`, `zeroauthy`, `salescompel`, or `agents`) or claim an open issue via `/uprize claim <issue_url>`.
3. Open a clean-room PR against `Aitherium/uprizeos` (Apache-2.0).
