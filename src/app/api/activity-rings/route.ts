import { NextRequest, NextResponse } from 'next/server'
import { ACTIVITY_VERBS, type ActivityNode } from '@/lib/activity-rings'

export const dynamic = 'force-dynamic'

interface OsintFeedItem {
  title?: string
  source?: string
  link?: string
  risk_score?: number
}

/**
 * GET /api/activity-rings?mode=<verb>&device=<desktop|handheld|tv>
 *
 * Clean-room Apache-2.0 endpoint serving the 11-verb telescoping Activity Ring
 * tree. Optionally enriches News / Locate rings if `OSINT_FEED_URL` is configured.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url)
  const mode = (url.searchParams.get('mode') || 'watch').toLowerCase()
  const device = (url.searchParams.get('device') || 'desktop').toLowerCase()

  const liveExtras: Record<string, ActivityNode[]> = {}
  const headlines: Array<{ title: string; source: string; link?: string; riskScore: number }> = []
  let livePulseAvailable = false

  const feedUrl = (process.env.OSINT_FEED_URL || '').trim()
  if (feedUrl) {
    try {
      const res = await fetch(feedUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(2500),
      })
      if (res.ok) {
        const data = (await res.json()) as { results?: OsintFeedItem[] }
        const items = Array.isArray(data?.results) ? data.results : []
        if (items.length > 0) {
          livePulseAvailable = true
          for (const item of items.slice(0, 4)) {
            if (!item?.title) continue
            headlines.push({
              title: String(item.title).slice(0, 90),
              source: String(item.source || 'OSINT'),
              link: typeof item.link === 'string' ? item.link : undefined,
              riskScore: typeof item.risk_score === 'number' ? item.risk_score : 2,
            })
          }
          liveExtras.news = headlines.slice(0, 3).map((h, i) => ({
            id: `osint_news_${i}`,
            label: h.title.length > 32 ? `${h.title.slice(0, 31)}…` : h.title,
            hint: `Live · ${h.source}`,
            icon: h.riskScore >= 4 ? '▲' : '◉',
            kind: 'prompt',
            source: 'world',
            accent: h.riskScore >= 4 ? '#F97316' : '#38BDF8',
            prompt: `Verify and brief me on this lead (${h.source}): ${h.title}`,
          }))
        }
      }
    } catch {
      // stay resilient offline
    }
  }

  return NextResponse.json({
    ok: true,
    mode,
    device,
    livePulseAvailable,
    verbs: ACTIVITY_VERBS,
    liveExtras,
    headlines,
    worlds: [],
  })
}
