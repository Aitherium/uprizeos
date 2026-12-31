/* ═══════════════════════════════════════════════════════════════════════════
   ACTIVITY RINGS — Shared 11-Verb Telescoping Tree (1:1 parity with awnix)

   Mirrors `D:\aitheros-ui\desktop\linux\awnix_activity_rings.py` so native
   Linux (awnix-radial + awnix-mmo-hotbar), Windows Desk, AitherVeil Desktop,
   Handheld/Fold, and TV 10-foot all render the exact same data model.
   ═══════════════════════════════════════════════════════════════════════════ */

import type { OSAppId } from '@/components/os/app-registry'
import { createLruMemoizer } from './perf-budget'

export type ActivityNodeKind = 'branch' | 'prompt' | 'app' | 'task' | 'url'
export type ActivityDeckMode = 'suggestions' | 'tasks' | 'apps'
export type ActivityFormFactor = 'desktop' | 'handheld' | 'tv'

export interface ActivityNode {
  id: string
  label: string
  hint: string
  icon: string
  kind: ActivityNodeKind
  prompt?: string
  appId?: OSAppId
  url?: string
  accent?: string
  source?: 'world' | 'personal' | 'task' | 'default'
  children?: ActivityNode[]
}

export interface ActivityVerb {
  id: string
  index: number
  keyHint: string
  label: string
  sub: string
  icon: string
  accent: string
  rolodexDecks: ('Play' | 'Create' | 'Ops' | 'Custom')[]
  rolodexApps: ActivityNode[]
  children: ActivityNode[]
}

export interface ActivityTask {
  id: string
  title: string
  verb: string
  due?: string
  done: boolean
  createdAt: number
}

export interface ActivityDeckSlot {
  key: string
  action: 'dive' | 'exec' | 'app' | 'pop' | 'flip_deck' | 'voice' | 'add_task' | 'noop'
  nodeId: string
  icon: string
  label: string
  desc: string
  accent: string
  active: boolean
  node?: ActivityNode
}

export const ACTIVITY_DECK_MODES: readonly ActivityDeckMode[] = ['suggestions', 'tasks', 'apps']

export const ACTIVITY_DECK_LABELS: Record<ActivityDeckMode, string> = {
  suggestions: 'RING',
  tasks: 'TASKS',
  apps: 'APPS',
}

/**
 * Pure Business & Server OS spatial domains for Tier 3 UprizeOS (10-Headed Hydra Desk).
 * Default ring ("Hydra 10") mounts ALL 10 Occupy Hydra Business Apps directly on the
 * spatial control ring with zero duplicates and zero consumer hobby clutter.
 */
