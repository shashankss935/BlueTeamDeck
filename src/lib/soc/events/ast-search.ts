import './server-boundary'

// ============================================================
// 50x-upgrade (Part 4A.1) — bounded AST SIEM event search.
//
// A strict recursive-descent parser to an EXPLICIT AST over the
// normalized Part 2 event pool. ZERO eval/Function/new Function
// (structurally impossible — the evaluator walks the AST). ReDoS-
// safe: every string test is indexOf/starts/ends, never backref
// regexes; a hard execution timeout aborts the walk. Hard caps:
// scanned events, returned rows, group cardinality, query length,
// AND/OR depth, value length.
//
// Grammar (SPL-flavoured, bounded):
//   query    := searchExpr? ('|' command)*
//   search   := term (AND|OR term)*        — implicit AND between terms
//   term     := '(' search ')' | 'NOT' term | comparison | keyword
//   comparison := field op value           — op ∈ = != > < >= <= contains
//   keyword  := bareword                   — substring over raw_log
//   command  := fields sel,... | stats fn(field) [by field] |
//              sort field[+|-] | head n | dedup field
// ============================================================

import type { NormalizedEvent } from './schema'

export interface AstSearchLimits {
  maxQueryLength: number
  maxScanned: number
  maxRows: number
  maxGroups: number
  maxDepth: number
  maxValueLength: number
  timeoutMs: number
}

export const AST_LIMITS: AstSearchLimits = {
  maxQueryLength: 500,
  maxScanned: 5000,      // the pool cap — never scan more than the pool
  maxRows: 200,
  maxGroups: 50,
  maxDepth: 12,
  maxValueLength: 120,
  timeoutMs: 1500,
}

// ---------------- AST ----------------

export type AstNode =
  | { kind: 'and'; children: AstNode[] }
  | { kind: 'or'; children: AstNode[] }
  | { kind: 'not'; child: AstNode }
  | { kind: 'cmp'; field: string; op: '=' | '!=' | '>' | '<' | '>=' | '<=' | 'contains'; value: string }
  | { kind: 'keyword'; value: string }

export interface FieldCommand { kind: 'fields'; fields: string[] }
export interface StatsCommand { kind: 'stats'; fn: 'count' | 'distinct' | 'sum'; field: string; by: string | null }
export interface SortCommand { kind: 'sort'; field: string; dir: 'asc' | 'desc' }
export interface HeadCommand { kind: 'head'; n: number }
export interface DedupCommand { kind: 'dedup'; field: string | null }
export type PipelineCommand = FieldCommand | StatsCommand | SortCommand | HeadCommand | DedupCommand

export interface AstQuery { search: AstNode | null; pipeline: PipelineCommand[] }

const FIELDS = new Set([
  'event_id', 'event_ts', 'ingest_ts', 'index', 'sourcetype', 'category', 'action', 'outcome',
  'host', 'user', 'src_ip', 'dst_ip', 'port', 'protocol', 'process', 'parent_process',
  'cmd_line', 'file_hash', 'domain', 'url', 'cloud_account', 'auth_result', 'mail_oauth',
  'parser_status', 'clock_skew_ms',
])

// ---------------- lexer ----------------

interface Tok { t: 'word' | 'op' | 'pipe' | 'lparen' | 'rparen' | 'string'; v: string }

function lex(input: string): Tok[] {
  const out: Tok[] = []
  let i = 0
  while (i < input.length) {
    const ch = input[i]!
    if (/\s/.test(ch)) { i++; continue }
    if (ch === '|') { out.push({ t: 'pipe', v: '|' }); i++; continue }
    if (ch === '(') { out.push({ t: 'lparen', v: '(' }); i++; continue }
    if (ch === ')') { out.push({ t: 'rparen', v: ')' }); i++; continue }
    if (ch === '"') {
      // quoted string — value length bounded after read
      let j = i + 1, v = ''
      while (j < input.length && input[j] !== '"') { v += input[j]; j++ }
      if (j >= input.length) throw new Error('parse error: unbalanced quotes')
      out.push({ t: 'string', v: v.slice(0, AST_LIMITS.maxValueLength) })
      i = j + 1
      continue
    }
    // operators (longest-first match)
    const opMatch = ['!=', '>=', '<=', '=', '>', '<'].find((op) => input.startsWith(op, i))
    if (opMatch) { out.push({ t: 'op', v: opMatch }); i += opMatch.length; continue }
    // word
    const m = /^[A-Za-z0-9_.*\-]+/.exec(input.slice(i))
    if (!m) throw new Error(`parse error: unexpected character "${ch}"`)
    out.push({ t: 'word', v: m[0].slice(0, AST_LIMITS.maxValueLength) })
    i += m[0].length
  }
  return out
}

