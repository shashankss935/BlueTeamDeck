import { NextRequest, NextResponse } from 'next/server'
import { userForRequest } from '@/lib/soc/auth'
import { certificatesFor } from '@/lib/soc/academy-user'
import { examMetaById } from '@/lib/soc/academy-exam-registry'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

/**
 * v213 (G3) — the signed-in learner's certificate wallet. Per-user by
 * construction (the Certificate rows are keyed by userId); anonymous
 * requests get an honest 401 — a certificate needs a holder.
 *
 * GET → { ok, certificates: [{ id, name, courseCode, examName, examTier,
 *        scorePct, scaledScore, issuedAt }] } newest first. `id` is the
 * public credential id: /verify/<id> proves it to anyone.
 */
export async function GET(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'certificates', auth: 'user' })
  if (!g.ok) return g.response!

  const actor = await userForRequest(req)
  if (!actor) return NextResponse.json({ ok: false, message: 'sign in required' }, { status: 401 })
  if (actor.isGuest) return NextResponse.json({ ok: true, certificates: [], guest: true, message: 'Certificates need a full learner account — guest progress is temporary.' })
  const rows = await certificatesFor(actor)
  return NextResponse.json({
    ok: true,
    certificates: rows.map((r) => {
      const meta = examMetaById(r.examId as never)
      return {
        id: r.id,
        name: r.name,
        courseCode: r.courseCode,
        examName: meta?.name ?? r.examId,
        examTier: meta?.tier ?? '',
        scorePct: r.score,
        scaledScore: r.scaledScore,
        issuedAt: r.issuedAt.toISOString(),
      }
    }),
  })
}
