'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   HYDRA DESK · 10-HEADED PURE BUSINESS RAIL (UprizeOS Default Business Mode)

   Distraction-free pure-business operating surface activated by default on
   UprizeOS (`shellMode === 'hydra'`, `?mode=hydra`, `?scene=hydra-desk`,
   Waybar `Hydra Desk` toggle pill, or Voice `"hydra desk"` / `"work mode"`).

   Organizes all 10 Occupy Hydra Heads + Autopilot + Work Basics around
   Tom's 5 Business Jobs, with 1-click Open and 1-click `✨` Summon Agent UI
   on every head and zero personal/consumer/spatial clutter.
   ═══════════════════════════════════════════════════════════════════════════ */

import React from 'react'
import { Briefcase, Sparkles, ArrowLeftRight, ShieldCheck, Activity } from 'lucide-react'
import type { BasicWindowId } from './uprize-basic-windows'
import type { OccupySaasTab } from './occupysaas-suite-window'
import type { A2aStudioTab } from './a2a-mcp-studio-window'

export interface HydraDeskRailApp {
  id: string
  label: string
  sub: string
  icon: string
  accent: string
  /** Target action to open the primary workspace surface */
  target:
    | { kind: 'a2a_studio'; tab: A2aStudioTab }
    | { kind: 'basic'; windowId: BasicWindowId }
    | { kind: 'occupysaas'; tab: OccupySaasTab }
    | { kind: 'brain' }
  /** Optional A2A agent id for 1-click `✨` Summon Agent UI */
  agentId?: string
  summonPrompt?: string
  isHydraHead?: boolean
  showBriefBadge?: boolean
}

export interface HydraDeskBusinessGroup {
  id: 'autopilot' | 'revenue' | 'build' | 'people' | 'basics'
  title: string
  items: readonly HydraDeskRailApp[]
}

