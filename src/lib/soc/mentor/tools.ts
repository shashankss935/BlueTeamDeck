// ============================================================
// BlueTeamDeck SOC Simulator — v161 TYPED MENTOR TOOLS + TIERS (V4 §8).
//
// The strictly-validated tool surface the mentor may call. The
// registry itself is PURE and declarative; validation of a call
// against mounted UI state happens in the route/hub (they hold the
// live state), but every SHAPE rule lives here so both sides and
// the tests share one authority:
//
//   Tier 1 — read-only & visual (auto-legal in Guided mode):
//     highlight_target, navigate_module, prefill_siem_query,
//     run_readonly_siem_query, update_step
//   Tier 2 — state-changing simulated actions (ALWAYS require the
//     two-step human confirmation; NEVER auto-executed):
//     isolate_endpoint, disable_account, block_indicator,
//     submit_verdict, close_incident
//
// Hard restrictions the spec puts on Tier 2 (enforced by
// confirmation.ts, cross-checked here at validation time):
//   the LLM never mints tokens, never confirms its own call, a
//   confirmation binds sessionId+action+target and authorizes
//   exactly one execution.
// ============================================================

export type ToolTier = 1 | 2

export interface ToolSpec {
  name: string
  tier: ToolTier
  /** what the tool does — the confirmation dialog text derives from it */
  what: string
  /** the args the tool accepts, with their validation rules */
  args: Record<string, { type: 'string' | 'number' | 'boolean'; required?: boolean; max?: number; enum?: string[] }>
  /** Tier-2 only: the consequence line the human confirms */
  consequence?: string
}

/* ---------------- Tier 1 ---------------- */

export const TIER1_TOOLS: ToolSpec[] = [
  {
    name: 'highlight_target',
    tier: 1,
    what: 'spotlight a mounted UI element (data-soc-guide anchor)',
    args: {
      target: { type: 'string', required: true, max: 60 },
      reason: { type: 'string', max: 160 },
    },
  },
  {
    name: 'navigate_module',
    tier: 1,
    what: 'switch the SOC view (validated against the view registry)',
    args: {
      view: { type: 'string', required: true, enum: ['home', 'dashboard', 'triage', 'incidents', 'network', 'intel', 'vulns', 'playbooks', 'terminal', 'academy', 'career', 'training', 'detections', 'frameworks', 'aar', 'hunt', 'mail', 'coldcase', 'interview', 'admin'] },
    },
  },
  {
    name: 'prefill_siem_query',
    tier: 1,
    what: 'place a schema-valid query in the SIEM terminal editor for the learner to run',
    args: {
      query: { type: 'string', required: true, max: 300 },
      explain: { type: 'string', max: 200 },
    },
  },
  {
    name: 'run_readonly_siem_query',
    tier: 1,
    what: 'run a read-only SIEM query (SELECT-like search; validated against the schema allowlist)',
    args: {
      query: { type: 'string', required: true, max: 300 },
    },
  },
  {
    name: 'update_step',
    tier: 1,
    what: 'advance the guided investigation step tracker',
    args: {
      step: { type: 'number', required: true },
      note: { type: 'string', max: 160 },
    },
  },
]

/* ---------------- Tier 2 ---------------- */

export const TIER2_TOOLS: ToolSpec[] = [
  {
    name: 'isolate_endpoint',
    tier: 2,
    what: 'isolate the endpoint from the network in the simulator',
    consequence: 'the endpoint loses network access; its live telemetry stops; rejoining needs a manual release',
    args: { target: { type: 'string', required: true, max: 80 }, reason: { type: 'string', max: 200 } },
  },
  {
    name: 'disable_account',
    tier: 2,
    what: 'disable a user account in the simulator',
    consequence: 'the account can no longer authenticate; active sessions may drop; re-enabling is manual',
    args: { target: { type: 'string', required: true, max: 80 }, reason: { type: 'string', max: 200 } },
  },
  {
    name: 'block_indicator',
    tier: 2,
    what: 'block an IP/domain/hash at the simulated gateway',
    consequence: 'traffic to/from the indicator is denied for the whole simulated network; unblocking is manual',
    args: { target: { type: 'string', required: true, max: 160 }, reason: { type: 'string', max: 200 } },
  },
  {
    name: 'submit_verdict',
    tier: 2,
    what: 'submit the analyst verdict on an alert or case',
    consequence: 'the verdict is recorded one-shot and graded against ground truth; it cannot be resubmitted',
    args: { target: { type: 'string', required: true, max: 80 }, verdict: { type: 'string', required: true, enum: ['True Positive', 'False Positive', 'Benign'] }, rationale: { type: 'string', max: 400 } },
  },
  {
    name: 'close_incident',
    tier: 2,
    what: 'close the incident or case',
    consequence: 'the case is sealed; its notes and verdict become the record other analysts inherit',
    args: { target: { type: 'string', required: true, max: 80 }, summary: { type: 'string', max: 300 } },
  },
]

export const MENTOR_TOOLS: ToolSpec[] = [...TIER1_TOOLS, ...TIER2_TOOLS]
export const MENTOR_TOOL_NAMES = MENTOR_TOOLS.map((t) => t.name)

