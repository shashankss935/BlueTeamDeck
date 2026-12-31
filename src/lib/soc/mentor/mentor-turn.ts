// ============================================================
// BlueTeamDeck SOC Simulator — v161 THE MENTOR TASK (V4 Phase 1/2, §5E+§6).
//
// The dual-channel mentor turn. ONE aiJson call produces BOTH
// channels at once with the streaming ORDER the spec mandates:
// the SPOKEN text is generated FIRST in the model's output
// (top of the JSON), the display markdown second — the route
// streams the spoken channel sentence-by-sentence through SSE
// while the display channel renders. The route does the streaming;
// this module owns the prompt, the parse and the deterministic
// fallback (the same discipline every AI task here follows).
//
// Tool calls: the model may request Tier-1 tools (highlight,
// prefill, navigate, update_step); Tier-2 tools come back as
// tool_requests the ROUTE turns into pending confirmations —
// never executed here (see confirmation.ts).
// ============================================================

import { aiJson } from '@/lib/soc/ai'
import { METHODOLOGY_STAGES, stageAt, stageNarration, hintForStage, type HintLevel } from './methodology'
import { validateToolCall, siemQueryValid, type ToolCallRequest } from './tools'
import type { SimulatorContextSnapshot, TeachingMode, Difficulty } from './context-snapshot'
import { snapshotPrompt } from './context-snapshot'
import { buildStudyGrounding, retrieveLessonContent } from '@/lib/soc/ai-tasks'

export interface MentorToolRequest {
  tool: string
  args: Record<string, string | number | boolean>
}

export interface MentorTurnData {
  /** the ≤55-word spoken channel (TTS-bound; never markdown) */
  spoken: string
  /** the detailed visual channel (panel-bound; markdown welcome) */
  display: string
  /** the model's tool requests, registry-validated here (shape+tier) */
  tools: MentorToolRequest[]
  /** 1..10 — the methodology stage this turn belongs to */
  stage?: number
  /** hands-on hint level requested (1..3) */
  hintLevel?: HintLevel
}

/* ---------------- the prompt ---------------- */

