'use client'

import { useEffect, useState, type FormEvent } from 'react'

const OS_TIERS = [
  { id: 'uprizeos', label: 'UprizeOS' },
  { id: 'fairies', label: 'FAIRIES' },
  { id: 'aitheros', label: 'AitherOS' },
  { id: 'homeos', label: 'HomeOS' },
] as const

type OsTierId = (typeof OS_TIERS)[number]['id']

export function OsBetaGate({ children }: { children: React.ReactNode }) {
  const [unlocked, setUnlocked] = useState(false)
  const [checking, setChecking] = useState(true)
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [selectedTiers, setSelectedTiers] = useState<OsTierId[]>(['uprizeos'])
  const [submitting, setSubmitting] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetch('https://www.openaw.org/api/os-beta/status', {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data || !data.ok) return
        const granted: string[] = Array.isArray(data.granted_tiers) ? data.granted_tiers : []
        if (data.is_admin || (data.has_access && (granted.includes('uprizeos') || granted.includes('fairies')))) {
          setUnlocked(true)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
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
          HomeOS, AitherOS, UprizeOS, and FAIRIES are currently in closed invite-only beta. Request an invite below, or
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
            href="https://www.openaw.org/#os-beta"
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
              HomeOS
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
