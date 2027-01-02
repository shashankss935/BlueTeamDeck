// ============================================================
// SOC Simulator — AI THREAT RADAR (World Watch)
// The internet-connected AI analyst: scans the LIVE web for
// real-world threat activity (fresh CVEs, ransomware campaigns,
// phishing waves, APT activity, data breaches), analyzes what it
// finds with an LLM, then WRITES INTO THE PLATFORM:
//   · injects new product-realistic alerts into the live queue
//   · appends intel updates to related open incidents
//   · keeps a world-event feed (scan reports) with sources
// Everything the AI adds is traceable to a real web source.
// Server-only: needs z-ai-web-dev-sdk + network.
// ============================================================

import { glmWebSearch, GlmWebSearchError, ZaiNotConfiguredError, describeZaiConfigGap } from '@/lib/soc/zai'
import { fetchFallbackHits, type FeedHit } from '@/lib/soc/world-watch-feeds'
import { ALERT_TEMPLATES, buildAlert } from '@/lib/soc/shared/templates'
import type { EngineAlert, Severity } from '@/lib/soc/shared/ids'
import { ingestAlert, pushWorldWatchReport, applyWorldWatchToIncidents } from './store'

// ---------------- wire types ----------------

export interface WorldWatchSource {
  title: string
  url: string
  host: string
  date: string
  snippet: string
}

export interface WorldWatchFinding {
  id: string
  /** alert-title style threat line, e.g. "CVE-2026-21899: Fortinet SSL-VPN RCE exploited in the wild" */
  threat: string
  /** CVE | Ransomware | Phishing | APT | Malware | Data Breach | Supply Chain | Vulnerability | Botnet */
  kind: string
  severity: Severity
  mitreId: string
  mitreName: string
  mitreTactic: string
  /** 2-3 sentence analyst brief grounded in the sources */
  summary: string
  /** IOCs / identifiers the AI extracted from the sources (CVE ids, domains, actor names…) */
  indicators: string[]
  /** which alert family this was mapped to */
  templateKey: string
  /** how a SOC would detect this — shown as the "watch for" line */
  detectionIdea: string
  sources: WorldWatchSource[]
  /** alert ids actually injected for this finding */
  alertIds: string[]
}

export interface WorldWatchReport {
  id: string
  startedAt: string
  finishedAt: string
  mode: 'quick' | 'deep'
  queries: string[]
  /** total raw web results collected */
  sourceCount: number
  findings: WorldWatchFinding[]
  alertsAdded: Array<{ id: string; title: string; severity: string; type: string }>
  incidentsTouched: Array<{ id: string; title: string; note: string }>
  status: 'complete' | 'partial' | 'failed'
  note?: string
  elapsedMs: number
}

// ---------------- search plan ----------------

/** Rotating query pool — a fresh SOC-relevant slice of the live threat landscape. */
const QUERY_POOL: string[] = [
  'CISA known exploited vulnerabilities catalog new addition',
  'critical CVE actively exploited in the wild',
  'new ransomware campaign victims',
  'phishing campaign this week indicator',
  'APT threat actor campaign latest',
  'zero-day vulnerability exploited',
  'malware loader campaign malspam',
  'data breach disclosed',
  'supply chain attack malware',
  'credential stealing malware infostealer',
  'botnet C2 takedown or new botnet',
  'exploit kit or initial access broker activity',
]

function pickQueries(mode: 'quick' | 'deep'): string[] {
  const n = mode === 'quick' ? 4 : 7
  const now = new Date()
  // rotate deterministically by hour-of-day + day-of-month so consecutive
  // scans within a session differ, and the next day drifts across the pool
  const off = (now.getUTCHours() + now.getUTCDate() * 2) % QUERY_POOL.length
  const out: string[] = []
  for (let i = 0; i < n; i++) out.push(QUERY_POOL[(off + i * 2) % QUERY_POOL.length])
  return Array.from(new Set(out))
}

// ---------------- template mapping ----------------