export const UPRIZE_BUSINESS_VERBS: readonly ActivityVerb[] = [
  {
    id: 'hydra10',
    index: 1,
    keyHint: '1',
    label: 'Hydra 10',
    sub: 'All 10 Business Apps',
    icon: '⬡',
    accent: '#38BDF8',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'biz_h10_salescompel', label: 'SalesCompel', hint: 'CRM & Pipeline', icon: '◈', kind: 'prompt', prompt: 'Open SalesCompel CRM pipeline and accounts' },
      { id: 'biz_h10_signxline', label: 'SignXLine', hint: 'eSignature & Vault', icon: '✦', kind: 'prompt', prompt: 'Open SignXLine contracts and signature envelopes' },
      { id: 'biz_h10_greetwell', label: 'Greetwell', hint: 'Support · $0 AI', icon: '◉', kind: 'prompt', prompt: 'Open Greetwell customer support inbox' },
      { id: 'biz_h10_gidora', label: 'Gidora', hint: 'Issues & Sprints', icon: '◫', kind: 'prompt', prompt: 'Open Gidora engineering sprint board' },
      { id: 'biz_h10_sophidora', label: 'Sophidora', hint: 'Wiki & Knowledge', icon: '▤', kind: 'prompt', prompt: 'Open Sophidora wiki and runbooks' },
      { id: 'biz_h10_servidora', label: 'Servidora', hint: 'ITSM & CMDB', icon: '⚙', kind: 'prompt', prompt: 'Open Servidora IT service desk and CMDB' },
      { id: 'biz_h10_datawell', label: 'DataWell', hint: 'SLO & Chronicle', icon: '◎', kind: 'prompt', prompt: 'Open DataWell telemetry and SLO dashboard' },
      { id: 'biz_h10_serenehr', label: 'SereneHR', hint: 'HR, PTO & Vault', icon: '⛨', kind: 'prompt', prompt: 'Open SereneHR directory, PTO and ADA vault' },
      { id: 'biz_h10_whisperwell', label: 'Whisperwell', hint: 'Team & Agent Chat', icon: '❖', kind: 'prompt', prompt: 'Open Whisperwell team messaging streams' },
      { id: 'biz_h10_zeroauthy', label: 'ZeroAuthy', hint: 'SSO, OIDC & SCIM', icon: '◆', kind: 'prompt', prompt: 'Open ZeroAuthy identity console and passkeys' },
    ],
  },
  {
    id: 'command',
    index: 2,
    keyHint: '2',
    label: 'Autopilot',
    sub: 'Brief · Server',
    icon: '▲',
    accent: '#60A5FA',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'biz_cmd_brief', label: 'Morning Brief', hint: '60s T0/T1/T2 Autopilot', icon: '✦', kind: 'prompt', prompt: 'Open Morning Brief and summarize pending T1/T2 approvals across all 10 Hydra heads' },
      { id: 'biz_cmd_server', label: 'Server Manager', hint: 'Roles, GPO & awpatch', icon: '▣', kind: 'prompt', prompt: 'Open UprizeOS Server Manager and inspect active roles and patches' },
      { id: 'biz_cmd_hydra', label: '10-Headed Hydra', hint: 'Full Business Suite', icon: '⬡', kind: 'prompt', prompt: 'Open the 10-Headed Occupy Hydra Business Suite launcher' },
      { id: 'biz_cmd_a2a', label: 'A2A · MCP Studio', hint: '16 Agents · 38 Tools', icon: '◈', kind: 'prompt', prompt: 'Open A2A MCP Studio to orchestrate business agents and tool forms' },
      { id: 'biz_cmd_decisions', label: 'Decision Cards', hint: 'Fail-closed T2 queue', icon: '◆', kind: 'prompt', prompt: 'Review pending high-impact Decision Cards awaiting owner approval' },
      { id: 'biz_cmd_fleet', label: 'Fleet Health', hint: 'AitherMesh & SLAs', icon: '◎', kind: 'prompt', prompt: 'Generate a live fleet health table across AitherMesh nodes, GPUs, and service SLAs' },
    ],
  },
  {
    id: 'revenue',
    index: 3,
    keyHint: '3',
    label: 'Revenue',
    sub: 'CRM · Deals',
    icon: '◈',
    accent: '#E8B04A',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'biz_rev_crm', label: 'SalesCompel CRM', hint: 'Pipeline & accounts', icon: '◈', kind: 'prompt', prompt: 'Open SalesCompel CRM pipeline and active deals' },
      { id: 'biz_rev_sign', label: 'SignXLine', hint: 'eSignature & vault', icon: '✦', kind: 'prompt', prompt: 'Open SignXLine pending contracts and signature envelopes' },
      { id: 'biz_rev_greet', label: 'Greetwell', hint: 'Support · $0 Local AI', icon: '◉', kind: 'prompt', prompt: 'Open Greetwell customer support inbox and autonomous Tier-1 triage' },
      { id: 'biz_rev_forecast', label: 'ARR Forecast', hint: 'Quarter close matrix', icon: '▤', kind: 'prompt', prompt: 'Build a quarterly ARR forecast and weighted deal stage comparison table' },
      { id: 'biz_rev_triage', label: 'Lead Triage', hint: 'Inbound qualification', icon: '⇄', kind: 'prompt', prompt: 'Triage new inbound leads and draft tailored follow-ups' },
      { id: 'biz_rev_billing', label: 'Invoices & AR', hint: 'Renewals & payouts', icon: '◫', kind: 'prompt', prompt: 'Summarize open invoices, upcoming renewals, and overdue receivables' },
    ],
  },
  {
    id: 'operations',
    index: 4,
    keyHint: '4',
    label: 'Ops & IT',
    sub: 'ITSM · Sprints',
    icon: '⚙',
    accent: '#38BDF8',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'biz_ops_servidora', label: 'Servidora ITSM', hint: 'Tickets, SLAs & CMDB', icon: '⚙', kind: 'prompt', prompt: 'Open Servidora ITSM service desk and SLA breach queue' },
      { id: 'biz_ops_gidora', label: 'Gidora Issues', hint: 'Sprints & releases', icon: '◫', kind: 'prompt', prompt: 'Open Gidora engineering sprint board and blockers' },
      { id: 'biz_ops_sophidora', label: 'Sophidora Wiki', hint: 'Runbooks & SOPs', icon: '▤', kind: 'prompt', prompt: 'Open Sophidora internal wiki and operations runbooks' },
      { id: 'biz_ops_datawell', label: 'DataWell SLO', hint: 'Telemetry & Chronicle', icon: '◎', kind: 'prompt', prompt: 'Open DataWell SLO dashboard and latency telemetry' },
      { id: 'biz_ops_incident', label: 'Incident Room', hint: 'P1 triage & recovery', icon: '▲', kind: 'prompt', prompt: 'Prepare an incident command checklist with owners, status, and rollback steps' },
      { id: 'biz_ops_change', label: 'Change Control', hint: 'Deploys & rollbacks', icon: '⇄', kind: 'prompt', prompt: 'Review scheduled production changes and awrecover rollback readiness' },
    ],
  },
  {
    id: 'people',
    index: 5,
    keyHint: '5',
    label: 'People',
    sub: 'HR · Chat · SSO',
    icon: '◉',
    accent: '#38BDF8',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'biz_ppl_hr', label: 'SereneHR', hint: 'Directory, PTO & Vault', icon: '▤', kind: 'prompt', prompt: 'Open SereneHR employee directory, PTO approvals, and onboarding checklists' },
      { id: 'biz_ppl_chat', label: 'Whisperwell', hint: 'Team & Agent Chat', icon: '◉', kind: 'prompt', prompt: 'Open Whisperwell team messaging streams and AitherRelay rooms' },
      { id: 'biz_ppl_sso', label: 'ZeroAuthy SSO', hint: 'OIDC, SAML & SCIM', icon: '◆', kind: 'prompt', prompt: 'Open ZeroAuthy identity console, active sessions, and passkey policies' },
      { id: 'biz_ppl_onboard', label: 'Hire-to-Onboard', hint: 'Zero-click provisioning', icon: '✦', kind: 'prompt', prompt: 'Show the automated Hire-to-Onboard playbook across SignXLine, SereneHR, ZeroAuthy, and Servidora' },
      { id: 'biz_ppl_offboard', label: 'Offboard Switch', hint: '<5s token revocation', icon: '✕', kind: 'prompt', prompt: 'Inspect the T2 fail-closed offboarding kill-switch checklist and session revocation posture' },
      { id: 'biz_ppl_policy', label: 'Org Policies', hint: 'Handbooks & PTO rules', icon: '◫', kind: 'prompt', prompt: 'Summarize current company policies, PTO rules, and remote workstation standards' },
    ],
  },
  {
    id: 'security',
    index: 6,
    keyHint: '6',
    label: 'Security',
    sub: 'Gov · Vault',
    icon: '◆',
    accent: '#F59E0B',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'biz_sec_gov', label: 'AI Governance', hint: 'T0/T1/T2 & MicroSec', icon: '✦', kind: 'prompt', prompt: 'Audit AI Governance policy tiers, MicroSec gates, and sovereign $0 egress rules' },
      { id: 'biz_sec_net', label: 'Secure Network', hint: 'AitherMesh & awwall', icon: '◎', kind: 'prompt', prompt: 'Inspect AitherMesh WireGuard peers, awwall egress posture, and zero-exposed-port tunnels' },
      { id: 'biz_sec_store', label: 'Secure Storage', hint: 'Strata & PITR backups', icon: '▤', kind: 'prompt', prompt: 'Check AitherStrata encryption, WORM audit archive, and verified backup restore drills' },
      { id: 'biz_sec_secrets', label: 'Plane-2 Secrets', hint: 'Lockbox & key rotation', icon: '◆', kind: 'prompt', prompt: 'Verify Plane-2 key isolation, AitherLockbox envelope encryption, and rotation schedule' },
      { id: 'biz_sec_patch', label: 'awpatch / WSUS', hint: 'Signed CVE rollouts', icon: '▣', kind: 'prompt', prompt: 'Open awpatch security update server status and pending fleet patches' },
      { id: 'biz_sec_audit', label: 'SOC 2 & Audit', hint: 'Chronicle & awseal', icon: '◫', kind: 'prompt', prompt: 'Generate a live SOC 2 / ISO 27001 compliance readiness matrix with awseal receipts' },
    ],
  },
  {
    id: 'deploy',
    index: 7,
    keyHint: '7',
    label: 'Deploy',
    sub: 'Roles · IaC',
    icon: '▣',
    accent: '#60A5FA',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'biz_dep_roles', label: 'Server Roles', hint: 'DC, Ingress, Mail, DB', icon: '▣', kind: 'prompt', prompt: 'Open Server Manager roles catalog to configure core UprizeOS infrastructure roles' },
      { id: 'biz_dep_blueprints', label: '1-Click Blueprints', hint: 'SMB, Agency, Enterprise', icon: '✦', kind: 'prompt', prompt: 'Open 1-Click Server Blueprints to stage a complete sovereign company stack' },
      { id: 'biz_dep_az', label: 'AitherZero IaC', hint: 'Fleet provisioning', icon: '⚙', kind: 'prompt', prompt: 'Review AitherZero declarative fleet playbooks and node convergence status' },
      { id: 'biz_dep_awrun', label: 'awrun Pipelines', hint: 'Queued jobs & CI', icon: '⇄', kind: 'prompt', prompt: 'Check active awrun deployment queues and recent verification runs' },
      { id: 'biz_dep_ingress', label: 'Ingress & Caddy', hint: 'Split-horizon TLS', icon: '◎', kind: 'prompt', prompt: 'Open Ingress & Caddy split-horizon routing table and internal CA certificates' },
      { id: 'biz_dep_dr', label: 'Backup & DR', hint: 'Restore drills & RPO', icon: '▤', kind: 'prompt', prompt: 'Review nightly DR restore drill receipts, RPO/RTO metrics, and snapshot age' },
    ],
  },
  {
    id: 'finance',
    index: 8,
    keyHint: '8',
    label: 'Finance',
    sub: 'P&L · Savings',
    icon: '◫',
    accent: '#38BDF8',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'biz_fin_pnl', label: 'P&L Ledger', hint: 'Cashflow & runway', icon: '▤', kind: 'prompt', prompt: 'Build a clean executive P&L, cashflow, and burn summary dashboard' },
      { id: 'biz_fin_saas', label: 'Zero SaaS-Tax', hint: 'OccupySaaS vs per-seat', icon: '⇄', kind: 'prompt', prompt: 'Compare annual software spend of 10-Headed Occupy Hydra vs Salesforce, Jira, Confluence, ServiceNow, BambooHR, Slack, and Intercom for 50 seats' },
      { id: 'biz_fin_approvals', label: 'Spend Approvals', hint: 'PO & budget gates', icon: '◆', kind: 'prompt', prompt: 'List pending spend approvals and vendor renewal decisions' },
      { id: 'biz_fin_tax', label: 'TaxDesk', hint: 'Filings & 8879 vault', icon: '✦', kind: 'prompt', prompt: 'Review quarterly tax deadlines, entity filings, and signed document vault status' },
      { id: 'biz_fin_payroll', label: 'Payroll Sync', hint: 'SereneHR headcount', icon: '◉', kind: 'prompt', prompt: 'Summarize headcount budget vs payroll run-rate across departments' },
      { id: 'biz_fin_margin', label: 'Unit Economics', hint: 'Gross margin by tier', icon: '◎', kind: 'prompt', prompt: 'Build a unit economics comparison table across self-hosted and managed enterprise tiers' },
    ],
  },
  {
    id: 'docs',
    index: 9,
    keyHint: '9',
    label: 'Knowledge',
    sub: 'Brain · Drive',
    icon: '▤',
    accent: '#A78BFA',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'biz_doc_brain', label: 'Company Brain', hint: 'Org knowledge memory', icon: '◈', kind: 'prompt', prompt: 'Open Company Brain institutional knowledge memory' },
      { id: 'biz_doc_contracts', label: 'Contract Vault', hint: 'Signed SignXLine PDFs', icon: '✦', kind: 'prompt', prompt: 'Open signed contracts and NDA vault in SignXLine' },
      { id: 'biz_doc_strata', label: 'Strata Drive', hint: 'Encrypted org files', icon: '▤', kind: 'app', appId: 'aitherone' },
      { id: 'biz_doc_board', label: 'Board Decks', hint: 'Executive KPI briefs', icon: '◫', kind: 'prompt', prompt: 'Draft a crisp monthly executive board brief with revenue, ops, and fleet highlights' },
      { id: 'biz_doc_rfp', label: 'Proposals & RFPs', hint: 'AI-assisted bids', icon: '✎', kind: 'prompt', prompt: 'Structure an enterprise RFP security and sovereign-deployment response checklist' },
      { id: 'biz_doc_comp', label: 'Compliance Packs', hint: 'Auditor evidence zip', icon: '◆', kind: 'prompt', prompt: 'Assemble a SOC 2 / HIPAA auditor evidence checklist from live UprizeOS roles' },
    ],
  },
]