export const HYDRA_DESK_BUSINESS_GROUPS: readonly HydraDeskBusinessGroup[] = [
  {
    id: 'autopilot',
    title: 'Autopilot & AI',
    items: [
      {
        id: 'morning_brief',
        label: 'Morning Brief',
        sub: '60s T0/T1/T2 Control',
        icon: '☀',
        accent: '#F59E0B',
        target: { kind: 'a2a_studio', tab: 'hydra' },
        agentId: 'hydra-ops-agent',
        summonPrompt: 'Summon the 60-Second Hydra Morning Brief cockpit with T1 batch approvals and T2 Decision Cards',
        showBriefBadge: true,
      },
      {
        id: 'a2a_mcp_studio',
        label: 'A2A · MCP Studio',
        sub: '16 Agents · 38 Tools',
        icon: '✦',
        accent: '#22D3EE',
        target: { kind: 'a2a_studio', tab: 'a2a' },
        agentId: 'hydra',
        summonPrompt: 'Open a live 10-Headed Occupy Hydra A2A handoff & MCP-to-UI command deck',
      },
      {
        id: 'server_manager',
        label: 'Server Manager',
        sub: 'Roles, GPO & awpatch',
        icon: '▣',
        accent: '#10B981',
        target: { kind: 'basic', windowId: 'server_manager' },
        agentId: 'atlas',
        summonPrompt: 'Open a sovereign UprizeOS Server Manager capacity, roles & awpatch fleet console',
      },
    ],
  },
  {
    id: 'revenue',
    title: 'Revenue & Customers',
    items: [
      {
        id: 'salescompel',
        label: 'SalesCompel',
        sub: 'CRM & Pipeline',
        icon: '💼',
        accent: '#38BDF8',
        target: { kind: 'basic', windowId: 'salescompel' },
        agentId: 'salescompel-agent',
        summonPrompt: 'Open a SalesCompel revenue pipeline, deal triage & SignXLine handoff workspace',
        isHydraHead: true,
      },
      {
        id: 'signxline',
        label: 'SignXLine',
        sub: 'eSignature & Vault',
        icon: '✍',
        accent: '#F59E0B',
        target: { kind: 'occupysaas', tab: 'signxline' },
        agentId: 'signxline-agent',
        summonPrompt: 'Open a SignXLine contract envelope dispatch & audit status board',
        isHydraHead: true,
      },
      {
        id: 'greetwell',
        label: 'Greetwell',
        sub: 'Support & $0 AI',
        icon: '💬',
        accent: '#14B8A6',
        target: { kind: 'occupysaas', tab: 'greetwell' },
        agentId: 'greetwell-agent',
        summonPrompt: 'Open a Greetwell customer inbox & $0.00/resolution local AI deflection desk',
        isHydraHead: true,
      },
    ],
  },
  {
    id: 'build',
    title: 'Build & Operate',
    items: [
      {
        id: 'gidora',
        label: 'Gidora',
        sub: 'Issues & Sprints',
        icon: '⬡',
        accent: '#6366F1',
        target: { kind: 'occupysaas', tab: 'gidora' },
        agentId: 'gidora-agent',
        summonPrompt: 'Open a Gidora sprint board, issue queue & kickoff tracker',
        isHydraHead: true,
      },
      {
        id: 'sophidora',
        label: 'Sophidora',
        sub: 'Wiki & Knowledge',
        icon: '▤',
        accent: '#A78BFA',
        target: { kind: 'occupysaas', tab: 'sophidora' },
        agentId: 'sophidora-agent',
        summonPrompt: 'Open a Sophidora runbook, SOP & incident KB composer workspace',
        isHydraHead: true,
      },
      {
        id: 'servidora',
        label: 'Servidora',
        sub: 'ITSM & CMDB',
        icon: '⚙',
        accent: '#34D399',
        target: { kind: 'occupysaas', tab: 'servidora' },
        agentId: 'servidora-agent',
        summonPrompt: 'Open a Servidora P1/P2 incident triage, SLA & CMDB console',
        isHydraHead: true,
      },
      {
        id: 'datawell',
        label: 'DataWell',
        sub: 'SLO & Chronicle',
        icon: '◈',
        accent: '#8B5CF6',
        target: { kind: 'occupysaas', tab: 'datawell' },
        agentId: 'datawell-agent',
        summonPrompt: 'Open a DataWell 10-head SLO monitor & Chronicle .anb replay receipt deck',
        isHydraHead: true,
      },
    ],
  },
  {
    id: 'people',
    title: 'People & Comms',
    items: [
      {
        id: 'serenehr',
        label: 'SereneHR',
        sub: 'HR, PTO & ADA Vault',
        icon: '♥',
        accent: '#EC4899',
        target: { kind: 'occupysaas', tab: 'serenehr' },
        agentId: 'serenehr-agent',
        summonPrompt: 'Open a SereneHR onboarding, PTO approval & ADA vault isolation console',
        isHydraHead: true,
      },
      {
        id: 'whisperwell',
        label: 'Whisperwell',
        sub: 'Team & Agent Chat',
        icon: '◈',
        accent: '#22D3EE',
        target: { kind: 'occupysaas', tab: 'whisperwell' },
        agentId: 'whisperwell-agent',
        summonPrompt: 'Open a Whisperwell Zulip-compatible team & agent stream room',
        isHydraHead: true,
      },
      {
        id: 'zeroauthy',
        label: 'ZeroAuthy',
        sub: 'SSO, OIDC & MFA',
        icon: '🛡',
        accent: '#10B981',
        target: { kind: 'basic', windowId: 'zeroauthy' },
        agentId: 'zeroauthy-agent',
        summonPrompt: 'Open a ZeroAuthy OIDC/SAML tenant provisioning & MFA audit workspace',
        isHydraHead: true,
      },
    ],
  },
  {
    id: 'basics',
    title: 'Work Basics',
    items: [
      {
        id: 'company_brain',
        label: 'Company Brain',
        sub: 'Org Knowledge Memory',
        icon: '🔒',
        accent: '#10B981',
        target: { kind: 'brain' },
      },
      {
        id: 'files',
        label: 'Files',
        sub: 'Workspace Files',
        icon: '📁',
        accent: '#38BDF8',
        target: { kind: 'basic', windowId: 'files' },
      },
      {
        id: 'terminal',
        label: 'Terminal',
        sub: 'Sovereign Shell',
        icon: '>_',
        accent: '#34D399',
        target: { kind: 'basic', windowId: 'terminal' },
      },
      {
        id: 'browser',
        label: 'Browser',
        sub: 'Web Workspace',
        icon: '🌐',
        accent: '#60A5FA',
        target: { kind: 'basic', windowId: 'browser' },
      },
    ],
  },
]

