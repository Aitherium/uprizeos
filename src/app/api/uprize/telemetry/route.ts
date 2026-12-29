import { NextResponse } from 'next/server'
import { collectEdgeTelemetry } from '@/lib/edge-triage'

export const dynamic = 'force-dynamic'

export async function GET() {
  const telemetry = await collectEdgeTelemetry()
  return NextResponse.json(telemetry, { status: 200 })
}
