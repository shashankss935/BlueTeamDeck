// ============================================================
// v104 PATTERN SYSTEM — the shared template engine for the
// tiered alert catalogue (L1 / L2 / L3).
//
// One PatternSpec compiles into the same AlertTemplate type the
// legacy hand-authored catalogue uses, so the engine, evidence
// builder, variants and grading keep working unchanged. What the
// spec adds over hand-authoring:
//
//   • titles/descriptions/logs vary per draw from arrays — one
//     pattern yields many distinct-looking alerts (real queues
//     never show the same sentence twice).
//   • COMPANY_ARCHETYPES flavor entity pools: a startup alert
//     names the founder's laptop and a 12-person Slack-clone; a
//     FAANG-scale alert names a build fleet, an MNC names ticket
//     queues and mainframes, a bank names core-banking hosts and
//     SWIFT terminals. Same detection, different world.
//   • ground-truth mix: TP / FP / benign-true-positive ratios per
//     pattern family mirror what each company class actually
//     receives (startups get scanner noise and shadow-IT; banks
//     get AML, insider and fraud adjacency; MNCs get volume).
//   • registration is automatic: PATTERN_FIT (levels) and KEY_META
//     come from the spec, so every new pattern is level-tagged
//     and evidence-complete the moment it is listed.
//
// Naming: patterns are keys of the form `p1-…`, `p2-…`, `p3-…`
// (tier of first registration; a pattern can fit several levels).
// ============================================================

import type { AlertTemplate, AlertContent } from './templates'
import { difficultyFor } from './template-difficulty'
import type { ChainContext, Severity, Rng } from './ids'
import { rr, pick, hex, logTs, rand } from './ids'
import { mergeKeyMeta, type KeyMeta } from './evidence'
import { setFrequency } from './variants'
import { registerPatternFit, type FitLevel } from './level-fit'

/** entity pools per company archetype — the "who" of the alert */
export interface CompanyArchetype {
  key: string
  label: string
  /** sample internal hosts (workstations/servers) */
  hosts: string[]
  /** sample usernames */
  users: string[]
  /** sample DMZ/app hostnames */
  apps: string[]
  /** flavor sentence used in descriptions ("a 40-person fintech startup") */
  flavor: string
}

export const COMPANY_ARCHETYPES: CompanyArchetype[] = [
  {
    key: 'startup',
    label: 'startup (seed→Series B)',
    hosts: ['macbook-arjun', 'thinkpad-mei', 'macbook-sofia', 'devbox-01', 'devbox-02', 'staging-vm-1'],
    users: ['arjun', 'mei', 'sofia', 'raj', 'lena', 'sam'],
    apps: ['app.staging.zaplab.io', 'api.zaplab.io', 'admin.zaplab.io', 'grafana-zaplab.dev'],
    flavor: 'a 25-person Series-A SaaS startup',
  },
  {
    key: 'scaleup',
    label: 'scale-up / unicorn',
    hosts: ['ws-eng-1104', 'ws-eng-2210', 'ws-sales-077', 'ci-runner-14', 'ci-runner-15', 'k8s-node-pool-a3'],
    users: ['a.kapoor', 'j.tanaka', 'priya.n', 'mike.o', 'chen.w', 'svc-ci'],
    apps: ['checkout.scaleup.io', 'app.scaleup.io', 'status.scaleup.io', 'api-v2.scaleup.io'],
    flavor: 'a 900-person fintech scale-up',
  },
  {
    key: 'fang',
    label: 'global web / hyperscale',
    hosts: ['eng-fleet-a71b', 'eng-fleet-c03d', 'corp-ws-9f2e', 'build-fleet-11', 'build-fleet-12', 'laptop-fleet-eu-2'],
    users: ['eng-build', 'svc-deploy', 'amz-ops-7741', 'meta-eng-2201', 'svc-scrape', 'fb-auto-qa'],
    apps: ['internal-graph.facebook.example', 'prod-aws-console.example', 'code.amazon.example', 'ops.meta.example'],
    flavor: 'a global hyperscale web company',
  },
  {
    key: 'mnc',
    label: 'MNC / global IT services',
    hosts: ['IN-BLR-WS-4412', 'IN-BLR-WS-7781', 'US-NJ-SRV-019', 'EU-FRA-WS-2201', 'svc-desk-01', 'tcs-adm-01'],
    users: ['r.sharma.blr', 'k.johnson.nj', 'a.mueller.fra', 'svc-snow', 'svc-sccm', 'vendor-tcs-3'],
    apps: ['hrms.mnc-global.example', 'servicenow.mnc.example', 'sharepoint.mnc.example', 'vpn.mnc.example'],
    flavor: 'a 120,000-employee global MNC (IT-services footprint)',
  },
  {
    key: 'bank',
    label: 'banking / financial services',
    hosts: ['CB-CORE-01', 'CB-CORE-02', 'SWIFT-GW-1', 'ATM-CTRL-05', 'branch-ws-2231', 'risk-ws-014'],
    users: ['svc.corebank', 'teller.branch2231', 'swift.ops', 'auditor.ext4', 'aml.analyst7', 'svc.swift'],
    apps: ['netbanking.bank.example', 'swift.bank.example', 'loanportal.bank.example', 'admin.corebank.example'],
    flavor: 'a tier-1 bank with core-banking + SWIFT operations',
  },
]

