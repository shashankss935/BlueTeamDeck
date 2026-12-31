// ============================================================
// sigma-rule.ts — v202: the Sigma YAML subset, extracted from the
// Sigma Lab component (v25) into a shared lib so BOTH consumers
// use ONE parser:
//   • components/soc/sigma-lab.tsx — the canned teaching bench
//     (unchanged behavior; it re-exports from here so existing
//     tests keep importing from the component path)
//   • lib/soc/sigma-ops.ts — the LIVE-stream rule engine (v202)
// Moved verbatim: the parser is battle-tested by tests/sigma-lab.test.ts;
// any behavior change happens here once, for everyone.
// ============================================================

export interface SigmaSelection { [field: string]: string[] | string }
export interface SigmaRule {
  title: string
  id?: string
  status?: string
  description?: string
  logsource?: { category?: string; product?: string; service?: string }
  detection: { selections: Record<string, SigmaSelection | string[] | string>; condition: string; timeframe?: string }
  falsepositives?: string[]
  level?: string
  tags?: string[]
}

export function stripQuotes(v: string): string {
  const t = v.trim()
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1)
  return t
}

/** Parse inline list "[a, b]" or scalar into string[] */
export function parseValueList(raw: string): string[] {
  const t = raw.trim()
  if (t.startsWith('[') && t.endsWith(']')) {
    return t.slice(1, -1).split(',').map((x) => stripQuotes(x)).filter((x) => x.length > 0)
  }
  return [stripQuotes(t)]
}

export interface ParseResult { ok: boolean; rule?: SigmaRule; errors: string[] }

/**
 * Minimal indentation-aware Sigma YAML parser. Handles the canonical shapes
 * the lessons teach: top-level scalars, one-level maps (logsource), the
 * detection map with named selections whose values are scalars, inline lists,
 * block lists, or one-level field maps. NOT a general YAML parser — invalid
 * shapes surface as readable errors, which is part of the lesson.
 */