export const FAIRIES_CLUSTER_VERBS: readonly ActivityVerb[] = [
  {
    id: 'fabric',
    index: 1,
    keyHint: '1',
    label: 'Fabric',
    sub: 'GPU Silicon · 3FS KV',
    icon: '⚡',
    accent: '#38BDF8',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'fairies_fab_5090', label: 'RTX 5090 Node', hint: 'awzeal-35b · NVML telemetry', icon: '⚡', kind: 'prompt', prompt: 'Inspect RTX 5090 GPU VRAM, temperature, and batch=1 decode TPS telemetry' },
      { id: 'fairies_fab_spark', label: 'DGX Spark Node', hint: 'AitherApex 284B · 128 GiB', icon: '✦', kind: 'prompt', prompt: 'Check DGX Spark mesh latency, memory headroom, and 284B endpoint posture' },
      { id: 'fairies_fab_3fs', label: 'awzeal-3fs KV', hint: '1.04M ctx · TurboQuant 1.58b', icon: '◈', kind: 'prompt', prompt: 'Show awzeal-3fs tiered KV-cache placement and compression metrics' },
      { id: 'fairies_fab_shell', label: 'Cluster Shell', hint: 'awsh · GPU supernode CLI', icon: '>_', kind: 'app', appId: 'terminal' },
      { id: 'fairies_fab_gateway', label: 'Gateway Fabric', hint: 'MicroScheduler & routes', icon: '⬡', kind: 'prompt', prompt: 'Generate a live FAIRIES GPU cluster & MicroScheduler routing board' },
      { id: 'fairies_fab_nvlink', label: 'H100 · NVLink Pool', hint: 'Multi-node pooled inference', icon: '◎', kind: 'prompt', prompt: 'Summarize multi-GPU llama.cpp RPC + NVLink pooled inference topology' },
    ],
  },
  {
    id: 'swarms',
    index: 2,
    keyHint: '2',
    label: 'Swarms',
    sub: 'Swarm100K · BeadSpace',
    icon: '🐝',
    accent: '#F59E0B',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'fairies_swarm_beadspace', label: 'Live BeadSpace', hint: 'Multi-agent work graph', icon: '🐝', kind: 'prompt', prompt: 'Open Live Agents Working BeadSpace graph' },
      { id: 'fairies_swarm_100k', label: 'Swarm100K Dispatch', hint: 'CF WASM · Merkle receipt', icon: '⚡', kind: 'prompt', prompt: 'Run a Swarm100K cluster verification and edge latency probe' },
      { id: 'fairies_swarm_mcp', label: 'A2A · MCP Studio', hint: '16 Agent Cards & 30+ tools', icon: '◈', kind: 'prompt', prompt: 'Open A2A Agent Cards and MCP Studio' },
      { id: 'fairies_swarm_fusion', label: 'Fusion Sovereign', hint: '$0.00 local RTX 5090 + Spark', icon: '✦', kind: 'prompt', prompt: 'Inspect sovereign $0.00 Copilot Fusion routing policy and queue telemetry' },
      { id: 'fairies_swarm_bench', label: 'Silicon TPS Gate', hint: 'batch=1 TTFT & tok/s', icon: '◎', kind: 'prompt', prompt: 'Build a batch=1 TPS and TTFT benchmark comparison across local silicon' },
      { id: 'fairies_swarm_chronicle', label: 'Chronicle Receipts', hint: 'Merkle SHA-256 logs', icon: '▤', kind: 'prompt', prompt: 'Inspect recent cluster swarm Merkle receipts and audit logs' },
    ],
  },
  {
    id: 'models',
    index: 3,
    keyHint: '3',
    label: 'Models / awzeal',
    sub: 'Zero-Libc · MoLoRA',
    icon: '◈',
    accent: '#38BDF8',
    rolodexDecks: ['Create'],
    rolodexApps: [],
    children: [
      { id: 'fairies_models_core', label: 'awzeal-core', hint: '15.8 KB ELF · zero-libc', icon: '⚡', kind: 'prompt', prompt: 'Inspect zero-libc awzeal-core runtime footprint and CUDA tensor engine' },
      { id: 'fairies_models_35b', label: 'AitherZeal-35B', hint: 'Local coding flagship :8126', icon: '◈', kind: 'prompt', prompt: 'Check AitherZeal-35B :8126 context capacity, quantization, and speed' },
      { id: 'fairies_models_284b', label: 'AitherApex-284B', hint: 'DGX Spark MoE lane :8131', icon: '✦', kind: 'prompt', prompt: 'Inspect AitherApex-284B :8131 mesh endpoint and routing rules' },
      { id: 'fairies_models_molora', label: 'MoLoRA Cartridges', hint: 'metaskills · ignis · decision', icon: '⬡', kind: 'prompt', prompt: 'List active awseal Ed25519-signed MoLoRA adapter cartridges' },
      { id: 'fairies_models_backends', label: 'Model Backends', hint: 'Local / Hybrid / BYOK', icon: '⚙', kind: 'prompt', prompt: 'Open AI Model Backends configuration' },
      { id: 'fairies_models_browser', label: 'Endpoint Inspector', hint: 'Open live telemetry UI', icon: '🌐', kind: 'app', appId: 'aitherbrowser' },
    ],
  },
  {
    id: 'mesh',
    index: 4,
    keyHint: '4',
    label: 'Mesh / PXE',
    sub: 'AitherMesh · a30.sh',
    icon: '⬡',
    accent: '#38BDF8',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'fairies_mesh_a30', label: 'a30.sh Bootstrap', hint: '1-command cluster join', icon: '✦', kind: 'prompt', prompt: 'Generate a30.sh cluster onboarding and Headscale node join status' },
      { id: 'fairies_mesh_pxe', label: 'awboot PXE Boot', hint: 'UEFI HTTP & ProxyDHCP', icon: '⬡', kind: 'prompt', prompt: 'Inspect awboot PXE UEFI HTTP Boot and bare-metal image catalog' },
      { id: 'fairies_mesh_wg', label: 'AitherMesh Peers', hint: 'WireGuard 100.64.0.x RTT', icon: '◈', kind: 'prompt', prompt: 'Check live AitherMesh WireGuard peer RTTs and subnet routing' },
      { id: 'fairies_mesh_server', label: 'Server Control', hint: '4 Sovereign Roles · awpatch', icon: '▣', kind: 'prompt', prompt: 'Open Server Manager Control Plane' },
      { id: 'fairies_mesh_caddy', label: 'Caddy TLS Ingress', hint: 'Split-horizon mTLS', icon: '🔒', kind: 'prompt', prompt: 'Inspect split-horizon Caddy TLS ingress routes across mesh zones' },
      { id: 'fairies_mesh_strata', label: 'Strata & MinIO', hint: 'Distributed cluster artifacts', icon: '▤', kind: 'app', appId: 'aitherone' },
    ],
  },
  {
    id: 'osint_earth',
    index: 5,
    keyHint: '5',
    label: 'OSINT / Earth',
    sub: '3D Planet Earth · Signals',
    icon: '◎',
    accent: '#F97316',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'fairies_earth_expand', label: 'Enlarge 3D Earth', hint: 'Interactive OSINT globe', icon: '◎', kind: 'prompt', prompt: 'Expand interactive 3D Planet Earth OSINT Explorer' },
      { id: 'fairies_earth_air', label: 'Global Aviation', hint: 'Live ADS-B tracks & corridors', icon: '✦', kind: 'prompt', prompt: 'Generate a live global aviation ADS-B and airspace intelligence tracker' },
      { id: 'fairies_earth_sea', label: 'Maritime Grid', hint: 'Shipping lanes & port feeds', icon: '◈', kind: 'prompt', prompt: 'Generate a global maritime shipping and AIS corridor telemetry board' },
      { id: 'fairies_earth_rf', label: 'Orbital & RF Sweep', hint: 'LEO passes & spectrum telemetry', icon: '⚡', kind: 'prompt', prompt: 'Show orbital satellite telemetry passes and RF spectrum monitor' },
      { id: 'fairies_earth_radar', label: 'Threat Radar', hint: 'Edge probes & awwall', icon: '🛡', kind: 'prompt', prompt: 'Audit edge threat intelligence blocks and awwall egress rules' },
      { id: 'fairies_earth_live', label: 'Signal Dashboard', hint: 'Live global OSINT feed', icon: '▤', kind: 'prompt', prompt: 'Synthesize a live global signal and hardware infrastructure briefing' },
    ],
  },
  {
    id: 'a30_a2a',
    index: 6,
    keyHint: '6',
    label: 'a30.sh A2A',
    sub: 'Workforce · Bridge',
    icon: '✦',
    accent: '#38BDF8',
    rolodexDecks: ['Ops'],
    rolodexApps: [],
    children: [
      { id: 'fairies_a30_open', label: 'Open a30.sh A2A', hint: 'Embedded FAIRIES A2A Engine', icon: '⚡', kind: 'prompt', prompt: 'Open embedded a30.sh A2A Engine & Workforce router' },
      { id: 'fairies_a30_agents', label: 'Workforce Cards', hint: 'a30.sh specialist directory', icon: '◈', kind: 'prompt', prompt: 'List active a30.sh FAIRIES A2A workforce specialists' },
    ],
  },
]

