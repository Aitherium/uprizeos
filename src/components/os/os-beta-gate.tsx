'use client'

import { useEffect, useState, type FormEvent } from 'react'

const OS_TIERS = [
  { id: 'uprizeos', label: 'UprizeOS' },
  { id: 'fairies', label: 'FAIRIES' },
  { id: 'aitheros', label: 'AitherOS' },
  { id: 'homeos', label: 'HearthOS' },
] as const

type OsTierId = (typeof OS_TIERS)[number]['id']

const TRUSTED_OPENAW_ORIGINS = new Set([
  'https://www.openaw.org',
  'https://openaw.org',
  'https://openaw-preview.aitherium.com',
])
const PASS_STORAGE_KEY = 'openaw_os_beta_pass'

function readAndStripHashPass(): string {
  if (typeof window === 'undefined') return ''
  try {
    const rawHash = window.location.hash || ''
    if (!rawHash.includes('os_beta_pass=')) return ''
    const params = new URLSearchParams(rawHash.replace(/^#/, ''))
    const pass = (params.get('os_beta_pass') || '').trim()
    params.delete('os_beta_pass')
    const nextHash = params.toString()
    const cleanUrl = window.location.pathname + window.location.search + (nextHash ? `#${nextHash}` : '')
    window.history.replaceState(null, '', cleanUrl)
    if (pass.startsWith('obp_')) {
      try {
        window.sessionStorage.setItem(PASS_STORAGE_KEY, pass)
      } catch {}
      return pass
    }
  } catch {}
  return ''
}

function readStoredPass(): string {
  if (typeof window === 'undefined') return ''
  try {
    const v = (window.sessionStorage.getItem(PASS_STORAGE_KEY) || '').trim()
    return v.startsWith('obp_') ? v : ''
  } catch {
    return ''
  }
}

export function OsBetaGate({ children }: { children: React.ReactNode }) {
  const [unlocked, setUnlocked] = useState(false)
  const [checking, setChecking] = useState(true)
  const [isEmbedded, setIsEmbedded] = useState(false)
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [selectedTiers, setSelectedTiers] = useState<OsTierId[]>(['uprizeos'])
  const [submitting, setSubmitting] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const embeddedNow =
      typeof window !== 'undefined' &&
      (window.parent !== window || new URLSearchParams(window.location.search).get('embed') === '1')
    setIsEmbedded(embeddedNow)

    const verifyPass = (candidatePass: string) => {
      const headers: Record<string, string> = { Accept: 'application/json' }
      if (candidatePass && candidatePass.startsWith('obp_')) {
        headers.Authorization = `Bearer ${candidatePass}`
      }
      return fetch('https://www.openaw.org/api/os-beta/status', {
        credentials: 'include',
        headers,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data || !data.ok) return false
          const granted: string[] = Array.isArray(data.granted_tiers) ? data.granted_tiers : []
          if (data.is_admin || (data.has_access && (granted.includes('uprizeos') || granted.includes('fairies') || granted.includes('aitheros') || granted.includes('homeos') || granted.includes('hearthos')))) {
            setUnlocked(true)
            return true
          }
          if (candidatePass) {
            try {
              window.sessionStorage.removeItem(PASS_STORAGE_KEY)
            } catch {}
          }
          return false
        })
        .catch(() => false)
    }

    const onMessage = (ev: MessageEvent) => {
      if (!active || !ev || !ev.data || typeof ev.data !== 'object') return
      if (!TRUSTED_OPENAW_ORIGINS.has(ev.origin)) return
      const payload = ev.data as { type?: string; pass?: string }
      if (payload.type === 'openaw:os-beta-pass' && typeof payload.pass === 'string' && payload.pass.startsWith('obp_')) {
        const cleanPass = payload.pass.trim()
        try {
          window.sessionStorage.setItem(PASS_STORAGE_KEY, cleanPass)
        } catch {}
        verifyPass(cleanPass).finally(() => {
          if (active) setChecking(false)
        })
      }
    }

    window.addEventListener('message', onMessage)

    const initialPass = readAndStripHashPass() || readStoredPass()
    if (embeddedNow && !initialPass && window.parent && window.parent !== window) {
      let refOrigin = ''
      try {
        refOrigin = document.referrer ? new URL(document.referrer).origin : ''
      } catch {}
      if (refOrigin && TRUSTED_OPENAW_ORIGINS.has(refOrigin)) {
        try {
          window.parent.postMessage({ type: 'uprize:request-os-beta-pass' }, refOrigin)
        } catch {}
      }
    }

    verifyPass(initialPass).finally(() => {
      if (active) setChecking(false)
    })

    return () => {
      active = false
      window.removeEventListener('message', onMessage)
    }
  }, [])

  function toggleTier(id: OsTierId) {
    setSelectedTiers((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((t) => t !== id) : prev
      }
      return [...prev, id]
    })
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault()
    const trimmed = email.trim()
    if (!trimmed) return
    setSubmitting(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const res = await fetch('https://www.openaw.org/api/os-beta/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          tiers: selectedTiers,
          use_case: note.trim() || undefined,
          source: 'uprize.aitherium.com',
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.ok) {
        throw new Error(data?.error?.message || 'Unable to submit invite request.')
      }
      setStatusMsg(`You are on the closed beta waitlist for ${selectedTiers.join(', ')} (${trimmed}).`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit invite request.')
    } finally {
      setSubmitting(false)
    }
  }

  if (unlocked) {
    return <>{children}</>
  }

  if (checking && isEmbedded) {
    return (
      <div
        data-os-beta-gate="checking"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#07080b]/95 p-6 text-slate-200"
        role="status"
      >
        <div className="text-center text-sm text-slate-400">Verifying openAW beta access…</div>
      </div>
    )
  }

  const handoffHref =
    typeof window !== 'undefined'
      ? `https://www.openaw.org/api/os-beta/handoff?return_to=${encodeURIComponent(window.location.href.split('#')[0])}`
      : 'https://www.openaw.org/api/os-beta/handoff?return_to=https%3A%2F%2Fuprize.aitherium.com%2F'

  return (
    <div
      data-os-beta-gate="invite-only"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#07080b]/95 p-6 text-slate-100 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="uprize-beta-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-emerald-400/30 bg-gradient-to-b from-[#0d141c] to-[#07080b] p-7 shadow-2xl">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-xs font-semibold tracking-wider text-emerald-300 uppercase">
          Closed Beta · Invite-Only
        </div>
        <h1 id="uprize-beta-title" className="text-2xl font-bold tracking-tight text-white">
          UprizeOS &amp; FAIRIES — Beta Invite-Only
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          HearthOS, AitherOS, UprizeOS, and FAIRIES are currently in closed invite-only beta. Request an invite below, or
          sign in and redeem your beta code on openAW.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <div className="mb-1.5 text-xs font-semibold text-slate-300">OS Editions</div>
            <div className="flex flex-wrap gap-2">
              {OS_TIERS.map((tier) => {
                const active = selectedTiers.includes(tier.id)
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => toggleTier(tier.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-400/20 text-emerald-200'
                        : 'border-white/15 bg-white/5 text-slate-400 hover:border-white/30'
                    }`}
                  >
                    {tier.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label htmlFor="uprize-beta-email" className="mb-1 block text-xs font-semibold text-slate-300">
              Email address
            </label>
            <input
              id="uprize-beta-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="uprize-beta-note" className="mb-1 block text-xs font-semibold text-slate-300">
              Team / use case (optional)
            </label>
            <input
              id="uprize-beta-note"
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Organization size, hardware, or deployment goals"
              className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-emerald-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:opacity-60"
          >
            {submitting ? 'Submitting invite request...' : 'Request Beta Invite'}
          </button>

          {statusMsg && (
            <p role="status" className="text-xs font-medium text-emerald-300">
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-rose-300">
              {errorMsg}
            </p>
          )}
        </form>

        <div className="mt-5 space-y-2.5 border-t border-white/10 pt-4">
          <a
            href={handoffHref}
            target={isEmbedded ? '_top' : undefined}
            rel={isEmbedded ? 'noopener noreferrer' : undefined}
            className="block w-full rounded-lg border border-emerald-400/45 bg-emerald-400/15 px-4 py-2 text-center text-xs font-semibold text-emerald-200 transition hover:bg-emerald-400/25"
          >
            Already signed in on openAW? Unlock with your account →
          </a>
          <a
            href="https://www.openaw.org/#os-beta"
            target={isEmbedded ? '_top' : undefined}
            rel={isEmbedded ? 'noopener noreferrer' : undefined}
            className="block w-full rounded-lg border border-sky-400/40 bg-sky-400/10 px-4 py-2 text-center text-xs font-semibold text-sky-200 transition hover:bg-sky-400/20"
          >
            Already have an invite code? Redeem on openAW →
          </a>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400">
            <a href="https://aitherium.com/uprizeos/" className="hover:text-white">
              UprizeOS Overview
            </a>
            <span>·</span>
            <a href="https://aitherium.com/homeos/" className="hover:text-white">
              HearthOS
            </a>
            <span>·</span>
            <a href="https://www.openaw.org/" className="hover:text-white">
              openAW Ask &amp; Homes
            </a>
          </div>
          {checking && <div className="text-center text-[11px] text-slate-500">Checking openAW beta invite status…</div>}
        </div>
      </div>
    </div>
  )
}
