// ============================================================
// v63 Phase 4 — EXPANSION (working core)
//   - Realistic queue profile (lower TP share) as a tier overlay
//   - refire grading: credit for dedupe, not XP per copy
//   - event export (CEF/JSON) for a local OpenSearch/Elastic lab
//   - YAML/JSON scenario authoring with schema validation
//   - structured logging (JSON lines) for the engine
//   - instructor/observer + team mode role model
//   - Postgres migration path notes (docker-compose profile)
// ============================================================
import { INTENSITIES, type IntensitySpec } from '../shared/intensity'

// ---------------- realistic queue profile ----------------

/** v63: the "Realistic" profile — an overlay on the tier ladder that
 *  lowers true-positive share toward production SOC numbers without
 *  touching the base tiers. Applies to any tier key. */
export const REALISTIC_OVERLAY: Partial<IntensitySpec> = {
  noiseShare: 0.78, // vs 0.40-0.70 base: production queues are noisier
  repeatChance: 0.24, // duplicates everywhere in reality
  campaignChance: 0.03,
  burstChance: 0.04,
}

export function realisticTier(key: string): IntensitySpec | null {
  const base = INTENSITIES[key]
  if (!base) return null
  return { ...base, ...REALISTIC_OVERLAY }
}

// ---------------- refire grading ----------------

export interface RefireSubmission {
  /** what the analyst did with a near-duplicate cluster */
  action: 'dedupe-and-close' | 'triage-each-copy' | 'ignore'
}

export interface RefireGrade {
  earned: number
  max: number
  note: string
}

/** dedupe earns credit; XP is granted ONCE per cluster, never per copy. */
export function gradeRefire(sub: RefireSubmission, copies: number): RefireGrade {
  if (copies <= 1) return { earned: 10, max: 10, note: 'single alert — nothing to dedupe, full triage credit' }
  if (sub.action === 'dedupe-and-close') return { earned: 10, max: 10, note: `correctly deduplicated ${copies} copies into one investigation` }
  if (sub.action === 'triage-each-copy') return { earned: 3, max: 10, note: 'each copy triaged separately — duplicate suppression is the trained skill here' }
  return { earned: 0, max: 10, note: 'cluster ignored' }
}

// ---------------- event export (CEF / JSON) ----------------

export interface ExportEvent {
  ts: string
  source: string
  severity?: string
  srcIP?: string
  dstIP?: string
  host?: string
  user?: string
  name: string
  fields?: Record<string, string>
}

export function toCef(e: ExportEvent): string {
  const ext: string[] = []
  if (e.srcIP) ext.push(`src=${e.srcIP}`)
  if (e.dstIP) ext.push(`dst=${e.dstIP}`)
  if (e.host) ext.push(`dhost=${e.host}`)
  if (e.user) ext.push(`duser=${e.user}`)
  for (const [k, v] of Object.entries(e.fields ?? {})) ext.push(`cs1Label=${k} cs1=${v}`)
  const sev = e.severity === 'Critical' ? 10 : e.severity === 'High' ? 8 : e.severity === 'Medium' ? 5 : 3
  return `CEF:0|BlueTeamDeck|SOC-Sim|63|${e.name}|${e.name}|${sev}|${ext.join(' ')}`
}

export function toNdjson(events: ExportEvent[]): string {
  return events.map((e) => JSON.stringify({ '@timestamp': e.ts, ...e, fields: e.fields ?? {} })).join('\n')
}

// ---------------- YAML/JSON scenario authoring ----------------

export interface AuthoredScenario {
  key: string
  label: string
  difficulty: 'Training' | 'Standard' | 'Realistic' | 'Interview'
  stages: Array<{ key: string; label: string; templateKey: string; verdict: string; sources: string[]; expectedFinding: string }>
}

export interface AuthoringValidation {
  ok: boolean
  errors: string[]
}

/** minimal YAML subset parser: key: value lines, nested 2-space maps and
 *  `- ` list items — enough for scenario authoring; JSON also accepted.
 *  v199 fix: flow-style `sources: [edr, siem]` must become a real array
 *  (it used to stay the raw string and the validator crashed on .some());
 *  a scalar `sources: edr` stays a string so validation flags it. */