// ---------------- parser ----------------

class Parser {
  private toks: Tok[]
  private pos = 0
  constructor(input: Tok[]) { this.toks = input }
  private peek(): Tok | null { return this.toks[this.pos] ?? null }
  private next(): Tok { const t = this.toks[this.pos++]!; if (!t) throw new Error('parse error: unexpected end'); return t }
  private expect(t: Tok['t'], v?: string): Tok {
    const tok = this.peek()
    if (!tok || tok.t !== t || (v != null && tok.v.toUpperCase() !== v)) {
      throw new Error(`parse error: expected ${v ?? t}`)
    }
    return this.next()
  }

  parseQuery(): AstQuery {
    const pipeline: PipelineCommand[] = []
    let search: AstNode | null = null
    if (this.peek() && this.peek()!.t !== 'pipe') search = this.parseOr(0)
    while (this.peek() && this.peek()!.t === 'pipe') {
      this.next()
      pipeline.push(this.parseCommand())
      if (pipeline.length > 6) throw new Error('parse error: too many pipeline stages (max 6)')
    }
    if (this.peek()) throw new Error(`parse error: unexpected "${this.peek()!.v}"`)
    return { search, pipeline }
  }

  private parseOr(depth: number): AstNode {
    if (depth > AST_LIMITS.maxDepth) throw new Error('parse error: expression too deeply nested')
    const children: AstNode[] = [this.parseAnd(depth + 1)]
    while (this.peek() && this.peek()!.t === 'word' && this.peek()!.v.toUpperCase() === 'OR') {
      this.next()
      children.push(this.parseAnd(depth + 1))
    }
    return children.length === 1 ? children[0]! : { kind: 'or', children }
  }

  private parseAnd(depth: number): AstNode {
    if (depth > AST_LIMITS.maxDepth) throw new Error('parse error: expression too deeply nested')
    const children: AstNode[] = [this.parseTerm(depth + 1)]
    while (this.peek() && this.peek()!.t === 'word' && this.peek()!.v.toUpperCase() === 'AND') {
      this.next()
      children.push(this.parseTerm(depth + 1))
    }
    // implicit AND: another term follows without a connector — but a bare
    // connector word ends this AND-chain (OR bubbles to parseOr)
    while (this.peek() && (this.peek()!.t === 'lparen' || this.peek()!.t === 'string'
      || (this.peek()!.t === 'word' && !['AND', 'OR'].includes(this.peek()!.v.toUpperCase())))) {
      children.push(this.parseTerm(depth + 1))
    }
    return children.length === 1 ? children[0]! : { kind: 'and', children }
  }

  private parseTerm(depth: number): AstNode {
    const tok = this.peek()
    if (!tok) throw new Error('parse error: missing search term')
    if (tok.t === 'lparen') {
      this.next()
      const inner = this.parseOr(depth + 1)
      this.expect('rparen')
      return inner
    }
    if (tok.t === 'word' && tok.v.toUpperCase() === 'NOT') {
      this.next()
      return { kind: 'not', child: this.parseTerm(depth + 1) }
    }
    if (tok.t === 'word' && (tok.v.toUpperCase() === 'AND' || tok.v.toUpperCase() === 'OR')) {
      throw new Error(`parse error: "${tok.v}" needs a term on both sides`)
    }
    if (tok.t === 'word' || tok.t === 'string') {
      const first = this.next()
      // comparison: field op value
      if (first.t === 'word' && this.peek() && this.peek()!.t === 'op') {
        const opTok = this.next()
        const valTok = this.peek()
        if (!valTok || (valTok.t !== 'word' && valTok.t !== 'string')) {
          throw new Error(`parse error: ${opTok.v} needs a value`)
        }
        this.next()
        const field = first.v.toLowerCase()
        if (!FIELDS.has(field)) throw new Error(`unknown field "${field}"`)
        const op = opTok.v === '!=' ? '!=' : opTok.v === '>=' ? '>=' : opTok.v === '<=' ? '<='
          : opTok.v === '>' ? '>' : opTok.v === '<' ? '<' : '='
        return { kind: 'cmp', field, op, value: valTok.v.slice(0, AST_LIMITS.maxValueLength) }
      }
      if (first.t === 'word' && this.peek() && this.peek()!.t === 'word' && this.peek()!.v.toLowerCase() === 'contains') {
        this.next()
        const valTok = this.peek()
        if (!valTok || (valTok.t !== 'word' && valTok.t !== 'string')) {
          throw new Error('parse error: contains needs a value')
        }
        this.next()
        const field = first.v.toLowerCase()
        if (!FIELDS.has(field)) throw new Error(`unknown field "${field}"`)
        return { kind: 'cmp', field, op: 'contains', value: valTok.v.slice(0, AST_LIMITS.maxValueLength) }
      }
      return { kind: 'keyword', value: first.v.slice(0, AST_LIMITS.maxValueLength) }
    }
    throw new Error(`parse error: unexpected "${tok.v}"`)
  }