export function parseSigmaYaml(text: string): ParseResult {
  const errors: string[] = []
  const lines = text.split('\n')
  const rule: Partial<SigmaRule> = { title: '' }
  const selections: Record<string, SigmaSelection | string[] | string> = {}
  let inDetection = false
  let inLogsource = false
  let currentSelection: string | null = null
  let currentSelectionField: string | null = null
  let condition: string | null = null
  let timeframe: string | null = null
  let sawDetection = false

  const pushError = (ln: number, msg: string) => errors.push(`line ${ln}: ${msg}`)
  // v25 fix: block-list support ("falsepositives:\n  - item") — track the last
  // list-bearing top-level key so "- item" lines append instead of erroring.
  let lastListKey: 'falsepositives' | 'tags' | null = null

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    const ln = i + 1
    if (!raw.trim() || raw.trim().startsWith('#')) continue
    const indent = raw.length - raw.trimStart().length
    const trimmed = raw.trim()
    // block-list item under falsepositives/tags OR inside a detection selection field
    if (trimmed.startsWith('- ') && indent > 0) {
      const item = stripQuotes(trimmed.slice(2))
      if (inDetection && currentSelection && currentSelectionField) {
        const sel = selections[currentSelection]
        if (sel && !Array.isArray(sel) && typeof sel === 'object') {
          const prev = sel[currentSelectionField]
          sel[currentSelectionField] = Array.isArray(prev) ? [...prev, item] : prev ? [prev, item] : [item]
          continue
        }
      }
      if (lastListKey === 'falsepositives') {
        rule.falsepositives = [...(rule.falsepositives ?? []), item]
        continue
      }
      if (lastListKey === 'tags') {
        rule.tags = [...(rule.tags ?? []), item]
        continue
      }
      pushError(ln, `list item "${trimmed}" has no parent list key (falsepositives/tags) or selection field`)
      continue
    }
    if (trimmed.startsWith('- ')) { pushError(ln, `list item "${trimmed}" has no parent list key (falsepositives/tags)`); continue }
    const colon = trimmed.indexOf(':')
    if (colon === -1) { pushError(ln, `expected "key: value" — got "${trimmed}"`); continue }
    const key = stripQuotes(trimmed.slice(0, colon))
    const rest = trimmed.slice(colon + 1).trim()

    if (indent === 0) {
      inDetection = key === 'detection'
      inLogsource = key === 'logsource'
      currentSelection = null
      currentSelectionField = null
      lastListKey = key === 'falsepositives' || key === 'tags' ? key : null
      if (inDetection) { sawDetection = true; continue }
      if (key === 'condition') { condition = rest; continue } // flat fallback
      if (rest === '') continue
      if (key === 'title') rule.title = stripQuotes(rest)
      else if (key === 'id') rule.id = stripQuotes(rest)
      else if (key === 'status') rule.status = stripQuotes(rest)
      else if (key === 'description') rule.description = stripQuotes(rest)
      else if (key === 'level') rule.level = stripQuotes(rest)
      else if (key === 'falsepositives') rule.falsepositives = rest.startsWith('[') ? parseValueList(rest) : rest ? [stripQuotes(rest)] : []
      else if (key === 'tags') rule.tags = rest.startsWith('[') ? parseValueList(rest) : rest ? [stripQuotes(rest)] : []
      else if (key === 'logsource' || key === 'detection') { /* container — handled above */ }
      else { pushError(ln, `unknown top-level key "${key}" (Sigma allows title, id, status, description, logsource, detection, falsepositives, level, tags)`) }
      continue
    }

    if (inLogsource && indent > 0) {
      rule.logsource = { ...(rule.logsource ?? {}), [key]: stripQuotes(rest) }
      continue
    }

    if (inDetection) {
      // selection name level (e.g. "sel_b64:" or "condition: ...")
      if (indent <= 2 && key === 'condition') { condition = rest; currentSelection = null; currentSelectionField = null; continue }
      if (indent <= 2 && key === 'timeframe') { timeframe = stripQuotes(rest); continue }
      if (indent <= 2) {
        if (!rest) { currentSelection = key; currentSelectionField = null; selections[key] ??= {} }
        else { currentSelection = key; selections[key] = parseValueList(rest); currentSelectionField = null } // keyword-style list selection
        continue
      }
      // field level inside a selection (indent > 2)
      if (currentSelection) {
        const sel = selections[currentSelection]
        if (!sel || Array.isArray(sel) || typeof sel === 'string') {
          pushError(ln, `field "${key}" inside keyword-list selection "${currentSelection}" — convert the selection to a field map`)
          continue
        }
        sel[key] = rest ? parseValueList(rest) : []
        currentSelectionField = key
        continue
      }
      pushError(ln, `indented line "${key}:" outside any selection — check the YAML nesting`)
      continue
    }

    pushError(ln, `content outside detection/logsource — every matcher belongs under "detection:"`)
  }

  if (!rule.title) errors.push('missing "title:" — every Sigma rule names what it detects')
  if (!sawDetection) errors.push('missing "detection:" block')
  if (sawDetection && !condition) errors.push('missing "condition:" inside detection')
  if (sawDetection && Object.keys(selections).length === 0) errors.push('detection block has no selections')
  for (const [name, sel] of Object.entries(selections)) {
    if (sel && typeof sel === 'object' && !Array.isArray(sel) && Object.keys(sel).length === 0) {
      errors.push(`selection "${name}" is empty — it needs at least one field or keyword`)
    }
  }
  if (errors.length) return { ok: false, errors }
  return {
    ok: true,
    errors: [],
    rule: {
      title: rule.title ?? '',
      id: rule.id,
      status: rule.status,
      description: rule.description,
      level: rule.level,
      logsource: rule.logsource,
      detection: { selections, condition: condition ?? '', timeframe: timeframe ?? undefined },
      falsepositives: rule.falsepositives,
      // v202 fix: tags were PARSED (block lists) but never RETURNED in the
      // compiled rule — the original v25 return omitted them. The coverage
      // join keys on attack.tXXXX tags, so the rule must carry them.
      tags: rule.tags,
    },
  }
}

/* ---------------- Sigma evaluation engine ---------------- */

const SUPPORTED_MODIFIERS = new Set(['contains', 'startswith', 'endswith', 're', 'lt', 'gt', 'lte', 'gte', 'all', 'cidr', 'exists'])

function parseFieldAndModifiers(rawField: string): { field: string; mods: string[] } {
  const parts = rawField.split('|').map((s) => s.trim()).filter(Boolean)
  if (parts.length <= 1) return { field: rawField.trim(), mods: [] }
  const field = parts[0]!
  const candidateMods = parts.slice(1).map((m) => m.toLowerCase())
  if (candidateMods.every((m) => SUPPORTED_MODIFIERS.has(m))) {
    return { field, mods: candidateMods }
  }
  return { field: rawField.trim(), mods: [] }
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.trim().split('.')
  if (parts.length !== 4) return null
  let n = 0
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null
    const octet = Number(p)
    if (octet < 0 || octet > 255) return null
    n = ((n << 8) | octet) >>> 0
  }
  return n
}

