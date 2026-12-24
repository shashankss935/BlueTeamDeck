import { gzipSync } from 'node:zlib'
import { NextResponse } from 'next/server'
import { vmStateExport } from '@/lib/soc/store'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// Lightweight VM-only poll: the client hits this every ~2s while scans are
// running so progress bars move live without pulling the full platform state.
export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'vm-tick', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    const vm = await vmStateExport()
    // v211.1 gzip fix: manual gzip broke Vercel — the proxy strips the
    // manually-set Content-Encoding header but passes the gzipped body
    // through, so clients got gzip bytes as "application/json" and every
    // parse failed (same bug class as /api/soc/state). OPT-IN via
    // BTD_STATE_GZIP=1 for the dev/preview-tunnel host where the dev
    // server does not compress; real hosts compress themselves.
    if (process.env.BTD_STATE_GZIP === '1') {
      const body = gzipSync(JSON.stringify(vm), { level: 6 })
      return new Response(new Uint8Array(body), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Encoding': 'gzip',
          'Cache-Control': 'no-store',
        },
      })
    }
    return new NextResponse(JSON.stringify(vm), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[api/soc/vm/tick]', e)
    return NextResponse.json({ error: 'vm state unavailable' }, { status: 500 })
  }
}