export function parseScenarioDoc(text: string): { scenario?: AuthoredScenario; error?: string } {
  const trimmed = text.trim()
  if (trimmed.startsWith('{')) {
    try { return { scenario: JSON.parse(trimmed) as AuthoredScenario } } catch (e) { return { error: String(e) } }
  }
  // naive YAML: only the authored-subset shape
  try {
    const obj: Record<string, unknown> = {}
    let currentStage: Record<string, string | string[]> | null = null
    // flow-style scalar value: `[a, b]` → ['a','b'] (quoted or bare);
    // anything else stays the trimmed string
    const parseVal = (v: string): string | string[] => {
      const t = v.trim()
      if (t.startsWith('[') && t.endsWith(']')) {
        const inner = t.slice(1, -1).trim()
        if (!inner) return []
        return inner.split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean)
      }
      return t.replace(/^['"]|['"]$/g, '')
    }
    for (const raw of trimmed.split('\n')) {
      const line = raw.replace(/\t/g, '  ')
      if (!line.trim() || line.trim().startsWith('#')) continue
      const stageMatch = line.match(/^\s*-\s+key:\s*(.+)$/)
      if (stageMatch) {
        currentStage = { key: stageMatch[1]!.trim() }
        if (!Array.isArray(obj.stages)) obj.stages = []
        ;(obj.stages as unknown[]).push(currentStage)
        continue
      }
      const m = line.match(/^(\s*)([A-Za-z_]+):\s*(.*)$/)
      if (!m) continue
      const [, indent, k, v] = m
      if (indent === '' && k !== 'stages') obj[k] = parseVal(v)
      else if (currentStage && k !== 'key') (currentStage as Record<string, string | string[]>)[k] = parseVal(v)
    }
    return { scenario: obj as unknown as AuthoredScenario }
  } catch (e) {
    return { error: String(e) }
  }
}

const VALID_VERDICTS = new Set(['attack', 'benign', 'false-positive'])
const KNOWN_SOURCES = new Set(['edr', 'proxy', 'iam', 'email', 'dns', 'ndr', 'siem', 'badge', 'dlp'])

export function validateScenarioDoc(sc: AuthoredScenario): AuthoringValidation {
  const errors: string[] = []
  if (!sc.key || !/^[a-z0-9-]+$/.test(sc.key)) errors.push('key: lowercase-hyphen id required')
  if (!sc.label || sc.label.length < 4) errors.push('label: too short')
  if (!['Training', 'Standard', 'Realistic', 'Interview'].includes(sc.difficulty)) errors.push('difficulty: must be Training|Standard|Realistic|Interview')
  if (!Array.isArray(sc.stages) || sc.stages.length < 1) errors.push('stages: at least one required')
  const seen = new Set<string>()
  for (const st of sc.stages ?? []) {
    if (seen.has(st.key)) errors.push(`stages: duplicate key ${st.key}`)
    seen.add(st.key)
    if (!VALID_VERDICTS.has(st.verdict)) errors.push(`stage ${st.key}: verdict must be attack|benign|false-positive`)
    // v199: type check FIRST — a scalar `sources: edr` or empty `[]` is a
    // validation error, never a crash on .some()
    if (!Array.isArray(st.sources) || !st.sources.length) errors.push(`stage ${st.key}: sources must be a non-empty list`)
    else if (st.sources.some((s) => !KNOWN_SOURCES.has(s))) errors.push(`stage ${st.key}: unknown source`)
    if (!st.expectedFinding || st.expectedFinding.length < 10) errors.push(`stage ${st.key}: expectedFinding too short (must be defensible)`)
    if (!st.templateKey) errors.push(`stage ${st.key}: templateKey required`)
  }
  return { ok: errors.length === 0, errors }
}

// ---------------- structured logging ----------------

export interface LogLine {
  ts: string
  level: 'debug' | 'info' | 'warn' | 'error'
  component: string
  msg: string
  data?: Record<string, unknown>
}

export function structuredLog(level: LogLine['level'], component: string, msg: string, data?: Record<string, unknown>): string {
  return JSON.stringify({ ts: new Date().toISOString(), level, component, msg, ...(data ? { data } : {}) })
}

// ---------------- roles: instructor / observer / team ----------------

export type SessionRole = 'analyst' | 'instructor' | 'observer' | 'team-lead' | 'team-member'

export const ROLE_PERMISSIONS: Record<SessionRole, string[]> = {
  analyst: ['queue', 'triage', 'investigate', 'hint'],
  instructor: ['queue', 'triage', 'investigate', 'hint', 'view-all-cases', 'inject-events', 'grade-override', 'force-return'],
  observer: ['view-all-cases'], // read-only across the room; no interactions
  'team-lead': ['queue', 'triage', 'investigate', 'hint', 'assign-case', 'close-case'],
  'team-member': ['queue', 'triage', 'investigate', 'hint'],
}

export function roleCan(role: SessionRole, permission: string): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false
}

