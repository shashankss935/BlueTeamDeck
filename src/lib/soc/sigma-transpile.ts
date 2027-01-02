// ============================================================
// sigma-transpile.ts — Pure Sigma -> SIEM dialect transpiler.
//
// Converts a Sigma YAML string or compiled SigmaRule into realistic,
// copy-ready queries for:
//   • spl   — Splunk SPL
//   • kql   — Microsoft Sentinel / Defender XDR KQL
//   • esql  — Elastic ES|QL
//   • yaral — Google SecOps / Chronicle YARA-L 2.0
//
// Honest by design: unsupported or approximated features (such as
// timeframe aggregation, windash, base64offset, or keyword-only
// selections) are surfaced explicitly in `notes`.
// ============================================================

import { parseSigmaYaml, parseFieldAndModifiers, type SigmaRule, type SigmaSelection } from './sigma-rule'

export type SigmaDialect = 'spl' | 'kql' | 'esql' | 'yaral'

export type SigmaTranspileResult =
  | { ok: true; dialect: SigmaDialect; title: string; query: string; notes: string[] }
  | { ok: false; errors: string[] }

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64')
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!)
  return btoa(bin)
}

function encodeBytes(str: string, utf16le: boolean): Uint8Array {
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

function b64Offsets(str: string, utf16le: boolean): string[] {
  const bytes = encodeBytes(str, utf16le)
  const v0 = bytesToBase64(bytes).slice(0, Math.floor((bytes.length * 8) / 6))
  const p1 = new Uint8Array(bytes.length + 1); p1.set(bytes, 1)
  const v1 = bytesToBase64(p1).slice(2, Math.floor(((bytes.length + 1) * 8) / 6))
  const p2 = new Uint8Array(bytes.length + 2); p2.set(bytes, 2)
  const v2 = bytesToBase64(p2).slice(3, Math.floor(((bytes.length + 2) * 8) / 6))
  return [v0, v1, v2].filter(Boolean)
}

function escDouble(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}

function escRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function expandValues(values: string[], mods: string[], notes: Set<string>): { values: string[]; mods: string[]; cased: boolean; all: boolean } {
  const cased = mods.includes('cased')
  const all = mods.includes('all')
  const hasB64 = mods.includes('base64')
  const hasB64Offset = mods.includes('base64offset')
  const hasUtf16 = mods.includes('utf16le') || mods.includes('wide')
  const hasWindash = mods.includes('windash')

  let expanded = [...values]
  if (hasWindash) {
    notes.add('windash expanded to explicit - and / flag variants')
    expanded = expanded.flatMap((v) => {
      const slash = v.replace(/(^|\s)-([A-Za-z0-9])/g, '$1/$2')
      const dash = v.replace(/(^|\s)\/([A-Za-z0-9])/g, '$1-$2')
      return [...new Set([v, slash, dash])]
    })
  }
  if (hasB64Offset) {
    notes.add('base64offset expanded to the 3 aligned base64 substring variants')
    expanded = expanded.flatMap((v) => b64Offsets(v, hasUtf16))
  } else if (hasB64) {
    expanded = expanded.map((v) => bytesToBase64(encodeBytes(v, hasUtf16)))
  } else if (hasUtf16) {
    notes.add('utf16le/wide matched as literal text (UTF-16LE encoding requires raw byte search in target SIEM)')
  }

  const remaining = mods.filter((m) =>
    m !== 'all' && m !== 'cased' && m !== 'base64' && m !== 'base64offset' && m !== 'utf16le' && m !== 'wide' && m !== 'windash',
  )
  return { values: expanded, mods: remaining, cased, all }
}

function kqlTableFor(logsource?: SigmaRule['logsource']): string {
  const cat = logsource?.category?.toLowerCase() ?? ''
  const prod = logsource?.product?.toLowerCase() ?? ''
  const svc = logsource?.service?.toLowerCase() ?? ''
  if (cat === 'process_creation') return 'DeviceProcessEvents'
  if (cat === 'network_connection') return 'DeviceNetworkEvents'
  if (cat === 'file_event' || cat === 'file_change' || cat === 'file_rename') return 'DeviceFileEvents'
  if (cat === 'registry_set' || cat === 'registry_add' || cat === 'registry_event') return 'DeviceRegistryEvents'
  if (cat === 'dns_query' || cat === 'dns') return 'DnsEvents'
  if (cat === 'webserver' || cat === 'proxy') return 'CommonSecurityLog'
  if (prod === 'azure' && svc === 'signinlogs') return 'SigninLogs'
  if (prod === 'azure' && svc === 'auditlogs') return 'AuditLogs'
  if (prod === 'aws' || svc === 'cloudtrail') return 'AWSCloudTrail'
  if (prod === 'windows' && svc === 'security') return 'SecurityEvent'
  return 'SecurityAlert'
}

function splHeaderFor(logsource?: SigmaRule['logsource']): string {
  const parts: string[] = []
  if (logsource?.product) parts.push(`index=${logsource.product.toLowerCase()}*`)
  else parts.push('index=*')
  if (logsource?.category) parts.push(`category="${escDouble(logsource.category)}"`)
  else if (logsource?.service) parts.push(`sourcetype="*${escDouble(logsource.service)}*"`)
  return parts.join(' ')
}

function esqlIndexFor(logsource?: SigmaRule['logsource']): string {
  if (logsource?.product && logsource?.category) return `logs-${logsource.product.toLowerCase()}.${logsource.category.toLowerCase()}-*`
  if (logsource?.product) return `logs-${logsource.product.toLowerCase()}-*`
  if (logsource?.service) return `logs-${logsource.service.toLowerCase()}-*`
  return 'logs-*'
}

function yaraRuleName(title: string): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  if (!base) return 'sigma_rule'
  return /^[0-9]/.test(base) ? `sigma_${base}` : base.slice(0, 64)
}