  private sawStats = false

  private isAllowedField(f: string): boolean {
    return FIELDS.has(f) || (this.sawStats && (f === 'value' || f === 'count'))
  }

  private parseCommand(): PipelineCommand {
    const w = this.expect('word')
    const cmd = w.v.toLowerCase()
    if (cmd === 'fields') {
      const fields: string[] = []
      while (this.peek() && this.peek()!.t === 'word') fields.push(this.next().v.toLowerCase())
      if (!fields.length) throw new Error('parse error: fields needs a list')
      for (const f of fields) if (!this.isAllowedField(f)) throw new Error(`unknown field "${f}"`)
      return { kind: 'fields', fields }
    }
    if (cmd === 'stats') {
      const fnTok = this.expect('word')
      const fn = fnTok.v.toLowerCase()
      if (!['count', 'distinct', 'sum'].includes(fn)) throw new Error(`stats: unknown function "${fn}"`)
      this.expect('lparen')
      const field = this.expect('word').v.toLowerCase()
      this.expect('rparen')
      if (!FIELDS.has(field) && fn !== 'count') throw new Error(`stats: unknown field "${field}"`)
      let by: string | null = null
      if (this.peek() && this.peek()!.t === 'word' && this.peek()!.v.toLowerCase() === 'by') {
        this.next()
        by = this.expect('word').v.toLowerCase()
        if (!FIELDS.has(by)) throw new Error(`stats: unknown group field "${by}"`)
      }
      this.sawStats = true
      return { kind: 'stats', fn: fn as StatsCommand['fn'], field, by }
    }
    if (cmd === 'sort') {
      const f = this.expect('word').v.toLowerCase()
      if (!this.isAllowedField(f)) throw new Error(`sort: unknown field "${f}"`)
      let dir: 'asc' | 'desc' = 'asc'
      const nextTok = this.peek()
      if (nextTok && nextTok.t === 'op' && (nextTok.v === '>' || nextTok.v === '<')) {
        dir = this.next().v === '>' ? 'asc' : 'desc'
      }
      return { kind: 'sort', field: f, dir }
    }
    if (cmd === 'head') {
      const nTok = this.expect('word')
      const n = Math.max(1, Math.min(AST_LIMITS.maxRows, parseInt(nTok.v, 10) || 10))
      return { kind: 'head', n }
    }
    if (cmd === 'dedup') {
      if (this.peek() && this.peek()!.t === 'word') {
        const f = this.next().v.toLowerCase()
        if (!this.isAllowedField(f)) throw new Error(`dedup: unknown field "${f}"`)
        return { kind: 'dedup', field: f }
      }
      return { kind: 'dedup', field: null }
    }
    throw new Error(`unknown command "${cmd}" — use fields | stats | sort | head | dedup`)
  }
}

export function parseAstQuery(q: string): AstQuery {
  if (q.length > AST_LIMITS.maxQueryLength) {
    throw new Error(`query too long (${q.length} chars, max ${AST_LIMITS.maxQueryLength})`)
  }
  return new Parser(lex(q)).parseQuery()
}

// ---------------- evaluator (AST walk, zero eval) ----------------

function fieldOf(e: NormalizedEvent, f: string): string | number | null {
  if (f === 'port') return e.port
  if (f === 'clock_skew_ms') return e.clock_skew_ms
  return (e as unknown as Record<string, unknown>)[f] as string | number | null
}

