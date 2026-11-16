// ============================================================
// v64 Phase 5 — KQL/SPL SUBSET for the investigation world.
// The SIEM terminal (R9) speaks SPL over ALERTS; this module speaks
// the same family of syntax over the CASE WORLD (SimEvents), so the
// analyst investigates with the muscle memory they already have:
//
//   source=edr host=ws-fin-22 | stats count by user
//   source=proxy | where action=denied | sort -ts | head 20
//   user=a.garcia | stats dc(host) by source
//
// Design rules (mirroring siem-query.ts):
//   - bounded: 500 chars, 8 stages, 200 result rows, 50 groups
//   - pure: compiles to operations over SimWorldEvent[]; no eval,
//     no arbitrary property access — an allowlist of public fields
//     plus event.fields keys (which are already analyst-visible)
//   - no leak: stage/verdict fields (__stage, isDecoy) are stripped
//     before matching and can never be named usefully in a query
//   - descriptive errors with position, never leaking the blueprint
// ============================================================
import type { SimWorldEvent } from './index'

export const KQL_MAX_QUERY = 500
export const KQL_MAX_STAGES = 8
export const KQL_MAX_ROWS = 200
export const KQL_MAX_GROUPS = 50

/** fields an analyst may filter/group on: world-envelope fields plus
 *  anything inside event.fields (detection payloads are public) */
const ENVELOPE_FIELDS = new Set(['source', 'host', 'user', 'ip', 'ts'])

export interface KqlError {
  ok: false
  error: string
  at?: number // character position of the offending token
}

export interface KqlFilter {
  field: string
  value: string
  /** quoted values match exactly; bare tokens are substring matches on
   *  strings (KQL `host=ws-` behaves like search) */
  quoted: boolean
}

export interface KqlStats {
  op: 'count' | 'dc'
  by: string | null
  as?: string
}

export type KqlSortDir = 'asc' | 'desc'

export interface KqlQuery {
  filters: KqlFilter[]
  where: KqlFilter[] // post-pipe equality filters (same shape)
  stats: KqlStats | null
  sortBy: { field: string; dir: KqlSortDir } | null
  head: number | null
}

export type KqlResult =
  | KqlError
  | {
      ok: true
      query: KqlQuery
      rows: Array<Record<string, string | number | boolean>>
      total: number
      truncated: boolean
      columns: string[]
      statsGroups?: Array<Record<string, string | number>>
    }

// ---------------- tokenizer ----------------

interface Token {
  kind: 'pipe' | 'word' | 'quoted'
  text: string
  at: number
}

function tokenize(input: string): Token[] | KqlError {
  const toks: Token[] = []
  let i = 0
  const n = input.length
  while (i < n) {
    const c = input[i]!
    if (c === ' ' || c === '\t') { i++; continue }
    if (c === '|') { toks.push({ kind: 'pipe', text: '|', at: i }); i++; continue }
    if (c === '"') {
      const j = input.indexOf('"', i + 1)
      if (j === -1) return { ok: false, error: 'unterminated quoted string', at: i }
      toks.push({ kind: 'quoted', text: input.slice(i + 1, j), at: i })
      i = j + 1
      continue
    }
    let j = i
    while (j < n && input[j] !== ' ' && input[j] !== '\t' && input[j] !== '|' && input[j] !== '"') j++
    toks.push({ kind: 'word', text: input.slice(i, j), at: i })
    i = j
  }
  return toks
}

// ---------------- parser ----------------

function parseFilterToken(text: string, at: number, quoted: boolean): KqlFilter | KqlError {
  const eq = text.indexOf('=')
  if (eq === -1) {
    return { ok: false, error: `expected field=value (got "${text}")`, at }
  }
  const field = text.slice(0, eq).toLowerCase()
  const value = text.slice(eq + 1)
  if (!field) return { ok: false, error: `empty field name before "="`, at }
  if (value === '') return { ok: false, error: `empty value for "${field}="`, at }
  return { field, value, quoted }
}

/** the public view of an event for matching/projection: envelope fields
 *  flattened with fields.* — __-prefixed and truth fields never present */
function publicView(e: SimWorldEvent): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {
    ts: e.tsOffsetSec,
    source: e.source,
    ...(e.host !== undefined ? { host: e.host } : {}),
    ...(e.user !== undefined ? { user: e.user } : {}),
    ...(e.ip !== undefined ? { ip: e.ip } : {}),
  }
  for (const [k, v] of Object.entries(e.fields)) {
    if (k.startsWith('__')) continue // stage/truth markers are not queryable
    out[k] = v
  }
  return out
}

function valueOf(view: Record<string, string | number | boolean>, field: string): string {
  const v = view[field]
  return v === undefined ? '' : String(v)
}