function compileFieldExpr(dialect: SigmaDialect, rawField: string, rawVals: string[], notes: Set<string>): string {
  const { field, mods } = parseFieldAndModifiers(rawField)
  const { values, mods: ops, cased, all } = expandValues(rawVals, mods, notes)
  const joiner = all ? (dialect === 'spl' || dialect === 'esql' ? ' AND ' : ' and ') : (dialect === 'spl' || dialect === 'esql' ? ' OR ' : ' or ')

  const single = (val: string): string => {
    const isNum = /^-?\d+(?:\.\d+)?$/.test(val)
    if (dialect === 'spl') {
      if (ops.includes('contains')) return `${field}="*${escDouble(val)}*"`
      if (ops.includes('startswith')) return `${field}="${escDouble(val)}*"`
      if (ops.includes('endswith')) return `${field}="*${escDouble(val)}"`
      if (ops.includes('re')) return `match(${field}, "${escDouble(val)}")`
      if (ops.includes('cidr')) return `cidrmatch("${escDouble(val)}", ${field})`
      if (ops.includes('exists')) {
        const want = ['true', '1', 'yes'].includes(val.toLowerCase())
        return want ? `isnotnull(${field})` : `isnull(${field})`
      }
      if (ops.includes('lt')) return `${field}<${val}`
      if (ops.includes('gt')) return `${field}>${val}`
      if (ops.includes('lte')) return `${field}<=${val}`
      if (ops.includes('gte')) return `${field}>=${val}`
      if (cased) notes.add('SPL string equality is case-insensitive by default; use match() for strict case sensitivity')
      return isNum ? `${field}=${val}` : `${field}="${escDouble(val)}"`
    }

    if (dialect === 'kql') {
      if (ops.includes('contains')) return `${field} ${cased ? 'contains_cs' : 'contains'} "${escDouble(val)}"`
      if (ops.includes('startswith')) return `${field} ${cased ? 'startswith_cs' : 'startswith'} "${escDouble(val)}"`
      if (ops.includes('endswith')) return `${field} ${cased ? 'endswith_cs' : 'endswith'} "${escDouble(val)}"`
      if (ops.includes('re')) return `${field} matches regex @"${val.replace(/"/g, '""')}"`
      if (ops.includes('cidr')) return `ipv4_is_in_range(${field}, "${escDouble(val)}")`
      if (ops.includes('exists')) {
        const want = ['true', '1', 'yes'].includes(val.toLowerCase())
        return want ? `isnotempty(${field})` : `isempty(${field})`
      }
      if (ops.includes('lt')) return `${field} < ${val}`
      if (ops.includes('gt')) return `${field} > ${val}`
      if (ops.includes('lte')) return `${field} <= ${val}`
      if (ops.includes('gte')) return `${field} >= ${val}`
      return isNum ? `${field} == ${val}` : `${field} ${cased ? '==' : '=~'} "${escDouble(val)}"`
    }

    if (dialect === 'esql') {
      if (ops.includes('contains')) return cased ? `${field} LIKE "*${escDouble(val)}*"` : `TO_LOWER(${field}) LIKE "*${escDouble(val.toLowerCase())}*"`
      if (ops.includes('startswith')) return cased ? `${field} LIKE "${escDouble(val)}*"` : `TO_LOWER(${field}) LIKE "${escDouble(val.toLowerCase())}*"`
      if (ops.includes('endswith')) return cased ? `${field} LIKE "*${escDouble(val)}"` : `TO_LOWER(${field}) LIKE "*${escDouble(val.toLowerCase())}"`
      if (ops.includes('re')) return `${field} RLIKE "${escDouble(val)}"`
      if (ops.includes('cidr')) return `CIDR_MATCH(${field}, "${escDouble(val)}")`
      if (ops.includes('exists')) {
        const want = ['true', '1', 'yes'].includes(val.toLowerCase())
        return want ? `${field} IS NOT NULL` : `${field} IS NULL`
      }
      if (ops.includes('lt')) return `${field} < ${val}`
      if (ops.includes('gt')) return `${field} > ${val}`
      if (ops.includes('lte')) return `${field} <= ${val}`
      if (ops.includes('gte')) return `${field} >= ${val}`
      return isNum ? `${field} == ${val}` : `${field} == "${escDouble(val)}"`
    }

    // yaral
    const ref = `$e.${field.toLowerCase()}`
    if (ops.includes('contains')) return `${ref} = /${escRegex(val)}/${cased ? '' : ' nocase'}`
    if (ops.includes('startswith')) return `${ref} = /^${escRegex(val)}/${cased ? '' : ' nocase'}`
    if (ops.includes('endswith')) return `${ref} = /${escRegex(val)}$/${cased ? '' : ' nocase'}`
    if (ops.includes('re')) return `re.regex(${ref}, \`${val}\`)`
    if (ops.includes('cidr')) return `net.ip_in_range_cidr(${ref}, "${escDouble(val)}")`
    if (ops.includes('exists')) {
      const want = ['true', '1', 'yes'].includes(val.toLowerCase())
      return want ? `${ref} != ""` : `${ref} = ""`
    }
    if (ops.includes('lt')) return `${ref} < ${val}`
    if (ops.includes('gt')) return `${ref} > ${val}`
    if (ops.includes('lte')) return `${ref} <= ${val}`
    if (ops.includes('gte')) return `${ref} >= ${val}`
    if (isNum) return `${ref} = ${val}`
    return `${ref} = "${escDouble(val)}"${cased ? '' : ' nocase'}`
  }

  const exprs = values.map(single)
  return exprs.length === 1 ? exprs[0]! : `(${exprs.join(joiner)})`
}

