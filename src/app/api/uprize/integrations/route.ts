import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

interface ProbeSummary {
  configured: boolean
  healthy: boolean
  status: number
  url: string
  repo: string
  detail: string
  oidcIssuer?: string
}

async function probeUrl(url: string, timeoutMs = 2500): Promise<{ ok: boolean; status: number; text: string }> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json,text/html' },
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = (await res.text().catch(() => '')).slice(0, 400)
    return { ok: res.status >= 200 && res.status < 400, status: res.status, text }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      text: err instanceof Error ? err.message : 'unreachable',
    }
  }
}

/**
 * GET /api/uprize/integrations
 *
 * Read-only protocol discovery probe for OccupySaaS stack integrations
 * wired into UprizeOS (ZeroAuthy OIDC IdP + SalesCompel CRM + urbot).
 * Probes ONLY server-configured URLs (SSRF-safe) and never exposes secrets.
 */
export async function GET() {
  const zeroauthyUrl = (process.env.ZEROAUTHY_URL || 'https://zeroauthy.aitherium.com').replace(/\/$/, '')
  const salescompelUrl = (process.env.SALESCOMPEL_URL || 'https://crm.aitherium.com').replace(/\/$/, '')

  const [zaHealth, scRoot] = await Promise.all([
    probeUrl(`${zeroauthyUrl}/healthz`, 2600),
    probeUrl(`${salescompelUrl}/`, 2600),
  ])

  const zeroauthy: ProbeSummary = {
    configured: Boolean(zeroauthyUrl),
    healthy: zaHealth.ok,
    status: zaHealth.status,
    url: zeroauthyUrl,
    repo: 'https://github.com/occupysaas/zeroauthy',
    oidcIssuer: zeroauthyUrl,
    detail: zaHealth.ok ? 'ZeroAuthy OIDC/SAML/MFA healthy (/healthz)' : `Probe returned HTTP ${zaHealth.status || 0}`,
  }

  const salescompel: ProbeSummary = {
    configured: Boolean(salescompelUrl),
    healthy: scRoot.ok,
    status: scRoot.status,
    url: salescompelUrl,
    repo: 'https://github.com/occupysaas/salescompel',
    detail: scRoot.ok ? 'SalesCompel Sovereign CRM online (OAuth PKCE + REST)' : `Probe returned HTTP ${scRoot.status || 0}`,
  }

  return NextResponse.json(
    {
      ok: true,
      workspace: 'ws_occupysaas',
      tenant: 'tnt_occupysaas',
      zeroauthy,
      salescompel,
      urbot: {
        repo: 'https://github.com/Aitherium/uprizeos/tree/main/urbot',
        discordInvite: 'https://discord.gg/zSvECrMjE',
        commands: ['/uprize onboard', '/uprize status', '/uprize build-ui', '/uprize claim', '/uprize dispatch'],
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
