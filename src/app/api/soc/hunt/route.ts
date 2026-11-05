import { NextRequest, NextResponse } from 'next/server'
import { huntAction, huntState } from '@/lib/soc/store'
import type { HuntCall, HuntOutcome } from '@/lib/soc/hunt'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json(await huntState(), { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[api/soc/hunt GET]', e)
    return NextResponse.json({ error: 'hunt state unavailable' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const r = await huntAction(body)
    return NextResponse.json(r, { status: r.ok ? 200 : 400, headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[api/soc/hunt POST]', e)
    return NextResponse.json({ ok: false, message: 'hunt action failed' }, { status: 500 })
  }
}
