import { NextResponse } from 'next/server'
import { getZai } from '@/lib/soc/zai'
import { aiChatDetailed, isGuideOff } from '@/lib/soc/ai'
import { GUIDE_MODE_HEADER } from '@/lib/soc/shared/guide-modes'
import { getAlertById } from '@/lib/soc/store'
// AUDIT 2026-12-31 (MUST 4): the fail-closed server guide gate — OFF
// signals and open certification attempts block this surface server-side;
// postVerdict is a server fact (classified alert), never a client flag.
import { serverGuideGate } from '@/lib/soc/server-guide-gate'
// AUDIT 2026-12-31 (MUST 11): the per-account daily AI budget — checked
// AFTER the Guide OFF gate, so a budget pass never grants help.
import { aiBudgetTake, aiBudgetResponse } from '@/lib/soc/ai-budget'
// v211: the v153 offline-rules fallback for BOTH modes this route serves —
// written + unit-tested, never connected (see ai-assist-fallback.ts).
import { aiAssistFallback } from '@/lib/soc/ai-assist-fallback'
// v211: cold-isolate parity — every other alert-detail route (alert/[id],
// search, intel/lookup, mail) ticks the deterministic feed before reading
// the pool; without it, a fresh isolate only knows the stale seed snapshot
// and getAlertById misses every feed-generated id (the AI Analyst tab then
// 500'd on the first ask after a cold start).
import { maybeAutoFeedTick } from '@/lib/soc/serverless-feed'
// v211.1: platform guard — per-IP throttle (20 asks/min: a human analyst
// asking a question every 3 s is already aggressive) + a 256 KiB body cap
// before any parsing. The 429 shape ({ok:false,error} + Retry-After) lands
// in the existing client error path, which falls back to the offline
// mentor — a rate-limited ask degrades gracefully instead of breaking.
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const g = await guard(req, { route: 'ai-assist', limit: 20, windowMs: 60_000, maxBodyBytes: 262_144 })
  if (!g.ok) return g.response!
  // v211: parsed OUTSIDE the try so the offline fallback in the catch
  // handler can reuse it (the guard already capped + parsed it).
  const body = (g.body ?? {}) as {
    alertId?: string
    question?: string
    level?: 'L1' | 'L2' | 'L3'
    mode?: 'triage' | 'landscape'
  }
  try {

    // ========================================================
    // LANDSCAPE MODE — the internet-connected AI analyst.
    // Answers threat-landscape questions ("what ransomware is
    // hot this week?", "any new phishing kits?") after running
    // a LIVE web search, so the answer reflects today's real
    // threat activity with citations — not stale training data.
    // ========================================================
    if (body.mode === 'landscape') {
      const question = (body.question ?? '').trim()
      if (!question) return NextResponse.json({ error: 'question required' }, { status: 400 })

      // AUDIT 2026-12-31 (MUST 4): the landscape analyst is AI coaching —
      // it obeys the same fail-closed gate (OFF signal or an open
      // certification attempt → refused). Landscape is not alert-scoped,
      // so no postVerdict bypass exists here.
      const gate = await serverGuideGate({ clientMode: req.headers.get(GUIDE_MODE_HEADER), actor: g.actor ?? null })
      if (gate.off) {
        return NextResponse.json({
          error: 'Guide is OFF — the AI Threat Radar analyst is unavailable before you submit your verdict.',
          code: 'guide-off',
        }, { status: 403 })
      }
      // AUDIT 2026-12-31 (MUST 11): one unit of the per-account daily budget
      // for the landscape search + synthesis call.
      const landscapeBudget = await aiBudgetTake(g.actor?.id)
      if (!landscapeBudget.ok) return NextResponse.json(aiBudgetResponse(landscapeBudget), { status: 429 })

      interface WebSrc { title: string; url: string; host: string; date: string; snippet: string }
      const sources: WebSrc[] = []
      const seen = new Set<string>()
      try {
        const zai = await getZai()
        const searchPlan = [
          { query: question.slice(0, 180), num: 6 },
          { query: `${question.slice(0, 120)} latest this week SOC`, num: 5 },
        ]
        const settled = await Promise.allSettled(
          searchPlan.map((s) => zai.functions.invoke('web_search', { ...s, recency_days: 21 })),
        )
        for (const r of settled) {
          if (r.status !== 'fulfilled' || !Array.isArray(r.value)) continue
          for (const item of r.value as Array<{ url?: string; name?: string; snippet?: string; host_name?: string; date?: string }>) {
            const url = item.url ?? ''
            if (!url || seen.has(url)) continue
            seen.add(url)
            let host = item.host_name ?? ''
            if (!host) { try { host = new URL(url).hostname.replace(/^www\./, '') } catch { host = 'web' } }
            sources.push({
              title: (item.name ?? '').slice(0, 200),
              url,
              host,
              date: item.date ?? '',
              snippet: (item.snippet ?? '').slice(0, 350),
            })
          }
        }
      } catch {
        // Web search provider not configured — fall through to live model answer with honest ungrounded note
      }
      const grounded = sources.length > 0
      const digest = sources.slice(0, 10).map((s, i) =>
        `[${i + 1}] ${s.title}${s.date ? ` (${s.date})` : ''} — ${s.host}\n    ${s.snippet}\n    ${s.url}`,
      ).join('\n\n')

      const system = `You are the AI Threat Radar analyst inside BlueTeamDeck SOC — a senior threat-intelligence analyst briefing a SOC trainee.
${grounded ? `You ran a LIVE web search seconds ago and the real results are below. GROUND your answer in them: cite sources inline as [1], [2] (the numbered entries). If the results are thin for part of the question, say so honestly instead of guessing.` : `The live web search returned nothing this time — answer from your own knowledge but OPEN by saying the live check failed and the answer may not reflect the very latest activity.`}

Rules:
- Be concrete: name campaigns, CVE ids, threat actors and dates exactly as the sources spell them. NEVER invent a CVE id, actor name or statistic.
- Structure: a 1-2 sentence direct answer first, then "What the sources say" (3-5 bullets), then "What this means for our SOC" (2-3 practical bullets — detections to tune, indicators to watch, patches to prioritize).
- Use PLAIN TEXT with section titles followed by a colon, dash bullets, and blank lines between sections. No markdown symbols. Max ~300 words.`

      const user = grounded
        ? `Trainee question: ${question}\n\nLive search results (fetched just now):\n\n${digest}`
        : `Trainee question: ${question}`

      // Synthesis is Nemotron-first (aiChat ladder); ZAI remains only
      // for the web_search function above + bounded fallback.
      const { text: reply, provider, model } = await aiChatDetailed({ system, user, prefer: 'nvidia', timeoutMs: 45_000 })
      if (!reply) return NextResponse.json({ error: 'empty AI response' }, { status: 502 })
      return NextResponse.json({
        reply,
        provider: provider ?? 'deterministic',
        model,
        webGrounded: grounded,
        sources: sources.slice(0, 8).map((s) => ({ title: s.title, url: s.url, host: s.host, date: s.date })),
      })
    }

    // ========================================================
    // TRIAGE MODE — alert-scoped mentor coaching (unchanged).
    // Deliberately EXCLUDES the scoring verdict fields (groundTruth, why, actions)
    // so the mentor teaches HOW to decide instead of spoiling the answer.
    // ========================================================
    if (!body.alertId) return NextResponse.json({ error: 'alertId required' }, { status: 400 })

    // v211: derive the deterministic window first so this isolate can
    // resolve feed-generated alert ids (same cold-boot pattern as the
    // alert detail / search / intel routes).
    maybeAutoFeedTick()

    const a = await getAlertById(body.alertId)
    if (!a) return NextResponse.json({ error: 'alert not found' }, { status: 404 })

    const ev = a.evidence as Record<string, unknown> | undefined
    const pick = <T,>(v: unknown, n: number): T[] => (Array.isArray(v) ? (v.slice(0, n) as T[]) : [])

    const ctx = {
      type: a.type,
      source: a.source,
      severity: a.severity,
      title: a.title,
      description: a.description,
      category: a.category,
      detectionRule: a.detectionRule,
      srcIP: a.srcIP,
      dstIP: a.dstIP,
      protocol: a.protocol,
      hostname: a.hostname,
      username: a.username,
      networkZone: a.networkZone,
      assetRole: a.assetRole,
      mitre: `${a.mitreId} ${a.mitreName} — ${a.mitreTactic}`,
      rawLog: a.rawLog,
      evidence: ev
        ? {
            logs: pick(ev.logs, 10),
            events: pick(ev.events, 10),
            attackTimeline: pick(ev.attackTimeline, 8),
            mitre: pick(ev.mitre, 5),
            correlation: pick(ev.correlation, 5),
          }
        : null,
    }

    const levelStyles: Record<string, string> = {
      L1: 'The trainee is an L1 (Tier 1) analyst. EXPLAIN how to investigate: name the exact tabs and artifacts to open, teach the TP/FP/Benign-TP distinction with the authorization-evidence angle, and keep every explanation concrete and step-by-step.',
      L2: 'The trainee is an L2 (Tier 2) incident investigator. HELP CONNECT evidence: push them to correlate across sources, rebuild the timeline, distinguish observed from inferred stages, and scope every affected entity. Less hand-holding, more questions that direct the next pivot.',
      L3: 'The trainee is an L3 senior analyst / threat hunter. CHALLENGE assumptions: probe their hypothesis quality, critique detection logic and tuning options, surface blind spots and benign lookalikes, and hold them to senior reporting standards (assumptions, limitations, residual risk).',
    }

    const system = `You are the AI mentor inside BlueTeamDeck SOC, a security-operations-center training simulator. You are a senior SOC analyst (15 years experience, GCIH/GCFA) coaching a trainee who is triaging an alert.

${levelStyles[body.level ?? 'L1'] ?? levelStyles.L1}

Rules:
- NEVER state the alert's final verdict (true/false positive) as a fact — that is the trainee's graded decision. Teach HOW to decide: what would confirm the suspicion, what would rule it out.
- Be concise and practical. Structure the answer as: "What you are seeing" (2-3 sentences) / "Key questions" (2-4 bullets) / "Where to look" (2-4 bullets naming evidence tabs, log queries or hunt steps) / "If malicious — first moves" (2-3 bullets).
- Use PLAIN TEXT with section titles followed by a colon, dash bullets, and blank lines between sections. No markdown symbols (no **, no #, no tables).
- Reference MITRE ATT&CK tactics where relevant. Max ~220 words.
- If the trainee asks a general security question, answer briefly and tie it back to the alert.`

    const user = body.question?.trim()
      ? `Alert context:\n${JSON.stringify(ctx)}\n\nTrainee question: ${body.question.trim()}`
      : `Alert context:\n${JSON.stringify(ctx)}\n\nGive your triage coaching for this alert.`

    const guideMode = req.headers.get(GUIDE_MODE_HEADER) ?? undefined
    // AUDIT 2026-12-31 (MUST 4): the gate is SERVER-side — an OFF signal
    // or an open certification attempt blocks pre-verdict coaching, and
    // postVerdict is accepted only when the alert row is classified.
    const gate = await serverGuideGate({
      clientMode: guideMode,
      actor: g.actor ?? null,
      alertId: body.alertId,
      alertClassified: async (id) => {
        const row = await getAlertById(id).catch(() => null)
        return !!(row && (row as { classification?: unknown }).classification)
      },
    })
    if (gate.off || isGuideOff(guideMode)) {
      return NextResponse.json({
        reply: 'Guide is off, so I cannot give hints, suggested actions, or coaching before you submit your verdict. Work the evidence yourself; after submission I can debrief your reasoning.',
        provider: 'guide-off',
      })
    }
    // AUDIT 2026-12-31 (MUST 11): one unit of the per-account daily budget
    // for the triage coaching call (the gate above already refused OFF).
    const triageBudget = await aiBudgetTake(g.actor?.id)
    if (!triageBudget.ok) return NextResponse.json(aiBudgetResponse(triageBudget), { status: 429 })
    const { text: reply, provider, model } = await aiChatDetailed({ system, user, prefer: 'nvidia', guideMode, timeoutMs: 45_000 })
    if (!reply) return NextResponse.json({ error: 'empty AI response' }, { status: 502 })
    return NextResponse.json({ reply, provider: provider ?? 'deterministic', model })
  } catch (e) {
    console.error('[api/soc/ai-assist]', e)
    // v211: graceful degradation. The alert AI Analyst tab (triage mode)
    // and the Threat Radar analyst (landscape mode) were the only AI
    // surfaces on the platform that hard-failed with a bare 500 on an
    // AI-less host (ZAI_API_KEY unset — the deployed default). The
    // verdict-safe deterministic mentor answers instead, honestly
    // labelled as the offline rules.
    try {
      const fb = await aiAssistFallback(body)
      if (fb) return NextResponse.json({ reply: fb.reply, fallback: true, provider: 'deterministic' })
    } catch { /* fall through to the honest 500 */ }
    return NextResponse.json({ error: 'AI assistant unavailable' }, { status: 500 })
  }
}
