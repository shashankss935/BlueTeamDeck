import { NextResponse } from 'next/server'
import ZAI from 'z-ai-web-dev-sdk'
import { getAlertById } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// AI SOC mentor — coaches the trainee through triage of a specific alert.
// Deliberately EXCLUDES the scoring verdict fields (groundTruth, why, actions)
// so the mentor teaches HOW to decide instead of spoiling the answer.
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { alertId?: string; question?: string; level?: 'L1' | 'L2' | 'L3' }
    if (!body.alertId) return NextResponse.json({ error: 'alertId required' }, { status: 400 })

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

    const system = `You are the AI mentor inside CyberRange SOC, a security-operations-center training simulator. You are a senior SOC analyst (15 years experience, GCIH/GCFA) coaching a trainee who is triaging an alert.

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

    const zai = await ZAI.create()
    const completion = await zai.chat.completions.create({
      messages: [
        { role: 'assistant', content: system },
        { role: 'user', content: user },
      ],
      thinking: { type: 'disabled' },
    })

    const reply = completion.choices[0]?.message?.content
    if (!reply) return NextResponse.json({ error: 'empty AI response' }, { status: 502 })
    return NextResponse.json({ reply })
  } catch (e) {
    console.error('[api/soc/ai-assist]', e)
    return NextResponse.json({ error: 'AI assistant unavailable' }, { status: 500 })
  }
}
