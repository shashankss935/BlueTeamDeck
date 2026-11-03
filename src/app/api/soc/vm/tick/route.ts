import { gzipSync } from 'node:zlib'
import { NextResponse } from 'next/server'
import { vmStateExport } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

// Lightweight VM-only poll: the client hits this every ~2s while scans are
// running so progress bars move live without pulling the full platform state.
export async function GET() {
  try {
    const vm = await vmStateExport()
    const body = gzipSync(JSON.stringify(vm), { level: 6 })
    return new Response(new Uint8Array(body), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Encoding': 'gzip',
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[api/soc/vm/tick]', e)
    return NextResponse.json({ error: 'vm state unavailable' }, { status: 500 })
  }
}
