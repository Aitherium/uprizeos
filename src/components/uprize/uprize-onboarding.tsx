'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS / AITHEROS / HOMEOS / FAIRIES — TIER-ISOLATED ORIENTATION & SETUP

   Strictly scoped to the active OS tier (`hearth` | `aitheros` | `uprizeos` | `fairies`)
   so HearthOS, AitherOS, UprizeOS, and FAIRIES never cross-bleed copy or controls.
   Obsidian DarkGlass (#07080b / #0c0e13) + 4-Tier Accent + MSEC-002 Safe Install.
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Keyboard,
  Mic,
  Play,
  Rocket,
  Server,
  Sparkles,
  Terminal,
  Users,
  X,
} from 'lucide-react'
import { buildClientBootstrapScript, isStaticOnlyHost } from './static-client-fallback'
import {
  getFirstUnansweredStepIndex,
  hydrateOnboardingStateFromBridge,
  isAnyOnboardingDone,
  readLocalOnboardingState,
  resetLocalOnboardingState,
  syncOnboardingStateToBridge,
  writeLocalOnboardingState,
} from '../../lib/onboarding-sync'
import {
  AITHERSHOP_BASE_URL,
  DEFAULT_SIGNIN_CMD,
  HOMEOS_ISO_RELEASE_URL,
  HOMEOS_ISO_VERSION,
  OPENAW_SIGNUP_URL,
  getOsEditionSpec,
} from '../../lib/os-editions'

export type OnboardingTab = 'demo' | 'tour' | 'download' | 'occupysaas' | 'urbot' | 'controls'
export type OnboardingOsTier = 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'
type TargetOs = 'linux' | 'macos' | 'windows' | 'docker'
type DevTrack = 'core' | 'zeroauthy' | 'salescompel' | 'agents'

const PROFILE_KEY = 'uprizeos:occupysaas-dev-profile:v1'

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dg-accent,#38bdf8)]/75 focus-visible:ring-offset-1 focus-visible:ring-offset-[#07080b]'

interface DevProfile {
  github: string
  track: DevTrack
  connected: boolean
}

export function isOnboardingCompleted(): boolean {
  if (typeof window === 'undefined') return false
  return isAnyOnboardingDone(readLocalOnboardingState())
}

export function markOnboardingCompleted(preferredTier?: OnboardingOsTier): void {
  if (typeof window === 'undefined') return
  writeLocalOnboardingState({
    completed_at: new Date().toISOString(),
    skipped: false,
    ...(preferredTier ? { preferred_tier: preferredTier } : {}),
    source: 'uprize-onboarding',
  })
}

export function resetOnboardingCompleted(): void {
  if (typeof window === 'undefined') return
  resetLocalOnboardingState()
}

/** MSEC-002 safe download-then-execute install commands (never pipes curl|sh or irm|iex). */
export function buildSafeInstallCommand(opts: {
  targetOs: TargetOs
  staticOnly: boolean
  origin: string
  staticSiteOrigin: string
  bootstrapParams: string
  withLogin?: boolean
}): string {
  const { targetOs, staticOnly, origin, staticSiteOrigin, bootstrapParams, withLogin = false } = opts
  if (targetOs === 'docker') {
    return 'git clone https://github.com/Aitherium/uprizeos.git && cd uprizeos && docker compose up --build'
  }
  if (targetOs === 'windows') {
    const srcUrl = staticOnly
      ? `${staticSiteOrigin}/install.ps1`
      : `${origin}/api/uprize/bootstrap?${bootstrapParams}`
    const base = `irm "${srcUrl}" -OutFile aither-install.ps1; .\\aither-install.ps1`
    return withLogin ? `${base}; adk login` : base
  }
  const srcUrl = staticOnly
    ? `${staticSiteOrigin}/install.sh`
    : `${origin}/api/uprize/bootstrap?${bootstrapParams}`
  const base = `curl -fsSL "${srcUrl}" -o aither-install.sh && sh aither-install.sh`
  return withLogin ? `${base} && adk login` : base
}

export interface UprizeOnboardingModalProps {
  open: boolean
  activeOsTier?: OnboardingOsTier
  initialTab?: OnboardingTab
  accentHex: string
  onClose: () => void
  onTryGenerateApp: (prompt: string, verb?: string) => void
  onTryOpenTerminal: () => void
  onTryOpenEarth: () => void
  onTryOpenAgents: () => void
  onTryVoice: () => void
  onTryOpenRadial: () => void
  onTryOpenWorkOs?: () => void
  onTryOpenCrm?: () => void
  onTryOpenBackends?: () => void
  onTryToggleXr?: () => void
  onTryOpenServerManager?: () => void
  onTryOpenServerOobe?: () => void
  onOpenEditions?: (focusTier?: OnboardingOsTier) => void
}

function detectClientOs(): TargetOs {
  if (typeof navigator === 'undefined') return 'linux'
  const ua = navigator.userAgent.toLowerCase()
  if (ua.includes('win')) return 'windows'
  if (
    ua.includes('mac') &&
    !ua.includes('iphone') &&
    !ua.includes('ipad') &&
    !(typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1)
  ) {
    return 'macos'
  }
  return 'linux'
}

interface IntroStepDef {
  id: string
  stepNumber: 1 | 2 | 3
  badge: string
  title: string
  lead: string
  highlights: ReadonlyArray<{ label: string; detail: string }>
  primaryCta: string
  icon: typeof Sparkles
  onTry: () => void
}