function matches(view: Record<string, string | number | boolean>, f: KqlFilter): boolean {
  const actual = valueOf(view, f.field)
  if (f.quoted) return actual === f.value
  // bare token: substring semantics (search-like), case-insensitive
  return actual.toLowerCase().includes(f.value.toLowerCase())
}

export function parseKql(input: string): KqlQuery | KqlError {
  if (input.length > KQL_MAX_QUERY) {
    return { ok: false, error: `query too long (>${KQL_MAX_QUERY} chars)` }
  }
  const toks = tokenize(input)
  if ('ok' in toks) return toks as KqlError
  if (!toks.length) return { ok: false, error: 'empty query' }

  const filters: KqlFilter[] = []
  const where: KqlFilter[] = []
  let stats: KqlStats | null = null
  let sortBy: { field: string; dir: KqlSortDir } | null = null
  let head: number | null = null
  let stages = 1 // the implicit pre-pipe stage

  let i = 0
  const isStageStart = () => i === 0 || toks[i - 1]?.kind === 'pipe'

  while (i < toks.length) {
    const t = toks[i]!
    if (t.kind === 'pipe') {
      stages++
      if (stages > KQL_MAX_STAGES) return { ok: false, error: `too many pipeline stages (>${KQL_MAX_STAGES})`, at: t.at }
      i++
      continue
    }
    const first = t.text.toLowerCase()

    // --- stats stage ---
    if (isStageStart() && first === 'stats') {
      if (stats) return { ok: false, error: 'stats may appear only once', at: t.at }
      i++
      const t2 = toks[i]
      if (!t2 || (t2.text !== 'count' && t2.text !== 'dc')) {
        return { ok: false, error: 'stats expects count or dc', at: t2?.at ?? t.at }
      }
      const op = t2.text as 'count' | 'dc'
      i++
      let by: string | null = null
      let as: string | undefined
      const t3 = toks[i]
      if (t3 && t3.text.toLowerCase() === 'by') {
        i++
        const t4 = toks[i]
        if (!t4) return { ok: false, error: 'by expects a field', at: t3.at }
        by = t4.text.toLowerCase()
        i++
      }
      const t5 = toks[i]
      if (t5 && t5.text.toLowerCase() === 'as') {
        i++
        const t6 = toks[i]
        if (!t6) return { ok: false, error: 'as expects a name', at: t5.at }
        as = t6.text
        i++
      }
      stats = { op, by, as }
      continue
    }

    // --- where stage ---
    if (isStageStart() && first === 'where') {
      i++
      const t2 = toks[i]
      if (!t2 || t2.kind === 'pipe') return { ok: false, error: 'where expects field=value', at: t.at }
      const t3 = toks[i + 1]
      if (t2.kind === 'word' && t2.text.endsWith('=') && t3?.kind === 'quoted') {
        const field = t2.text.slice(0, -1).toLowerCase()
        if (!field) return { ok: false, error: 'empty field name before "="', at: t2.at }
        where.push({ field, value: t3.text, quoted: true })
        i += 3
        continue
      }
      const f = parseFilterToken(t2.text, t2.at, t2.kind === 'quoted')
      if ('ok' in f && f.ok === false) return f
      if (!('field' in f)) return { ok: false, error: 'bad filter', at: t2.at }
      where.push(f)
      i += 2
      continue
    }

    // --- sort stage ---
    if (isStageStart() && first === 'sort') {
      if (sortBy) return { ok: false, error: 'sort may appear only once', at: t.at }
      i++
      const t2 = toks[i]
      if (!t2 || t2.kind === 'pipe') return { ok: false, error: 'sort expects a field', at: t.at }
      let dir: KqlSortDir = 'asc'
      let field = t2.text
      if (field.startsWith('-')) { dir = 'desc'; field = field.slice(1) }
      sortBy = { field: field.toLowerCase(), dir }
      i++
      continue
    }

    // --- head stage ---
    if (isStageStart() && first === 'head') {
      if (head !== null) return { ok: false, error: 'head may appear only once', at: t.at }
      i++
      const t2 = toks[i]
      if (!t2 || !/^\d+$/.test(t2.text)) return { ok: false, error: 'head expects a number', at: t2?.at ?? t.at }
      const n = Number(t2.text)
      if (n < 1 || n > KQL_MAX_ROWS) return { ok: false, error: `head must be 1..${KQL_MAX_ROWS}`, at: t2.at }
      head = n
      i++
      continue
    }

    // --- leading filter stage (implicit) ---
    if (stages === 1) {
      // two forms: quoted-token alone ("ws-a" — not a filter, an error here)
      // or field=value / field= followed by a quoted exact value
      const next = toks[i + 1]
      if (t.kind === 'word' && t.text.endsWith('=') && next?.kind === 'quoted') {
        const field = t.text.slice(0, -1).toLowerCase()
        if (!field) return { ok: false, error: 'empty field name before "="', at: t.at }
        filters.push({ field, value: next.text, quoted: true })
        i += 2
        continue
      }
      const f = parseFilterToken(t.text, t.at, t.kind === 'quoted')
      if ('ok' in f && f.ok === false) return f
      if (!('field' in f)) return { ok: false, error: 'bad filter', at: t.at }
      filters.push(f)
      i++
      continue
    }

    return { ok: false, error: `unexpected token "${t.text}" (allowed stages: where, stats, sort, head)`, at: t.at }
  }

  return { filters, where, stats, sortBy, head }
}

