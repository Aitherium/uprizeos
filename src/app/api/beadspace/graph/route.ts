import { NextResponse } from 'next/server'
import { GET as getAgentsGraph } from '../../agents/graph/route'

export const dynamic = 'force-dynamic'

/**
 * GET /api/beadspace/graph
 * Parity alias for /api/agents/graph returning both graph topology and summary metadata.
 */
export async function GET() {
  const baseRes = await getAgentsGraph()
  try {
    const data = (await baseRes.json()) as {
      nodes?: Array<{ status?: string }>
      edges?: unknown[]
      live?: boolean
    }
    const nodes = Array.isArray(data?.nodes) ? data.nodes : []
    const active = nodes.filter((n) => n?.status === 'in_progress').length
    return NextResponse.json({
      ...data,
      meta: {
        total: nodes.length,
        active,
        open: nodes.filter((n) => n?.status === 'open').length,
      },
    })
  } catch {
    return baseRes
  }
}