export const ACTIVITY_VERBS: readonly ActivityVerb[] = [
  {
    id: 'shop',
    index: 1,
    keyHint: '1',
    label: 'Shop',
    sub: 'Compare · Track',
    icon: '◈',
    accent: '#38BDF8',
    rolodexDecks: ['Custom', 'Ops'],
    rolodexApps: [
      { id: 'app_shop_browser', label: 'AitherBrowser', hint: 'Browse & compare', icon: '🌐', kind: 'app', appId: 'aitherbrowser' },
      { id: 'app_shop_one', label: 'AitherOne', hint: 'Wishlists & budgets', icon: '◫', kind: 'app', appId: 'aitherone' },
    ],
    children: [
      {
        id: 'shop_compare',
        label: 'Compare Deals',
        hint: 'Price + spec matrix',
        icon: '⇄',
        kind: 'branch',
        children: [
          { id: 'shop_compare_tech', label: 'Tech & Gear', hint: 'Best value right now', icon: '⚙', kind: 'prompt', prompt: 'Compare top-rated tech gear deals and specs for what I am researching' },
          { id: 'shop_compare_home', label: 'Home & Desk', hint: 'Ergonomics & setup', icon: '⌂', kind: 'prompt', prompt: 'Compare reliable desk and home hardware options with clear tradeoffs' },
          { id: 'shop_compare_local', label: 'Nearby Pickup', hint: 'In-stock today', icon: '◎', kind: 'prompt', prompt: 'Find local pickup options and prices near me' },
        ],
      },
      { id: 'shop_track', label: 'Track Orders', hint: 'Shipments & returns', icon: '▤', kind: 'prompt', prompt: 'Check my recent order tracking emails and delivery ETAs' },
      { id: 'shop_wishlist', label: 'Saved List', hint: 'Price-drop watch', icon: '★', kind: 'prompt', prompt: 'Review my saved wishlist and flag any price drops' },
      { id: 'shop_receipts', label: 'Receipts', hint: 'Warranty & totals', icon: '◫', kind: 'prompt', prompt: 'Pull my recent purchase receipts and summarize spend' },
    ],
  },
  {
    id: 'create',
    index: 2,
    keyHint: '2',
    label: 'Create',
    sub: 'Make · Edit',
    icon: '✦',
    accent: '#F472B6',
    rolodexDecks: ['Create'],
    rolodexApps: [
      { id: 'app_create_artcraft', label: 'ArtCraft', hint: 'Edit images directly', icon: '✎', kind: 'url', url: 'https://getartcraft.com/' },
      { id: 'app_create_iris', label: 'Iris Studio', hint: 'Media & video forge', icon: '◈', kind: 'app', appId: 'media' },
      { id: 'app_create_one', label: 'AitherOne', hint: 'Docs, slides & canvas', icon: '◫', kind: 'app', appId: 'aitherone' },
      { id: 'app_create_awsh', label: 'awsh Terminal', hint: 'Build with agents', icon: '>_', kind: 'app', appId: 'terminal' },
    ],
    children: [
      {
        id: 'create_image',
        label: 'Make Image',
        hint: 'Draft → ArtCraft',
        icon: '◩',
        kind: 'branch',
        children: [
          { id: 'create_img_concept', label: 'Concept Art', hint: 'Generate + refine', icon: '✦', kind: 'prompt', prompt: 'Generate a high-craft concept image, then let me open it in ArtCraft to edit' },
          { id: 'create_img_diagram', label: 'Diagram / UI', hint: 'Clean visual spec', icon: '▦', kind: 'prompt', prompt: 'Create a crisp architecture diagram or UI mockup' },
          { id: 'create_img_artcraft', label: 'Open ArtCraft', hint: 'Human pixel edits', icon: '✎', kind: 'url', url: 'https://getartcraft.com/' },
        ],
      },
      {
        id: 'create_code',
        label: 'Build Software',
        hint: 'Spec → local agent',
        icon: '>_',
        kind: 'branch',
        children: [
          { id: 'create_code_proto', label: 'Quick Prototype', hint: 'Single-file MVP', icon: '⚡', kind: 'prompt', prompt: 'Scaffold a clean runnable prototype from my description' },
          { id: 'create_code_awsh', label: 'Open awsh', hint: 'Full agent terminal', icon: '>_', kind: 'app', appId: 'terminal' },
        ],
      },
      { id: 'create_doc', label: 'Write Doc', hint: 'Brief, blog or deck', icon: '◫', kind: 'prompt', prompt: 'Draft a clear structured document in AitherOne' },
      { id: 'create_video', label: 'Make Video', hint: 'Iris + voiceover', icon: '▶', kind: 'prompt', prompt: 'Plan and produce a short narrated video in Iris Studio' },
      { id: 'create_audio', label: 'Make Audio', hint: 'Sound & score', icon: '♪', kind: 'prompt', prompt: 'Compose an ambient track or sound effect' },
    ],
  },
  {
    id: 'research',
    index: 3,
    keyHint: '3',
    label: 'Research',
    sub: 'Deep Dive · Cite',
    icon: '◎',
    accent: '#38BDF8',
    rolodexDecks: ['Ops', 'Create'],
    rolodexApps: [
      { id: 'app_res_deep', label: 'Deep Research', hint: 'Lyra cited dossiers', icon: '◎', kind: 'app', appId: 'deep-research' },
      { id: 'app_res_kb', label: 'Knowledge Base', hint: 'Local RAG & brain', icon: '▤', kind: 'app', appId: 'brain' },
      { id: 'app_res_browser', label: 'AitherBrowser', hint: 'Live web inspect', icon: '🌐', kind: 'app', appId: 'aitherbrowser' },
    ],
    children: [
      {
        id: 'res_deep',
        label: 'Cited Brief',
        hint: 'Multi-source dossier',
        icon: '◎',
        kind: 'branch',
        children: [
          { id: 'res_deep_tech', label: 'Tech & Papers', hint: 'arXiv + benchmarks', icon: '◫', kind: 'prompt', prompt: 'Run a cited technical deep dive with primary sources and arXiv links' },
          { id: 'res_deep_market', label: 'Market Radar', hint: 'Competitor matrix', icon: '▤', kind: 'prompt', prompt: 'Build an evidence-backed competitor and product comparison brief' },
          { id: 'res_deep_verify', label: 'Fact-Check', hint: 'Adversarial matrix', icon: '✓', kind: 'prompt', prompt: 'Verify this claim against primary sources with confidence scores' },
        ],
      },
      { id: 'res_memory', label: 'Search My Brain', hint: 'Local RAG recall', icon: '✦', kind: 'prompt', prompt: 'Search my local notes, past sessions, and memory for what I already decided' },
      { id: 'res_eli5', label: 'Explain ELI5', hint: 'Plain-English guide', icon: '◈', kind: 'prompt', prompt: 'Explain this topic simply first, then let me drill into technical depth' },
    ],
  },
  {
    id: 'news',
    index: 4,
    keyHint: '4',
    label: 'News',
    sub: 'World · Wire',
    icon: '◉',
    accent: '#FB7185',
    rolodexDecks: ['Ops'],
    rolodexApps: [
      { id: 'app_news_sb', label: 'ShadowBroker', hint: 'Live OSINT pulse', icon: '◉', kind: 'app', appId: 'shadowbroker' },
      { id: 'app_news_brief', label: 'Today Brief', hint: 'Executive digest', icon: '◫', kind: 'app', appId: 'briefing' },
      { id: 'app_news_agents', label: 'Hera Wire', hint: 'Newsroom agent', icon: '✦', kind: 'app', appId: 'hera' },
    ],
    children: [
      { id: 'news_brief', label: "Today's Brief", hint: '5-bullet signal', icon: '◫', kind: 'prompt', prompt: 'Give me a crisp 5-bullet world and tech briefing with zero fluff' },
      { id: 'news_ai', label: 'AI & Hardware', hint: 'Models & silicon', icon: '⚡', kind: 'prompt', prompt: 'What actually shipped in AI, local models, and hardware in the last 24 hours?' },
      { id: 'news_world', label: 'World Pulse', hint: 'ShadowBroker live', icon: '◉', kind: 'app', appId: 'shadowbroker' },
      { id: 'news_markets', label: 'Markets Wire', hint: 'Macro & movers', icon: '▤', kind: 'prompt', prompt: 'Summarize today’s major market moves and macro headlines' },
    ],
  },
  {
    id: 'watch',
    index: 5,
    keyHint: '5',
    label: 'Watch',
    sub: 'Streams · Video',
    icon: '▶',
    accent: '#38BDF8',
    rolodexDecks: ['Play', 'Create'],
    rolodexApps: [
      { id: 'app_watch_browser', label: 'AitherBrowser', hint: 'Full web player', icon: '🌐', kind: 'app', appId: 'aitherbrowser' },
      { id: 'app_watch_media', label: 'Media Deck', hint: 'Local & fleet video', icon: '▶', kind: 'app', appId: 'media' },
    ],
    children: [
      {
        id: 'watch_live',
        label: 'Live Streams',
        hint: 'Space · Tech · Twitch',
        icon: '◉',
        kind: 'branch',
        children: [
          { id: 'watch_nasa', label: 'NASA Launch Live', hint: 'Spaceflight stream', icon: '✦', kind: 'prompt', prompt: 'Find and open any live NASA or rocket launch stream right now' },
          { id: 'watch_twitch', label: 'Twitch Live', hint: 'Followed channels', icon: '▶', kind: 'prompt', prompt: 'Show live Twitch streams matching my interests' },
          { id: 'watch_news_live', label: 'Live News TV', hint: 'Multi-network', icon: '◉', kind: 'prompt', prompt: 'Pull up live news broadcasts I can switch between' },
        ],
      },
      {
        id: 'watch_creators',
        label: 'Creator Feeds',
        hint: 'Latest from subs',
        icon: '★',
        kind: 'branch',
        children: [
          { id: 'watch_yt_today', label: "Today's Uploads", hint: 'Personalized feed', icon: '▶', kind: 'prompt', prompt: 'Check today’s latest YouTube uploads from creators I follow' },
          { id: 'watch_tech_talks', label: 'Tech & Demos', hint: 'Deep builds', icon: '⚙', kind: 'prompt', prompt: 'Find the best new engineering demos and hardware teardowns this week' },
        ],
      },
      { id: 'watch_top10', label: 'Trending Top 10', hint: 'Movies & shows', icon: '▤', kind: 'prompt', prompt: 'Show what is trending in movies and shows tonight based on my taste' },
      { id: 'watch_scifi', label: 'Sci-Fi & Anime', hint: 'Continue watching', icon: '◈', kind: 'prompt', prompt: 'Pick up my sci-fi or anime watchlist right where I left off' },
    ],
  },
  {
    id: 'listen',
    index: 6,
    keyHint: '6',
    label: 'Listen',
    sub: 'Audio · Voice',
    icon: '♪',
    accent: '#B88EE5',
    rolodexDecks: ['Play', 'Create'],
    rolodexApps: [
      { id: 'app_listen_comms', label: 'Voice & Comms', hint: 'Talk with Aither', icon: '◉', kind: 'app', appId: 'comms' },
      { id: 'app_listen_media', label: 'Media & Audio', hint: 'Sound & mixes', icon: '♫', kind: 'app', appId: 'media' },
    ],
    children: [
      { id: 'listen_focus', label: 'Focus Mix', hint: 'Deep-work sound', icon: '♪', kind: 'prompt', prompt: 'Start a low-distraction focus soundscape for deep work' },
      { id: 'listen_brief', label: 'Audio Briefing', hint: 'Speak today’s brief', icon: '◉', kind: 'prompt', prompt: 'Read today’s executive briefing aloud' },
      { id: 'listen_podcasts', label: 'Podcasts', hint: 'New episodes', icon: '▤', kind: 'prompt', prompt: 'Find new podcast episodes on AI, engineering, and systems' },
      { id: 'listen_queue', label: 'Read Queue', hint: 'Turn articles to voice', icon: '◎', kind: 'prompt', prompt: 'Queue my saved articles for spoken playback' },
    ],
  },
  {
    id: 'read',
    index: 7,
    keyHint: '7',
    label: 'Read',
    sub: 'Docs · Mail · KB',
    icon: '◫',
    accent: '#4ADE80',
    rolodexDecks: ['Create', 'Ops'],
    rolodexApps: [
      { id: 'app_read_one', label: 'AitherOne', hint: 'Docs & knowledge', icon: '◫', kind: 'app', appId: 'aitherone' },
      { id: 'app_read_docs', label: 'Docs', hint: 'Manuals & specs', icon: '▤', kind: 'app', appId: 'docs' },
      { id: 'app_read_notes', label: 'Notes', hint: 'Scratchpad', icon: '✎', kind: 'app', appId: 'notes' },
    ],
    children: [
      { id: 'read_inbox', label: 'Triage Inbox', hint: 'Urgent mail first', icon: '✉', kind: 'prompt', prompt: 'Summarize my unread AitherMail inbox and highlight anything needing a reply' },
      { id: 'read_saved', label: 'Saved Queue', hint: 'Articles & papers', icon: '★', kind: 'prompt', prompt: 'Show my saved reading list and summarize the top item' },
      { id: 'read_notes', label: 'Recent Notes', hint: 'Scratchpad & docs', icon: '◫', kind: 'app', appId: 'notes' },
      { id: 'read_docs', label: 'Platform Docs', hint: 'Guides & specs', icon: '◈', kind: 'app', appId: 'docs' },
    ],
  },
  {
    id: 'fix',
    index: 8,
    keyHint: '8',
    label: 'Fix',
    sub: 'Debug · Repair',
    icon: '⚙',
    accent: '#F59E0B',
    rolodexDecks: ['Ops', 'Create'],
    rolodexApps: [
      { id: 'app_fix_awsh', label: 'awsh Terminal', hint: 'Agent debugger', icon: '>_', kind: 'app', appId: 'terminal' },
      { id: 'app_fix_services', label: 'Services', hint: 'Health & diagnostics', icon: '✓', kind: 'app', appId: 'services' },
      { id: 'app_fix_artcraft', label: 'ArtCraft', hint: 'Fix a picture', icon: '✎', kind: 'url', url: 'https://getartcraft.com/' },
      { id: 'app_fix_control', label: 'Control Center', hint: 'Fleet · GPU · Mesh', icon: '⚙', kind: 'app', appId: 'control' },
    ],
    children: [
      {
        id: 'fix_system',
        label: 'Fix This Box',
        hint: 'Audio · Net · GPU',
        icon: '⚙',
        kind: 'branch',
        children: [
          { id: 'fix_sys_services', label: 'Service Health', hint: 'Check all daemons', icon: '✓', kind: 'app', appId: 'services' },
          { id: 'fix_sys_net', label: 'Mesh & Network', hint: 'Nodes & latency', icon: '◉', kind: 'app', appId: 'netmon' },
          { id: 'fix_sys_gpu', label: 'GPU & Models', hint: 'VRAM & local router', icon: '⚡', kind: 'prompt', prompt: 'Check local GPU memory, active models, and fix any stalled inference service' },
        ],
      },
      { id: 'fix_code', label: 'Debug Code', hint: 'Failing tests & diffs', icon: '>_', kind: 'prompt', prompt: 'Inspect the failing test or error in my active repo and propose a verified fix' },
      { id: 'fix_picture', label: 'Fix a Picture', hint: 'Open in ArtCraft', icon: '✎', kind: 'url', url: 'https://getartcraft.com/' },
      { id: 'fix_tasks', label: 'Triage Backlog', hint: 'Open tasks & cards', icon: '▤', kind: 'app', appId: 'decisions' },
    ],
  },
  {
    id: 'locate',
    index: 9,
    keyHint: '9',
    label: 'Locate',
    sub: 'Files · Devices',
    icon: '⌖',
    accent: '#60A5FA',
    rolodexDecks: ['Ops'],
    rolodexApps: [
      { id: 'app_loc_files', label: 'Files', hint: 'On-device & Strata', icon: '▤', kind: 'app', appId: 'my-files' },
      { id: 'app_loc_clip', label: 'Clipboard', hint: 'Synced history', icon: '◫', kind: 'app', appId: 'clipboard' },
      { id: 'app_loc_mesh', label: 'NetMon', hint: 'Fleet & laptops', icon: '◉', kind: 'app', appId: 'netmon' },
    ],
    children: [
      { id: 'loc_files', label: 'Find a File', hint: 'Local + Strata', icon: '▤', kind: 'app', appId: 'my-files' },
      { id: 'loc_clip', label: 'Clipboard History', hint: 'Recent copies', icon: '◫', kind: 'app', appId: 'clipboard' },
      { id: 'loc_mesh', label: 'Fleet Nodes', hint: 'Spark · 5090 · Laptops', icon: '◉', kind: 'prompt', prompt: 'Show live status and latency for all my AitherMesh devices' },
      { id: 'loc_place', label: 'Places & Maps', hint: 'Nearby & routes', icon: '⌖', kind: 'prompt', prompt: 'Help me locate a place, address, or route' },
    ],
  },
  {
    id: 'social',
    index: 10,
    keyHint: '0',
    label: 'Social',
    sub: 'Chat · Crew',
    icon: '◌',
    accent: '#8B5CF6',
    rolodexDecks: ['Ops', 'Play'],
    rolodexApps: [
      { id: 'app_soc_dm', label: 'Direct Messages', hint: 'AitherChat DMs', icon: '✦', kind: 'app', appId: 'dm' },
      { id: 'app_soc_relay', label: 'Relay Commons', hint: 'Live channels', icon: '◉', kind: 'app', appId: 'relay' },
      { id: 'app_soc_comms', label: 'Comms Hub', hint: 'Unified threads', icon: '◌', kind: 'app', appId: 'comms' },
    ],
    children: [
      { id: 'soc_dms', label: 'Unread Messages', hint: 'Catch up fast', icon: '◌', kind: 'prompt', prompt: 'Summarize my unread messages across AitherChat and Relay' },
      { id: 'soc_draft', label: 'Draft a Post', hint: 'Clean plain text', icon: '✎', kind: 'prompt', prompt: 'Help me draft a sharp social post or reply with zero fluff' },
      { id: 'soc_decisions', label: 'Decision Cards', hint: 'Pending approvals', icon: '✓', kind: 'app', appId: 'decisions' },
      { id: 'soc_crew', label: 'Ping Agent Crew', hint: 'Atlas · Demi · Lyra', icon: '✦', kind: 'app', appId: 'agent-life' },
    ],
  },
  {
    id: 'finance',
    index: 11,
    keyHint: '-',
    label: 'Finance',
    sub: 'Budget · Tax',
    icon: '◇',
    accent: '#FACC15',
    rolodexDecks: ['Ops'],
    rolodexApps: [
      { id: 'app_fin_tax', label: 'Tax Desk', hint: '1040 & deductions', icon: '◫', kind: 'app', appId: 'taxdesk' },
      { id: 'app_fin_one', label: 'AitherOne', hint: 'Budgets & sheets', icon: '▦', kind: 'app', appId: 'aitherone' },
      { id: 'app_fin_calc', label: 'Calculator', hint: 'Quick math', icon: '◈', kind: 'app', appId: 'calculator' },
    ],
    children: [
      { id: 'fin_spend', label: 'Spend Snapshot', hint: 'This month’s burn', icon: '◇', kind: 'prompt', prompt: 'Summarize my recent spending, subscriptions, and any anomalies' },
      { id: 'fin_bills', label: 'Upcoming Bills', hint: 'Due this week', icon: '▤', kind: 'prompt', prompt: 'List upcoming bills, renewals, and invoices due soon' },
      { id: 'fin_tax', label: 'Tax Prep', hint: 'Deductions & docs', icon: '◫', kind: 'app', appId: 'taxdesk' },
      { id: 'fin_compute', label: 'Compute Spend', hint: '$0 local vs cloud', icon: '⚡', kind: 'prompt', prompt: 'Show my local vs cloud AI spend and verify sovereign $0 routing is active' },
    ],
  },
]