function matchCidr(actual: string, cidr: string): boolean {
  const [netStr, prefixStr] = cidr.trim().split('/')
  if (!netStr) return false
  const ip = ipv4ToInt(actual)
  const net = ipv4ToInt(netStr)
  if (ip === null || net === null) return false
  const prefix = prefixStr === undefined ? 32 : Number(prefixStr)
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false
  if (prefix === 0) return true
  const mask = (0xffffffff << (32 - prefix)) >>> 0
  return (ip & mask) === (net & mask)
}

function lookupEventField(ev: Record<string, string | number>, field: string): string | number | undefined {
  if (field in ev) return ev[field]
  const lower = field.toLowerCase()
  for (const k of Object.keys(ev)) {
    if (k.toLowerCase() === lower) return ev[k]
  }
  return undefined
}

export function matchFieldValue(actual: string | number | undefined | null, expected: string, modifiers: string[]): boolean {
  const a = String(actual ?? '').toLowerCase()
  let e = expected.toLowerCase()
  let m = modifiers.filter((mod) => mod !== 'all')
  // shorthand: value already wrapped in * or ends with * → substring / prefix match
  if (!m.length && e.startsWith('*') && e.endsWith('*') && e.length > 2) { m = ['contains']; e = e.slice(1, -1) }
  else if (!m.length && e.endsWith('*') && !e.startsWith('*')) { m = ['startswith']; e = e.slice(0, -1) }
  else if (!m.length && e.startsWith('*') && !e.endsWith('*')) { m = ['endswith']; e = e.slice(1) }
  for (const mod of m) {
    if (mod === 'contains') { if (!a.includes(e)) return false }
    else if (mod === 'startswith') { if (!a.startsWith(e)) return false }
    else if (mod === 'endswith') { if (!a.endsWith(e)) return false }
    else if (mod === 'cidr') { if (!matchCidr(String(actual ?? ''), expected)) return false }
    else if (mod === 'exists') {
      const wantExists = e === 'true' || e === '1' || e === 'yes'
      const present = actual !== undefined && actual !== null && String(actual).length > 0
      if (present !== wantExists) return false
    }
    else if (mod === 're') {
      if (expected.length > 200 || /(\([^)]*[+*][^)]*\))[+*]|\(\?<=|\(\?<!|\.\*\.\*/.test(expected)) return false
      try { if (!(new RegExp(expected, 'i')).test(String(actual ?? '').slice(0, 4000))) return false } catch { return false }
    }
    else if (mod === 'lt' || mod === 'gt' || mod === 'lte' || mod === 'gte') {
      const av = Number(actual ?? NaN)
      const ev = Number(expected)
      if (Number.isNaN(av) || Number.isNaN(ev)) return false
      if (mod === 'lt' && !(av < ev)) return false
      if (mod === 'gt' && !(av > ev)) return false
      if (mod === 'lte' && !(av <= ev)) return false
      if (mod === 'gte' && !(av >= ev)) return false
    }
  }
  if (m.length) return true
  return a === e
}

/** Match one selection against one event. Returns matched field names for the drill-down. */
export function matchSelection(sel: SigmaSelection | string[] | string, ev: Record<string, string | number>): { hit: boolean; fields: string[] } {
  if (typeof sel === 'string') return { hit: Object.values(ev).some((v) => String(v).toLowerCase().includes(sel.toLowerCase())), fields: ['keywords'] }
  if (Array.isArray(sel)) {
    const hit = sel.some((kw) => Object.values(ev).some((v) => String(v).toLowerCase().includes(kw.toLowerCase())))
    return { hit, fields: hit ? ['keywords'] : [] }
  }
  const matched: string[] = []
  let hit = true
  for (const [rawField, expected] of Object.entries(sel)) {
    const { field, mods } = parseFieldAndModifiers(rawField)
    const values = Array.isArray(expected) ? expected : [expected]
    const actual = lookupEventField(ev, field)
    // |all requires EVERY value in the list to match; default is OR across values, AND across fields
    const requireAll = mods.includes('all')
    const fieldHit = values.length > 0 && (requireAll
      ? values.every((v) => matchFieldValue(actual, v, mods))
      : values.some((v) => matchFieldValue(actual, v, mods)))
    if (fieldHit) matched.push(field)
    else hit = false
  }
  return { hit, fields: matched }
}