export interface HydraDeskFkeySlotSpec {
  key: string
  id: string
  icon: string
  label: string
  hint: string
  accent: string
  highlight?: boolean
}

export const HYDRA_DESK_FKEY_SLOTS: readonly HydraDeskFkeySlotSpec[] = [
  { key: 'F1', id: 'hd_brief', icon: '☀', label: 'Morning Brief', hint: '60s Hydra Ops T0/T1/T2', accent: '#F59E0B', highlight: true },
  { key: 'F2', id: 'hd_a2a', icon: '✦', label: 'A2A/MCP', hint: '16 Agents & 38 MCP Tools', accent: '#22D3EE' },
  { key: 'F3', id: 'hd_hydra', icon: '✨', label: 'Summon Hydra', hint: 'Spawn @hydra Dynamic UI', accent: '#10B981' },
  { key: 'F4', id: 'hd_crm', icon: '💼', label: 'SalesCompel', hint: 'Sovereign CRM & Pipeline', accent: '#38BDF8' },
  { key: 'F5', id: 'hd_sign', icon: '✍', label: 'SignXLine', hint: 'eSignature Envelopes', accent: '#F59E0B' },
  { key: 'F6', id: 'hd_gidora', icon: '⬡', label: 'Gidora', hint: 'Issues & Sprint Board', accent: '#6366F1' },
  { key: 'F7', id: 'hd_greet', icon: '💬', label: 'Greetwell', hint: 'Support & $0 Local AI', accent: '#14B8A6' },
  { key: 'F8', id: 'hd_chat', icon: '◈', label: 'Whisperwell', hint: 'Team & Agent Streams', accent: '#22D3EE' },
  { key: 'F9', id: 'hd_server', icon: '▣', label: 'Server Mgr', hint: 'Roles, GPO & awpatch', accent: '#10B981' },
  { key: 'F10', id: 'hd_voice', icon: '◉', label: 'Voice Ops', hint: 'Hands-Free Business Ops', accent: '#34D399' },
]

export interface HydraDeskRailProps {
  org?: string
  themeLabel?: string
  t1PendingCount: number
  t2PendingCount: number
  activeWindowId?: string | null
  onOpenBasicWindow: (id: BasicWindowId) => void
  onOpenA2aStudio: (tab: A2aStudioTab) => void
  onOpenOccupyHead: (tab: OccupySaasTab) => void
  onOpenBrain: () => void
  onSummonAgentUi: (agentId: string, prompt: string) => void
  onSwitchToSpatial: () => void
}

