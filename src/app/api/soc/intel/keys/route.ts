import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { listIntelKeyStatus, setIntelKey, rotateIntelKey, rotationHistory } from '@/lib/soc/intel-keys'

export const dynamic = 'force-dynamic'

// Runtime API-key management for the live intel engine.
// GET  → masked status of every key (never returns raw key material)
// POST → set/update a key  { id, value }   (empty value = clear)
// PUT  → rotate a key      { id, value }   (v199 U7: replaced key's masked
//                                        tail + timestamp kept in a ledger)
// Keys live in data/intel-keys.json on the server (gitignored) and take
// effect on the NEXT lookup — no process restart needed.
// v67: writes require the SOC admin token when one is configured
// (x-soc-admin-token, timing-safe compare). Without a configured token the
// route stays open — the documented local-only training default.
function adminTokenConfigured(): string | undefined {
  const t = process.env.SOC_ADMIN_TOKEN
  return t && t.length >= 8 ? t : undefined
}

function adminDenied(req: Request): NextResponse | null {
  const adminToken = adminTokenConfigured()
  if (!adminToken) return null
  const presented = req.headers.get('x-soc-admin-token') ?? ''
  const a = Buffer.from(presented)
  const b = Buffer.from(adminToken)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'admin token required' }, { status: 403 })
  }
  return null
}

export async function GET() {
  return NextResponse.json(
    {
      keys: listIntelKeyStatus(),
      // v199 U7: masked rotation history per key (no raw material)
      rotations: Object.fromEntries(
        listIntelKeyStatus().map((k) => [k.id, rotationHistory(k.id)]),
      ),
      // BATCH 5: tells the client whether writes need a presented
      // token (the client NEVER reads the token from a NEXT_PUBLIC
      // var — the operator types it per-operation instead).
      adminTokenRequired: !!adminTokenConfigured(),
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}

export async function POST(req: Request) {
  const denied = adminDenied(req)
  if (denied) return denied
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

// v199 U7: rotate — the old key's masked tail lands in the ledger, the new
// key takes effect on the next lookup. Same admin gate as POST.
export async function PUT(req: Request) {
  const denied = adminDenied(req)
  if (denied) return denied
  const body = (await req.json().catch(() => null)) as { id?: string; value?: string } | null
  if (!body?.id || typeof body.value !== 'string' || !body.value.trim()) {
    return NextResponse.json({ error: 'id and value (non-empty) are required' }, { status: 400 })
  }
  if (body.value.length > 300) {
    return NextResponse.json({ error: 'key too long' }, { status: 400 })
  }
  const ok = rotateIntelKey(body.id, body.value)
  if (!ok) return NextResponse.json({ error: 'unknown key id' }, { status: 400 })
  return NextResponse.json({
    keys: listIntelKeyStatus(),
    rotations: { [body.id]: rotationHistory(body.id) },
  })
}