export function archetype(key: string): CompanyArchetype {
  return COMPANY_ARCHETYPES.find((a) => a.key === key) ?? COMPANY_ARCHETYPES[0]!
}

// ---- deterministic-but-varied helpers (module rand stream, seeded) ----
const A = () => COMPANY_ARCHETYPES[Math.floor(rand() * COMPANY_ARCHETYPES.length)]!
const aHost = (a: CompanyArchetype) => a.hosts[Math.floor(rand() * a.hosts.length)]!
const aUser = (a: CompanyArchetype) => a.users[Math.floor(rand() * a.users.length)]!
const aApp = (a: CompanyArchetype) => a.apps[Math.floor(rand() * a.apps.length)]!
const eport = () => rr(40000, 65000)

/** a spec-level random pick that honors chain context for entity continuity */
function ctxHost(ctx: ChainContext | undefined, a: CompanyArchetype): string {
  return ctx?.host ?? aHost(a)
}
function ctxUser(ctx: ChainContext | undefined, a: CompanyArchetype): string {
  return ctx?.user ?? aUser(a)
}

// ============================================================
// PatternSpec — one real-world detection pattern
// ============================================================
export interface PatternSpec {
  /** unique key: p1-/p2-/p3- prefix by tier */
  key: string
  /** human pattern name (the "type" column) */
  type: string
  /** detection-source name (must exist in SOURCE_PRODUCT or falls back) */
  source: string
  severity: Severity
  /** base weight (frequency class can reduce it) */
  weight: number
  /** analyst levels this pattern is suited for */
  levels: FitLevel[]
  /** KEY_META registration (category/rule/zone/role/confidence/device) */
  meta: KeyMeta
  /** frequency class for the weighted draw */
  frequency?: 'common' | 'uncommon' | 'rare'
  /** ground truth: fixed value or weighted picks */
  truth: 'True Positive' | 'False Positive' | 'Benign True Positive'
  /** >=3 title variants — the queue must never repeat verbatim */
  titles: string[]
  /** description template; {entity} etc. substituted from the draw */
  description: string
  /** raw-log template (same substitutions) */
  rawLog: string
  mitreId: string
  mitreName: string
  mitreTactic: string
  triageGuide: string
  why: string
  actions: string[]
  /** intel enrichment flavor */
  intel?: 'malicious' | 'phishing' | 'scanner' | 'tor' | 'clean'
  /** extra context for the evidence builder — fired only on matching draws */
  ports?: { src: number; dst: number | null }
  protocol?: string
}

/** per-draw values injected into description/log templates */
export interface PatternDraw {
  company: CompanyArchetype
  host: string
  user: string
  app: string
  extIP: string
  intIP: string
  count: number
  count2: number
  count3: number
  mins: number
  sha: string
  domain: string
}