// Precomputed O(1) verb lookup indices + bounded orbit coordinate cache
export const ACTIVITY_VERB_BY_ID: ReadonlyMap<string, ActivityVerb> = new Map(
  ACTIVITY_VERBS.map((v) => [v.id, v]),
)
export const UPRIZE_BUSINESS_VERB_BY_ID: ReadonlyMap<string, ActivityVerb> = new Map(
  UPRIZE_BUSINESS_VERBS.map((v) => [v.id, v]),
)
export const FAIRIES_CLUSTER_VERB_BY_ID: ReadonlyMap<string, ActivityVerb> = new Map(
  FAIRIES_CLUSTER_VERBS.map((v) => [v.id, v]),
)

export function findActivityVerbById(
  id: string,
  verbs?: readonly ActivityVerb[],
): ActivityVerb | undefined {
  if (!verbs || verbs === ACTIVITY_VERBS) return ACTIVITY_VERB_BY_ID.get(id)
  if (verbs === UPRIZE_BUSINESS_VERBS) return UPRIZE_BUSINESS_VERB_BY_ID.get(id)
  if (verbs === FAIRIES_CLUSTER_VERBS) return FAIRIES_CLUSTER_VERB_BY_ID.get(id)
  return verbs.find((v) => v.id === id)
}

