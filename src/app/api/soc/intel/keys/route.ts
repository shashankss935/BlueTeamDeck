import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { listIntelKeyStatus, setIntelKey } from '@/lib/soc/intel-keys'

export const dynamic = 'force-dynamic'

// Runtime API-key management for the live intel engine.
// GET  → masked status of every key (never returns raw key material)
// POST → set/update a key  { id, value }   (empty value = clear)
// Keys live in data/intel-keys.json on the server (gitignored) and take
// effect on the NEXT lookup — no process restart needed.
// v67: writes require the SOC admin token when one is configured
// (x-soc-admin-token, timing-safe compare). Without a configured token the
// route stays open — the documented local-only training default.
function adminTokenConfigured(): string | undefined {
  const t = process.env.SOC_ADMIN_TOKEN
  return t && t.length >= 8 ? t : undefined
}

export async function GET() {
  return NextResponse.json(
    { keys: listIntelKeyStatus() },
    { headers: { 'cache-control': 'no-store' } },
  )
}

export async function POST(req: Request) {
  const adminToken = adminTokenConfigured()
  if (adminToken) {
    const presented = req.headers.get('x-soc-admin-token') ?? ''
    const a = Buffer.from(presented)
    const b = Buffer.from(adminToken)
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'admin token required' }, { status: 403 })
    }
  }
  const body = (await req.json().catch(() => null)) as { id?: string; value?: string } | null
  if (!body?.id || typeof body.value !== 'string') {
    return NextResponse.json({ error: 'id and value are required' }, { status: 400 })
  }
  if (body.value.length > 300) {
    return NextResponse.json({ error: 'key too long' }, { status: 400 })
  }
  const ok = setIntelKey(body.id, body.value)
  if (!ok) return NextResponse.json({ error: 'unknown key id' }, { status: 400 })
  return NextResponse.json({ keys: listIntelKeyStatus() })
}
