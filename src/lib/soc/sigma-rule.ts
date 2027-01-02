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
  author?: string
  date?: string
  modified?: string
  license?: string
  references?: string[]
  fields?: string[]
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

const SUPPORTED_MODIFIERS = new Set([
  'contains', 'startswith', 'endswith', 're', 'lt', 'gt', 'lte', 'gte',
  'all', 'cidr', 'exists', 'base64', 'base64offset', 'utf16le', 'wide', 'windash', 'cased',
])

const TOP_LEVEL_LIST_KEYS = new Set(['falsepositives', 'tags', 'references', 'fields'])
const TOP_LEVEL_SCALAR_KEYS = new Set(['title', 'id', 'status', 'description', 'level', 'author', 'date', 'modified', 'license'])

/** Parse a Sigma field spec such as `CommandLine|contains|all` into field + modifiers + any unknown modifiers. */
export function parseFieldAndModifiers(rawField: string): { field: string; mods: string[]; unknownMods: string[] } {
  const parts = rawField.split('|').map((s) => s.trim()).filter(Boolean)
  if (parts.length <= 1) return { field: rawField.trim(), mods: [], unknownMods: [] }
  const field = parts[0]!
  const candidateMods = parts.slice(1).map((m) => m.toLowerCase())
  const unknownMods = candidateMods.filter((m) => !SUPPORTED_MODIFIERS.has(m))
  const mods = candidateMods.filter((m) => SUPPORTED_MODIFIERS.has(m))
  return { field, mods, unknownMods }
}

/**
 * Minimal indentation-aware Sigma YAML parser. Handles the canonical shapes
 * the lessons and SigmaHQ rules use: standard top-level metadata keys,
 * one-level maps (logsource), flexible 2- or 4-space indentation, detection
 * maps with named selections whose values are scalars, inline lists,
 * block lists, keyword block-lists directly under selections, or field maps.
 */
