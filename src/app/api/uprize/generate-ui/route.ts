import { NextRequest, NextResponse } from 'next/server'
import { handleGenerateUiPayload, type GenerateUiRequest } from '@/lib/generate-ui-core'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  let body: GenerateUiRequest = {}
  try {
    body = (await req.json()) as GenerateUiRequest
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid JSON body' },
      { status: 400 },
    )
  }

  const out = await handleGenerateUiPayload({
    body,
    headers: req.headers,
  })
  return NextResponse.json(out.json, { status: out.status, headers: out.headers })
}