/** Evaluate the condition against named selection results. Supports:
 *  single selection, "A and B", "A or B", "not A", parenthesized groups
 *  "(sel_a or sel_b) and not filter", "1 of X*", "all of X*", "1 of them",
 *  "all of them", and compound expressions mixing "N of X*" with boolean ops. */
export function evalCondition(condition: string, results: Record<string, boolean>): { hit: boolean; error?: string } {
  const cond = condition.trim()
  if (!cond) return { hit: false, error: 'empty condition' }
  const lowerResults: Record<string, boolean> = {}
  const names = Object.keys(results)
  for (const k of names) lowerResults[k.toLowerCase()] = !!results[k]

  const evalQuantifier = (quant: string, target: string): { hit: boolean; error?: string } => {
    const q = quant.toLowerCase()
    const t = target.toLowerCase()
    const pool = t === 'them' || t === '*'
      ? names
      : t.endsWith('*')
        ? names.filter((x) => x.toLowerCase().startsWith(t.slice(0, -1)))
        : names.filter((x) => x.toLowerCase() === t)
    if (!pool.length) return { hit: false, error: `condition references no selections ("${quant} of ${target}")` }
    const hits = pool.filter((x) => results[x]).length
    if (q === 'all') return { hit: hits === pool.length }
    const n = Number(q)
    if (!Number.isFinite(n) || n < 0) return { hit: false, error: `invalid quantifier "${quant}"` }
    return { hit: hits >= n }
  }

  // tokenize preserving parentheses
  const rawTokens: string[] = cond.match(/\(|\)|[^\s()]+/g) ?? []
  if (!rawTokens.length) return { hit: false, error: 'empty condition' }

  // preserve ambiguity check: ungrouped mixed "and" and "or" at top-level without parens
  const hasParens = rawTokens.includes('(') || rawTokens.includes(')')
  if (!hasParens) {
    const hasAnd = rawTokens.some((t) => t.toLowerCase() === 'and')
    const hasOr = rawTokens.some((t) => t.toLowerCase() === 'or')
    if (hasAnd && hasOr) return { hit: false, error: 'mixed "and"/"or" without grouping is ambiguous — split into two selections' }
  }

  let pos = 0
  let err: string | undefined

  const peek = () => rawTokens[pos]
  const next = () => rawTokens[pos++]

  const parseOr = (): boolean => {
    let left = parseAnd()
    while (peek()?.toLowerCase() === 'or') {
      next()
      const right = parseAnd()
      left = left || right
    }
    return left
  }

  const parseAnd = (): boolean => {
    let left = parseNot()
    while (peek()?.toLowerCase() === 'and') {
      next()
      const right = parseNot()
      left = left && right
    }
    return left
  }

  const parseNot = (): boolean => {
    if (peek()?.toLowerCase() === 'not') {
      next()
      return !parseNot()
    }
    return parsePrimary()
  }

  const parsePrimary = (): boolean => {
    const tok = peek()
    if (!tok) {
      if (!err) err = 'unexpected end of condition'
      return false
    }
    if (tok === '(') {
      next()
      const val = parseOr()
      if (peek() !== ')') {
        if (!err) err = 'unbalanced parentheses in condition'
        return false
      }
      next()
      return val
    }
    if (tok === ')') {
      if (!err) err = 'unexpected ")" in condition'
      return false
    }
    // Check "N of <target>" / "all of <target>"
    const tokLower = tok.toLowerCase()
    if ((tokLower === 'all' || /^\d+$/.test(tok)) && rawTokens[pos + 1]?.toLowerCase() === 'of' && rawTokens[pos + 2]) {
      const quant = next()!
      next() // 'of'
      const target = next()!
      const q = evalQuantifier(quant, target)
      if (q.error && !err) err = q.error
      return q.hit
    }
    next()
    if (tokLower === 'and' || tokLower === 'or' || tokLower === 'not') {
      if (!err) err = `unexpected operator "${tok}" in condition`
      return false
    }
    if (!(tokLower in lowerResults)) {
      if (!err) err = `condition references unknown selection "${tok}"`
      return false
    }
    return lowerResults[tokLower]!
  }

  const hit = parseOr()
  if (pos < rawTokens.length && !err) {
    err = `unexpected token "${rawTokens[pos]}" in condition`
  }
  return err ? { hit: false, error: err } : { hit }
}
