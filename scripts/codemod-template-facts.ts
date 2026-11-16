// ============================================================
// v68 Batch C codemod v2 — hoist shared facts in alert templates
// so title/description/rawLog/structured-fields agree.
//
// gen() SHAPES (all verified):
//  A) templates.ts arrow:  `    gen: (ctx) => ({` ... `    }),`
//     → becomes block:     `    gen: (ctx) => {` + decls + `      return {` ... `    })\n    },`
//  B) templates.ts block:  `    gen: (ctx) => {` [comments] `      return {` ... `    })\n    },`
//     → decls inserted before `return {`
//  C) batch mk():          `  mk('key', ..., (ctx) => ({` ... `  })),`
//     → becomes block:     `  mk('key', ..., (ctx) => {` + decls + `    return {` ... `  })\n  }),`
//  D) `gen: () => ({` (no ctx): NO entity hoisting possible (needs ctx);
//     numeric hoists only via conversion to `() => {` block (ctx-free decls ok).
//
// E1 entity hoist rules:
//  - All unsalted h(ctx) draws merge into ONE const — EXCEPT draws on
//    DIFFERENT structured anchor lines (srcIP: vs dstIP: vs hostname: vs
//    username:) which are DIFFERENT facts (lateral src≠dst) → one const
//    per anchor line. Draw sites NOT on any anchor line join the anchor
//    const (the story entity). A salted h(ctx,'second') site is skipped
//    (deliberate second entity).
//  - Anchors: ext→srcIP, int/intIp→dstIP, host/intHost/wkst/wsHost→hostname,
//    user/intUser→username, dom/domPick→ (no anchor: single const).
// ============================================================
import { readFileSync, writeFileSync } from 'node:fs'

interface Spec { name: string; anchors: string[]; varName: string; splitName: string }

const SPECS: Spec[] = [
  { name: 'extPick', anchors: ['srcIP:'], varName: 'extIp', splitName: 'otherExtIp' },
  { name: 'ext', anchors: ['srcIP:'], varName: 'extIp', splitName: 'otherExtIp' },
  { name: 'intIp', anchors: ['srcIP:', 'dstIP:'], varName: 'dstIp', splitName: 'srcIntIp' },
  { name: 'int', anchors: ['srcIP:', 'dstIP:'], varName: 'intIp', splitName: 'srcIntIp' },
  { name: 'intHost', anchors: ['hostname:'], varName: 'victimHost', splitName: 'otherHost' },
  { name: 'host', anchors: ['hostname:'], varName: 'victimHost', splitName: 'otherHost' },
  { name: 'wsHost', anchors: ['hostname:'], varName: 'victimHost', splitName: 'otherHost' },
  { name: 'wkst', anchors: ['hostname:'], varName: 'victimHost', splitName: 'otherHost' },
  { name: 'intUser', anchors: ['username:'], varName: 'victimUser', splitName: 'otherUser' },
  { name: 'user', anchors: ['username:'], varName: 'victimUser', splitName: 'otherUser' },
  { name: 'domPick', anchors: [], varName: 'attackerDomain', splitName: 'otherDomain' },
  { name: 'dom', anchors: [], varName: 'attackerDomain', splitName: 'otherDomain' },
]

const FILES = [
  'src/lib/soc/shared/templates.ts',
  'src/lib/soc/shared/catalogue-v601-b1.ts',
  'src/lib/soc/shared/catalogue-v601-b2.ts',
  'src/lib/soc/shared/catalogue-v601-b3.ts',
  'src/lib/soc/shared/catalogue-v601-b4.ts',
]

main()

function main() {
  for (const f of FILES) {
    const src = readFileSync(f, 'utf8')
    const { out, edits, nBlocks } = codemodFile(src)
    console.log(`\n########## ${f} — ${nBlocks} blocks, ${edits.length} edits`)
    for (const e of edits) console.log(`  ${e}`)
    if (edits.length) writeFileSync(f, out)
  }
}

