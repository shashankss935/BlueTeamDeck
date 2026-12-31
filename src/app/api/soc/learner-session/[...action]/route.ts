// ============================================================
// v167 (P3) — /api/soc/learner-session/[...action]
// Per-learner investigation-session HTTP surface. Every action is
// scoped to (sessionId, scenarioId, attemptId) from the request
// body — the Prisma UNIQUE key enforces isolation server-side.
//
// Actions:
//   open            POST {scope}                  → session row upserted
//   pin             POST {scope, pin}             → evidence pinned (cap 20)
//   ticket          POST {scope, ticket}          → structured ticket saved
//   action          POST {scope, action}          → action recorded
//   chat            POST {scope, questionId}      → grounded verification reply
//   grade           POST {scope, verdict, blueprint} → deterministic rubric
//   snapshot        POST {scope}                  → hydrated artifacts
//   authority       GET                            → the L1/L2/L3 matrix
//   questions       GET                            → verification question list
// ============================================================
import { NextRequest, NextResponse } from 'next/server'
import {
  openSessionPersisted, pinEvidencePersisted, saveTicketPersisted, recordActivityPersisted,
  closeSessionPersisted, hydrateSession, gradeInvestigation, authorityOf, AUTHORITY_MATRIX,
  VERIFICATION_QUESTIONS, verificationReply, type SessionScope, type PinnedEvidence,
  type StructuredTicket, type GraderBlueprint,
} from '@/lib/soc/investigation-session'
// v211.1: platform guard — per-IP throttle + body cap for every POST.
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

function scopeOf(b: Record<string, unknown>): SessionScope | null {
  const sessionId = typeof b.sessionId === 'string' && b.sessionId.length >= 4 ? b.sessionId : null
  const scenarioId = typeof b.scenarioId === 'string' && b.scenarioId.length >= 2 ? b.scenarioId : null
  const attemptId = typeof b.attemptId === 'string' && b.attemptId.length >= 2 ? b.attemptId : null
  if (!sessionId || !scenarioId || !attemptId) return null
  const mode = b.mode === 'fresher' || b.mode === 'exam' ? b.mode : 'checklist'
  return { sessionId, scenarioId, attemptId, mode }
}

export async function GET(req: NextRequest) {
  const gate = await guard(req, { route: 'learner-session', auth: 'user', limit: 60, windowMs: 60_000 })
  if (!gate.ok) return gate.response!
  // searchParams via the raw URL — tests pass a plain Request without nextUrl
  const p = new URL(req.url).searchParams.get('action')
  if (p === 'authority') return NextResponse.json({ matrix: AUTHORITY_MATRIX })
  if (p === 'questions') {
    // the reply TEXT stays scenario-grounded but benign/hostile signal is
    // public metadata — the learner decides from the reply, not the flag
    return NextResponse.json({ questions: VERIFICATION_QUESTIONS.map((q) => ({ id: q.id, asker: q.asker, text: q.text })) })
  }
  return NextResponse.json({ error: 'unknown GET action' }, { status: 400 })
}

