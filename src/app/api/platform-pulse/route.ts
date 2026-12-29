import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * GET /api/platform-pulse
 * Lightweight runtime telemetry endpoint for Next.js web / Docker mode (1:1 contract with awnix-uprize-desktop).
 */
export async function GET() {
  const upstream = (process.env.UPRIZE_PULSE_URL || '').trim()
  if (upstream) {
    try {
      const res = await fetch(upstream, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(2000),
      })
      if (res.ok) {
        const data = await res.json()
        return NextResponse.json({ ok: true, ...data })
      }
    } catch {
      // fall through to clean baseline telemetry
    }
  }
  return NextResponse.json({
    ok: true,
    agents: { online: 3 },
    llm: { in_flight: 0 },
    gpu: { pools: [{ percent: 18 }] },
    services: {},
  })
}