function compileSelection(dialect: SigmaDialect, sel: SigmaSelection | string[] | string, notes: Set<string>): string {
  const andJoin = dialect === 'spl' || dialect === 'esql' ? ' AND ' : ' and '
  const orJoin = dialect === 'spl' || dialect === 'esql' ? ' OR ' : ' or '
  if (typeof sel === 'string' || Array.isArray(sel)) {
    const kws = Array.isArray(sel) ? sel : [sel]
    notes.add('keyword-only selection mapped to broad message/log substring search — scope to specific fields when possible')
    const exprs = kws.map((kw) => {
      if (dialect === 'spl') return `"${escDouble(kw)}"`
      if (dialect === 'kql') return `* contains "${escDouble(kw)}"`
      if (dialect === 'esql') return `message LIKE "*${escDouble(kw)}*"`
      return `$e.raw_log = /${escRegex(kw)}/ nocase`
    })
    return exprs.length === 1 ? exprs[0]! : `(${exprs.join(orJoin)})`
  }
  const clauses = Object.entries(sel).map(([k, v]) => compileFieldExpr(dialect, k, Array.isArray(v) ? v : [v], notes))
  return clauses.length === 1 ? clauses[0]! : `(${clauses.join(andJoin)})`
}

function expandConditionExpr(condition: string, selectionExprs: Record<string, string>, dialect: SigmaDialect, notes: Set<string>): string {
  const names = Object.keys(selectionExprs)
  const andTok = dialect === 'spl' || dialect === 'esql' ? 'AND' : 'and'
  const orTok = dialect === 'spl' || dialect === 'esql' ? 'OR' : 'or'
  const notTok = dialect === 'spl' || dialect === 'esql' ? 'NOT' : 'not'

  // Replace "1 of X*" / "all of X*" quantifiers
  const withQuant = condition.replace(/\b(all|\d+)\s+of\s+([A-Za-z0-9_*]+)\b/gi, (_m, quant: string, target: string) => {
    const tLow = target.toLowerCase()
    const pool = tLow === 'them' || tLow === '*'
      ? names
      : tLow.endsWith('*')
        ? names.filter((n) => n.toLowerCase().startsWith(tLow.slice(0, -1)))
        : names.filter((n) => n.toLowerCase() === tLow)
    if (!pool.length) {
      notes.add(`quantifier "${quant} of ${target}" matched no selections`)
      return 'false'
    }
    const qLow = quant.toLowerCase()
    if (qLow === 'all') {
      return `(${pool.map((n) => selectionExprs[n]!).join(` ${andTok} `)})`
    }
    if (qLow === '1') {
      return `(${pool.map((n) => selectionExprs[n]!).join(` ${orTok} `)})`
    }
    notes.add(`threshold quantifier "${quant} of ${target}" approximated as OR — add explicit match count logic in ${dialect.toUpperCase()}`)
    return `(${pool.map((n) => selectionExprs[n]!).join(` ${orTok} `)})`
  })

  // Replace remaining selection identifiers and boolean keywords
  return withQuant.replace(/\b[A-Za-z_][A-Za-z0-9_]*\b/g, (tok) => {
    const low = tok.toLowerCase()
    if (low === 'and') return andTok
    if (low === 'or') return orTok
    if (low === 'not') return notTok
    if (tok in selectionExprs) return selectionExprs[tok]!
    const ci = names.find((n) => n.toLowerCase() === low)
    return ci ? selectionExprs[ci]! : tok
  })
}