function evalNode(n: AstNode, e: NormalizedEvent, deadline: number): boolean {
  if (Date.now() > deadline) throw new Error('query execution timed out')
  switch (n.kind) {
    case 'and': return n.children.every((c) => evalNode(c, e, deadline))
    case 'or': return n.children.some((c) => evalNode(c, e, deadline))
    case 'not': return !evalNode(n.child, e, deadline)
    case 'keyword': {
      const v = n.value.toLowerCase()
      return e.raw_log.toLowerCase().includes(v)
        || (e.domain ?? '').toLowerCase().includes(v)
        || (e.process ?? '').toLowerCase().includes(v)
    }
    case 'cmp': {
      const fv = fieldOf(e, n.field)
      const sv = n.value
      if (n.op === 'contains') {
        return fv != null && String(fv).toLowerCase().includes(sv.toLowerCase())
      }
      if (n.op === '=' || n.op === '!=') {
        if (sv === '*') return n.op === '=' ? fv != null : fv == null // match-all
        const eq = fv != null && String(fv).toLowerCase() === sv.toLowerCase()
        return n.op === '=' ? eq : !eq
      }
      const num = typeof fv === 'number' ? fv : parseFloat(String(fv ?? ''))
      const rhs = parseFloat(sv)
      if (Number.isNaN(num) || Number.isNaN(rhs)) return false
      if (n.op === '>') return num > rhs
      if (n.op === '<') return num < rhs
      if (n.op === '>=') return num >= rhs
      return num <= rhs
    }
  }
}

export interface AstSearchResult {
  ok: boolean
  error?: string
  columns: string[]
  rows: Array<Record<string, string | number>>
  meta: { scanned: number; matched: number; returned: number; truncated: boolean; stages: string[]; elapsedMs: number; parseOk: boolean }
}

export function astSearch(q: string, pool: NormalizedEvent[]): AstSearchResult {
  const started = Date.now()
  const fail = (error: string): AstSearchResult => ({
    ok: false, error, columns: [], rows: [],
    meta: { scanned: 0, matched: 0, returned: 0, truncated: false, stages: [], elapsedMs: Date.now() - started, parseOk: false },
  })
  let query: AstQuery
  try {
    query = parseAstQuery(q)
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e))
  }
  const deadline = started + AST_LIMITS.timeoutMs
  const stages: string[] = []
  try {
    let rows: NormalizedEvent[] = pool.slice(0, AST_LIMITS.maxScanned)
    stages.push(`scan ${rows.length}`)
    if (query.search) {
      rows = rows.filter((e) => evalNode(query.search!, e, deadline))
      stages.push('search')
    }
    // pipeline
    const DEFAULT_COLUMNS = ['event_id', 'event_ts', 'index', 'sourcetype', 'action', 'outcome', 'host', 'user', 'src_ip', 'dst_ip', 'domain', 'cmd_line']
    let workingRows: Array<Record<string, string | number>> = rows.map((e) => {
      const r: Record<string, string | number> = {}
      for (const f of FIELDS) {
        const v = fieldOf(e, f)
        if (v != null) r[f] = v
      }
      return r
    })
    let columns: string[] = DEFAULT_COLUMNS
    let truncatedGroups = false
    const matchedCount = rows.length

    for (const cmd of query.pipeline) {
      if (Date.now() > deadline) throw new Error('query execution timed out')
      if (cmd.kind === 'dedup') {
        const seen = new Set<string>()
        workingRows = workingRows.filter((r) => {
          const k = cmd.field ? String(r[cmd.field] ?? '') : String(r.event_id ?? '')
          if (seen.has(k)) return false
          seen.add(k)
          return true
        })
        stages.push('dedup')
      } else if (cmd.kind === 'sort') {
        workingRows.sort((a, b) => {
          const av = a[cmd.field], bv = b[cmd.field]
          const an = typeof av === 'number' ? av : (av !== undefined && av !== '' ? Number(av) : NaN)
          const bn = typeof bv === 'number' ? bv : (bv !== undefined && bv !== '' ? Number(bv) : NaN)
          let c: number
          if (Number.isFinite(an) && Number.isFinite(bn)) {
            c = an - bn
          } else {
            const as = av == null ? '' : String(av), bs = bv == null ? '' : String(bv)
            c = as < bs ? -1 : as > bs ? 1 : 0
          }
          return cmd.dir === 'asc' ? c : -c
        })
        stages.push('sort')
      } else if (cmd.kind === 'head') {
        workingRows = workingRows.slice(0, cmd.n)
        stages.push(`head ${cmd.n}`)
      } else if (cmd.kind === 'fields') {
        columns = cmd.fields
        workingRows = workingRows.map((r) => {
          const out: Record<string, string | number> = {}
          for (const c of cmd.fields) {
            if (c in r) out[c] = r[c]!
            else out[c] = ''
          }
          return out
        })
        stages.push('fields')
      } else if (cmd.kind === 'stats') {
        const groups = new Map<string, number>()
        const distinctSets = cmd.fn === 'distinct' ? new Map<string, Set<string>>() : null
        for (const r of workingRows) {
          const key = cmd.by ? String(r[cmd.by] ?? '-') : '*'
          if (!groups.has(key) && groups.size >= AST_LIMITS.maxGroups) {
            truncatedGroups = true
            continue
          }
          if (cmd.fn === 'distinct' && distinctSets) {
            let set = distinctSets.get(key)
            if (!set) { set = new Set<string>(); distinctSets.set(key, set) }
            set.add(String(r[cmd.field] ?? '-'))
            groups.set(key, set.size)
          } else if (cmd.fn === 'sum') {
            const cur = groups.get(key) ?? 0
            const raw = r[cmd.field]
            const add = typeof raw === 'number' ? raw : 0
            groups.set(key, cur + add)
          } else {
            groups.set(key, (groups.get(key) ?? 0) + 1)
          }
        }
        const keyCol = cmd.by ?? 'count'
        workingRows = [...groups.entries()]
          .map(([k, v]) => ({ [keyCol]: k, value: v }))
          .sort((a, b) => (b.value as number) - (a.value as number))
          .slice(0, AST_LIMITS.maxGroups)
        columns = [keyCol, 'value']
        stages.push('stats')
      }
    }
    const truncated = truncatedGroups || workingRows.length > AST_LIMITS.maxRows
    const outRows = workingRows.slice(0, AST_LIMITS.maxRows)
    return {
      ok: true, columns,
      rows: outRows.map((r) => {
        const projected: Record<string, string | number> = {}
        for (const c of columns) {
          projected[c] = r[c] == null ? '' : r[c]!
        }
        return projected
      }),
      meta: { scanned: Math.min(pool.length, AST_LIMITS.maxScanned), matched: matchedCount, returned: outRows.length, truncated, stages, elapsedMs: Date.now() - started, parseOk: true },
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'query failed')
  }
}

