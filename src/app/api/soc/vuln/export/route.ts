import { NextResponse } from 'next/server'
import { vmExportCsv } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

// CSV export of the current findings inventory (reporting hand-off).
export async function GET() {
  try {
    const csv = await vmExportCsv()
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="cybersrange-soc-findings.csv"',
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[api/soc/vuln/export]', e)
    return NextResponse.json({ error: 'export failed' }, { status: 500 })
  }
}