/** Transpile a Sigma YAML string or compiled SigmaRule to SPL, KQL, ES|QL, or YARA-L 2.0. */
export function transpileSigma(yamlOrRule: string | SigmaRule, dialect: SigmaDialect): SigmaTranspileResult {
  let rule: SigmaRule
  if (typeof yamlOrRule === 'string') {
    const parsed = parseSigmaYaml(yamlOrRule)
    if (!parsed.ok || !parsed.rule) return { ok: false, errors: parsed.errors }
    rule = parsed.rule
  } else {
    rule = yamlOrRule
  }

  const notes = new Set<string>()
  const compiledSelections: Record<string, string> = {}
  for (const [name, sel] of Object.entries(rule.detection.selections)) {
    compiledSelections[name] = compileSelection(dialect, sel, notes)
  }

  const expr = expandConditionExpr(rule.detection.condition, compiledSelections, dialect, notes)
  const tf = rule.detection.timeframe

  if (dialect === 'spl') {
    const lines = [`${splHeaderFor(rule.logsource)} ${expr}`]
    if (tf) {
      notes.add(`timeframe (${tf}) rendered as SPL bin/span suggestion — add stats/eventstats grouping for your correlation key`)
      lines.push(`| bin _time span=${tf}`)
    }
    if (rule.fields?.length) lines.push(`| table ${rule.fields.join(', ')}`)
    return { ok: true, dialect, title: rule.title, query: lines.join('\n'), notes: [...notes] }
  }

  if (dialect === 'kql') {
    const table = kqlTableFor(rule.logsource)
    const lines = [table]
    if (tf) {
      notes.add(`timeframe (${tf}) surfaced as bin(TimeGenerated, ${tf}) note — add summarize by entity for windowed correlation`)
      lines.push(`| where TimeGenerated > ago(${tf})`)
    }
    lines.push(`| where ${expr}`)
    if (rule.fields?.length) lines.push(`| project ${rule.fields.join(', ')}`)
    return { ok: true, dialect, title: rule.title, query: lines.join('\n'), notes: [...notes] }
  }

  if (dialect === 'esql') {
    const lines = [`FROM ${esqlIndexFor(rule.logsource)}`, `| WHERE ${expr}`]
    if (tf) {
      notes.add(`ES|QL does not natively enforce Sigma timeframe (${tf}) inside a single rule — configure the Kibana detection rule lookback interval`)
    }
    if (rule.fields?.length) lines.push(`| KEEP ${rule.fields.join(', ')}`)
    return { ok: true, dialect, title: rule.title, query: lines.join('\n'), notes: [...notes] }
  }

  // Chronicle YARA-L 2.0
  const meta: string[] = [
    `    description = "${escDouble(rule.description ?? rule.title)}"`,
    `    severity = "${escDouble((rule.level ?? 'medium').toUpperCase())}"`,
  ]
  if (rule.author) meta.push(`    author = "${escDouble(rule.author)}"`)
  if (rule.tags?.length) meta.push(`    tags = "${escDouble(rule.tags.join(', '))}"`)

  const yaraLines = [
    `rule ${yaraRuleName(rule.title)} {`,
    '  meta:',
    ...meta,
    '',
    '  events:',
    `    ${expr}`,
  ]
  if (tf) {
    yaraLines.push('', '  match:', `    $e.principal.hostname over ${tf}`)
  }
  yaraLines.push('', '  condition:', '    $e', '}')
  return { ok: true, dialect, title: rule.title, query: yaraLines.join('\n'), notes: [...notes] }
}
