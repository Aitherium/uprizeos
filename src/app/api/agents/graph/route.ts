import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const DEFAULT_GRAPH = {
  live: false,
  nodes: [
    { id: 't1', title: 'Coordinate voice + keyboard shell routing', cluster: 'orchestrator', status: 'in_progress', source: 'local' },
    { id: 't2', title: 'Compile dynamic A2UI v0.9 app windows', cluster: 'builder', status: 'in_progress', source: 'local' },
    { id: 't3', title: 'Plan OccupySaaS open-source milestone tasks', cluster: 'planner', status: 'in_progress', source: 'local' },
    { id: 't4', title: 'Synthesize cited dossier from live feeds', cluster: 'researcher', status: 'open', source: 'local' },
    { id: 't5', title: 'Verify UI accessibility & keyboard navigation', cluster: 'verifier', status: 'in_progress', source: 'local' },
    { id: 't6', title: 'Watch OSINT global earth feed signals', cluster: 'monitor', status: 'open', source: 'local' },
    { id: 't7', title: 'Draft interactive spatial UI components', cluster: 'creator', status: 'open', source: 'local' },
  ],
  edges: [
    { from: 't1', to: 't2', kind: 'delegates' },
    { from: 't1', to: 't3', kind: 'delegates' },
    { from: 't3', to: 't4', kind: 'delegates' },
    { from: 't2', to: 't5', kind: 'verifies' },
    { from: 't1', to: 't6', kind: 'monitors' },
    { from: 't3', to: 't7', kind: 'delegates' },
  ],
}

export async function GET() {
  const upstream = (process.env.UPRIZE_AGENT_GRAPH_URL || '').trim()
  if (upstream) {
    try {
      const res = await fetch(upstream, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(2500),
      })
      if (res.ok) {
        const data = await res.json()
        return NextResponse.json({ ...data, live: true })
      }
    } catch {
      // fall through to clean default topology
    }
  }
  return NextResponse.json(DEFAULT_GRAPH)
}