export function parseSigmaYaml(text: string): ParseResult {
  const errors: string[] = []
  const lines = text.split('\n')
  const rule: Partial<SigmaRule> = { title: '' }
  const selections: Record<string, SigmaSelection | string[] | string> = {}
  let inDetection = false
  let inLogsource = false
  let detBaseIndent: number | null = null
  let currentSelection: string | null = null
  let currentSelectionField: string | null = null
  let condition: string | null = null
  let timeframe: string | null = null
  let sawDetection = false

  const pushError = (ln: number, msg: string) => errors.push(`line ${ln}: ${msg}`)
  let lastListKey: 'falsepositives' | 'tags' | 'references' | 'fields' | null = null

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!
    const ln = i + 1
    if (!raw.trim() || raw.trim().startsWith('#')) continue
    const indent = raw.length - raw.trimStart().length
    const trimmed = raw.trim()

    // block-list item under falsepositives/tags/references/fields OR inside a detection selection field OR keyword list directly under a selection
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
      if (inDetection && currentSelection && !currentSelectionField) {
        const existing = selections[currentSelection]
        if (Array.isArray(existing)) {
          selections[currentSelection] = [...existing, item]
          continue
        }
        if (existing && typeof existing === 'object' && Object.keys(existing).length === 0) {
          selections[currentSelection] = [item]
          continue
        }
        if (typeof existing === 'string') {
          selections[currentSelection] = [existing, item]
          continue
        }
      }
      if (lastListKey) {
        rule[lastListKey] = [...(rule[lastListKey] ?? []), item]
        continue
      }
      pushError(ln, `list item "${trimmed}" has no parent list key (${[...TOP_LEVEL_LIST_KEYS].join('/')}) or selection`)
      continue
    }
    if (trimmed.startsWith('- ')) {
      pushError(ln, `list item "${trimmed}" has no parent list key (${[...TOP_LEVEL_LIST_KEYS].join('/')})`)
      continue
    }

    const colon = trimmed.indexOf(':')
    if (colon === -1) { pushError(ln, `expected "key: value" — got "${trimmed}"`); continue }
    const key = stripQuotes(trimmed.slice(0, colon))
    const rest = trimmed.slice(colon + 1).trim()

    if (indent === 0) {
      inDetection = key === 'detection'
      inLogsource = key === 'logsource'
      detBaseIndent = null
      currentSelection = null
      currentSelectionField = null
      lastListKey = TOP_LEVEL_LIST_KEYS.has(key) ? (key as 'falsepositives' | 'tags' | 'references' | 'fields') : null
      if (inDetection) { sawDetection = true; continue }
      if (key === 'condition') { condition = rest; continue } // flat fallback
      if (rest === '') continue
      if (TOP_LEVEL_SCALAR_KEYS.has(key)) {
        ;(rule as Record<string, unknown>)[key] = stripQuotes(rest)
      } else if (TOP_LEVEL_LIST_KEYS.has(key)) {
        const lk = key as 'falsepositives' | 'tags' | 'references' | 'fields'
        rule[lk] = rest.startsWith('[') ? parseValueList(rest) : rest ? [stripQuotes(rest)] : []
      } else if (key === 'logsource' || key === 'detection') {
        /* container — handled above */
      } else {
        pushError(ln, `unknown top-level key "${key}" (Sigma allows title, id, status, description, author, date, modified, references, fields, license, logsource, detection, falsepositives, level, tags)`)
      }
      continue
    }

    if (inLogsource && indent > 0) {
      rule.logsource = { ...(rule.logsource ?? {}), [key]: stripQuotes(rest) }
      continue
    }

    if (inDetection) {
      // establish flexible selection-level indentation (2, 4, or any consistent positive indent)
      if (detBaseIndent === null) detBaseIndent = indent
      if (indent <= detBaseIndent) {
        detBaseIndent = indent
        if (key === 'condition') { condition = rest; currentSelection = null; currentSelectionField = null; continue }
        if (key === 'timeframe') { timeframe = stripQuotes(rest); continue }
        if (!rest) { currentSelection = key; currentSelectionField = null; selections[key] ??= {} }
        else { currentSelection = key; selections[key] = parseValueList(rest); currentSelectionField = null } // keyword-style list selection
        continue
      }
      // field level inside a selection (indent > detBaseIndent)
      if (currentSelection) {
        const sel = selections[currentSelection]
        if (!sel || Array.isArray(sel) || typeof sel === 'string') {
          pushError(ln, `field "${key}" inside keyword-list selection "${currentSelection}" — convert the selection to a field map`)
          continue
        }
        if (key.includes('|')) {
          const { field, unknownMods } = parseFieldAndModifiers(key)
          if (unknownMods.length) {
            pushError(ln, `unknown modifier${unknownMods.length === 1 ? '' : 's'} ${unknownMods.map((m) => `"|${m}"`).join(', ')} on field "${field}" (supported: ${[...SUPPORTED_MODIFIERS].join(', ')})`)
          }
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
    if (Array.isArray(sel) && sel.length === 0) {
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
      author: rule.author,
      date: rule.date,
      modified: rule.modified,
      license: rule.license,
      references: rule.references,
      fields: rule.fields,
      level: rule.level,
      logsource: rule.logsource,
      detection: { selections, condition: condition ?? '', timeframe: timeframe ?? undefined },
      falsepositives: rule.falsepositives,
      tags: rule.tags,
    },
  }
}

/* ---------------- Sigma evaluation engine ---------------- */

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64')
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!)
  return btoa(bin)
}

function encodeStringBytes(str: string, utf16le: boolean): Uint8Array {
  if (utf16le) {
    const out = new Uint8Array(str.length * 2)
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i)
      out[i * 2] = code & 0xff
      out[i * 2 + 1] = (code >> 8) & 0xff
    }
    return out
  }
  return new TextEncoder().encode(str)
}

function base64OffsetVariants(bytes: Uint8Array): string[] {
  const variants: string[] = []
  const b0 = bytesToBase64(bytes)
  const end0 = Math.floor((bytes.length * 8) / 6)
  variants.push(b0.slice(0, end0))

  const p1 = new Uint8Array(bytes.length + 1)
  p1.set(bytes, 1)
  const end1 = Math.floor(((bytes.length + 1) * 8) / 6)
  variants.push(bytesToBase64(p1).slice(2, end1))

  const p2 = new Uint8Array(bytes.length + 2)
  p2.set(bytes, 2)
  const end2 = Math.floor(((bytes.length + 2) * 8) / 6)
  variants.push(bytesToBase64(p2).slice(3, end2))

  return variants.filter((v) => v.length > 0)
}