export function HydraDeskRail({
  org = 'acme',
  themeLabel = 'Obsidian',
  t1PendingCount,
  t2PendingCount,
  activeWindowId,
  onOpenBasicWindow,
  onOpenA2aStudio,
  onOpenOccupyHead,
  onOpenBrain,
  onSummonAgentUi,
  onSwitchToSpatial,
}: HydraDeskRailProps) {
  const handleOpen = (item: HydraDeskRailApp) => {
    if (item.target.kind === 'a2a_studio') {
      onOpenA2aStudio(item.target.tab)
    } else if (item.target.kind === 'occupysaas') {
      onOpenOccupyHead(item.target.tab)
    } else if (item.target.kind === 'brain') {
      onOpenBrain()
    } else {
      onOpenBasicWindow(item.target.windowId)
    }
  }

  return (
    <aside
      data-hydra-desk-rail="true"
      aria-label="UprizeOS Hydra Desk 10-Headed Business Rail"
      className="pointer-events-auto flex h-full w-[252px] shrink-0 flex-col border-r border-white/[0.08] bg-[#06090F]/96 text-slate-200 shadow-[8px_0_32px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
    >
      {/* Header */}
      <div className="border-b border-white/[0.08] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <Briefcase className="h-3.5 w-3.5" />
            </span>
            <div>
              <div className="font-mono text-[11px] font-bold tracking-wide text-white">
                Hydra Desk
              </div>
              <div className="font-mono text-[9px] text-emerald-300/85">
                UprizeOS · 10-Headed Business
              </div>
            </div>
          </div>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] text-slate-300">
            org:{org}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-1.5">
          <span className="flex items-center gap-1 font-mono text-[9px] text-slate-400">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            <span>Pure Business · {themeLabel}</span>
          </span>
          <button
            type="button"
            onClick={onSwitchToSpatial}
            title="Switch to AitherOS — Spatial UI + Living 1M Particles (Personal + Work Hybrid)"
            className="flex items-center gap-1 rounded-md border border-sky-400/25 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[9px] text-sky-200 transition hover:border-sky-400/55 hover:bg-sky-500/20 hover:text-white"
          >
            <ArrowLeftRight className="h-2.5 w-2.5" />
            <span>AitherOS</span>
          </button>
        </div>
      </div>

      {/* Business Job Groups */}
      <nav className="flex-1 space-y-3 overflow-y-auto px-2.5 py-2.5">
        {HYDRA_DESK_BUSINESS_GROUPS.map((group) => (
          <div key={group.id} data-hydra-desk-group={group.id}>
            <div className="mb-1 flex items-center justify-between px-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              <span>{group.title}</span>
              <span className="text-[8.5px] text-slate-600">{group.items.length}</span>
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive =
                  (item.target.kind === 'basic' && activeWindowId === item.target.windowId) ||
                  (item.target.kind === 'a2a_studio' && activeWindowId === 'a2a_studio')
                return (
                  <div
                    key={item.id}
                    data-hydra-desk-app={item.id}
                    className={`group flex items-center gap-1 rounded-lg border px-1.5 py-1 transition ${
                      isActive
                        ? 'border-emerald-400/35 bg-emerald-500/12'
                        : 'border-transparent hover:border-white/[0.08] hover:bg-white/[0.04]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpen(item)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      title={`Open ${item.label} — ${item.sub}`}
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-black/40 text-xs"
                        style={{ color: item.accent }}
                      >
                        {item.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[11.5px] font-medium text-slate-100 group-hover:text-white">
                            {item.label}
                          </span>
                          {item.showBriefBadge && (
                            <span
                              data-hydra-desk-brief-badge="true"
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-amber-200"
                            >
                              <span>{t1PendingCount} T1</span>
                              {t2PendingCount > 0 && (
                                <span className="text-rose-300">· {t2PendingCount} T2</span>
                              )}
                            </span>
                          )}
                        </span>
                        <span className="block truncate font-mono text-[9px] text-slate-500">
                          {item.sub}
                        </span>
                      </span>
                    </button>

                    {item.agentId && item.summonPrompt && (
                      <button
                        type="button"
                        data-hydra-desk-summon={item.agentId}
                        onClick={() => onSummonAgentUi(item.agentId!, item.summonPrompt!)}
                        title={`Summon @${item.agentId} floating A2UI workspace`}
                        aria-label={`Summon ${item.label} Agent UI`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-cyan-400/25 bg-cyan-500/10 text-[11px] text-cyan-200 transition hover:border-cyan-300/60 hover:bg-cyan-500/25 hover:text-white"
                      >
                        <Sparkles className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Status */}
      <div className="border-t border-white/[0.08] px-3 py-2 font-mono text-[9.5px] text-slate-400">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-emerald-300">
            <Activity className="h-3 w-3" />
            <span>10 Heads Ready</span>
          </span>
          <span className="text-slate-500">F1–F10 Hydra Keys</span>
        </div>
      </div>
    </aside>
  )
}
