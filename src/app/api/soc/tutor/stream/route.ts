import { NextRequest, NextResponse } from 'next/server'
import { recordMentorTurn } from '@/lib/soc/mentor/tutor-session'
import { getFullState, redactAlert, type PlatformAlert } from '@/lib/soc/store'
import { runMentorTurn, type MentorInput } from '@/lib/soc/mentor/mentor-turn'
import { buildSnapshot, type TeachingMode, type Difficulty, type SimulatorContextSnapshot } from '@/lib/soc/mentor/context-snapshot'
import { targetsForView } from '@/lib/soc/mentor/anchors'
import { validateToolCall, toolSpec, siemQueryValid } from '@/lib/soc/mentor/tools'
import { createPending, executeConfirmation } from '@/lib/soc/mentor/confirmation'
import { frame, clampSpokenWords, wantsDeepExplanation, SPOKEN_MAX_WORDS, type SseEvent, type ToolCallEvent, type ToolResultEvent } from '@/lib/soc/voice/sse-protocol'
import { splitSpokenSentences } from '@/lib/soc/voice-pipeline'
import { runSiemQuery } from '@/lib/soc/shared/siem-query'
import { GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'
import { serverGuideGate } from '@/lib/soc/server-guide-gate'
// v211.1: platform guard — per-IP throttle (20 mentor turns/min) + a
// 64 KiB body cap. An SSE route: the guard runs BEFORE the stream is
// created, so a throttled client never opens a long-lived connection
// (the platform maxDuration cap bounds the stream once open).
import { guard } from '@/lib/soc/request-guard'

// ============================================================
// BlueTeamDeck SOC Simulator — v161 THE SSE MENTOR STREAM ROUTE (V4 Phase 1/2).
//
// POST /api/soc/tutor/stream
//   { question, view?, selection?, mode?, difficulty?, step?,
//     prevSpoken?, toolResults?, sessionId?, voice? }
// → text/event-stream of typed events (sse-protocol.ts):
//     spoken_delta → display_delta → tool_call / tool_result
//     → response_complete
//
// The execution order is the spec's §5E mandatory sequence:
//   1. generate the spoken channel first
//   2. emit spoken_delta as available, sentence-chunked
//   3. TTS starts on the first complete sentence (CLIENT side; the
//      route flushes each sentence the moment it is known)
//   4. display_delta continues streaming
//   5. tool calls flow through their validated workflow — Tier-1
//      emits tool_call for the client to execute visually; Tier-2
//      NEVER executes: the route creates the pending confirmation
//      and returns the confirmation REQUEST (the human confirms in
//      a separate interaction via /api/soc/tutor/confirm)
//   6. response_complete closes the turn with measured timings
//
// Deterministic offline: under NODE_ENV=test the mentor's LLM is
// off (aiJson → null) and the deterministic fallback answers —
// the SSE CONTRACT itself is what tests assert on.
// ============================================================

export const dynamic = 'force-dynamic'

/** how many chars of spoken text go in one spoken_delta frame */
const SPOKEN_FLUSH_CHARS = 80

interface StreamBody {
  question?: unknown
  view?: unknown
  selectionId?: unknown
  selectionKind?: unknown
  selectionLabel?: unknown
  mode?: unknown
  difficulty?: unknown
  step?: unknown
  prevSpoken?: unknown
  toolResults?: unknown
  sessionId?: unknown
  voice?: unknown
}

/** Collect the LIVE snapshot inputs from the store (server-side
 *  truth; the client's view claims are honored but its selection
 *  id is re-resolved here so a stale client cannot ghost-feed the
 *  model an alert that is not in the store). */
async function collectSnapshot(b: StreamBody): Promise<SimulatorContextSnapshot> {
  const state = await getFullState()
  const view = typeof b.view === 'string' ? b.view : 'triage'
  const selKind = typeof b.selectionKind === 'string' ? b.selectionKind : 'alert'
  const selId = typeof b.selectionId === 'string' ? b.selectionId : ''
  let alert: PlatformAlert | null = null
  if (selKind === 'alert' && selId) {
    const found = state.alerts.find((a) => a.id === selId) ?? null
    alert = found ? redactAlert({ ...found }) : null
  }
  const selLabel = alert ? `${alert.title}` : (typeof b.selectionLabel === 'string' ? b.selectionLabel : '')
  const MODULE_OF_VIEW: Record<string, string> = {
    triage: 'Detection & Response', incidents: 'Detection & Response', coldcase: 'Detection & Response',
    network: 'Telemetry Bench', mail: 'Telemetry Bench', terminal: 'Telemetry Bench',
    intel: 'Threat Ops', hunt: 'Threat Ops', detections: 'Threat Ops', vulns: 'Threat Ops',
    playbooks: 'Playbooks & Debrief', dashboard: 'Operations', home: 'Operations',
    academy: 'Academy', training: 'Training Lab', career: 'Career', frameworks: 'Frameworks', aar: 'After-Action', interview: 'Interview Room',
  }
  return buildSnapshot({
    view,
    moduleGroup: MODULE_OF_VIEW[view] ?? 'Operations',
    selection: { kind: selKind as 'alert' | 'incident' | 'email' | 'file' | 'intel' | 'hunt' | 'vuln' | 'none', id: selId, label: selLabel },
    alert: alert ? {
      id: alert.id, title: alert.title, severity: alert.severity, status: alert.status,
      type: alert.type, hostname: alert.hostname, username: alert.username,
      srcIP: alert.srcIP, dstIP: alert.dstIP, protocol: alert.protocol, mitreId: alert.mitreId,
      evidence: [
        alert.detectionRule ? `rule: ${alert.detectionRule}` : '',
        alert.rawLog ? `raw: ${alert.rawLog}` : '',
        alert.description || '',
        (alert.enrichment?.intelHits ?? []).slice(0, 3).map((h) => `intel: ${h.source} says ${h.verdict}`),
      ].flat().filter(Boolean) as string[],
    } : undefined,
    mode: (b.mode === 'hands-on' ? 'hands-on' : 'guided') as TeachingMode,
    difficulty: (['beginner', 'intermediate', 'advanced'].includes(String(b.difficulty)) ? String(b.difficulty) : 'beginner') as Difficulty,
    investigationStep: typeof b.step === 'number' ? b.step : undefined,
    // the live wire's latest rows (the store's newest alerts stand in
    // for module telemetry in the bounded snapshot)
    evidence: state.alerts.slice(0, 8).map((a) => ({
      source: a.source, ts: a.createdAt, text: `${a.title} — ${a.severity} — ${a.status ?? 'New'}`,
    })),
    // v198: the REAL anchor inventory for the learner's current view, from
    // the registry — the model's highlight_target requests were previously
    // blind (guideTargets: [] left it guessing at ids, which is why highlights
    // missed). targetsForView is the same list the DOM engine validates
    // against, so what the model sees is what can actually be spotlit.
    guideTargets: targetsForView(view),
    voice: typeof b.voice === 'object' && b.voice !== null ? (b.voice as { voice?: string; recognitionLang?: string }) : undefined,
  })
}

export async function POST(req: NextRequest) {
  // v211.1: throttle + cap BEFORE the stream is created. The guard already
  // parses the JSON body (the old code tolerated an empty/unreadable body
  // with a default {} — the guard's 400 is stricter but the client always
  // sends a JSON object; a plain 429/413/400 Response is returned instead
  // of opening an SSE stream).
  const gate = await guard(req, { route: 'tutor-stream', limit: 20, windowMs: 60_000, maxBodyBytes: 65_536 })
  if (!gate.ok) return gate.response!
  const body: StreamBody = (gate.body ?? {}) as StreamBody
  const question = typeof body.question === 'string' ? body.question.slice(0, 600).trim() : ''
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.slice(0, 80) : 'anon'

  // AUDIT 2026-12-31 (MUST 4): the tutor stream is AI coaching — it now
  // obeys the fail-closed server gate. An explicit OFF signal or an open
  // certification attempt refuses the stream BEFORE any model turn (the
  // audit found this surface had no guide check at all).
  const guideGate = await serverGuideGate({ clientMode: req.headers.get(GUIDE_MODE_HEADER), actor: gate.actor ?? null })
  if (guideGate.off) {
    return NextResponse.json({ ok: false, code: 'guide-off', error: 'Guide is OFF — the tutor is unavailable before you submit your verdict.' }, { status: 403 })
  }

  const encoder = new TextEncoder()
  const startedAt = Date.now()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false
      const send = (e: SseEvent) => {
        if (closed) return
        controller.enqueue(encoder.encode(`data: ${frame(e)}\n\n`))
      }
      const finish = () => {
        if (!closed) { closed = true; controller.close() }
      }

      try {
        if (question.length < 3) {
          send({ type: 'error', code: 'bad-question', message: 'a question of at least 3 characters is required' })
          finish()
          return
        }

        // ---- 1. snapshot + mentor turn (LLM or deterministic fallback) ----
        const snapshot = await collectSnapshot(body)
        const actorPrefix = gate.actor?.id ? `${gate.actor.id}:` : ''
        const persistedSessionId = sessionId !== 'anon' && actorPrefix && !sessionId.startsWith(actorPrefix)
          ? `${actorPrefix}${sessionId}`.slice(0, 120)
          : sessionId
        let prevSpoken = typeof body.prevSpoken === 'string' && body.prevSpoken.trim() ? body.prevSpoken.trim().slice(0, 500) : ''
        if (!prevSpoken && persistedSessionId !== 'anon') {
          try {
            const recent = await db.tutorSession.findFirst({
              where: { sessionId: persistedSessionId, closedAt: null },
              orderBy: { startedAt: 'desc' },
              select: { turns: true },
            })
            if (recent?.turns) {
              const parsed = JSON.parse(recent.turns) as Array<{ q?: unknown; spoken?: unknown }>
              const lastTurns = Array.isArray(parsed) ? parsed.slice(-3) : []
              const lastWithSpoken = [...lastTurns].reverse().find((t) => typeof t?.spoken === 'string' && t.spoken.trim())
              if (lastWithSpoken && typeof lastWithSpoken.spoken === 'string') {
                prevSpoken = lastWithSpoken.spoken.trim().slice(0, 500)
              }
            }
          } catch {
            // best-effort continuity lookup
          }
        }
        const toolResultsIn = Array.isArray(body.toolResults)
          ? (body.toolResults as Array<Record<string, unknown>>).slice(0, 4)
              .filter((r) => typeof r?.tool === 'string' && typeof r?.summary === 'string')
              .map((r) => ({ tool: String(r.tool).slice(0, 60), summary: String(r.summary).slice(0, 300) }))
          : undefined
        const input: MentorInput = {
          question,
          snapshot,
          prevTurn: prevSpoken ? { spoken: prevSpoken } : undefined,
          toolResults: toolResultsIn && toolResultsIn.length > 0 ? toolResultsIn : undefined,
        }
        const { data, source } = await runMentorTurn(input)

        // ---- 2. spoken channel first: clamp + flush by sentence ----
        const deep = wantsDeepExplanation(question)
        const clamped = clampSpokenWords(data.spoken, deep ? 220 : 55)
        const spokenText = clamped.text
        const sentences = splitSpokenSentences(spokenText)
        for (const s of sentences) {
          // sentence-chunked deltas: the client starts TTS on the first
          // complete sentence while later sentences still stream
          for (let i = 0; i < s.length; i += SPOKEN_FLUSH_CHARS) {
            const piece = s.slice(i, i + SPOKEN_FLUSH_CHARS)
            if (piece) send({ type: 'spoken_delta', text: piece })
          }
        }
        if (!sentences.length && spokenText.trim()) {
          // a single unbounded clause: one delta, still first
          send({ type: 'spoken_delta', text: spokenText })
        }
        const firstSpokenMs = Date.now() - startedAt

        // ---- 3. display channel ----
        let d = data.display
        while (d.length) {
          const chunk = d.slice(0, 400)
          d = d.slice(400)
          send({ type: 'display_delta', text: chunk })
        }

        // ---- 4. tool calls through their validated workflow ----
        const toolResults: ToolResultEvent[] = []
        for (const call of data.tools.slice(0, 4)) {
          const v = validateToolCall({ tool: call.tool, args: call.args })
          if (!v.ok) {
            toolResults.push({ type: 'tool_result', tool: call.tool, ok: false, summary: `rejected: ${v.reason ?? 'invalid'}` })
            continue
          }
          const spec = toolSpec(call.tool)!
          if (spec.tier === 1) {
            // Tier-1: the event goes to the client, which executes the
            // visual/read-only side against mounted UI. Read-only SIEM
            // runs execute HERE (server-authoritative, bounded):
            if (call.tool === 'run_readonly_siem_query') {
              const q = String(call.args.query ?? '')
              const check = siemQueryValid(q)
              if (!check.ok) {
                toolResults.push({ type: 'tool_result', tool: call.tool, ok: false, summary: `rejected: unknown ${check.unknown.join(', ')}` })
                continue
              }
              try {
                const state2 = await getFullState()
                const result = runSiemQuery(state2.alerts, q)
                toolResults.push({
                  type: 'tool_result', tool: call.tool, ok: true,
                  summary: result.ok ? `${result.rows.length} row${result.rows.length === 1 ? '' : 's'} matched — on your panel` : `no rows: ${result.error ?? 'empty'}`,
                  detail: { rows: result.rows.slice(0, 5) },
                })
              } catch (e) {
                toolResults.push({ type: 'tool_result', tool: call.tool, ok: false, summary: `query failed: ${e instanceof Error ? e.message : 'error'}` })
              }
              continue
            }
            // visual Tier-1 tools → the client executes them
            const tc: ToolCallEvent = { type: 'tool_call', tool: call.tool, args: call.args, tier: 1 }
            send(tc)
            toolResults.push({ type: 'tool_result', tool: call.tool, ok: true, summary: `${call.tool} → the client spotlight moved` })
          } else {
            // Tier-2: NEVER executed here. Create the pending
            // confirmation and return the confirmation REQUEST —
            // the human confirms in a SEPARATE interaction
            // (/api/soc/tutor/confirm), per §8's hard boundary.
            const created = createPending({
              sessionId, action: call.tool,
              targetId: String(call.args.target ?? call.args.targetId ?? ''),
              args: call.args,
            })
            if (!created.ok || !created.record) {
              toolResults.push({ type: 'tool_result', tool: call.tool, ok: false, summary: `rejected: ${created.reason ?? 'could not create confirmation'}` })
              continue
            }
            const tc: ToolCallEvent = {
              type: 'tool_call', tool: call.tool, args: call.args, tier: 2,
              confirmationId: created.record.id,
              confirmPrompt: `${spec.what} — target: ${created.record.targetId}. Consequence: ${spec.consequence}. This needs your confirmation.`,
            }
            send(tc)
            toolResults.push({ type: 'tool_result', tool: call.tool, ok: true, summary: 'awaiting your confirmation — nothing has executed' })
          }
        }
        for (const tr of toolResults) send(tr)

        // ---- 5. completion with measured timings ----
        send({
          type: 'response_complete',
          spoken: spokenText, display: data.display,
          turnId: `turn-${startedAt}`,
          firstSpokenMs, totalMs: Date.now() - startedAt,
          source,
        })
        // v161 §11: persist the turn to the TutorSession progress record
        // (best-effort — never blocks or breaks the learner's stream)
        void recordMentorTurn(
          {
            sessionId: persistedSessionId,
            view: snapshot.view,
            selectionId: snapshot.selection.id || null,
            mode: snapshot.mode,
            level: snapshot.difficulty,
          },
          { q: question, spoken: spokenText, stage: data.stage ?? snapshot.investigationStep ?? 1, at: new Date().toISOString() },
          { tier2Executed: false },
        )
        finish()
      } catch (e) {
        send({ type: 'error', code: 'stream-failed', message: e instanceof Error ? e.message : 'the mentor stream failed' })
        finish()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  })
}