export function toolSpec(name: string): ToolSpec | null {
  return MENTOR_TOOLS.find((t) => t.name === name) ?? null
}

export function toolTier(name: string): ToolTier | null {
  const t = toolSpec(name)
  return t ? t.tier : null
}

/* ---------------- call validation (shape layer) ---------------- */

export interface ToolCallRequest {
  tool: string
  args: Record<string, unknown>
}

export interface ToolValidation {
  ok: boolean
  tier: ToolTier
  /** why the call was rejected (test-facing) */
  reason?: string
  /** the cleaned args when ok */
  args?: Record<string, string | number | boolean>
}

/** Validate a raw model tool call against the registry: the name
 *  must exist, every required arg must be present and typed, every
 *  value must pass its max/enum. Unknown args are dropped, never
 *  error — the model adding noise never breaks the tool. */
export function validateToolCall(call: ToolCallRequest): ToolValidation {
  const spec = toolSpec(call.tool)
  if (!spec) return { ok: false, tier: 2, reason: `unknown tool "${String(call.tool).slice(0, 60)}"` }
  const out: Record<string, string | number | boolean> = {}
  for (const [key, rule] of Object.entries(spec.args)) {
    const v = call.args?.[key]
    if (v === undefined || v === null || v === '') {
      if (rule.required) return { ok: false, tier: spec.tier, reason: `tool "${spec.name}": arg "${key}" is required` }
      continue
    }
    if (rule.type === 'string') {
      if (typeof v !== 'string') return { ok: false, tier: spec.tier, reason: `tool "${spec.name}": arg "${key}" must be a string` }
      const s = v.slice(0, rule.max ?? 300).trim()
      if (!s && rule.required) return { ok: false, tier: spec.tier, reason: `tool "${spec.name}": arg "${key}" is required` }
      if (rule.enum && !rule.enum.includes(s)) return { ok: false, tier: spec.tier, reason: `tool "${spec.name}": arg "${key}" must be one of ${rule.enum.join(' | ')}` }
      out[key] = s
    } else if (rule.type === 'number') {
      const n = typeof v === 'number' ? v : Number(v)
      if (!Number.isFinite(n)) return { ok: false, tier: spec.tier, reason: `tool "${spec.name}": arg "${key}" must be a number` }
      out[key] = Math.round(n)
    } else {
      if (typeof v !== 'boolean') return { ok: false, tier: spec.tier, reason: `tool "${spec.name}": arg "${key}" must be a boolean` }
      out[key] = v
    }
  }
  return { ok: true, tier: spec.tier, args: out }
}

/* ---------------- the SIEM schema validator (§8/Test 4) ---------------- */
//
// Wraps the REAL allowlist of the platform's siem-query engine —
// unknown tables/fields are rejected before the tool ever runs.
// The canonical list lives in shared/siem-query.ts; this mirror is
// the pure, import-light copy the tools layer can validate against
// without pulling the engine into every test file (the engine
// import stays server-side; parity asserted by a test).

export const SIEM_FIELDS = [
  'host', 'hostname', 'user', 'username', 'account', 'src', 'src_ip', 'sourceip',
  'dst', 'dest', 'dest_ip', 'dst_ip', 'port', 'dst_port', 'dest_port',
  'sev', 'severity', 'status', 'type', 'source', 'sensor', 'category', 'cat',
  'proto', 'protocol', 'mitre', 'mitre_id', 'technique', 'ip', 'id', 'title',
  'ts', 'time',
] as const

export const SIEM_SOURCES = ['edr', 'proxy', 'firewall', 'dns', 'auth', 'ids', 'email', 'net', 'win'] as const

/** Extract field=, host=, user= style tokens and check each against
 *  the allowlist. Returns every unknown token (empty = valid). */
export function unknownSiemTokens(query: string): string[] {
  const unknown: string[] = []
  // lookbehind anchors the token (works at string start AND after
  // operators/whitespace) without consuming the boundary character
  const tokens = /(?:(?<=^)|(?<=[\s(;]))[a-z_][a-z0-9_]*\s*(?:=|!=|>=|<=|>|<)/gi
  let m: RegExpExecArray | null
  while ((m = tokens.exec(query))) {
    const field = m[0]!.split(/[\s=<>!]+/)[0]!.toLowerCase()
    if (!SIEM_FIELDS.includes(field as (typeof SIEM_FIELDS)[number])) unknown.push(field)
  }
  const src = /(?:(?<=^)|(?<=\s))(?:source|index)\s*=\s*([a-z_][a-z0-9_]*)/gi
  while ((m = src.exec(query))) {
    if (!SIEM_SOURCES.includes(m[1]!.toLowerCase() as (typeof SIEM_SOURCES)[number])) unknown.push(`source:${m[1]}`)
  }
  return unknown
}

export function siemQueryValid(query: string): { ok: boolean; unknown: string[] } {
  const unknown = unknownSiemTokens(query)
  return { ok: unknown.length === 0, unknown }
}