/** Alert families the radar is allowed to inject from — each maps to a real
 *  detection template, so injected alerts carry full evidence, entities and
 *  hunt queries exactly like engine alerts. */
const ALLOWED_TEMPLATE_KEYS = [
  'phishing-attachment', 'phishing-url-click', 'phish-campaign',
  'malware-dropper', 'c2-beacon', 'ransomware', 'dns-tunneling',
  'password-spray', 'ssh-bruteforce', 'kerberoasting', 'impossible-travel',
  'privesc-kernel-exploit', 'sqli', 'supply-chain', 'cloud-key', 'bec',
  'data-exfil', 'container-escape', 'oauth-abuse', 'vpn-takeover',
] as const

/** Fallback mapping by threat kind when the AI picks an unknown key. */
const KIND_FALLBACK: Record<string, string> = {
  vulnerability: 'privesc-kernel-exploit',
  cve: 'privesc-kernel-exploit',
  ransomware: 'ransomware',
  phishing: 'phishing-attachment',
  apt: 'c2-beacon',
  malware: 'malware-dropper',
  'data breach': 'data-exfil',
  'supply chain': 'supply-chain',
  botnet: 'c2-beacon',
}

function resolveTemplateKey(raw: string, kind: string): string {
  const key = (raw ?? '').trim().toLowerCase()
  if ((ALLOWED_TEMPLATE_KEYS as readonly string[]).includes(key)) return key
  const k = (kind ?? '').toLowerCase()
  for (const [needle, mapped] of Object.entries(KIND_FALLBACK)) {
    if (k.includes(needle)) return mapped
  }
  return 'c2-beacon'
}

const SEVERITIES: Severity[] = ['Critical', 'High', 'Medium', 'Low', 'Info']
function clampSeverity(v: string): Severity {
  const s = SEVERITIES.find((x) => x.toLowerCase() === (v ?? '').toLowerCase())
  return s ?? 'High'
}

// ---------------- pipeline state ----------------

interface WatchState { running: boolean; lastFinishedAt: number }
const g = globalThis as unknown as { __socWorldWatch?: WatchState }
function watchState(): WatchState {
  if (!g.__socWorldWatch) g.__socWorldWatch = { running: false, lastFinishedAt: 0 }
  return g.__socWorldWatch
}

let wwSeq = 0
function nextReportId(): string {
  wwSeq += 1
  const d = new Date()
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`
  // random suffix: dev module reloads reset the sequence, and two reports
  // sharing an id would collide in history keys and dedupe logic
  const rnd = Math.random().toString(16).slice(2, 5)
  return `WW-${ymd}-${String(wwSeq).padStart(3, '0')}-${rnd}`
}

// ---------------- helpers ----------------

function stripFences(s: string): string {
  const t = s.trim()
  if (t.startsWith('```')) {
    return t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim()
  }
  return t
}

/** Pull the first JSON array out of an LLM reply. */
function parseJsonArray(s: string): unknown[] | null {
  const clean = stripFences(s)
  try {
    const arr = JSON.parse(clean)
    return Array.isArray(arr) ? arr : null
  } catch { /* fall through */ }
  const start = clean.indexOf('[')
  const end = clean.lastIndexOf(']')
  if (start !== -1 && end > start) {
    try {
      const arr = JSON.parse(clean.slice(start, end + 1))
      return Array.isArray(arr) ? arr : null
    } catch { return null }
  }
  return null
}

const MITRE_RE = /^T\d{4}(?:\.\d{3})?$/
const MITRE_TACTICS = ['Reconnaissance', 'Resource Development', 'Initial Access', 'Execution', 'Persistence',
  'Privilege Escalation', 'Stealth', 'Defense Impairment', 'Credential Access', 'Discovery', 'Lateral Movement',
  'Collection', 'Command and Control', 'Exfiltration', 'Impact']