function codemodFile(src: string): { out: string; edits: string[]; nBlocks: number } {
  const lines = src.split('\n')
  const edits: string[] = []
  const blocks: Array<{ s: number; e: number }> = []
  const keyRe = /^\s{2,4}key: '([a-z0-9-]+)'/
  const mkRe = /^\s*mk\('([a-z0-9-]+)'/
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i]!.match(keyRe) ?? lines[i]!.match(mkRe)
    if (!m) continue
    let e = -1
    for (let j = i + 1; j < Math.min(lines.length, i + 60); j++) {
      if (/^  \},$/.test(lines[j]!) || /^  \}\)\),$/.test(lines[j]!)) { e = j; break }
    }
    if (e > i) blocks.push({ s: i, e })
  }
  for (let bi = blocks.length - 1; bi >= 0; bi--) {
    const { s, e } = blocks[bi]!
    const block = lines.slice(s, e + 1)
    const key = block[0]!.match(/'([a-z0-9-]+)'/)?.[1] ?? '?'
    const res = transformBlock(block)
    if (res.edits.length) {
      lines.splice(s, e - s + 1, ...res.lines)
      edits.unshift(...res.edits.map((x) => `${key}: ${x}`))
    }
  }
  return { out: lines.join('\n'), edits, nBlocks: blocks.length }
}

interface GenShape {
  kind: 'arrowT' | 'blockT' | 'arrowB' | 'arrowNoCtx'
  sigIdx: number   // line of the signature
  returnIdx: number // line of `return {` (blockT) or -1
  objCloseIdx: number // line closing the object (`    }),` / `  })),` relative)
}