// ---------------- CyberChef-lite decoder (Part 4A.4) ----------------

export type DecodeKind = 'base64' | 'ps-utf16le' | 'url' | 'hex' | 'defang' | 'refang'

export interface DecodeResult { ok: boolean; kind: DecodeKind; output: string; note?: string }

export function decode(kind: DecodeKind, input: string): DecodeResult {
  const src = input.slice(0, 4000)
  try {
    switch (kind) {
      case 'base64': {
        const b = src.trim()
        if (!/^[A-Za-z0-9+/=_-]+$/.test(b)) return { ok: false, kind, output: '', note: 'input is not valid base64' }
        const out = Buffer.from(b, 'base64').toString('utf8')
        return out ? { ok: true, kind, output: out } : { ok: false, kind, output: '', note: 'empty decode' }
      }
      case 'ps-utf16le': {
        // powershell -EncodedCommand: base64 of UTF-16LE bytes
        const b = src.trim()
        if (!/^[A-Za-z0-9+/=_-]+$/.test(b)) return { ok: false, kind, output: '', note: 'input is not a valid -EncodedCommand payload' }
        const out = Buffer.from(b, 'base64').toString('utf16le')
        return out ? { ok: true, kind, output: out } : { ok: false, kind, output: '', note: 'empty decode' }
      }
      case 'url': {
        const out = decodeURIComponent(src)
        return { ok: true, kind, output: out }
      }
      case 'hex': {
        const h = src.replace(/[^0-9a-fA-F]/g, '')
        if (!h || h.length % 2 !== 0) return { ok: false, kind, output: '', note: 'input is not valid hex' }
        const out = Buffer.from(h, 'hex').toString('utf8')
        return { ok: true, kind, output: out }
      }
      case 'refang': {
        // RESTORE a defanged indicator for analysis
        const out = src
          .replace(/\[\.\]/g, '.').replace(/\[:\]/g, ':').replace(/\[.:\]/g, '.')
          .replace(/hxxp/gi, 'http').replace(/\s@\s/g, '@')
        return { ok: true, kind, output: out, note: 'refanged for analysis' }
      }
      case 'defang': {
        // MAKE an indicator safe to share
        const out = src
          .replace(/https?:\/\//gi, (m) => m.replace(/http/i, 'hxxp'))
          .replace(/\./g, '[.]').replace(/:(?=\d)/g, '[:]')
          .replace(/@/g, ' @ ')
        return { ok: true, kind, output: out, note: 'defanged for safe sharing' }
      }
    }
  } catch {
    return { ok: false, kind, output: '', note: 'input is not valid for this encoding' }
  }
}