// ---------------- execution ----------------

/** Run a KQL/SPL-subset query over the case world. Pure, bounded. */
export function runKql(input: string, world: SimWorldEvent[]): KqlResult {
  const q = parseKql(input)
  if ('ok' in q) return q // KqlError

  // defense in depth: the world passed here is already the public world,
  // but strip truth markers again in case a caller passed raw events
  const views = world.map(publicView)

  let rows = views.filter((v) => q.filters.every((f) => matches(v, f)))
  rows = rows.filter((v) => q.where.every((f) => matches(v, f)))

  // stats (aggregation replaces the row set)
  if (q.stats) {
    const groups = new Map<string, { count: number; distinct: Set<string> }>()
    for (const v of rows) {
      const key = q.stats!.by ? valueOf(v, q.stats!.by) : '*'
      let g = groups.get(key)
      if (!g) {
        if (groups.size >= KQL_MAX_GROUPS) continue // bounded groups
        g = { count: 0, distinct: new Set<string>() }
        groups.set(key, g)
      }
      g.count++
      // dc cardinality counts on the row's full identity (every field)
      if (q.stats!.op === 'dc') g.distinct.add(JSON.stringify(v))
    }
    const out = [...groups.entries()].map(([key, g]) => {
      const r: Record<string, string | number> = q.stats!.by ? { [q.stats!.by]: key } : {}
      r[q.stats!.as ?? (q.stats!.op === 'dc' ? 'dc' : 'count')] = q.stats!.op === 'dc' ? g.distinct.size : g.count
      return r
    })
    if (q.sortBy) sortRows(out, q.sortBy)
    const limited = out.slice(0, q.head ?? KQL_MAX_ROWS)
    return {
      ok: true, query: q,
      rows: limited, total: out.length, truncated: out.length > limited.length,
      columns: [...new Set(limited.flatMap((r) => Object.keys(r)))],
      statsGroups: limited,
    }
  }

  // sort + head on raw rows
  if (q.sortBy) sortRows(rows, q.sortBy)
  const total = rows.length
  const limited = rows.slice(0, q.head ?? KQL_MAX_ROWS)
  return {
    ok: true, query: q,
    rows: limited, total, truncated: total > limited.length,
    columns: [...new Set(limited.flatMap((r) => Object.keys(r)))].sort(fieldOrder),
  }
}

function fieldOrder(a: string, b: string): number {
  const pref = ['ts', 'source', 'host', 'user', 'ip']
  const ai = pref.indexOf(a); const bi = pref.indexOf(b)
  if (ai !== -1 && bi !== -1) return ai - bi
  if (ai !== -1) return -1
  if (bi !== -1) return 1
  return a.localeCompare(b)
}

function sortRows(rows: Array<Record<string, string | number | boolean>>, by: { field: string; dir: KqlSortDir }): void {
  const numeric = rows.length > 0 && rows.every((r) => !isNaN(Number(r[by.field] ?? '')))
  rows.sort((a, b) => {
    const av = a[by.field]; const bv = b[by.field]
    let cmp: number
    if (numeric) cmp = Number(av ?? 0) - Number(bv ?? 0)
    else cmp = String(av ?? '').localeCompare(String(bv ?? ''))
    return by.dir === 'desc' ? -cmp : cmp
  })
}

// ---------------- leak guard ----------------

/** True if a query could name a grading-only field (defense-in-depth check
 *  used by tests; publicView already strips __-fields so even naming them
 *  simply matches nothing). */
export function kqlTouchesGradingField(q: KqlQuery): boolean {
  const forbidden = /^__|^stage$|^verdict$|^isDecoy$|^groundTruth$/
  const names = [
    ...q.filters.map((f) => f.field),
    ...q.where.map((f) => f.field),
    ...(q.stats?.by ? [q.stats.by] : []),
    ...(q.sortBy ? [q.sortBy.field] : []),
  ]
  return names.some((n) => forbidden.test(n))
}
