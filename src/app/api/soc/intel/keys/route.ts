import { NextResponse } from 'next/server'
import { listIntelKeyStatus, setIntelKey, rotateIntelKey, rotationHistory } from '@/lib/soc/intel-keys'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// Runtime API-key management for the live intel engine.
// GET  → masked status of every key (never returns raw key material)
// POST → set/update a key  { id, value }   (empty value = clear)
// PUT  → rotate a key      { id, value }   (v199 U7: replaced key's masked
//                                        tail + timestamp kept in a ledger)
// Keys live in data/intel-keys.json on the server (gitignored) and take
// effect on the NEXT lookup — no process restart needed.
// v223 (AUTH WALL): reads AND writes require a signed-in ADMIN session
// (guard auth: 'admin') — the shared admin-token gate is retired from
// routing; a learner has no path to key reads, sets or rotations.
function adminTokenConfigured(): string | undefined {
  const t = process.env.SOC_ADMIN_TOKEN
  return t && t.length >= 8 ? t : undefined
}

export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'intel-keys', auth: 'admin' })
  if (!g.ok) return g.response!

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
  // v223 AUTH WALL: role-gated (ADMIN) — the shared token gate retired.
  const g = await guard(req, { route: 'intel-keys-post', auth: 'admin', maxBodyBytes: 2048 })
  if (!g.ok) return g.response!
  const body = (g.body ?? {}) as { id?: string; value?: string }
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
  const g = await guard(req, { route: 'intel-keys-put', auth: 'admin', maxBodyBytes: 2048 })
  if (!g.ok) return g.response!
  const body = (g.body ?? {}) as { id?: string; value?: string }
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