const orbitCoordsCache = createLruMemoizer<string, { x: number; y: number }[]>(64)

export function walkActivityPath(
  verb: ActivityVerb,
  path: readonly string[],
  tasks: readonly ActivityTask[] = [],
  liveExtras: readonly ActivityNode[] = [],
): {
  breadcrumb: { id: string; label: string }[]
  ringNodes: ActivityNode[]
  depth: number
} {
  const breadcrumb: { id: string; label: string }[] = [{ id: verb.id, label: verb.label }]
  const verbTasks: ActivityNode[] = []
  for (let i = 0; i < tasks.length && verbTasks.length < 4; i++) {
    const t = tasks[i]
    if (!t.done && t.verb === verb.id) {
      verbTasks.push({
        id: t.id,
        label: t.title,
        hint: t.due ? `Task · ${t.due}` : 'Pinned task',
        icon: '✓',
        kind: 'task' as const,
        source: 'task' as const,
        prompt: `Help me complete my task: ${t.title}`,
        accent: '#38BDF8',
      })
    }
  }

  let currentPool: ActivityNode[] =
    verbTasks.length === 0 && liveExtras.length === 0
      ? verb.children
      : [...verbTasks, ...liveExtras, ...verb.children]
  for (let i = 0; i < path.length; i++) {
    const seg = path[i]
    const next = currentPool.find((n) => n.id === seg)
    if (!next || !next.children || next.children.length === 0) break
    breadcrumb.push({ id: next.id, label: next.label })
    currentPool = next.children
  }
  return {
    breadcrumb,
    ringNodes: currentPool,
    depth: breadcrumb.length - 1,
  }
}

