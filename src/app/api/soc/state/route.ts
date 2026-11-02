import { gzipSync } from 'node:zlib'
import { NextResponse } from 'next/server'
import { getFullState } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const state = await getFullState()
    // Gzip the state ourselves — the dev server does not compress responses,
    // and over the preview tunnel an uncompressed multi-hundred-KB JSON is the
    // difference between the app connecting instantly and hanging on "Connecting".
    const body = gzipSync(JSON.stringify(state), { level: 6 })
    return new Response(new Uint8Array(body), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Encoding': 'gzip',
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    console.error('[api/soc/state]', e)
    return NextResponse.json({ error: 'state unavailable' }, { status: 500 })
  }
}
