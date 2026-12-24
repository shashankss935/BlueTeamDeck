import { NextRequest, NextResponse } from 'next/server'
import { getVmFindingDetail } from '@/lib/soc/store'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// Full finding detail (plugin output, references, activity, remediation
// guidance) — the wire payload keeps these heavy fields out.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(_req, { route: 'vuln-id', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    const { id } = await params
    const detail = await getVmFindingDetail(id)
    if (!detail) return NextResponse.json({ error: 'finding not found' }, { status: 404 })
    return NextResponse.json(detail)
  } catch (e) {
    console.error('[api/soc/vuln/[id]]', e)
    return NextResponse.json({ error: 'detail unavailable' }, { status: 500 })
  }
}