/** Keyword → kind/template mapping for the no-AI deterministic path. */
const DETERMINISTIC_RULES: Array<{ re: RegExp; kind: string; templateKey: string; severity: string }> = [
  { re: /ransomware|extortion/i, kind: 'Ransomware', templateKey: 'ransomware', severity: 'Critical' },
  { re: /phishing|malspam|credential.harvest/i, kind: 'Phishing', templateKey: 'phishing-attachment', severity: 'High' },
  { re: /supply.chain|npm|pypi|dependency/i, kind: 'Supply Chain', templateKey: 'supply-chain', severity: 'High' },
  { re: /data breach|leaked|exfiltrat/i, kind: 'Data Breach', templateKey: 'data-exfil', severity: 'High' },
  { re: /botnet|c2|command.and.control/i, kind: 'Botnet', templateKey: 'c2-beacon', severity: 'High' },
  { re: /apt|threat actor|espionage/i, kind: 'APT', templateKey: 'c2-beacon', severity: 'High' },
  { re: /malware|loader|infostealer|trojan|backdoor/i, kind: 'Malware', templateKey: 'malware-dropper', severity: 'High' },
  { re: /CVE-\d{4}-\d+|vulnerabilit|zero.day|exploited/i, kind: 'CVE', templateKey: 'privesc-kernel-exploit', severity: 'High' },
]

/**
 * Build findings without any AI: freshest distinct feed items, kind and
 * template from keywords, summary = the source snippet verbatim.
 * Exported for tests. Never invents identifiers beyond CVE ids that
 * literally appear in the source text.
 */
export function deterministicFindings(hits: FeedHit[], maxFindings: number): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = []
  const usedTitles = new Set<string>()
  for (let i = 0; i < hits.length && out.length < maxFindings; i++) {
    const h = hits[i]
    const norm = h.title.toLowerCase().slice(0, 60)
    if (usedTitles.has(norm)) continue
    usedTitles.add(norm)
    const text = `${h.title} ${h.snippet}`
    const rule = DETERMINISTIC_RULES.find((r) => r.re.test(text))
      ?? { kind: 'Threat', templateKey: 'c2-beacon', severity: 'Medium' }
    const cves = Array.from(new Set(text.match(/CVE-\d{4}-\d{4,}/gi) ?? [])).slice(0, 6)
    out.push({
      threat: h.title.slice(0, 140),
      kind: rule.kind,
      severity: rule.severity,
      mitreId: 'T1078',
      mitreName: 'Valid Accounts',
      mitreTactic: 'Initial Access',
      summary: h.snippet || h.title,
      indicators: cves,
      templateKey: rule.templateKey,
      detectionIdea: 'Correlate proxy, EDR and identity telemetry for the activity described in the source.',
      sourceIndexes: [i + 1],
    })
  }
  return out
}

// ---------------- the pipeline ----------------

/**
 * Run one World Watch cycle: live web search → AI analysis → alert injection
 * → incident intel updates. Returns the stored report (also persisted in the
 * platform store + shift snapshot). Never throws: failures degrade into a
 * 'partial'/'failed' report with an honest note.
 */