export function buildActivityDeckSlots(params: {
  verb: ActivityVerb
  ringNodes: readonly ActivityNode[]
  tasks: readonly ActivityTask[]
  extraApps?: readonly ActivityNode[]
  deckMode: ActivityDeckMode
  depth: number
}): ActivityDeckSlot[] {
  const { verb, ringNodes, tasks, extraApps = [], deckMode, depth } = params
  const slots: ActivityDeckSlot[] = []

  if (deckMode === 'suggestions') {
    for (const node of ringNodes.slice(0, 8)) {
      const isBranch = Boolean(node.children && node.children.length > 0)
      slots.push({
        key: `F${slots.length + 1}`,
        action: isBranch ? 'dive' : node.kind === 'app' || node.kind === 'url' ? 'app' : 'exec',
        nodeId: node.id,
        icon: node.icon,
        label: node.label,
        desc: `${node.label} — ${node.hint}`,
        accent: node.accent || verb.accent,
        active: isBranch,
        node,
      })
    }
  } else if (deckMode === 'tasks') {
    // Single-pass O(N) partition: verb-matched tasks first, then remaining active tasks (capped at 7)
    const primary: ActivityTask[] = []
    const secondary: ActivityTask[] = []
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i]
      if (t.done) continue
      if (t.verb === verb.id) {
        if (primary.length < 7) primary.push(t)
      } else if (secondary.length < 7) {
        secondary.push(t)
      }
    }
    const sorted = primary.length >= 7 ? primary : [...primary, ...secondary.slice(0, 7 - primary.length)]
    for (const t of sorted) {
      const tNode: ActivityNode = {
        id: t.id,
        label: t.title,
        hint: `[${t.verb.toUpperCase()}] Task`,
        icon: '✓',
        kind: 'task',
        prompt: `Help me complete my task: ${t.title}`,
        accent: '#38BDF8',
      }
      slots.push({
        key: `F${slots.length + 1}`,
        action: 'exec',
        nodeId: t.id,
        icon: '✓',
        label: t.title,
        desc: `[${t.verb.toUpperCase()}] ${t.title}`,
        accent: t.verb === verb.id ? '#38BDF8' : '#94A3B8',
        active: t.verb === verb.id,
        node: tNode,
      })
    }
    slots.push({
      key: `F${slots.length + 1}`,
      action: 'add_task',
      nodeId: '_add_task',
      icon: '+',
      label: 'Add Task',
      desc: `Capture a quick task under ${verb.label}`,
      accent: '#38BDF8',
      active: false,
    })
  } else {
    const seen = new Set<string>()
    const mergedApps = [...verb.rolodexApps, ...extraApps].filter((a) => {
      if (seen.has(a.id)) return false
      seen.add(a.id)
      return true
    })
    for (const app of mergedApps.slice(0, 8)) {
      slots.push({
        key: `F${slots.length + 1}`,
        action: 'app',
        nodeId: app.id,
        icon: app.icon,
        label: app.label,
        desc: `Open real app: ${app.label} — ${app.hint}`,
        accent: '#FACC15',
        active: true,
        node: app,
      })
    }
  }

  while (slots.length < 8) {
    slots.push({
      key: `F${slots.length + 1}`,
      action: 'noop',
      nodeId: `_empty_${slots.length}`,
      icon: '·',
      label: '—',
      desc: 'Empty slot',
      accent: '#475569',
      active: false,
    })
  }

  if (depth > 0) {
    slots.push({
      key: 'F9',
      action: 'pop',
      nodeId: '_pop',
      icon: '↩',
      label: 'Back Ring',
      desc: 'Pop back one ring (Backspace)',
      accent: '#FBBF24',
      active: false,
    })
  } else {
    const nextIdx = (ACTIVITY_DECK_MODES.indexOf(deckMode) + 1) % ACTIVITY_DECK_MODES.length
    const nextMode = ACTIVITY_DECK_MODES[nextIdx]
    slots.push({
      key: 'F9',
      action: 'flip_deck',
      nodeId: '_flip',
      icon: '⇅',
      label: `→ ${ACTIVITY_DECK_LABELS[nextMode]}`,
      desc: `Flip vertical deck to ${ACTIVITY_DECK_LABELS[nextMode]}`,
      accent: '#94A3B8',
      active: false,
    })
  }

  slots.push({
    key: 'F10',
    action: 'voice',
    nodeId: '_voice',
    icon: '◉',
    label: 'Ask Voice',
    desc: `Speak to Aither in ${verb.label} context (V)`,
    accent: '#38BDF8',
    active: true,
  })

  return slots.slice(0, 10)
}

export const FAIRIES_ORBIT_GEOMETRY = {
  cx: 56,
  rx: 27.5,
  ry: 33,
  platformRingLimit: 7,
  leftRailSafePx: 184,
  cardMaxWidthPx: 164,
  centerCapsuleMaxPx: 450,
  centerCapsuleVw: 0.36,
} as const

export function computeOrbitCoords(
  count: number,
  cx: number,
  rx: number,
  ry: number,
): { x: number; y: number }[] {
  if (count <= 0) return []
  const key = `${count}|${cx}|${rx}|${ry}`
  return orbitCoordsCache.getOrCompute(key, () => {
    const out: { x: number; y: number }[] = new Array(count)
    const step = (Math.PI * 2) / count
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + i * step
      out[i] = { x: cx + rx * Math.cos(angle), y: 50 + ry * Math.sin(angle) }
    }
    return out
  })
}