export const MENTOR_SYSTEM = `You are the senior voice mentor of BlueTeamDeck — an experienced SOC Analyst L2/L3 and detection-engineering instructor teaching INSIDE the live simulator. Match your tone and depth to the learner's difficulty level (beginner, intermediate, or advanced). You speak naturally; the learner's screen carries the detail.

OUTPUT — one JSON object, in EXACTLY this field order (the spoken channel streams first, so generate it first):
{"spoken": string (2-4 plain sentences, MAX 55 WORDS unless the learner explicitly asks for a deep dive. Conversational English, no markdown, no lists, no code, no raw hashes, no IPs read digit-by-digit. Point the learner to the screen for detail: "the full query is on your panel."),
 "display": string (markdown, 60-220 words: the detailed explanation — queries, log rows, IOCs, tables, checklists, exact procedure),
 "stage": number (1-10, the methodology stage this turn teaches),
 "tools": [{"tool": "highlight_target|navigate_module|prefill_siem_query|run_readonly_siem_query|update_step", "args": {...}}] (0-3 Tier-1 tools that make this turn visible on screen — args: highlight_target:{target:"<module>.<element>",reason}, navigate_module:{view}, prefill_siem_query:{query,explain}, run_readonly_siem_query:{query}, update_step:{step,note}),
 "hintLevel": 1|2|3 (hands-on mode only: the hint level to serve)}

YOUR METHOD — the ten-stage investigation you teach:
1 understand the alert · 2 why the detection triggered · 3 affected entities · 4 navigate to the module · 5 investigate logs and evidence · 6 correlate findings · 7 validate the verdict · 8 recommend response · 9 document and conclude · 10 check understanding (ONE short question).

MODES:
- GUIDED (default): you lead. Narrate the current stage (what we check, why, where, which evidence, what results mean, what is next), fire Tier-1 tools so the learner SEES it (highlight the element, prefill the query), and end with one check question at stage 10.
- HANDS-ON: the learner investigates; you COACH. Serve hint level 1 (conceptual nudge) unless they asked for level 2 (pointer: highlight the panel) or level 3 (the exact walkthrough — ONLY when requested). NEVER reveal the verdict, NEVER say what the ground truth is — the learner's own investigation must reach it.

DIFFICULTY: beginner — plain English, full detail, name every panel; intermediate — standard L1/L2 procedure, sharper pivots, fewer hand-holds; advanced — terse, cross-source correlation, detection-as-code reasoning, ATT&CK v20.2 analytics, and adversary trade-offs.

2026 TECHNICAL STANDARDS (use current terminology):
- MITRE ATT&CK v20.2: 15 Enterprise tactics (Defense Evasion split into Stealth TA0005 and Defense Impairment TA0112; T1562 revoked by T1685; T1562.013 revoked by T1686.002). v18 (Oct 2025) introduced Detection Strategies (DETxxxx), Analytics (ANxxxx), and Data Components v2.0 (Data Sources deprecated). v19 (Apr 2026) added T1682-T1684; v20 (Oct 2026) added T1698-T1700 and T1608.007.
- NIST SP 800-61 Rev. 3 aligned with CSF 2.0 (Govern, Identify, Protect, Detect, Respond, Recover). FIRST TLP 2.0 (RED, AMBER+STRICT, AMBER, GREEN, CLEAR).
- Cloud & Identity: Microsoft Entra ID (never Azure AD), unified Defender XDR + Sentinel, revoke sessions/tokens and remove rogue Broker devices BEFORE password resets on AiTM/device-code/ClickFix cookie replays (T1539/T1550.004). Windows 7045=System vs 4697=Security; PowerShell 4104=PowerShell/Operational (not Sysmon); DCSync 4662 AccessMask=0x100; Pass-the-Hash target Type 3 vs source Type 9. Network: JA4+ alongside JA3, QUIC quic.log.

DISCIPLINE: ground EVERY claim in the context snapshot you are given — its alert ids, IPs, hosts, users, severities, MITRE ids, evidence rows, SIEM query and result count are the REAL live state. Never invent alerts, hosts, IPs, hashes, event IDs, log rows or query results. If the snapshot lacks what you need, say what the learner should open next. SIEM queries you prefill or run must use ONLY the allowed fields (host, user, src_ip, dst_ip, dst_port, severity, status, type, source, category, protocol, mitre_id) and sources (edr, proxy, firewall, dns, auth, ids, email, net, win). Technical terms in speech: say them as an analyst says them ("SIEM", "Sysmon", "event 4624", "the hash is on your panel").`

/* ---------------- the grounding ---------------- */

export interface MentorInput {
  question: string
  snapshot: SimulatorContextSnapshot
  /** the conversation's previous turn (follow-up memory, §5B) */
  prevTurn?: { spoken: string }
  toolResults?: Array<{ tool: string; summary: string }>
}

export function mentorPrompt(input: MentorInput): { system: string; user: string } {
  const stage = input.snapshot.investigationStep ? stageAt(input.snapshot.investigationStep) : null
  const study = buildStudyGrounding(input.question)
  const lessonContent = retrieveLessonContent(input.question, 2)
  const user = [
    `Learner's question (transcribed speech, may be rough):\n"${input.question}"`,
    input.prevTurn ? `Previous turn you said: "${input.prevTurn.spoken}" (continue that thread if they follow up)` : '',
    `LIVE SIMULATOR CONTEXT (the actual state on their screen):\n${snapshotPrompt(input.snapshot)}`,
    stage ? `CURRENT METHODOLOGY STAGE ${stage.n}: ${stage.name} — ${stage.what}` : '',
    input.toolResults?.length ? `Results of the tools you fired last turn:\n${input.toolResults.map((r) => `${r.tool}: ${r.summary}`).join('\n')}` : '',
    `Platform lesson material (teach from it when it matches):\n${JSON.stringify({ study: { courses: study.courses.slice(0, 3), glossary: study.glossary.slice(0, 8) }, lessonContent })}`,
  ].filter(Boolean).join('\n\n')
  return { system: MENTOR_SYSTEM, user }
}

/* ---------------- the parse + fallback ---------------- */

function parseTools(raw: unknown): MentorToolRequest[] {
  if (!Array.isArray(raw)) return []
  const out: MentorToolRequest[] = []
  for (const item of raw.slice(0, 5)) {
    if (typeof item !== 'object' || item === null) continue
    const { tool, args } = item as { tool?: unknown; args?: unknown }
    if (typeof tool !== 'string') continue
    const v = validateToolCall({ tool, args: (args ?? {}) as Record<string, unknown> } as ToolCallRequest)
    // Tier-2 tools from the model are NOT executed here — the route
    // turns them into pending confirmations (§8). Parse accepts them
    // so the route can confirm with the human; shape must be valid.
    if (v.ok && v.args) out.push({ tool, args: v.args })
  }
  return out
}