function findGen(block: string[]): GenShape | null {
  for (let i = 0; i < block.length; i++) {
    const l = block[i]!
    if (/^\s*gen: \(ctx\) => \(\{$/.test(l)) return { kind: 'arrowT', sigIdx: i, returnIdx: -1, objCloseIdx: findObjClose(block, i) }
    if (/^\s*gen: \(ctx\) => \{$/.test(l)) {
      // find `return {` after it
      let r = -1
      for (let j = i + 1; j < block.length; j++) if (/^\s*return \{$/.test(block[j]!)) { r = j; break }
      return { kind: 'blockT', sigIdx: i, returnIdx: r, objCloseIdx: findObjClose(block, i) }
    }
    if (/^\s*gen: \(\) => \(\{$/.test(l)) return { kind: 'arrowNoCtx', sigIdx: i, returnIdx: -1, objCloseIdx: findObjClose(block, i) }
    if (/\(ctx\) => \(\{$/.test(l) && /^\s*mk\(/.test(l)) return { kind: 'arrowB', sigIdx: i, returnIdx: -1, objCloseIdx: findObjClose(block, i) }
  }
  return null
}

/** the object literal closes at the LAST `}),`-shaped line before the block closer */
function findObjClose(block: string[], from: number): number {
  // work backwards from the end; the closer is the last line matching
  // `    }),` / `    })` / `  }))` / `  })),` that is not the gen signature
  // itself and is not a nested array closer like `    ]),`
  for (let j = block.length - 1; j > from; j--) {
    const l = block[j]!
    if (/^\s+\}\)+,?$/.test(l)) return j
  }
  return -1
}

function transformBlock(block: string[]): { lines: string[]; edits: string[] } {
  const edits: string[] = []
  const shape = findGen(block)
  if (!shape || shape.objCloseIdx < 0) return { lines: block, edits }
  const takesCtx = shape.kind !== 'arrowNoCtx'

  // We work on a mutable copy; decls are collected then inserted.
  const decls: string[] = []
  const usedNames = new Set<string>()
  const uniq = (base: string) => {
    let n = base, i = 2
    while (usedNames.has(n)) n = `${base}${i++}`
    usedNames.add(n)
    return n
  }
  const callOf = (name: string, ctxArg: string) => `${name}(${ctxArg})`
  const reOf = (name: string, ctxArg: string) => new RegExp(`\\b${name}\\(${ctxArg}\\)`, 'g')

  // ---------- E1 entity helpers ----------
  if (takesCtx) {
    for (const spec of SPECS) {
      const ctxArg = '\\s*ctx\\s*'
      const re = reOf(spec.name, ctxArg)
      // collect CALL SITES (line + column) — a single line can carry calls
      // for two different anchor fields (`srcIP: h(ctx), dstIP: h(ctx),`)
      const sites: Array<{ li: number; col: number }> = []
      for (let li = 0; li < block.length; li++) {
        re.lastIndex = 0
        let m: RegExpExecArray | null
        while ((m = re.exec(block[li]!))) sites.push({ li, col: m.index })
      }
      if (sites.length < 2) continue
      // per-CALL anchor: the nearest `field:` label before the call on the
      // same line (srcIP:/dstIP:/hostname:/username:). Calls with no
      // preceding structured-field label are STORY sites.
      const FIELD_RE = /\b(srcIP|dstIP|hostname|username):\s/g
      const anchorOfCall = (li: number, col: number): string | null => {
        let best: string | null = null
        let bestPos = -1
        FIELD_RE.lastIndex = 0
        let fm: RegExpExecArray | null
        while ((fm = FIELD_RE.exec(block[li]!))) {
          if (fm.index < col && fm.index > bestPos) {
            bestPos = fm.index
            best = `${fm[1]}:`
          }
        }
        return best && spec.anchors.includes(best) ? best : null
      }
      const anchorGroups = new Map<string, Array<{ li: number; col: number }>>()
      const storySites: Array<{ li: number; col: number }> = []
      for (const s of sites) {
        const a = anchorOfCall(s.li, s.col)
        if (a) {
          if (!anchorGroups.has(a)) anchorGroups.set(a, [])
          anchorGroups.get(a)!.push(s)
        } else storySites.push(s)
      }
      const nAnchorFields = anchorGroups.size
      // column-aware replacement: each CALL SITE (li+col) is replaced
      // individually so two calls on one line (`srcIP: h(ctx), dstIP: h(ctx),`)
      // can map to different consts
      const replaceSites = (ss: Array<{ li: number; col: number }>, name: string) => {
        const byLine = new Map<number, number[]>()
        for (const s of ss) {
          if (!byLine.has(s.li)) byLine.set(s.li, [])
          byLine.get(s.li)!.push(s.col)
        }
        for (const [li, cols] of byLine) {
          for (const col of cols.sort((a, b) => b - a)) {
            const line = block[li]!
            re.lastIndex = 0
            const m = re.exec(line.slice(col))
            if (m && m.index === 0) {
              block[li] = line.slice(0, col) + name + line.slice(col + m[0].length)
            }
          }
        }
      }
      if (nAnchorFields <= 1 && spec.anchors.length > 0) {
        // ONE fact (single anchor or story only): merge everything into
        // ONE const — the structured field, description and rawLog all
        // name the same entity.
        const name = uniq(spec.varName)
        decls.push(`const ${name} = ${callOf(spec.name, 'ctx')}`)
        replaceSites(sites, name)
        edits.push(`${spec.name}(ctx) ×${sites.length} → ${name}`)
      } else if (spec.anchors.length === 0) {
        // dom: no anchors; all draws are the same story fact
        const name = uniq(spec.varName)
        decls.push(`const ${name} = ${callOf(spec.name, 'ctx')}`)
        replaceSites(sites, name)
        edits.push(`${spec.name}(ctx) ×${sites.length} → ${name}`)
      } else {
        // TWO anchor fields (e.g. srcIP: and dstIP: both int() in lateral
        // movement) — genuinely different machines. One const per anchor
        // field; story sites join the srcIP const when present (lateral
        // rawLogs reference the source), else the first anchor's const.
        const anchorKeys = [...anchorGroups.keys()]
        const names = new Map<string, string>()
        for (const ak of anchorKeys) {
          const nm = uniq(ak.includes('srcIP') ? 'srcIntIp' : ak.includes('dstIP') ? 'dstIntIp' : spec.varName)
          names.set(ak, nm)
          decls.push(`const ${nm} = ${callOf(spec.name, 'ctx')}`)
          replaceSites(anchorGroups.get(ak)!, nm)
        }
        const joinKey = anchorKeys.find((k) => k.includes('srcIP:')) ?? anchorKeys[0]!
        const joinName = names.get(joinKey)!
        if (storySites.length) replaceSites(storySites, joinName)
        edits.push(`${spec.name}(ctx) ×${sites.length} → ${[...names.values()].join(' + ')} (by anchor field; story→${joinName})`)
      }
    }
  }

  // ---------- E2 duplicate pick([...]) literals ----------
  {
    const seen = new Map<string, number[]>()
    for (let li = 0; li < block.length; li++) {
      const re = /\bpick\(\[[^\]\n]*\]\)/g
      let m: RegExpExecArray | null
      while ((m = re.exec(block[li]!))) {
        const k = m[0]!
        if (!seen.has(k)) seen.set(k, [])
        seen.get(k)!.push(li)
      }
    }
    for (const [k, siteLs] of seen) {
      if (siteLs.length < 2) continue
      const name = uniq(nicePickName(k) ?? 'pickVal')
      decls.push(`const ${name} = ${k}`)
      // replace each occurrence. Three contexts:
      //  a) inside ${...} interpolation (call preceded by '${') → bare name
      //     (the interpolator already wraps it — ${name})
      //  b) inside a backtick string but NOT interpolated → wrap ${name}
      //  c) plain code (outside any template literal) → bare name
      for (const li of siteLs) {
        let from = 0
        while (true) {
          const idx = block[li]!.indexOf(k, from)
          if (idx < 0) break
          const before = block[li]!.slice(0, idx)
          const inTpl = ((before.match(/`/g) ?? []).length) % 2 === 1
          const interpolated = before.endsWith('${')
          const repl = inTpl && !interpolated ? `\${${name}}` : name
          block[li] = block[li]!.slice(0, idx) + repl + block[li]!.slice(idx + k.length)
          from = idx + repl.length
        }
      }
      edits.push(`pick literal ×${siteLs.length} → ${name}`)
    }
  }

  // ---------- R1 duplicate rr(a,b) across different fields ----------
  {
    const byRange = new Map<string, Array<{ li: number; field: string }>>()
    for (let li = 0; li < block.length; li++) {
      const re = /\brr\((\d+),\s*(\d+)\)/g
      let m: RegExpExecArray | null
      while ((m = re.exec(block[li]!))) {
        const k = `${m[1]},${m[2]}`
        if (!byRange.has(k)) byRange.set(k, [])
        byRange.get(k)!.push({ li, field: fieldOf(block[li]!) })
      }
    }
    for (const [k, sites] of byRange) {
      const fields = new Set(sites.map((x) => x.field))
      if (sites.length < 2 || fields.size < 2) continue
      const name = uniq(rrName(k))
      decls.push(`const ${name} = rr(${k})`)
      const parts = k.split(',').map((x) => x.trim())
      const re = new RegExp(`\\brr\\(${parts[0]},\\s*${parts[1]}\\)`, 'g')
      for (const li of new Set(sites.map((x) => x.li))) {
        block[li] = block[li]!.replace(re, name)
      }
      edits.push(`rr(${k}) ×${sites.length} (${[...fields].join('+')}) → ${name}`)
    }
  }

  if (!decls.length) return { lines: block, edits }

  // ---------- insert decls ----------
  // NOTE: apply the closer transformation FIRST — splicing decls below
  // shifts line indices and would invalidate objCloseIdx.
  // CLOSER SHAPE: the arrow form `=> ({ ... })` wraps the object in a PAREN,
  // so `    }),` is paren+brace+comma. After converting to `return { ... }`
  // the object closes with a bare `}` and the gen arrow closes with `},`.
  if (shape.kind === 'arrowT') {
    block[shape.sigIdx] = '    gen: (ctx) => {'
    block[shape.objCloseIdx] = block[shape.objCloseIdx]!.replace(/^(\s*)\}\),$/, '      }\n    },')
    const ins = [...decls.map((d) => `      ${d}`), '      return {']
    block.splice(shape.sigIdx + 1, 0, ...ins)
  } else if (shape.kind === 'arrowB') {
    block[shape.sigIdx] = block[shape.sigIdx]!.replace(/\(ctx\) => \(\{$/, '(ctx) => {')
    block[shape.objCloseIdx] = block[shape.objCloseIdx]!.replace(/^(\s*)\}\)\),$/, '    }\n  }),')
    const ins = [...decls.map((d) => `    ${d}`), '    return {']
    block.splice(shape.sigIdx + 1, 0, ...ins)
  } else if (shape.kind === 'blockT') {
    block.splice(shape.returnIdx, 0, ...decls.map((d) => `      ${d}`))
  } else {
    block[shape.sigIdx] = block[shape.sigIdx]!.replace(/^\s*gen: \(\) => \(\{$/, '    gen: () => {')
    block[shape.objCloseIdx] = block[shape.objCloseIdx]!.replace(/^(\s*)\}\),$/, '      }\n    },')
    const ins = [...decls.map((d) => `      ${d}`), '      return {']
    block.splice(shape.sigIdx + 1, 0, ...ins)
  }
  return { lines: block, edits }
}

function replaceAll(block: string[], siteLs: number[], re: RegExp, name: string) {
  for (const li of siteLs) {
    re.lastIndex = 0
    block[li] = block[li]!.replace(re, name)
  }
}

function fieldOf(line: string): string {
  const m = /^\s{4,8}([a-zA-Z]+):/.exec(line)
  return m?.[1] ?? 'expr'
}

function nicePickName(literal: string): string | null {
  const inner = literal.slice('pick(['.length, -']'.length + 1)
  const items = inner.split("', '").map((x) => x.replace(/^'|'$/g, ''))
  const a = items[0] ?? ''
  const table: Array<[RegExp, string]> = [
    [/^proc-/, 'procName'], [/^scan-/, 'scanTool'], [/^(prod-|app-)/, 'targetServer'],
    [/^(bastion|monitoring)/, 'adminHost'], [/^(npatel|rwong|kchen|jsmith|mrodriguez|awilson)/, 'newUser'],
    [/^\./, 'ransomExt'], [/^break-glass/, 'principal'], [/^vendor-/, 'appName'],
    [/^(feature\/|hotfix-)/, 'branchName'], [/^(etl|monitor|queue|backup|sql|sync|reporting)/, 'svcPrefix'],
    [/^(Austin|Manchester|Pune)/, 'newCity'], [/^(DocuSign|Adobe|Zoom)/, 'saasApp'],
    [/^(Frankfurt|Amsterdam|Dublin)/, 'prevGeo'], [/^(Chicago|Austin|Toronto)/, 'currGeo'],
    [/^SG$|^NL$|^US$/, 'replayCountry'], [/^JP$|^CH$|^AE$/, 'travelCountry'],
  ]
  for (const [re, name] of table) if (re.test(a)) return name
  if (items.every((x) => /^\d+$/.test(x))) return 'pickDays'
  return null
}

function rrName(range: string): string {
  const [a, b] = range.split(',').map(Number) as [number, number]
  if (a === 1000 && b === 9999) return 'ticketNo'
  if (a === 10000 && b === 99999) return 'ticketNo'
  const mid = (a + b) / 2
  if (mid >= 1000) return 'eventCount'
  if (mid >= 100) return 'hitCount'
  if (mid >= 20) return 'count'
  if (mid >= 5) return 'smallCount'
  return 'tinyCount'
}