// substitution tokens: {host} {user} {app} {ext} {int} {n1} {n2} {n3} {mins} {sha} {domain} {company}
function subst(s: string, d: PatternDraw): string {
  // v155 P0-3 (final-audit): the pattern corpus uses tokens this replacer
  // never knew — {sha8} (×427), {sha12}, {ns}, and arithmetic like
  // {mins * 4} / {n3 * 40} — so they leaked LITERALLY into live alert
  // text ("dormant {mins * 4} days", "ts={sha8}"). Two rules close the
  // whole class:
  //   1. value truncation: {sha8}/{sha12} are the draw's sha256 at width
  //      (hex is 64 chars — d.sha.slice(0, n) always fills the width).
  //   2. expression tokens: {<token> * <k>} multiplies the token's value
  //      and formats it as an integer — one draw stays one fact.
  const val = (name: string): number | string => {
    switch (name) {
      case 'host': return d.host
      case 'user': return d.user
      case 'app': return d.app
      case 'ext': return d.extIP
      case 'int': return d.intIP
      case 'n1': return d.count
      case 'n2': return d.count2
      case 'n3': return d.count3
      case 'mins': return d.mins
      case 'sha': return d.sha
      case 'sha8': return d.sha.slice(0, 8)
      case 'sha12': return d.sha.slice(0, 12)
      case 'ns': return 'corp.internal' // the K8s CoreDNS rewrite story's namespace
      case 'domain': return d.domain
      case 'company': return d.company.flavor
      default: return name // unknown token: keep it visible for the nightly audit greps
    }
  }
  // expression tokens first, then plain tokens. v155: the corpus also uses
  // subtraction, division and chained terms ({n2 - n1}, {mins / 8},
  // {n1 - n2 - n3}, {mins * 0 + 3}) — a safe arithmetic shunting pass
  // (NO eval: only number tokens, + - * / and integer literals).
  const ARITH = /[a-z0-9]+(?:\s*[+\-\/]\s*[a-z0-9]+)*/
  const expr = (e: string): string => {
    const toks = e.split(/([+\-\/])/).map(t => t.trim()).filter(Boolean)
    // tokenise numbers and identifiers, then fold left-to-right at equal
    // precedence (the corpus never mixes precedence — flat chains only)
    let acc: number | null = null
    let op: '+' | '-' | '/' | null = null
    for (const t of toks) {
      if (t === '+' || t === '-' || t === '/') { op = t; continue }
      const v = /^\d+$/.test(t) ? Number(t) : val(t)
      if (typeof v !== 'number') return `{${e}}` // non-numeric token: restore braces
      if (acc === null) acc = v
      else if (op === '+') acc = acc + v
      else if (op === '-') acc = acc - v
      else if (op === '/') acc = v === 0 ? acc : acc / v
    }
    return acc === null ? e : String(Math.round(acc))
  }
  let out = s.replace(new RegExp(`\\{\\s*(${ARITH.source}(?:\\s*\\*\\s*[a-z0-9]+)*)\\s*\\}`, 'g'), (_m, inner: string) => {
    // handle '*' separately: the multiplier form must be inside the same token
    const m = /^([a-z0-9]+)\s*\*\s*(\d+)$/.exec(inner)
    if (m) {
      const v = val(m[1])
      return typeof v === 'number' ? String(Math.round(v * Number(m[2]))) : String(v)
    }
    // v155 fix: a plain token with NO operator inside ({sha8}, {ns}) must
    // keep its braces and fall through to the plain-token pass below —
    // stripping them here printed the bare token name as a "failed expression".
    if (!/[+\-/]/.test(inner)) return `{${inner}}`
    return expr(inner)
  })
  out = out.replace(/\{(host|user|app|ext|int|n1|n2|n3|mins|sha|sha8|sha12|ns|domain|company)\}/g, (_m, name) => String(val(String(name))))
  return out
}

/** external/internal IPs drawn from the ids pools (chain-aware) */
function drawIps(ctx?: ChainContext): { extIP: string; intIP: string } {
  // ids.ts pick() uses the module seeded stream — replays stay identical
  const extIP = ctx?.extIP ?? pick(EXTERNAL_IPS_SAFE)
  const intIP = ctx?.intIP ?? pick(INTERNAL_IPS_SAFE)
  return { extIP, intIP }
}