function windashVariants(value: string): string[] {
  const swapToSlash = value.replace(/(^|\s)-([A-Za-z0-9])/g, '$1/$2')
  const swapToDash = value.replace(/(^|\s)\/([A-Za-z0-9])/g, '$1-$2')
  return [...new Set([value, swapToSlash, swapToDash])]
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
  const rawActual = String(actual ?? '')
  const cased = modifiers.includes('cased')
  const hasB64 = modifiers.includes('base64')
  const hasB64Offset = modifiers.includes('base64offset')
  const hasUtf16 = modifiers.includes('utf16le') || modifiers.includes('wide')
  const hasWindash = modifiers.includes('windash')

  const matchMods = modifiers.filter((mod) =>
    mod !== 'all' && mod !== 'cased' && mod !== 'base64' && mod !== 'base64offset' && mod !== 'utf16le' && mod !== 'wide' && mod !== 'windash',
  )

  // non-string-transform modifiers evaluate directly on raw actual/expected
  if (matchMods.includes('cidr')) return matchCidr(rawActual, expected)
  if (matchMods.includes('exists')) {
    const eLow = expected.toLowerCase()
    const wantExists = eLow === 'true' || eLow === '1' || eLow === 'yes'
    const present = actual !== undefined && actual !== null && rawActual.length > 0
    return present === wantExists
  }
  if (matchMods.includes('re')) {
    if (expected.length > 200 || /(\([^)]*[+*][^)]*\))[+*]|\(\?<=|\(\?<!|\.\*\.\*/.test(expected)) return false
    try { return (new RegExp(expected, cased ? '' : 'i')).test(rawActual.slice(0, 4000)) } catch { return false }
  }
  if (matchMods.some((x) => x === 'lt' || x === 'gt' || x === 'lte' || x === 'gte')) {
    const av = Number(actual ?? NaN)
    const ev = Number(expected)
    if (Number.isNaN(av) || Number.isNaN(ev)) return false
    for (const mod of matchMods) {
      if (mod === 'lt' && !(av < ev)) return false
      if (mod === 'gt' && !(av > ev)) return false
      if (mod === 'lte' && !(av <= ev)) return false
      if (mod === 'gte' && !(av >= ev)) return false
    }
    return true
  }

  // transform expected into candidate string(s) for base64 / base64offset / utf16le / wide / windash
  let candidates: string[] = [expected]
  if (hasWindash) {
    candidates = candidates.flatMap(windashVariants)
  }
  if (hasB64Offset) {
    candidates = candidates.flatMap((c) => base64OffsetVariants(encodeStringBytes(c, hasUtf16)))
  } else if (hasB64) {
    candidates = candidates.map((c) => bytesToBase64(encodeStringBytes(c, hasUtf16)))
  } else if (hasUtf16) {
    candidates = candidates.flatMap((c) => [c, [...c].map((ch) => `${ch}\0`).join('')])
  }

  const aCmp = cased ? rawActual : rawActual.toLowerCase()

  return candidates.some((cand) => {
    let eCmp = cased ? cand : cand.toLowerCase()
    let m = matchMods
    if (!m.length && !hasB64 && !hasB64Offset) {
      if (eCmp.startsWith('*') && eCmp.endsWith('*') && eCmp.length > 2) { m = ['contains']; eCmp = eCmp.slice(1, -1) }
      else if (eCmp.endsWith('*') && !eCmp.startsWith('*')) { m = ['startswith']; eCmp = eCmp.slice(0, -1) }
      else if (eCmp.startsWith('*') && !eCmp.endsWith('*')) { m = ['endswith']; eCmp = eCmp.slice(1) }
    }
    if (!m.length) {
      return hasB64 || hasB64Offset ? aCmp.includes(eCmp) : aCmp === eCmp
    }
    for (const mod of m) {
      if (mod === 'contains') { if (!aCmp.includes(eCmp)) return false }
      else if (mod === 'startswith') { if (!aCmp.startsWith(eCmp)) return false }
      else if (mod === 'endswith') { if (!aCmp.endsWith(eCmp)) return false }
    }
    return true
  })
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
    const { field, mods, unknownMods } = parseFieldAndModifiers(rawField)
    if (unknownMods.length > 0) {
      hit = false
      continue
    }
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