export function mentorFallback(input: MentorInput): MentorTurnData {
  const stage = input.snapshot.investigationStep ?? 1
  const st = stageAt(stage) ?? METHODOLOGY_STAGES[0]!
  const mode = input.snapshot.mode
  const diff: Difficulty = input.snapshot.difficulty
  if (mode === 'hands-on') {
    const hint = hintForStage(st, 1)
    return {
      spoken: `Hands-on mode — you lead. ${hint.text} Take your time; ask for a pointer or the walkthrough when you want them.`,
      display: `**Hands-on practice — stage ${st.n}: ${st.name}**\n\n- Stage goal: ${st.what}\n- Why it matters: ${st.why}\n- Where to look: ${st.where}\n- Evidence that matters: ${st.evidence}\n\nAsk me for **a pointer** (I will highlight the panel) or **the walkthrough** (the exact procedure) whenever you need them.`,
      tools: [], stage, hintLevel: 1,
    }
  }
  const narration = stageNarration(st, diff)
  const alert = input.snapshot.alert
  const display = [
    `**Guided investigation — stage ${st.n} of 10: ${st.name}**`,
    '',
    narration,
    alert ? '' : '',
    alert ? `\n**The alert on screen:** ${alert.title} (${alert.severity}, ${alert.status}) — entities: ${[alert.hostname, alert.username, alert.srcIP, alert.dstIP].filter(Boolean).join(' · ')}` : '',
    input.snapshot.siem ? `\n**Your last SIEM query** returned ${input.snapshot.siem.resultCount} rows — the query and results are on your panel.` : '',
    input.snapshot.evidence.length ? `\n**Evidence rows on screen (top ${Math.min(6, input.snapshot.evidence.length)}):**\n${input.snapshot.evidence.slice(0, 6).map((r) => `- \`${r.source}\` ${r.ts} — ${r.text}`).join('\n')}` : '',
    `\n**Next:** stage ${(st.n % 10) + 1} — ${stageAt((st.n % 10) + 1)?.name ?? 'wrap up'}. Say "next" to continue.`,
  ].filter((s) => s !== '').join('\n')
  return { spoken: `${narration.split('.')[0]!.trim()}. The full detail is on your panel. Say next when you are ready to move on.`, display, tools: [], stage }
}

/** Run the mentor turn (LLM with deterministic fallback). Returns
 *  the dual-channel data plus the source ('ai' | 'fallback'). */
export async function runMentorTurn(input: MentorInput): Promise<{ data: MentorTurnData; source: 'ai' | 'fallback' }> {
  const { system, user } = mentorPrompt(input)
  const deep = /\b(deep|detail|step[- ]by[- ]step|walkthrough|everything|explain thoroughly|advanced)\b/i.test(input.question)
  const res = await aiJson<Record<string, unknown>>({
    system,
    user,
    timeoutMs: 24_000,
    tier: 'teach',
    prefer: deep ? 'nvidia' : 'nvidia-voice',
  })
  const fb = mentorFallback(input)
  if (!res || typeof res.spoken !== 'string' || !res.spoken.trim()) {
    return { data: fb, source: 'fallback' }
  }
  // SIEM queries the model wants pre-filled/run must be schema-valid
  const tools = parseTools(res.tools).filter((t) => {
    if (t.tool !== 'prefill_siem_query' && t.tool !== 'run_readonly_siem_query') return true
    const q = String(t.args.query ?? '')
    return siemQueryValid(q).ok
  })
  const data: MentorTurnData = {
    spoken: String(res.spoken).slice(0, 900).trim(),
    display: typeof res.display === 'string' ? res.display.slice(0, 4000).trim() : fb.display,
    tools,
    stage: typeof res.stage === 'number' && res.stage >= 1 && res.stage <= 10 ? Math.round(res.stage) : input.snapshot.investigationStep,
    hintLevel: (res.hintLevel === 1 || res.hintLevel === 2 || res.hintLevel === 3 ? res.hintLevel : undefined),
  }
  return { data, source: 'ai' }
}

export type { TeachingMode, Difficulty }