export async function runWorldWatch(mode: 'quick' | 'deep' = 'quick'): Promise<WorldWatchReport> {
  const st = watchState()
  const startedAt = new Date()
  const t0 = Date.now()
  const report: WorldWatchReport = {
    id: nextReportId(),
    startedAt: startedAt.toISOString(),
    finishedAt: '',
    mode,
    queries: [],
    sourceCount: 0,
    findings: [],
    alertsAdded: [],
    incidentsTouched: [],
    status: 'partial',
    elapsedMs: 0,
  }

  if (st.running) {
    report.status = 'failed'
    report.note = 'A scan is already running — wait for it to finish.'
    report.finishedAt = new Date().toISOString()
    report.elapsedMs = Date.now() - t0
    return report
  }
  // small anti-burst cooldown (a scan takes ~20-60s; block double-clicks only)
  if (Date.now() - st.lastFinishedAt < 8_000) {
    report.status = 'failed'
    report.note = 'Cooldown — the previous scan just completed. Try again in a few seconds.'
    report.finishedAt = new Date().toISOString()
    report.elapsedMs = Date.now() - t0
    return report
  }
  st.running = true

  try {
    // ---------- 1. live sources: ZAI web_search, else public feeds ----------
    // GLM search tries Coding Plan MCP, then REST search-prime. When
    // both fail (auth, balance 1113, network) or return nothing, fall
    // back to key-free public threat feeds instead of
    // failing the whole scan. Analysis below runs on the multi-provider
    // AI ladder either way.
    const queries = pickQueries(mode)
    report.queries = queries
    const perQuery = mode === 'quick' ? 5 : 6
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
    const hits: FeedHit[] = []
    const seenUrls = new Set<string>()
    const addHit = (h: FeedHit) => {
      if (!h.url || seenUrls.has(h.url)) return
      seenUrls.add(h.url)
      hits.push(h)
    }
    let searchNote = ''
    try {
      const searchOne = async (q: string) => {
        try {
          return { q, ok: true, value: await glmWebSearch(q, perQuery), error: '', fatal: false }
        } catch (e) {
          // Keep the exact provider diagnostic (HTTP status / business
          // code, never the key). Swallowing it here is what turned an
          // auth/balance failure into a misleading "returned no results".
          return { q, ok: false, value: null, error: e instanceof Error ? e.message : 'unknown error', fatal: e instanceof GlmWebSearchError && e.fatal }
        }
      }
      const first: Awaited<ReturnType<typeof searchOne>>[] = []
      for (const q of queries) {
        const r = await searchOne(q)
        first.push(r)
        // Auth/balance failures will fail every query identically —
        // stop burning calls and report the one real reason.
        if (!r.ok && r.fatal) break
        await sleep(350)
      }
      const retried = await Promise.allSettled(
        first.filter((r) => !r.ok && !r.fatal).map(async (r) => {
          await sleep(900)
          return searchOne(r.q)
        }),
      )
      const results = [
        ...first,
        ...retried.map((r) => (r.status === 'fulfilled' ? r.value : { q: '?', ok: false, value: null, error: '', fatal: false })),
      ]
      let okQueries = 0
      for (const r of results) {
        if (!r.ok || !Array.isArray(r.value)) continue
        okQueries += 1
        for (const item of r.value as Array<{ url?: string; name?: string; title?: string; snippet?: string; host?: string; host_name?: string; date?: string }>) {
          const url = item.url ?? ''
          let host = item.host ?? item.host_name ?? ''
          if (!host) { try { host = new URL(url).hostname.replace(/^www\./, '') } catch { host = 'web' } }
          addHit({
            title: (item.name ?? item.title ?? '').slice(0, 220),
            url,
            host,
            date: item.date ?? '',
            snippet: (item.snippet ?? '').slice(0, 400),
          })
        }
      }
      const firstError = results.find((r) => !r.ok && r.error)?.error ?? ''
      if (!hits.length && firstError) {
        searchNote = `GLM web search failed (${firstError}) — using public threat feeds (CISA KEV, BleepingComputer, The Hacker News) instead.`
      } else if (hits.length && okQueries < queries.length) {
        searchNote = `${queries.length - okQueries} of ${queries.length} search queries failed${firstError ? ` (${firstError})` : ''} — analysis continues on the remaining sources.`
      }
    } catch (e) {
      // Not configured (or SDK init failed): name the exact gap, then feeds.
      searchNote = e instanceof ZaiNotConfiguredError
        ? `GLM web search unavailable — ${describeZaiConfigGap().message} Using public threat feeds (CISA KEV, BleepingComputer, The Hacker News) instead.`
        : 'GLM web search failed — using public threat feeds (CISA KEV, BleepingComputer, The Hacker News) instead.'
    }
    if (!hits.length) {
      const feeds = await fetchFallbackHits()
      for (const h of feeds.hits) addHit(h)
      if (feeds.hits.length && !searchNote) {
        searchNote = 'GLM web search returned no results — using public threat feeds (CISA KEV, BleepingComputer, The Hacker News) instead.'
      }
      if (feeds.feedsFailed.length && feeds.hits.length) {
        searchNote = `${searchNote} Feed(s) unreachable: ${feeds.feedsFailed.join(', ')}.`.trim()
      }
    }
    report.sourceCount = hits.length
    if (!hits.length) {
      report.status = 'failed'
      report.note = `No live sources reachable (ZAI search and public feeds both returned nothing). ${describeZaiConfigGap().message} No alerts were injected — try again later.`
      report.finishedAt = new Date().toISOString()
      report.elapsedMs = Date.now() - t0
      st.lastFinishedAt = Date.now()
      pushWorldWatchReport(report)
      return report
    }
    if (searchNote) report.note = searchNote

    // ---------- 2. AI analysis of the freshest sources ----------
    const maxFindings = mode === 'quick' ? 2 : 3
    // give the model a compact digest: the freshest hits first
    const digest = hits.slice(0, mode === 'quick' ? 20 : 30).map((h, i) =>
      `[${i + 1}] ${h.title}\n    source: ${h.host}${h.date ? ` · dated ${h.date}` : ''}\n    url: ${h.url}\n    ${h.snippet}`,
    ).join('\n\n')

    const system = `You are the AI Threat Radar of a security operations center: a senior threat-intelligence analyst (15 years, GCTI) writing a daily intel brief for the SOC.

You receive REAL search results collected from the live internet seconds ago. Your job: identify the ${maxFindings} most important FRESH threats a SOC should act on today — newly exploited CVEs, active ransomware campaigns, phishing waves, APT activity, new malware loaders, data breaches.

Rules:
- ONLY use information present in the provided search results. Never invent CVE ids, actor names, dates or IOCs. If the snippet is thin, keep your summary general — do NOT fabricate specifics.
- Prefer CONCRETE, actionable threats (a named CVE exploited in the wild beats a generic report).
- EXCLUDE compliance, regulatory and policy pages (breach-notification law, reporting requirements, frameworks, best-practice guides) — they are not threat activity. Also EXCLUDE job ads, event announcements and product marketing. Pick ACTIVE THREAT ACTIVITY: exploited vulnerabilities, campaigns, malware, intrusions.
- No duplicates: two findings must not be the same story.
- severity: "Critical" only for actively-exploited RCE/auth-bypass or destructive ransomware; "High" for most real campaigns; "Medium" for lower-impact.
- mitreId must match ^T\\d{4}(\\.\\d{3})?$ and be the MOST relevant technique for how this threat gets in or executes; mitreTactic must be one of: ${MITRE_TACTICS.join(', ')}.
- templateKey must be EXACTLY one of: ${ALLOWED_TEMPLATE_KEYS.join(', ')} — pick the family whose alert the SOC should expect to see for this threat (phishing wave → phishing-attachment or phish-campaign; ransomware → ransomware; exploited CVE on servers → privesc-kernel-exploit; infostealer/loader → malware-dropper; APT/C2 → c2-beacon; credential attacks → password-spray or ssh-bruteforce; web app attack → sqli; cloud/token theft → oauth-abuse or cloud-key; VPN/edge abuse → vpn-takeover; BEC → bec; data theft → data-exfil).
- indicators: only identifiers that literally appear in the sources (CVE numbers, malware family names, threat actor names, domains). Max 6. Empty array if none.
- summary: 2-3 sentences, factual, present tense, for SOC analysts.
- detectionIdea: ONE sentence on what telemetry would reveal this in a corporate environment.
- Return STRICT JSON — an array of ${maxFindings} objects (fewer ONLY if fewer distinct real threats exist), each:
  {"threat":"<short alert-title style name, <=110 chars>","kind":"<CVE|Ransomware|Phishing|APT|Malware|Data Breach|Supply Chain|Botnet>","severity":"<Critical|High|Medium>","mitreId":"T....","mitreName":"<technique name>","mitreTactic":"<tactic>","summary":"...","indicators":["..."],"templateKey":"...","detectionIdea":"...","sourceIndexes":[1,3]}
  sourceIndexes: the [n] digests this finding is grounded in (1-3 entries).`

    let findingsRaw: unknown[] | null = null
    try {
      // Multi-provider ladder: NVIDIA Nemotron → ZAI/GLM → Kimi → MiniMax.
      // This is what lets analysis succeed when ZAI_BASE_URL is missing
      // but NVIDIA/Kimi/MiniMax keys are configured.
      const { aiChatDetailed } = await import('./ai')
      const r = await aiChatDetailed({
        system,
        user: `Live search digest (collected ${startedAt.toISOString()}):\n\n${digest}\n\nIdentify the top fresh threats. Return ONLY the JSON array.`,
        timeoutMs: 90_000,
      })
      findingsRaw = r.text ? parseJsonArray(r.text) : null
      if (findingsRaw?.length && r.provider) {
        report.note = `${report.note ?? ''} Analysis by ${r.provider}${r.model ? ` (${r.model})` : ''}.`.trim()
      }
    } catch {
      findingsRaw = null
    }
    if (!findingsRaw?.length) {
      // Every AI provider down/unconfigured: deterministic findings
      // straight from the freshest feed items — still real sources,
      // honestly labelled, instead of archiving with zero alerts.
      findingsRaw = deterministicFindings(hits, maxFindings)
      if (findingsRaw.length) {
        report.note = `${report.note ?? ''} AI analysis unavailable from every configured provider — findings built deterministically from the freshest feed items.`.trim()
      }
    }

    // ---------- 3. validate findings + attach real sources ----------
    const validSev = ['Critical', 'High', 'Medium']
    const rawFindings = Array.isArray(findingsRaw) ? findingsRaw.slice(0, maxFindings) : []
    for (const rf of rawFindings) {
      if (!rf || typeof rf !== 'object') continue
      const f = rf as Record<string, unknown>
      const threat = typeof f.threat === 'string' ? f.threat.trim().slice(0, 140) : ''
      if (!threat) continue
      const idxs = Array.isArray(f.sourceIndexes) ? f.sourceIndexes : []
      const sources: WorldWatchSource[] = []
      for (const ix of idxs) {
        const h = hits[(typeof ix === 'number' ? ix : parseInt(String(ix), 10)) - 1]
        if (h && !sources.some((s) => s.url === h.url)) {
          sources.push({ title: h.title, url: h.url, host: h.host, date: h.date, snippet: h.snippet })
        }
      }
      const mitreId = typeof f.mitreId === 'string' && MITRE_RE.test(f.mitreId.trim()) ? f.mitreId.trim() : ''
      const mitreTactic = typeof f.mitreTactic === 'string'
        ? (MITRE_TACTICS.find((t) => t.toLowerCase() === (f.mitreTactic as string).toLowerCase().trim()) ?? 'Initial Access')
        : 'Initial Access'
      const indicators = Array.isArray(f.indicators)
        ? f.indicators.filter((x): x is string => typeof x === 'string' && x.length > 1).slice(0, 6).map((x) => x.trim())
        : []
      const sevRaw = clampSeverity(typeof f.severity === 'string' ? f.severity : 'High')
      report.findings.push({
        id: `${report.id}-F${report.findings.length + 1}`,
        threat,
        kind: typeof f.kind === 'string' && f.kind.trim() ? f.kind.trim().slice(0, 40) : 'Threat',
        // if the AI returned something outside Critical|High|Medium, keep it honest
        severity: validSev.includes(sevRaw) ? sevRaw : 'High',
        mitreId: mitreId || 'T1078',
        mitreName: typeof f.mitreName === 'string' && f.mitreName.trim() ? f.mitreName.trim().slice(0, 80) : 'Valid Accounts',
        mitreTactic,
        summary: typeof f.summary === 'string' ? f.summary.trim().slice(0, 700) : '',
        indicators,
        templateKey: resolveTemplateKey(typeof f.templateKey === 'string' ? f.templateKey : '', typeof f.kind === 'string' ? f.kind : ''),
        detectionIdea: typeof f.detectionIdea === 'string' && f.detectionIdea.trim()
          ? f.detectionIdea.trim().slice(0, 300)
          : 'Correlate proxy, EDR and identity telemetry for the activity described in the sources.',
        sources: sources.length ? sources : hits.slice(0, 1).map((h) => ({ title: h.title, url: h.url, host: h.host, date: h.date, snippet: h.snippet })),
        alertIds: [],
      })
    }

    // ---------- 4. inject product-realistic alerts into the live queue ----------
    for (const f of report.findings) {
      const tmpl = ALERT_TEMPLATES.find((t) => t.key === f.templateKey) ?? ALERT_TEMPLATES[0]
      // one finding = one alert (keeps the queue impact proportional to reality)
      const a: EngineAlert = buildAlert(tmpl)
      const srcLine = f.sources[0]
      a.title = f.threat
      a.severity = f.severity
      if (f.mitreId) { a.mitreId = f.mitreId; a.mitreName = f.mitreName; a.mitreTactic = f.mitreTactic }
      a.description = f.summary
        ? `${f.summary}\n\nFlagged by the AI Threat Radar from live threat reporting${srcLine?.date ? ` (${srcLine.date})` : ''}: ${srcLine?.host ?? 'web sources'}. The detection payload below simulates how this activity would present in our telemetry.`
        : a.description
      a.triageGuide = `Live-web context: ${f.threat}. ${f.detectionIdea} Check whether the indicators below appear anywhere in our telemetry before classifying.`
      if (srcLine) {
        a.triageGuide += `\nSource: ${srcLine.title} — ${srcLine.host}${srcLine.date ? ` (${srcLine.date})` : ''}`
      }
      a.why = f.summary
        ? `${f.threat} is being reported by live threat sources right now — this is exactly the activity the intel feed warned about. Confirm scope: which assets/users touched the indicators, and what happened next.`
        : a.why
      a.actions = [
        `Check telemetry for reported indicators: ${f.indicators.length ? f.indicators.slice(0, 4).join(', ') : 'see source article'}`,
        'Correlate across EDR / proxy / identity for related activity in the last 14 days',
        'Apply vendor mitigations / patch guidance for the affected component',
        'Brief the team — add the indicators to the SIEM watchlist',
      ]
      // intel enrichment: mark this alert as radar-sourced (shown on the Enrichment tab)
      a.enrichment = {
        ...a.enrichment,
        intelHits: [
          { source: 'AI Threat Radar', verdict: 'Malicious', confidence: 'High' },
          ...a.enrichment.intelHits,
        ].slice(0, 4),
      }
      const { stored, alert } = ingestAlert(a)
      if (stored) f.alertIds.push(alert.id)
    }
    report.alertsAdded = report.findings.flatMap((f) => f.alertIds).map((id) => {
      const f = report.findings.find((x) => x.alertIds.includes(id))!
      return { id, title: f.threat, severity: f.severity, type: f.kind }
    })

    // ---------- 5. intel updates on open incidents ----------
    report.incidentsTouched = applyWorldWatchToIncidents(report.findings)

    // ---------- 6. status + persist ----------
    if (!report.findings.length && !report.note?.includes('AI analysis step failed')) {
      report.note = 'The live sources came back but the AI could not identify distinct fresh threats in them. No alerts were injected.'
    }
    report.status = report.findings.length ? (report.note ? 'partial' : 'complete') : (report.note ? 'partial' : 'failed')
    if (report.findings.length && !report.note) report.status = 'complete'
    report.finishedAt = new Date().toISOString()
    report.elapsedMs = Date.now() - t0
    st.lastFinishedAt = Date.now()
    pushWorldWatchReport(report)
    return report
  } catch (e) {
    report.status = 'failed'
    // v57: a missing AI config is the #1 downloaded-copy failure —
    // append the setup pointer so the radar banner tells the user
    // exactly what to do instead of the SDK's raw file paths
    report.note = `World Watch failed: ${e instanceof Error ? e.message : 'unknown error'}. No alerts were injected.`
    report.finishedAt = new Date().toISOString()
    report.elapsedMs = Date.now() - t0
    st.lastFinishedAt = Date.now()
    pushWorldWatchReport(report)
    return report
  } finally {
    st.running = false
  }
}