/** team mode: a case has one lead; members see shared evidence. */
export function teamVisibility(role: SessionRole, isLead: boolean): { seesAllEvidence: boolean; canAssign: boolean } {
  return { seesAllEvidence: role === 'observer' || role === 'instructor' || isLead || role === 'team-member', canAssign: isLead || role === 'instructor' }
}

// ---------------- Postgres migration path ----------------

export const POSTGRES_NOTES = `
# Postgres migration (v63 path)
1. docker-compose: add a postgres service; set DATABASE_URL="postgresql://soc:soc@db:5432/soc"
2. prisma/schema.prisma: provider = "postgresql" (SQLite JSON-string columns map cleanly to text)
3. bunx prisma migrate dev --name v63-postgres  (data copy via a one-shot ETL script, not migrate)
4. SimEvent gains a real GIN index on fields jsonb in PG (SQLite kept the JSON-string convention)
5. The engine's outbox (pending.jsonl) is unchanged — it targets the HTTP ingest, not the DB.
`

// ---------------- per-session adversary memory (v63.1, review item) ----------------

/** Session-scoped adversary memory for INVESTIGATION cases: the engine's
 *  cross-restart file memory (shared/adversary-memory.ts, R33) serves the
 *  live queue; this in-memory map gives the case workspace the same
 *  "returning actor" continuity within a training session — infra pairs
 *  seen on earlier cases resurface, and the case brief can carry the
 *  note. Capacity-bounded like the engine's (LRU eviction). */
export interface SessionAdversary {
  extIP: string
  domain: string
  encounters: Array<{ at: string; caseId: string; scenarioKey: string; label: string }>
}

const SESSION_ADVERSARY_CAPACITY = 12
const sessionAdversaries = new Map<string, SessionAdversary>()

export function rememberSessionAdversary(a: { extIP: string; domain: string; caseId: string; scenarioKey: string; label: string }): void {
  const key = `${a.extIP}|${a.domain}`
  const existing = sessionAdversaries.get(key)
  const at = new Date().toISOString()
  if (existing) {
    existing.encounters.push({ at, caseId: a.caseId, scenarioKey: a.scenarioKey, label: a.label })
  } else {
    sessionAdversaries.set(key, { extIP: a.extIP, domain: a.domain, encounters: [{ at, caseId: a.caseId, scenarioKey: a.scenarioKey, label: a.label }] })
    // LRU eviction at capacity
    if (sessionAdversaries.size > SESSION_ADVERSARY_CAPACITY) {
      sessionAdversaries.delete(sessionAdversaries.keys().next().value as string)
    }
  }
}

/** Analyst-visible returning-actor note, grounded ONLY in recorded memory
 *  (no blueprint data) — mirrors the engine's memoryNote contract. */
export function sessionMemoryNote(extIP: string, domain: string): string | null {
  const a = sessionAdversaries.get(`${extIP}|${domain}`)
  if (!a) return null
  const n = a.encounters.length
  const last = a.encounters[n - 1]!
  return `Infrastructure ${a.extIP} / ${a.domain} was observed in this session before — encounter ${n} (previous: ${last.scenarioKey} at ${last.at}). Treat as a returning actor.`
}

export function sessionAdversaryCount(): number {
  return sessionAdversaries.size
}
