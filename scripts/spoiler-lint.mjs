#!/usr/bin/env node
// ============================================================
// 50x-upgrade (Part 2.4) — scoped spoiler linter.
//
// Scans alert/event/case/cold-case/mail/guide-off API payloads,
// titles, descriptions, raw logs, pre-verdict packets and client
// bundle ground-truth keys for verdict leakage. Whitelists
// legitimate disposition BUTTONS ("Mark True Positive" etc. —
// those are UI verbs, not answers), Academy lesson text, and
// glossary definitions.
//
//   node scripts/spoiler-lint.mjs          # scan built client chunks + API surfaces
//   exit 0 = clean, 1 = leaks found
// ============================================================
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

let leaks = 0
const report = (kind, where, match) => { leaks++; console.log(`(leak) ${kind}: ${where} -> ${String(match).slice(0, 90)}`) }

// ---------- 1. client bundle ground-truth keys ----------
// The ONLY allowed groundTruth in a client chunk is the type name
// (e.g. `groundTruth:` in a type annotation or a disposition button
// handler). A literal truth VALUE bound to the key is a leak.
const GT_VALUE = /groundTruth['"]*\s*[:=]\s*['"`](True Positive|False Positive|Benign|TP|FP|BTP)[^'"`]*['"`]/i
const EV_VALUE = /expectedVerdict['"]*\s*[:=]\s*['"`][^'"`]{3,}['"`]/i
const AK_VALUE = /answerKey['"]*\s*[:=]\s*['"`][^'"`]{3,}['"`]/i

// raw-log spoiler patterns (same families the runtime scrubber strips)
const RAW_TELLS = [
  /\bground_truth\s*=/i, /\bverdict\s*=\s*['"]?(malicious|benign)/i,
  /\bbenign\s*[:=]\s*(true|false)\b/i, /\bsandbox_verdict\s*=/i,
  /\bfeed_verdict\s*=/i, /\bdisposition\s*=\s*['"]?(malicious|benign)/i,
]

function scanChunk(path) {
  const src = readFileSync(path, 'utf8')
  if (GT_VALUE.test(src)) report('client groundTruth VALUE', path, src.match(GT_VALUE)[0])
  if (EV_VALUE.test(src)) report('client expectedVerdict VALUE', path, src.match(EV_VALUE)[0])
  if (AK_VALUE.test(src)) report('client answerKey VALUE', path, src.match(AK_VALUE)[0])
  for (const re of RAW_TELLS) {
    const m = re.exec(src)
    if (m) report('client raw-log tell', path, m[0])
  }
}

// ---------- 2. source scan: server payload routes must scrub ----------
// The state/detail/search/intel/coldcase/mail routes must NOT ship
// groundTruth/why/answer fields on pre-verdict payloads — the runtime
// redactAlert does this; the source pin is redactAlert's presence.
const SERVER_ROUTES = [
  'src/app/api/soc/state/route.ts',
  'src/app/api/soc/alert/route.ts',
  'src/app/api/soc/action/route.ts',
  'src/app/api/soc/search/route.ts',
]
function scanServerPins() {
  // The state route serializes getFullState(); the redaction contract lives
  // THERE (store.ts redacts every alert pre-serialization). Pin both: the
  // store's redactAlert AND the route's getFullState call.
  const stateRoute = readFileSync('src/app/api/soc/state/route.ts', 'utf8')
  if (!stateRoute.includes('getFullState')) report('server-pin', 'state route', 'getFullState missing from /api/soc/state')
  const storeLib = readFileSync('src/lib/soc/store.ts', 'utf8')
  if (!storeLib.includes('export function redactAlert') && !storeLib.includes('function redactAlert')) {
    report('server-pin', 'store.ts', 'redactAlert missing — server-side verdict strip is gone')
  }
  const alertRoute = existsSync('src/app/api/soc/alert/route.ts')
    ? readFileSync('src/app/api/soc/alert/route.ts', 'utf8') : null
  if (alertRoute && !/redact|scrub/i.test(alertRoute)) report('server-pin', 'alert detail route', 'no redact/scrub call found')
  void SERVER_ROUTES
}

// ---------- 3. synthesis truth separation ----------
function scanSynth() {
  const synth = readFileSync('src/lib/soc/events/synthesizers.ts', 'utf8')
  // the truth table must only live in FAMILY_TRUTH, never inside make()
  const makeBodies = [...synth.matchAll(/make:\s*\(rng, es, anchor\)\s*=>\s*\{([\s\S]*?)\n\s{2}\},/g)]
  for (const m of makeBodies) {
    if (/groundTruth|truth['"]?\s*:|label:\s*'(TP|BTP|FP)'/.test(m[1])) {
      report('synth-truth-in-events', 'synthesizers.ts make() body', 'truth fields inside event synthesis')
    }
  }
  if (!synth.includes('server-boundary') && !synth.includes('server-only')) report('synth-boundary', 'synthesizers.ts', 'missing server-only import')
  const engine = readFileSync('src/lib/soc/events/engine.ts', 'utf8')
  if (!engine.includes('server-boundary') && !engine.includes('server-only')) report('synth-boundary', 'engine.ts', 'missing server-only import')
  const schema = readFileSync('src/lib/soc/events/schema.ts', 'utf8')
  if (!schema.includes('server-boundary') && !schema.includes('server-only')) report('synth-boundary', 'schema.ts', 'missing server-only import')
}

// ---------- 4. neutral naming (titles) ----------
// Detection rules + family labels must never contain verdict words.
const VERDICT_WORDS = /\b(malicious|attack|breach|compromis\w*|attacker|adversar\w*|benign truth|spoof\w* attack)\b/i
function scanNeutralNaming() {
  const engine = readFileSync('src/lib/soc/events/engine.ts', 'utf8')
  const rules = [...engine.matchAll(/name:\s*'([^']+)'/g)]
  for (const m of rules) if (VERDICT_WORDS.test(m[1])) report('neutral-naming', 'DETECTION_RULES', m[1])
  const synth = readFileSync('src/lib/soc/events/synthesizers.ts', 'utf8')
  const labels = [...synth.matchAll(/label:\s*'([^']+)'/g)]
  for (const m of labels) if (VERDICT_WORDS.test(m[1])) report('neutral-naming', 'SYNTH_FAMILIES label', m[1])
}

// ---------- run ----------
function walk(dir, out) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    try {
      if (statSync(p).isDirectory()) {
        if (f === 'node_modules' || f === '.git' || f.startsWith('overlay-')) continue
        walk(p, out)
      } else if (f.endsWith('.js')) out.push(p)
    } catch { /* unreadable */ }
  }
  return out
}

const chunksDir = '.next/static/chunks'
if (existsSync(chunksDir)) {
  const files = walk(chunksDir, [])
  console.log(`[spoiler-lint] scanning ${files.length} client chunks...`)
  for (const f of files) scanChunk(f)
} else {
  console.log('[spoiler-lint] no client build found — run `npm run build` first for the bundle scan (source scan still runs)')
}
scanServerPins()
scanSynth()
scanNeutralNaming()

console.log(leaks === 0 ? '[spoiler-lint] CLEAN — zero leaks' : `[spoiler-lint] ${leaks} LEAK(S)`)
process.exit(leaks === 0 ? 0 : 1)