export async function POST(req: NextRequest) {
  // v211.1: platform guard — per-IP throttle (60/min: pin/ticket/action/chat
  // at human pace) + 512 KiB body cap before parsing (the guard's 400 on
  // invalid JSON replaces the old inline catch — same shape, stricter cap).
  // AUDIT 2026-12-31 (MUST 8): signed-in required, and every persisted
  // artifact is namespaced by the actor — the client-supplied
  // (sessionId, scenarioId, attemptId) triple alone can never reach
  // another account's session, even with identical values.
  const gate = await guard(req, { route: 'learner-session', auth: 'user', limit: 60, windowMs: 60_000, maxBodyBytes: 524_288 })
  if (!gate.ok) return gate.response!
  const actorId = gate.actor?.id ?? null
  if (!actorId) return NextResponse.json({ error: 'sign in required' }, { status: 401 })
  const b: Record<string, unknown> = (gate.body ?? {}) as Record<string, unknown>
  const action = typeof b.action === 'string' ? b.action : ''
  if (action === 'authority') return NextResponse.json({ matrix: AUTHORITY_MATRIX })

  const scope = scopeOf(b)
  if (!scope) return NextResponse.json({ error: 'sessionId, scenarioId and attemptId are required' }, { status: 400 })
  // the persisted key is actor-scoped: another account presenting the same
  // triple addresses a DIFFERENT namespace (reads find nothing, writes
  // land in their own namespace)
  const persisted: SessionScope = { ...scope, sessionId: `${actorId}:${scope.sessionId}` }

  try {
    switch (action) {
      case 'open': {
        await openSessionPersisted(persisted)
        return NextResponse.json({ ok: true, scope })
      }
      case 'export-md':
      case 'export-json': {
        // v173 (P5): case-study export from the hydrated persisted attempt
        const snap = await hydrateSession(persisted)
        if (!snap) return NextResponse.json({ error: 'nothing recorded for this attempt' }, { status: 404 })
        const { buildCaseStudyMarkdown, buildCaseStudyJson } = await import('@/lib/soc/case-study')
        const input = {
          scope: { ...scope },
          openedAt: new Date().toISOString(),
          ticket: snap.ticket,
          pins: snap.pins,
          actions: snap.actions,
          chat: snap.chat,
          grade: snap.grade as never,
          meta: { exportedAt: new Date().toISOString() },
        }
        if (action === 'export-md') {
          return new NextResponse(buildCaseStudyMarkdown(input), {
            headers: { 'content-type': 'text/markdown; charset=utf-8', 'content-disposition': `attachment; filename="case-study-${scope.attemptId}.md"` },
          })
        }
        return NextResponse.json({ ok: true, study: buildCaseStudyJson(input) })
      }
      case 'pin': {
        const pin = b.pin as Partial<PinnedEvidence> | undefined
        if (!pin || typeof pin.kind !== 'string' || typeof pin.label !== 'string') {
          return NextResponse.json({ error: 'pin.kind and pin.label are required' }, { status: 400 })
        }
        const relevance = pin.relevance === 'core' || pin.relevance === 'supporting' ? pin.relevance : 'noise'
        const p = await pinEvidencePersisted(persisted, {
          kind: pin.kind as PinnedEvidence['kind'],
          label: pin.label.slice(0, 120),
          detail: String(pin.detail ?? '').slice(0, 400),
          relevance,
        })
        return NextResponse.json({ ok: true, pin: p })
      }
      case 'ticket': {
        const t = b.ticket as Partial<StructuredTicket> | undefined
        if (!t) return NextResponse.json({ error: 'ticket is required' }, { status: 400 })
        const ticket: StructuredTicket = {
          who: String(t.who ?? '').slice(0, 80),
          what: String(t.what ?? '').slice(0, 200),
          when: String(t.when ?? '').slice(0, 60),
          where: String(t.where ?? '').slice(0, 120),
          why: String(t.why ?? '').slice(0, 300),
          iocs: Array.isArray(t.iocs) ? (t.iocs as unknown[]).slice(0, 10).map(String) : [],
          nextAction: String(t.nextAction ?? '').slice(0, 120),
        }
        await saveTicketPersisted(persisted, ticket)
        return NextResponse.json({ ok: true, ticket })
      }
      case 'action': {
        const a = typeof b.do === 'string' ? b.do : ''
        if (!a) return NextResponse.json({ error: 'do is required' }, { status: 400 })
        const auth = authorityOf(a)
        // over-authority actions are RECORDED (they feed the grader's
        // over-containment penalty) but flagged back to the learner
        await recordActivityPersisted(persisted, 'action', a)
        return NextResponse.json({ ok: true, authority: auth ?? null, warning: auth?.cls === 'escalate-only' ? 'escalate-only action recorded — expect an over-containment penalty at grading' : null })
      }
      case 'chat': {
        const qid = typeof b.questionId === 'string' ? b.questionId : ''
        const q = verificationReply(qid)
        if (!q) return NextResponse.json({ error: 'unknown questionId' }, { status: 400 })
        await recordActivityPersisted(persisted, 'chat', qid)
        return NextResponse.json({ ok: true, asker: q.asker, text: q.text, reply: q.reply })
      }
      case 'grade': {
        const snap = await hydrateSession(persisted)
        const blueprint = b.blueprint as GraderBlueprint | undefined
        if (!blueprint || !Array.isArray(blueprint.coreEvidenceKinds)) {
          return NextResponse.json({ error: 'blueprint (expectedVerdict + evidence kinds) is required' }, { status: 400 })
        }
        const ticket = (snap?.ticket ?? { who: '', what: '', when: '', where: '', why: '', iocs: [], nextAction: '' }) as StructuredTicket
        const verdict = typeof b.verdict === 'string' ? b.verdict : 'INSUFFICIENT'
        const grade = gradeInvestigation({
          ticket,
          verdict,
          pinned: snap?.pins ?? [],
          actions: snap?.actions ?? [],
          blueprint,
        })
        await closeSessionPersisted(persisted, grade)
        return NextResponse.json({ ok: true, grade })
      }
      case 'snapshot': {
        const snap = await hydrateSession(persisted)
        return NextResponse.json({ ok: true, snapshot: snap })
      }
      case 'reset': {
        // replay: same learner+scenario, caller mints a NEW attemptId;
        // this drops only the current attempt's artifacts
        const { resetAttempt } = await import('@/lib/soc/investigation-session')
        return NextResponse.json({ ok: resetAttempt(persisted) })
      }
      default:
        return NextResponse.json({ error: 'unknown action' }, { status: 400 })
    }
  } catch (e) {
    console.error('[api/soc/learner-session]', e)
    return NextResponse.json({ error: 'session action failed' }, { status: 500 })
  }
}
