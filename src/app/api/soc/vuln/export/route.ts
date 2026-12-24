import { NextResponse } from 'next/server'
import { vmExportCsv } from '@/lib/soc/store'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// CSV export of the current findings inventory (reporting hand-off).
export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'vuln-export', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    const csv = await vmExportCsv()
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="blueteamdeck-findings.csv"',
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[api/soc/vuln/export]', e)
    return NextResponse.json({ error: 'export failed' }, { status: 500 })
  }
}
