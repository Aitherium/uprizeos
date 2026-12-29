import { NextRequest, NextResponse } from 'next/server'
import { runEdgeTriage, type EdgeTriageRequest } from '@/lib/edge-triage'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  let body: Partial<EdgeTriageRequest> = {}
  try {
    body = (await req.json()) as Partial<EdgeTriageRequest>
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 })
  }

  const out = await runEdgeTriage({
    target: (body.target || 'swarm100k') as EdgeTriageRequest['target'],
    items: Array.isArray(body.items) ? body.items : [],
    prompt: typeof body.prompt === 'string' ? body.prompt : undefined,
    contextEnvelope: body.contextEnvelope,
  })
  return NextResponse.json(out, { status: out.status })
}