// local handles (imported lazily to avoid cycles in tree-shaken builds)
import { EXTERNAL_IPS as EXTERNAL_IPS_SAFE, INTERNAL_IPS as INTERNAL_IPS_SAFE, MALICIOUS_DOMAINS as DOMS_SAFE, BENIGN_DOMAINS, enrichmentFor } from './ids'

/** Clean legacy pattern rawLog quirks at compile time: real ISO ts, real
 *  non-hash artifact names, zero disposition= spoilers, ASCII arrows. */
function normalizePatternRawLog(raw: string, d: PatternDraw, spec: PatternSpec, tsIso: string, tsPrevIso: string): string {
  const procName = pick(['rundll32.exe', 'powershell.exe', 'updater.exe', 'svchost.exe', 'curl', 'python3'])
  const docName = pick(['Q4_Forecast.docm', 'Invoice_8821.xlsm', 'Vendor_Terms.docm', 'HR_Policy.lnk'])
  const runkeyVal = pick(['OneDriveSyncSvc', 'TeamsUpdateHelper', 'AudioDriverHost', 'EdgeUpdaterTask'])
  const cleaned = raw
    .replace(/\bts=\{sha8\}/g, `ts="${tsIso}"`)
    .replace(/\bwriter=\{sha8\}/g, `writer="${procName}"`)
    .replace(/\breader=\{sha8\}/g, `reader="${procName}"`)
    .replace(/\bprocess=\{sha8\}/g, `process="${procName}"`)
    .replace(/\bbinary=\{sha8\}/g, `binary="${procName}"`)
    .replace(/\binjector=\{sha8\}/g, `injector="${procName}"`)
    .replace(/\bdoc=\{sha8\}/g, `doc="${docName}"`)
    .replace(/\bmacro_ran=\{sha8\}/g, `macro_ran="${docName}"`)
    .replace(/\bclsid="\{sha12\}"/g, `clsid="8F4A2C1D-9B3E-4E7A-A1D2-5C6B7E8F9A0B"`)
    .replace(/\bserial=\{sha12\}/g, `serial="SN-${d.sha.slice(0, 8).toUpperCase()}"`)
    .replace(/\bpayload=\{sha8\}/g, `payload="stage2_${d.sha.slice(0, 6)}.bin"`)
    .replace(/\bfetched=\{sha8\}/g, `fetched="https://${d.domain}/assets/${d.sha.slice(0, 6)}.bin"`)
    .replace(/\bartifact=\{sha8\}/g, `artifact="pkg_${d.sha.slice(0, 6)}.tar.gz"`)
    .replace(/\brunkey="\{sha8\}"/g, `runkey="${runkeyVal}"`)
    .replace(/\bredirected_to="\{sha8\}"/g, `redirected_to="HKCU\\\\Software\\\\Classes\\\\${runkeyVal}"`)
    .replace(/\bpoisoned_layer="\{sha8\}"/g, `poisoned_layer="sha256:${d.sha.slice(0, 16)}"`)
    .replace(/\s*\bdisposition=(?:"[^"]*"|'[^']*'|\S+)/gi, '')
    .replace(/\s*\bverdict=(?:"[^"]*"|'[^']*'|\S+)/gi, '')
    .replace(/→/g, '->')
    .replace(/−/g, '-')
    .replace(/  +/g, ' ')
    .trim()
  const rendered = subst(cleaned, d)
    // Ensure blocked= never renders negative arithmetic (e.g. n1 - n2 - n3)
    .replace(/\bblocked=-\d+/g, 'blocked=0')
  // Upgrade single-line telemetry to a correlated 2-line sensor record (preserve JSON rawLogs)
  if (rendered.includes('\n') || rendered.trimStart().startsWith('{')) return rendered
  const sensor = spec.source.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const contextLine = `ts="${tsPrevIso}" ${sensor} host="${d.host}" user="${d.user}" src_ip="${d.extIP}" dst_ip="${d.intIP}" rule="${spec.meta?.rule ?? spec.type}" phase="context" count=${d.count2}`
  return `${contextLine}\n${rendered}`
}

/** compile one PatternSpec into an AlertTemplate */
export function compilePattern(spec: PatternSpec): AlertTemplate {
  // register side-tables once per key (idempotent)
  registerPatternFit(spec.key, spec.levels)
  mergeKeyMeta({ [spec.key]: spec.meta })
  if (spec.frequency) setFrequency(spec.key, spec.frequency)

  const gen = (ctx?: ChainContext): AlertContent => {
    const company = A()
    const { extIP, intIP } = drawIps(ctx)
    const d: PatternDraw = {
      company,
      host: ctxHost(ctx, company),
      user: ctxUser(ctx, company),
      app: aApp(company),
      extIP, intIP,
      count: rr(8, 240),
      count2: rr(3, 60),
      count3: rr(2, 18),
      mins: rr(2, 45),
      sha: hex(64),
      domain: ctx?.domain ?? pick(spec.truth === 'True Positive' ? DOMS_SAFE : BENIGN_DOMAINS),
    }
    const tsIso = logTs(rr(1, 10))
    const tsPrevIso = logTs(rr(12, 90))
    const title = spec.titles[Math.floor(rand() * spec.titles.length)]
    // Avoid same-host lateral bugs (src={host} dst={host}) by swapping peer host in rawLog
    const peerHost = company.hosts.find((x) => x !== d.host) ?? 'srv-app-02'
    const rawPre = spec.rawLog.replace(/src=\{host\}\s+dst=\{host\}/g, `src=${d.host} dst=${peerHost}`)
      .replace(/\{host\}\s*→\s*\{host\}\s*→\s*\{host\}/g, `${d.host} -> jump-01 -> ${peerHost}`)
      .replace(/\{host\}\s*→\s*\{host\}/g, `${d.host} -> ${peerHost}`)
    return {
      type: spec.type,
      source: spec.source,
      severity: spec.severity,
      title: subst(title, d),
      description: subst(spec.description, d),
      srcIP: spec.ports?.src === 0 ? d.extIP : (isEgress(spec) ? d.intIP : d.extIP),
      dstIP: isEgress(spec) ? d.extIP : d.intIP,
      srcPort: eport(),
      dstPort: spec.ports?.dst ?? defaultPort(spec.source),
      protocol: spec.protocol ?? defaultProto(spec.source),
      hostname: d.host,
      username: d.user,
      rawLog: normalizePatternRawLog(rawPre, d, spec, tsIso, tsPrevIso),
      mitreId: spec.mitreId,
      mitreName: spec.mitreName,
      mitreTactic: spec.mitreTactic,
      groundTruth: spec.truth,
      triageGuide: subst(spec.triageGuide, d),
      why: subst(spec.why, d),
      actions: spec.actions.map((act) => subst(act, d)),
      enrichment: enrichmentFor(spec.intel ?? (spec.truth === 'True Positive' ? 'malicious' : 'clean')),
    }
  }
  return { key: spec.key, type: spec.type, source: spec.source, severity: spec.severity, weight: spec.weight, difficulty: difficultyFor(spec.key, 'tiered', { category: spec.meta?.category }), gen }
}

function isEgress(spec: PatternSpec): boolean {
  return ['Web Proxy', 'DNS Security', 'CloudTrail', 'SaaS Security', 'DLP', 'AI Gateway', 'Firewall'].includes(spec.source)
}
function defaultPort(source: string): number {
  switch (source) {
    case 'Email Gateway': return 25
    case 'DNS Security': return 53
    case 'Web Proxy': case 'SaaS Security': case 'CloudTrail': case 'IAM': case 'WAF': case 'API Gateway': case 'AI Gateway': case 'Core Banking': return 443
    case 'K8s Audit': return 6443
    case 'NDR': case 'Firewall': case 'IDS/IPS': return 443
    default: return 445
  }
}
function defaultProto(source: string): string {
  switch (source) {
    case 'Email Gateway': return 'SMTP'
    case 'DNS Security': return 'UDP'
    case 'Web Proxy': case 'SaaS Security': case 'CloudTrail': case 'IAM': case 'WAF': case 'API Gateway': case 'AI Gateway': case 'Core Banking': case 'K8s Audit': return 'HTTPS'
    default: return 'TCP'
  }
}

/** compile a whole tier library */
export function compilePatterns(specs: PatternSpec[]): AlertTemplate[] {
  return specs.map(compilePattern)
}

// re-export for the library files
export { rr, pick, hex, logTs }
export type { Rng }