function UprizeOnboardingModalImpl({
  open,
  activeOsTier = 'uprizeos',
  initialTab = 'tour',
  accentHex,
  onClose,
  onTryGenerateApp,
  onTryOpenTerminal,
  onTryOpenEarth,
  onTryOpenAgents,
  onTryVoice,
  onTryOpenRadial,
  onTryOpenWorkOs,
  onTryOpenCrm,
  onTryOpenBackends,
  onTryToggleXr,
  onTryOpenServerManager,
  onTryOpenServerOobe,
  onOpenEditions,
}: UprizeOnboardingModalProps) {
  const allowedTabs = useMemo<OnboardingTab[]>(() => {
    if (activeOsTier === 'uprizeos') return ['tour', 'demo', 'download', 'occupysaas', 'controls']
    return ['tour', 'download', 'controls']
  }, [activeOsTier])

  const [tab, setTab] = useState<OnboardingTab>(() =>
    allowedTabs.includes(initialTab) ? initialTab : allowedTabs[0],
  )
  const [stepIdx, setStepIdx] = useState<number>(0)
  const [targetOs, setTargetOs] = useState<TargetOs>('linux')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [completedSteps, setCompletedSteps] = useState<string[]>([])
  const [completedIntro, setCompletedIntro] = useState<boolean>(false)
  const [profile, setProfile] = useState<DevProfile>({
    github: '',
    track: 'core',
    connected: false,
  })

  const tierStepIds = useMemo<readonly string[]>(() => {
    if (activeOsTier === 'hearth') return ['step_home_ask', 'step_home_notes', 'step_home_flow']
    if (activeOsTier === 'aitheros') return ['step_ai_app', 'step_basics', 'step_voice_radial']
    if (activeOsTier === 'fairies') return ['step_fairies_swarm', 'step_spatial', 'step_fairies_shell']
    return ['step_biz_brief', 'step_biz_server', 'step_biz_voice']
  }, [activeOsTier])

  useEffect(() => {
    setTab(allowedTabs.includes(initialTab) ? initialTab : allowedTabs[0])
    if (open) {
      let alive = true
      const local = readLocalOnboardingState(activeOsTier)
      setCompletedSteps(local.completed_steps)
      setCompletedIntro(isAnyOnboardingDone(local))
      setStepIdx(getFirstUnansweredStepIndex(tierStepIds, local))
      void hydrateOnboardingStateFromBridge(activeOsTier).then((synced) => {
        if (!alive) return
        setCompletedSteps(synced.completed_steps)
        setCompletedIntro(isAnyOnboardingDone(synced))
        setStepIdx(getFirstUnansweredStepIndex(tierStepIds, synced))
      })
      return () => {
        alive = false
      }
    }
  }, [activeOsTier, allowedTabs, initialTab, open, tierStepIds])

  useEffect(() => {
    setTargetOs(detectClientOs())
    try {
      const local = readLocalOnboardingState(activeOsTier)
      if (local.completed_steps.length > 0) setCompletedSteps(local.completed_steps)
      const rawProf = window.localStorage.getItem(PROFILE_KEY)
      if (rawProf) {
        const parsed = JSON.parse(rawProf) as Partial<DevProfile>
        setProfile({
          github: String(parsed.github || ''),
          track: (parsed.track as DevTrack) || 'core',
          connected: Boolean(parsed.connected),
        })
      }
      setCompletedIntro(isAnyOnboardingDone(local))
    } catch {
      /* ignore */
    }
  }, [activeOsTier])

  const finishAndClose = useCallback(
    (skipped = false, extraSteps: readonly string[] = []) => {
      const nowIso = new Date().toISOString()
      const mergedSteps = skipped
        ? [...completedSteps, ...extraSteps]
        : [...completedSteps, ...extraSteps, ...tierStepIds]
      void syncOnboardingStateToBridge(
        {
          preferred_tier: activeOsTier,
          completed_steps: mergedSteps,
          completed_at: skipped ? (completedIntro ? nowIso : null) : nowIso,
          skipped: Boolean(skipped && !completedIntro),
          source: 'uprize-onboarding',
        },
        activeOsTier,
      )
      setCompletedIntro(true)
      onClose()
    },
    [activeOsTier, completedIntro, completedSteps, onClose, tierStepIds],
  )

  // Keyboard support: Escape closes cleanly, Left/Right arrows glide through the 3 steps on Tour tab
  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inEditable =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (e.key === 'Escape') {
        e.preventDefault()
        finishAndClose(true)
        return
      }
      if (inEditable || tab !== 'tour') return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        setStepIdx((cur) => Math.min(2, cur + 1))
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setStepIdx((cur) => Math.max(0, cur - 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, tab, finishAndClose])

  const markStep = (id: string) => {
    setCompletedSteps((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id]
      void syncOnboardingStateToBridge(
        {
          completed_steps: next,
          preferred_tier: activeOsTier,
          source: 'uprize-onboarding',
        },
        activeOsTier,
      )
      return next
    })
  }

  const saveProfile = (next: DevProfile) => {
    setProfile(next)
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  const copyText = (id: string, text: string) => {
    try {
      void navigator.clipboard.writeText(text)
    } catch {
      /* ignore */
    }
    setCopiedId(id)
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800)
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://uprize.aitherium.com'
  const staticOnly = typeof window !== 'undefined' ? isStaticOnlyHost() : true
  const staticSiteOrigin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname.startsWith('/uprizeos') ? '/uprizeos' : ''}`
      : 'https://uprize.aitherium.com'

  const bootstrapParams = useMemo(() => {
    const p = new URLSearchParams({ os: targetOs })
    if (profile.github.trim()) p.set('github', profile.github.trim().replace(/^@/, ''))
    if (profile.track !== 'core') p.set('track', profile.track)
    return p.toString()
  }, [profile.github, profile.track, targetOs])

  const quickInstallCmd = useMemo(
    () =>
      buildSafeInstallCommand({
        targetOs,
        staticOnly,
        origin,
        staticSiteOrigin,
        bootstrapParams,
      }),
    [bootstrapParams, origin, staticOnly, staticSiteOrigin, targetOs],
  )

  const occupysaasConnectCmd = useMemo(
    () =>
      buildSafeInstallCommand({
        targetOs,
        staticOnly,
        origin,
        staticSiteOrigin,
        bootstrapParams,
        withLogin: true,
      }),
    [bootstrapParams, origin, staticOnly, staticSiteOrigin, targetOs],
  )

  const downloadBootstrapScript = () => {
    const content = buildClientBootstrapScript(
      targetOs,
      activeOsTier === 'uprizeos' ? 'ws_occupysaas' : 'openaw',
      profile.track,
      profile.github,
    )
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = targetOs === 'windows' ? 'aither-install.ps1' : 'aither-install.sh'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!open) return null

  const tierMeta: Record<OnboardingOsTier, { glyph: string; title: string; subtitle: string; accent: string }> = {
    hearth: {
      glyph: '✿',
      title: 'Welcome to HearthOS',
      subtitle: 'Calm personal space · Live search, private notes, and openAW Spaces',
      accent: '#f5a642',
    },
    aitheros: {
      glyph: '◈',
      title: 'Welcome to AitherOS',
      subtitle: 'Developer & Platform OS · Sovereign shell, live AI workspaces, and MCP swarms',
      accent: '#38bdf8',
    },
    uprizeos: {
      glyph: '▲',
      title: 'Welcome to UprizeOS',
      subtitle: 'Business & Enterprise Hydra OS · Autonomous briefs, 10 business apps, and Server Manager',
      accent: accentHex || '#38bdf8',
    },
    fairies: {
      glyph: '✦',
      title: 'Welcome to FAIRIES',
      subtitle: 'Spatial OS & GPU Cluster · NeuralNet universe, Planet Earth, and distributed compute',
      accent: '#e8b04a',
    },
  }
  const meta = tierMeta[activeOsTier]
  const effectiveAccent = meta.accent
  const editionSpec = getOsEditionSpec(activeOsTier)

  const introSteps: readonly IntroStepDef[] =
    activeOsTier === 'hearth'
      ? [
          {
            id: 'step_home_ask',
            stepNumber: 1,
            badge: 'Step 1 of 3 · Ask & Discover',
            title: 'One calm canvas for questions and live web answers',
            lead: 'Type naturally in HearthOS to get clear answers grounded in live sources—without ads, noise, or tracking.',
            highlights: [
              { label: 'Cited Answers', detail: 'Every live answer links directly to sources you can open inside the OS.' },
              { label: 'Spaces & Feed', detail: 'Switch between personal and community Spaces in one click.' },
            ],
            primaryCta: 'Try Live Web Briefing',
            icon: Sparkles,
            onTry: () => {
              markStep('step_home_ask')
              finishAndClose(stepIdx < introSteps.length - 1, ['step_home_ask'])
              onTryGenerateApp('Summarize today top technology releases with live web citations', 'research')
            },
          },
          {
            id: 'step_home_notes',
            stepNumber: 2,
            badge: 'Step 2 of 3 · Local-First Basics',
            title: 'Private files, notes, and built-in tools',
            lead: 'Capture notes, edit Markdown, browse the web, or open Terminal—saved privately on your device with instant feedback.',
            highlights: [
              { label: 'Files & Notes', detail: 'Instant search, folder filters, Markdown preview, and undoable delete.' },
              { label: 'Zero Tracking', detail: 'Personal notes stay on your machine unless you choose to share.' },
            ],
            primaryCta: 'Open Terminal',
            icon: Terminal,
            onTry: () => {
              markStep('step_home_notes')
              finishAndClose(stepIdx < introSteps.length - 1, ['step_home_notes'])
              onTryOpenTerminal()
            },
          },
          {
            id: 'step_home_flow',
            stepNumber: 3,
            badge: 'Step 3 of 3 · Effortless Control',
            title: 'Fluid voice, radial menu, and keyboard flow',
            lead: 'Reach any app or action in a split second—press Alt+Space for the Radial Menu or Alt+V to speak naturally.',
            highlights: [
              { label: 'Alt + Space', detail: 'Open the concentric Radial Quick Menu anywhere.' },
              { label: 'Alt + V', detail: 'Speak a command or describe a workspace to open.' },
            ],
            primaryCta: 'Open Radial Menu',
            icon: Compass,
            onTry: () => {
              markStep('step_home_flow')
              finishAndClose(stepIdx < introSteps.length - 1, ['step_home_flow'])
              onTryOpenRadial()
            },
          },
        ]
      : activeOsTier === 'aitheros'
        ? [
            {
              id: 'step_ai_app',
              stepNumber: 1,
              badge: 'Step 1 of 3 · Living Workspaces',
              title: 'Generate live interactive workspaces on demand',
              lead: 'Describe the tool you need and AitherOS synthesizes an interactive A2UI workspace wired to F1–F10 shortcuts.',
              highlights: [
                { label: 'Instant Synthesis', detail: 'Build dashboards, benchmarks, or triage boards in seconds.' },
                { label: 'Local-First Routing', detail: 'Prefer sovereign local models before touching cloud APIs.' },
              ],
              primaryCta: 'Generate AI Workspace',
              icon: Sparkles,
              onTry: () => {
                markStep('step_ai_app')
                finishAndClose(stepIdx < introSteps.length - 1, ['step_ai_app'])
                onTryGenerateApp('Build a developer benchmark & live release tracker workspace', 'create')
              },
            },
            {
              id: 'step_basics',
              stepNumber: 2,
              badge: 'Step 2 of 3 · Sovereign Developer Core',
              title: 'Shell, Files, and live Agent Swarms together',
              lead: 'Run commands in Terminal, organize workspace notes in Files, or inspect live coding agents executing in Workspace 2.',
              highlights: [
                { label: 'Interactive Shell', detail: 'Command history, autocomplete, and direct workspace queries.' },
                { label: 'Agent Swarms & MCP', detail: 'Watch multi-agent handoffs and project MCP tools into UI.' },
              ],
              primaryCta: 'Open Terminal',
              icon: Terminal,
              onTry: () => {
                markStep('step_basics')
                finishAndClose(stepIdx < introSteps.length - 1, ['step_basics'])
                onTryOpenTerminal()
              },
            },
            {
              id: 'step_voice_radial',
              stepNumber: 3,
              badge: 'Step 3 of 3 · Zero-Friction Navigation',
              title: 'Navigate by keyboard, voice, or radial gestures',
              lead: 'Stay in flow without hunting through nested menus—every workspace and tool is one chord away.',
              highlights: [
                { label: 'Alt + Space', detail: 'Summon the concentric Radial Quick Menu.' },
                { label: 'Alt + 1..4', detail: 'Glide smoothly between Canvas, Swarms, Earth, and AI Apps.' },
              ],
              primaryCta: 'Open Radial Menu',
              icon: Compass,
              onTry: () => {
                markStep('step_voice_radial')
                finishAndClose(stepIdx < introSteps.length - 1, ['step_voice_radial'])
                onTryOpenRadial()
              },
            },
          ]
        : activeOsTier === 'fairies'
          ? [
              {
                id: 'step_fairies_swarm',
                stepNumber: 1,
                badge: 'Step 1 of 3 · Cluster Intelligence',
                title: 'See every node, swarm, and agent in one view',
                lead: 'Inspect live compute topology, dispatch verification runs, and watch agent work beads execute in real time.',
                highlights: [
                  { label: 'Swarm100K', detail: 'Monitor fleet nodes, latency, and active specialists cleanly.' },
                  { label: 'NeuralNet Lenses', detail: 'Zoom from galaxy overview straight to service telemetry.' },
                ],
                primaryCta: 'Open Swarm Graph',
                icon: Bot,
                onTry: () => {
                  markStep('step_fairies_swarm')
                  finishAndClose(stepIdx < introSteps.length - 1, ['step_fairies_swarm'])
                  onTryOpenAgents()
                },
              },
              {
                id: 'step_spatial',
                stepNumber: 2,
                badge: 'Step 2 of 3 · Spatial Canvas',
                title: 'Explore Planet Earth and the live particle field',
                lead: 'Interact directly with the 3D globe and GPU particle swarm while keeping windows calm and legible.',
                highlights: [
                  { label: 'Planet Earth', detail: 'Spin and inspect global cluster activity smoothly.' },
                  { label: 'Reduced Motion Ready', detail: 'Respects system motion settings and calm mode.' },
                ],
                primaryCta: 'Open Planet Earth',
                icon: Globe2,
                onTry: () => {
                  markStep('step_spatial')
                  finishAndClose(stepIdx < introSteps.length - 1, ['step_spatial'])
                  onTryOpenEarth()
                },
              },
              {
                id: 'step_fairies_shell',
                stepNumber: 3,
                badge: 'Step 3 of 3 · Sovereign Control',
                title: 'Drive the cluster from shell, voice, or radial menu',
                lead: 'Query fleet status in Terminal, jump to GPU backends, or tap Alt+Space for instant radial navigation.',
                highlights: [
                  { label: 'Cluster Shell', detail: 'Run fleet, swarms, and agents commands with live feedback.' },
                  { label: 'Alt + Space / Alt + V', detail: 'Instant radial menu and push-to-talk control.' },
                ],
                primaryCta: 'Open Terminal',
                icon: Terminal,
                onTry: () => {
                  markStep('step_fairies_shell')
                  finishAndClose(stepIdx < introSteps.length - 1, ['step_fairies_shell'])
                  onTryOpenTerminal()
                },
              },
            ]
          : [
              {
                id: 'step_biz_brief',
                stepNumber: 1,
                badge: 'Step 1 of 3 · Autonomous Morning Brief',
                title: 'Start every morning with verified decisions, not inbox noise',
                lead: 'Review overnight receipts, approve batched actions in one pass, and sign off high-impact decisions fail-closed.',
                highlights: [
                  { label: '10-Headed Hydra', detail: 'CRM, issues, wiki, HR, eSign, chat, support, and identity unified.' },
                  { label: 'Audit-Ready Receipts', detail: 'Every automated action is reversible and cleanly logged.' },
                ],
                primaryCta: 'Generate Morning Brief',
                icon: Sparkles,
                onTry: () => {
                  markStep('step_biz_brief')
                  finishAndClose(stepIdx < introSteps.length - 1, ['step_biz_brief'])
                  onTryGenerateApp('Generate an executive operations brief across all 10 Hydra business apps', 'finance')
                },
              },
              {
                id: 'step_biz_server',
                stepNumber: 2,
                badge: 'Step 2 of 3 · Sovereign Server & Apps',
                title: 'Run your entire business stack on your own terms',
                lead: 'Deploy sovereign server roles, inspect SalesCompel deals, or preview changes safely before applying.',
                highlights: [
                  { label: 'Server Manager', detail: '1-click sovereign blueprints, TLS ingress, and atomic patches.' },
                  { label: 'Local + Hybrid AI', detail: 'Keep sensitive data local with $0 local-first routing.' },
                ],
                primaryCta: 'Open Server Manager',
                icon: Server,
                onTry: () => {
                  markStep('step_biz_server')
                  finishAndClose(stepIdx < introSteps.length - 1, ['step_biz_server'])
                  if (onTryOpenServerManager) onTryOpenServerManager()
                  else onTryOpenCrm?.()
                },
              },
              {
                id: 'step_biz_voice',
                stepNumber: 3,
                badge: 'Step 3 of 3 · Effortless Navigation',
                title: 'Move through windows at the speed of thought',
                lead: 'Press Alt+Space for the Radial Quick Menu, F1–F10 for context-aware actions, or Alt+V to speak naturally.',
                highlights: [
                  { label: 'Alt + Space', detail: 'Instant radial access to all business tools.' },
                  { label: 'F1 – F10 Action Bar', detail: 'Adapts automatically to your active window.' },
                ],
                primaryCta: 'Open Radial Menu',
                icon: Compass,
                onTry: () => {
                  markStep('step_biz_voice')
                  finishAndClose(stepIdx < introSteps.length - 1, ['step_biz_voice'])
                  onTryOpenRadial()
                },
              },
            ]

  const currentStep = introSteps[Math.max(0, Math.min(introSteps.length - 1, stepIdx))]
  const CurrentStepIcon = currentStep.icon
  const stepDone = completedSteps.includes(currentStep.id)
  const doneCount = introSteps.filter((s) => completedSteps.includes(s.id)).length

  const tabDefs: ReadonlyArray<{ id: OnboardingTab; label: string; icon: typeof Play }> = (
    [
      { id: 'tour' as OnboardingTab, label: 'Welcome', icon: Rocket },
      { id: 'demo' as OnboardingTab, label: 'Business Tour', icon: Play },
      { id: 'download' as OnboardingTab, label: 'Install', icon: Download },
      { id: 'occupysaas' as OnboardingTab, label: 'Hydra Connect', icon: Users },
      { id: 'controls' as OnboardingTab, label: 'Shortcuts', icon: Keyboard },
    ] as const
  ).filter((t) => allowedTabs.includes(t.id))

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="uprize-onboarding-title"
      data-uprize-onboarding="true"
      data-onboarding-step={tab === 'tour' ? String(stepIdx + 1) : undefined}
      className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-[#020409]/86 p-3 backdrop-blur-md sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) finishAndClose(tab === 'tour' && stepIdx < introSteps.length - 1)
      }}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border border-white/[0.10] bg-[var(--dg-bg-deep,#07080b)]/96 shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_32px_96px_rgba(0,0,0,0.78)]"
        style={{
          backgroundImage: `radial-gradient(560px 220px at 50% -60px, ${effectiveAccent}16, transparent 70%)`,
        }}
      >
        {/* Top Specular Hairline */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px"
          style={{
            background: `radial-gradient(55% 100% at 50% 0%, ${effectiveAccent}70, transparent 100%)`,
          }}
        />

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-[var(--dg-bg-surface,#0c0e13)]/90 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-base font-semibold"
              style={{
                borderColor: `${effectiveAccent}48`,
                backgroundColor: `${effectiveAccent}16`,
                color: effectiveAccent,
              }}
            >
              {meta.glyph}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="uprize-onboarding-title"
                  className="truncate text-sm font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]"
                >
                  {meta.title}
                </h2>
                <span
                  data-onboarding-tier-badge={activeOsTier}
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                    editionSpec.pricing.free_forever
                      ? 'border-emerald-400/40 bg-emerald-500/14 text-emerald-300'
                      : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                  }`}
                >
                  {editionSpec.pricing.free_forever
                    ? 'Free Forever'
                    : `${editionSpec.classificationLabel} · ${editionSpec.priceBadge}`}
                </span>
                {completedIntro && (
                  <span className="hidden items-center gap-1 rounded-full border border-[#34d399]/35 bg-[#34d399]/12 px-2 py-0.5 font-mono text-[10px] text-[#34d399] sm:inline-flex">
                    <Check className="h-2.5 w-2.5" />
                    <span>Ready</span>
                  </span>
                )}
              </div>
              <p className="truncate text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => finishAndClose(tab === 'tour' && stepIdx < introSteps.length - 1)}
            aria-label="Close onboarding"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.09] bg-white/[0.03] text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-white/[0.18] hover:bg-white/[0.08] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Onboarding sections"
          className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/[0.06] bg-[var(--dg-bg-base,#090b10)]/85 px-4 py-2 sm:px-5"
        >
          {tabDefs.map((t) => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-[background-color,border-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${FOCUS_RING} ${
                  active
                    ? 'border-white/[0.14] bg-white/[0.08] text-[var(--dg-fg,#f1f5f9)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'border-transparent text-[var(--dg-fg-dim,#94a3b8)] hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" style={{ color: active ? effectiveAccent : undefined }} />
                <span>{t.label}</span>
              </button>
            )
          })}
          {tab === 'tour' && (
            <span className="ml-auto hidden font-mono text-[10.5px] text-[#7b8ba1] sm:inline">
              {doneCount}/{introSteps.length} tried
            </span>
          )}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {tab === 'tour' && (
            <div className="space-y-5" data-onboarding-interactive-steps="true">
              {/* Interactive 3-Step Stage Card */}
              <div
                key={currentStep.id}
                className="rounded-2xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)]/95 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-medium"
                    style={{
                      borderColor: `${effectiveAccent}44`,
                      backgroundColor: `${effectiveAccent}14`,
                      color: effectiveAccent,
                    }}
                  >
                    {currentStep.badge}
                  </span>
                  {stepDone && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#34d399]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Explored</span>
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-start gap-3.5">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                    style={{
                      borderColor: `${effectiveAccent}38`,
                      backgroundColor: `${effectiveAccent}14`,
                      color: effectiveAccent,
                    }}
                  >
                    <CurrentStepIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold tracking-[-0.02em] text-[var(--dg-fg,#f1f5f9)]">
                      {currentStep.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                      {currentStep.lead}
                    </p>
                  </div>
                </div>

                {/* Clear Value Preview Grid */}
                <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                  {currentStep.highlights.map((hl) => (
                    <div
                      key={hl.label}
                      className="rounded-xl border border-white/[0.07] bg-[var(--dg-bg-deep,#07080b)]/70 p-3.5"
                    >
                      <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">{hl.label}</div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                        {hl.detail}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Quick Live Action Row */}
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                  <button
                    type="button"
                    onClick={currentStep.onTry}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] motion-reduce:transition-none ${FOCUS_RING}`}
                    style={{ backgroundColor: effectiveAccent }}
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{currentStep.primaryCta}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      finishAndClose()
                      onTryVoice()
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-2 text-xs font-medium text-[var(--dg-fg,#f1f5f9)] transition hover:border-white/[0.18] hover:bg-white/[0.08] ${FOCUS_RING}`}
                  >
                    <Mic className="h-3.5 w-3.5" style={{ color: effectiveAccent }} />
                    <span>Try Voice</span>
                  </button>
                  {activeOsTier !== 'hearth' && (
                    <button
                      type="button"
                      onClick={() => {
                        finishAndClose()
                        onTryOpenAgents()
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-2 text-xs font-medium text-[var(--dg-fg-dim,#94a3b8)] transition hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                    >
                      <Bot className="h-3.5 w-3.5" />
                      <span>View Live Agents</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Compact 3-Step Overview Selector */}
              <div className="grid grid-cols-3 gap-2">
                {introSteps.map((s, i) => {
                  const active = i === stepIdx
                  const done = completedSteps.includes(s.id)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStepIdx(i)}
                      aria-current={active ? 'step' : undefined}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-[border-color,background-color] duration-150 ${FOCUS_RING} ${
                        active
                          ? 'border-white/[0.18] bg-[var(--dg-bg-elevated,#141824)] text-[var(--dg-fg,#f1f5f9)]'
                          : 'border-white/[0.06] bg-[var(--dg-bg-surface,#0c0e13)]/65 text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.14] hover:text-[var(--dg-fg,#f1f5f9)]'
                      }`}
                    >
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-semibold"
                        style={
                          active
                            ? { backgroundColor: effectiveAccent, color: '#07080b' }
                            : done
                              ? { backgroundColor: 'rgba(52,211,153,0.18)', color: '#34d399' }
                              : { backgroundColor: 'rgba(255,255,255,0.08)', color: '#94a3b8' }
                        }
                      >
                        {done && !active ? <Check className="h-3 w-3" /> : s.stepNumber}
                      </span>
                      <span className="truncate text-[11.5px] font-medium">
                        {s.badge.split('·')[1]?.trim() || s.title}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {tab === 'demo' && activeOsTier === 'uprizeos' && (
            <div className="space-y-3" data-uprize-enterprise-demo="true">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-sky-500/[0.07] px-4 py-3">
                <div>
                  <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                    UprizeOS Business &amp; Enterprise — 60-Second Flagship Flow
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                    10-Headed OccupySaaS Hydra + Autonomous Ops + Sovereign Server Roles
                  </div>
                </div>
                {onTryOpenServerOobe && (
                  <button
                    type="button"
                    data-onboarding-open-server-oobe="true"
                    onClick={() => {
                      finishAndClose()
                      onTryOpenServerOobe()
                    }}
                    className={`flex items-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/18 px-3 py-1.5 text-xs font-semibold text-sky-100 hover:bg-sky-500/28 ${FOCUS_RING}`}
                  >
                    <Server className="h-3.5 w-3.5" />
                    <span>Launch Server Setup</span>
                  </button>
                )}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {onTryOpenServerManager && (
                  <button
                    type="button"
                    onClick={() => {
                      finishAndClose()
                      onTryOpenServerManager()
                    }}
                    className={`flex flex-col items-start gap-1 rounded-xl border border-sky-400/35 bg-sky-500/[0.06] p-3.5 text-left transition hover:border-sky-400/65 hover:bg-sky-500/12 sm:col-span-2 ${FOCUS_RING}`}
                  >
                    <span className="font-mono text-[10px] text-sky-300">00 · SERVER MANAGER</span>
                    <span className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                      Server Roles, 1-Click Blueprints &amp; Atomic Updates
                    </span>
                    <span className="text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                      Deploy sovereign roles, configure split-horizon TLS, and enroll workstations.
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    finishAndClose()
                    onTryOpenWorkOs?.()
                  }}
                  className={`flex flex-col items-start gap-1 rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 text-left transition hover:border-sky-400/50 hover:bg-[var(--dg-bg-elevated,#141824)] ${FOCUS_RING}`}
                >
                  <span className="font-mono text-[10px] text-sky-300">01 · AITHERIDENTITY TRUST</span>
                  <span className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">Enterprise SSO, IAM &amp; Audit</span>
                  <span className="text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Inspect OIDC, SAML, RBAC/FGA policies, and tamper-evident audit logs.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    finishAndClose()
                    onTryOpenCrm?.()
                  }}
                  className={`flex flex-col items-start gap-1 rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 text-left transition hover:border-sky-400/50 hover:bg-[var(--dg-bg-elevated,#141824)] ${FOCUS_RING}`}
                >
                  <span className="font-mono text-[10px] text-sky-300">02 · SALESCOMPEL CRM</span>
                  <span className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">Deals Pipeline &amp; Proposals</span>
                  <span className="text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Manage active enterprise pipeline and draft AitherOne deal proposals in-OS.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    finishAndClose()
                    onTryOpenBackends?.()
                  }}
                  className={`flex flex-col items-start gap-1 rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 text-left transition hover:border-[#f5a642]/50 hover:bg-[var(--dg-bg-elevated,#141824)] ${FOCUS_RING}`}
                >
                  <span className="font-mono text-[10px] text-[#f5a642]">03 · $0 LOCAL AI ROUTER</span>
                  <span className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">AitherZeal &amp; Fusion Policy</span>
                  <span className="text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Switch between $0 sovereign local, hybrid fusion, and cloud compute.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    finishAndClose()
                    onTryToggleXr?.()
                  }}
                  className={`flex flex-col items-start gap-1 rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5 text-left transition hover:border-violet-400/50 hover:bg-[var(--dg-bg-elevated,#141824)] ${FOCUS_RING}`}
                >
                  <span className="font-mono text-[10px] text-violet-300">04 · SPATIAL WORKSPACE</span>
                  <span className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">XR Command Deck &amp; A2UI</span>
                  <span className="text-[11.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                    Open 70° FOV window arc and live A2UI v0.9 app projection.
                  </span>
                </button>
              </div>
            </div>
          )}

          {tab === 'download' && (
            <div className="space-y-4">
              {/* Canonical OS Edition Licensing & Download Card */}
              <div
                data-onboarding-edition-card={activeOsTier}
                className="rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase ${
                          editionSpec.pricing.free_forever
                            ? 'border-emerald-400/40 bg-emerald-500/14 text-emerald-300'
                            : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
                        }`}
                      >
                        {editionSpec.classificationLabel}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[var(--dg-fg,#f1f5f9)] tabular-nums">
                        {editionSpec.pricing.free_forever
                          ? '$0 Forever · Zero account required'
                          : `${editionSpec.monthlyDisplay} · ${editionSpec.outrightDisplay}`}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                      {editionSpec.pricing.free_forever
                        ? `Download the Pure HearthOS ISO (${HOMEOS_ISO_VERSION}) free forever, or open a free openaw.org account for cloud research and Describe-to-Build.`
                        : `${editionSpec.renewalNote}. Includes 100% step-up credit and a zero-bricking guarantee back to Free HearthOS.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {editionSpec.pricing.free_forever ? (
                      <>
                        <a
                          href={HOMEOS_ISO_RELEASE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-onboarding-homeos-iso="true"
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-92 ${FOCUS_RING}`}
                          style={{ backgroundColor: effectiveAccent }}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Pure HearthOS ISO ({HOMEOS_ISO_VERSION})</span>
                        </a>
                        <a
                          href={OPENAW_SIGNUP_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-onboarding-openaw-cta="true"
                          className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-3 py-1.5 text-[11.5px] font-medium text-[var(--dg-fg,#f1f5f9)] hover:bg-white/[0.08] ${FOCUS_RING}`}
                        >
                          <span>Free openaw.org Account</span>
                          <ExternalLink className="h-3 w-3 text-[#f5a642]" />
                        </a>
                      </>
                    ) : (
                      <>
                        <a
                          href={editionSpec.pricing.checkout_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-onboarding-shop-cta="true"
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-semibold text-[#07080b] transition-opacity hover:opacity-92 ${FOCUS_RING}`}
                          style={{ backgroundColor: effectiveAccent }}
                        >
                          <span>Upgrade on AitherShop</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => copyText('signin_cmd', DEFAULT_SIGNIN_CMD)}
                          className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 py-1.5 font-mono text-[11px] text-[var(--dg-fg,#f1f5f9)] hover:bg-white/[0.08] ${FOCUS_RING}`}
                        >
                          {copiedId === 'signin_cmd' ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedId === 'signin_cmd' ? 'Copied adk login' : `Sign in: ${DEFAULT_SIGNIN_CMD}`}</span>
                        </button>
                      </>
                    )}
                    {onOpenEditions ? (
                      <button
                        type="button"
                        data-onboarding-compare-editions="true"
                        onClick={() => {
                          finishAndClose(true)
                          onOpenEditions(activeOsTier)
                        }}
                        className={`rounded-lg border border-white/[0.10] bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                      >
                        Compare Editions
                      </button>
                    ) : (
                      <a
                        href={AITHERSHOP_BASE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.18] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
                      >
                        <span>AitherShop</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['linux', 'macos', 'windows', 'docker'] as TargetOs[]).map((os) => (
                  <button
                    key={os}
                    type="button"
                    onClick={() => setTargetOs(os)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition ${FOCUS_RING} ${
                      targetOs === os
                        ? 'border-sky-400/55 bg-sky-500/15 text-[var(--dg-fg,#f1f5f9)]'
                        : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:border-white/[0.16] hover:text-[var(--dg-fg,#f1f5f9)]'
                    }`}
                  >
                    {os === 'macos' ? 'macOS' : os === 'docker' ? 'Docker' : os}
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] uppercase tracking-wider text-sky-300">
                    Verified Download &amp; Run ({targetOs})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText('quick_cmd', quickInstallCmd)}
                      className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#07080b] ${FOCUS_RING}`}
                      style={{ backgroundColor: effectiveAccent }}
                    >
                      {copiedId === 'quick_cmd' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === 'quick_cmd' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={downloadBootstrapScript}
                      className={`flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] text-[var(--dg-fg,#f1f5f9)] hover:bg-white/[0.10] ${FOCUS_RING}`}
                    >
                      <Download className="h-3 w-3" />
                      <span>Download Script</span>
                    </button>
                  </div>
                </div>
                <pre
                  data-onboarding-install-cmd="true"
                  className="overflow-x-auto rounded-lg border border-white/[0.07] bg-[var(--dg-bg-deep,#07080b)] p-3 font-mono text-[11.5px] text-sky-200"
                >
                  {quickInstallCmd}
                </pre>
                <p className="mt-2 text-[11px] text-[#7b8ba1]">
                  Saves the installer script locally first so you can inspect it before running—never streams remote scripts straight into a shell.
                </p>
              </div>
            </div>
          )}

          {tab === 'occupysaas' && activeOsTier === 'uprizeos' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-sky-400/25 bg-sky-500/[0.07] p-3.5">
                <div className="text-xs font-semibold text-[var(--dg-fg,#f1f5f9)]">
                  OccupySaaS Business Workspace — <span className="font-mono text-sky-300">ws_occupysaas</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--dg-fg-dim,#94a3b8)]">
                  Authenticate locally via RFC 8628 device flow (no raw tokens in shell history) and install the 10-Headed Hydra Suite.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="onb-gh-handle" className="font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                    GitHub Handle (optional)
                  </label>
                  <input
                    id="onb-gh-handle"
                    value={profile.github}
                    onChange={(e) => saveProfile({ ...profile, github: e.target.value })}
                    placeholder="@your-github-handle"
                    className={`w-full rounded-lg border border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] px-3 py-2 font-mono text-xs text-[var(--dg-fg,#f1f5f9)] placeholder:text-[#7b8ba1] ${FOCUS_RING}`}
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--dg-fg-dim,#94a3b8)]">
                    Primary Track
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['core', 'Hydra Core'],
                        ['zeroauthy', 'ZeroAuthy'],
                        ['salescompel', 'SalesCompel'],
                        ['agents', 'Agent Packs'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => saveProfile({ ...profile, track: id })}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${FOCUS_RING} ${
                          profile.track === id
                            ? 'border-sky-400/55 bg-sky-500/15 text-[var(--dg-fg,#f1f5f9)]'
                            : 'border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] text-[var(--dg-fg-dim,#94a3b8)] hover:text-[var(--dg-fg,#f1f5f9)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.09] bg-[var(--dg-bg-surface,#0c0e13)] p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                    Bootstrap + Device Flow Sign-In
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('occ_cmd', occupysaasConnectCmd)}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#07080b] ${FOCUS_RING}`}
                    style={{ backgroundColor: effectiveAccent }}
                  >
                    {copiedId === 'occ_cmd' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId === 'occ_cmd' ? 'Copied' : 'Copy Command'}</span>
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-lg border border-white/[0.07] bg-[var(--dg-bg-deep,#07080b)] p-3 font-mono text-[11px] leading-relaxed text-sky-200">
                  {occupysaasConnectCmd}
                </pre>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <a
                  href="https://www.openaw.org/#w=ws_occupysaas"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center justify-between rounded-xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-2.5 text-xs font-medium text-[var(--dg-fg,#f1f5f9)] hover:border-sky-400/60 hover:bg-sky-500/18 ${FOCUS_RING}`}
                >
                  <span>Open ws_occupysaas on openAW</span>
                  <ExternalLink className="h-3.5 w-3.5 text-sky-300" />
                </a>
                <a
                  href="https://github.com/occupysaas"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center justify-between rounded-xl border border-white/[0.10] bg-[var(--dg-bg-surface,#0c0e13)] px-3.5 py-2.5 text-xs font-medium text-[var(--dg-fg,#f1f5f9)] hover:border-sky-400/45 hover:bg-[var(--dg-bg-elevated,#141824)] ${FOCUS_RING}`}
                >
                  <span>github.com/occupysaas</span>
                  <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
                </a>
              </div>
            </div>
          )}

          {tab === 'controls' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="mb-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-sky-300">
                  Keyboard &amp; Voice
                </div>
                {[
                  ['Alt + V', 'Push-to-talk voice command or app generator'],
                  ['Alt + Space / Q', 'Open Concentric Radial Quick Menu'],
                  ['Alt + R', 'Open 3D Spatial Rolodex'],
                  ['Alt + C', 'Toggle Copilot Side Rail'],
                  ['Alt + 1..4', 'Switch Workspaces'],
                  ['F1 – F10', 'Trigger focused app buttons or ring actions'],
                  ['Alt + D / Alt + W', 'Show Desktop / Close active window'],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between gap-2 border-b border-white/[0.05] py-1.5 text-[11.5px] last:border-b-0"
                  >
                    <kbd className="rounded-md border border-white/[0.10] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[var(--dg-fg,#f1f5f9)]">
                      {k}
                    </kbd>
                    <span className="text-right text-[var(--dg-fg-dim,#94a3b8)]">{v}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[var(--dg-bg-surface,#0c0e13)] p-4">
                <div className="mb-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-sky-300">
                  Touch &amp; Gestures
                </div>
                {[
                  ['Tap Node', 'Open app, drill into sub-ring, or generate UI'],
                  ['3-Finger Down/Up', 'Minimize / Maximize active window'],
                  ['3-Finger Left/Right', 'Switch Workspaces'],
                  ['Right-Click Desktop', 'Open Concentric Radial Quick Menu'],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between gap-2 border-b border-white/[0.05] py-1.5 text-[11.5px] last:border-b-0"
                  >
                    <kbd className="rounded-md border border-white/[0.10] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[var(--dg-fg,#f1f5f9)]">
                      {k}
                    </kbd>
                    <span className="text-right text-[var(--dg-fg-dim,#94a3b8)]">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Clean Interactive Footer Bar (Skip / Progress / Back / Continue) */}
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-white/[0.07] bg-[var(--dg-bg-surface,#0c0e13)]/90 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => finishAndClose(tab === 'tour' && stepIdx < 2)}
            data-onboarding-skip="true"
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--dg-fg-dim,#94a3b8)] transition hover:bg-white/[0.05] hover:text-[var(--dg-fg,#f1f5f9)] ${FOCUS_RING}`}
          >
            {tab === 'tour' && stepIdx < 2 ? 'Skip for now' : 'Close'}
          </button>

          {tab === 'tour' && (
            <div className="flex items-center gap-2" aria-label="Step progress">
              <div className="flex items-center gap-1.5">
                {introSteps.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStepIdx(i)}
                    aria-label={`Go to step ${i + 1}`}
                    aria-current={i === stepIdx ? 'step' : undefined}
                    className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${FOCUS_RING} ${
                      i === stepIdx ? 'w-6' : 'w-1.5 bg-white/[0.22] hover:bg-white/[0.40]'
                    }`}
                    style={i === stepIdx ? { backgroundColor: effectiveAccent } : undefined}
                  />
                ))}
              </div>
              <span className="hidden font-mono text-[10px] text-[#7b8ba1] sm:inline">← → · Esc</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            {tab === 'tour' && stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((cur) => Math.max(0, cur - 1))}
                data-onboarding-back="true"
                className={`inline-flex items-center gap-1 rounded-lg border border-white/[0.10] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[var(--dg-fg,#f1f5f9)] transition hover:border-white/[0.18] hover:bg-white/[0.08] ${FOCUS_RING}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            )}
            {tab === 'tour' ? (
              stepIdx < introSteps.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    markStep(currentStep.id)
                    setStepIdx((cur) => Math.min(introSteps.length - 1, cur + 1))
                  }}
                  data-onboarding-continue="true"
                  className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] motion-reduce:transition-none ${FOCUS_RING}`}
                  style={{ backgroundColor: effectiveAccent }}
                >
                  <span>Continue</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => finishAndClose(false)}
                  data-onboarding-finish="true"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] motion-reduce:transition-none ${FOCUS_RING}`}
                  style={{ backgroundColor: effectiveAccent }}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Get Started</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => finishAndClose(false)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold text-[#07080b] transition-[opacity,box-shadow,transform] duration-[140ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-92 hover:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_14px_rgba(0,0,0,0.35)] active:scale-[0.98] motion-reduce:transition-none ${FOCUS_RING}`}
                style={{ backgroundColor: effectiveAccent }}
              >
                Done
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  )
}

export const UprizeOnboardingModal = memo(UprizeOnboardingModalImpl)
export default UprizeOnboardingModal
