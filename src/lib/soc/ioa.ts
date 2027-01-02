// ============================================================
// CyberRange SOC — IOA (Indicators of Attack) correlation engine
// v15
//
// IOC matching answers "have I seen this bad artifact before?".
// IOA answers the opposite question: "is something BEHAVING like
// an attack in progress, even if every artifact looks new?".
//
// This module is a pure, client-side correlation engine: it takes
// the alert wire window that the store already holds and groups /
// sequences / thresholds it into behavioral detections. It adds
// ZERO bytes to the main payload and needs no server round-trip —
// exactly like a real SIEM correlation rule pack (Splunk ES /
// Sentinel analytics rules) running against a rolling window.
//
// Every rule ships teaching material (behavior, analyst workflow,
// detection-engineering next steps) because the point of the
// platform is learning WHAT to detect and WHY.
// ============================================================

import type { AlertView } from '@/lib/soc/store'
import type { Severity } from '@/lib/soc/shared/ids'

/* ============================================================
   Types
   ============================================================ */

export type RuleMode = 'quiet' | 'balanced' | 'aggressive'

export interface IoaMitreRef {
  tactic: string
  technique: string
  id: string
}

/** v48 R16: which IOA rules watch a technique (or its tactic family)?
 *  Prefix match on the ATT&CK id (T1110 covers T1110.001) so a behavioral
 *  rule and a sub-technique alert link up. Empty → the technique is a
 *  DETECTION GAP: nothing in the rule pack would surface it. */
export function coverageForTechnique(mitreId: string): IoaRule[] {
  if (!mitreId) return []
  const base = mitreId.split('.')[0]
  return IOA_RULES.filter((r) => {
    const rid = r.mitre.id
    return rid === mitreId || rid.split('.')[0] === base || (base !== '' && rid.startsWith(`${base}.`))
  })
}

/** Context handed to every rule's evaluate() — already time-filtered. */
export interface IoaEvalCtx {
  alerts: AlertView[]
  windowMs: number
  nowMs: number
}

/** Raw match produced by a rule before the runner decorates it. */
export interface IoaMatchCore {
  entity: string
  entityKey: string
  eventIds: string[]
  /** rule-specific nuance rendered on the match card (e.g. "3 failed → 1 success") */
  detail?: string
}

export interface IoaRule {
  id: string
  name: string
  intent: string
  severity: Severity
  mitre: IoaMitreRef
  /** correlation window in minutes (at "balanced" mode) */
  windowMin: number
  /** minimum contributing events at "balanced" mode */
  minEvents: number
  tags: string[]
  /** the behavior itself, in plain analyst language */
  behavior: string
  /** why defenders care — impact if real */
  whyItMatters: string
  /** hypothesis-driven confirmation workflow */
  howToConfirm: string[]
  /** detection-engineering ideas — "what to detect next" */
  detectNext: string[]
  evaluate: (ctx: IoaEvalCtx) => IoaMatchCore | IoaMatchCore[] | null
}

export interface IoaMatch extends IoaMatchCore {
  ruleId: string
  ruleName: string
  severity: Severity
  mitre: IoaMitreRef
  windowMin: number
  score: number
  firstSeen: string
  lastSeen: string
  windowKey?: string
  events: Array<{ alert: AlertView }>
  intelHostile: number
  detail?: string
}

export type MatchState = 'open' | 'confirmed' | 'dismissed'
export interface RuleConfig { enabled?: boolean; mode?: RuleMode }
export type IoaConfigs = Record<string, RuleConfig>

/* ============================================================
   Helpers
   ============================================================ */

const SEV_W: Record<Severity, number> = { Critical: 30, High: 22, Medium: 12, Low: 6, Info: 3 }
const MAX_GROUPS_PER_RULE = 10
const DISMISS_TTL_MS = 24 * 3600 * 1000

const AUTH_FAIL = ['Brute Force', 'Password Spraying', 'Credential Access']
const AUTH_SUCCESS = ['Account Compromise', 'Impossible Travel', 'UEBA Anomaly', 'Cloud Compromise']
const PHISH_LURE = ['Phishing', 'BEC', 'Spoofing']
const PHISH_CLICK = ['Phishing', 'XSS', 'Web Attack']
const PAYLOAD_EXEC = ['Malware', 'Suspicious PowerShell', 'Script Blocked', 'Ransomware', 'Remote Execution']
const C2 = ['C2 Communication', 'DNS Tunneling']
const RECON = ['Reconnaissance']
const EXPLOIT = ['Web Attack', 'XSS', 'Brute Force', 'SQLi']
const LATERAL = ['Lateral Movement', 'Remote Execution']
const STAGING = ['Insider Threat', 'Data Security', 'Cloud Exposure']
const EXFIL = ['Data Exfiltration']
const CLOUD_ID = ['Cloud Compromise', 'Impossible Travel', 'Account Compromise']
const CLOUD_PERSIST = ['OAuth Grant', 'API Abuse', 'Persistence']

function of(a: AlertView, types: string[]): boolean {
  return types.includes(a.type)
}

function tsOf(a: AlertView): number {
  const t = new Date(a.createdAt).getTime()
  return Number.isNaN(t) ? NaN : t
}

function ageMs(a: AlertView, nowMs: number): number {
  return nowMs - new Date(a.createdAt).getTime()
}

/** True when at least one event in stageA occurred at or before at least one event in stageB.
 *  If timestamps are missing/invalid on either side, fails open (returns true) to avoid dropping data. */
function hasChronologicalPair(stageA: AlertView[], stageB: AlertView[]): boolean {
  if (!stageA.length || !stageB.length) return false
  const tsA = stageA.map(tsOf).filter((t) => !Number.isNaN(t))
  const tsB = stageB.map(tsOf).filter((t) => !Number.isNaN(t))
  if (!tsA.length || !tsB.length) return true
  return Math.min(...tsA) <= Math.max(...tsB)
}

const HOSTILE_VERDICT_RE = /\b(malicious|suspicious|high[\s-]*risk|critical|bad|c2|botnet|phish|exploit|blocklist|listed|trojan|ransomware|compromised|hit)\b/i
const BENIGN_VERDICT_RE = /\b(no hits|clean|benign|safe|unknown|low[\s-]*risk|pending|none|n\/a)\b/i
const STRONG_HOSTILE_RE = /\b(malicious|suspicious|high[\s-]*risk|critical|c2|botnet|ransomware|compromised)\b/i

function intelHostileCount(as: AlertView[]): number {
  let n = 0
  for (const a of as) {
    if (a.enrichment?.intelHits?.some((h) => {
      const v = String(h.verdict ?? '')
      if (BENIGN_VERDICT_RE.test(v) && !STRONG_HOSTILE_RE.test(v)) return false
      return HOSTILE_VERDICT_RE.test(v)
    })) n += 1
  }
  return n
}

/** group alerts by a key extracted per-alert (skipping empty keys) */
function group<K>(alerts: AlertView[], key: (a: AlertView) => K): Map<K, AlertView[]> {
  const m = new Map<K, AlertView[]>()
  for (const a of alerts) {
    const k = key(a)
    if (k == null || k === '' || k === 'unknown') continue
    const list = m.get(k)
    if (list) list.push(a)
    else m.set(k, [a])
  }
  return m
}

function distinct<T>(xs: T[]): number {
  return new Set(xs).size
}

/** return ALL matching entity groups sorted by size descending then most recent activity, capped to avoid flooding */
function matchingGroups<K>(alerts: AlertView[], key: (a: AlertView) => K, pred: (g: AlertView[]) => boolean, cap = MAX_GROUPS_PER_RULE): AlertView[][] {
  const hits: AlertView[][] = []
  for (const g of group(alerts, key).values()) {
    if (pred(g)) hits.push(g)
  }
  const latestOf = (g: AlertView[]) => {
    let max = 0
    for (const a of g) {
      const t = tsOf(a)
      if (!Number.isNaN(t) && t > max) max = t
    }
    return max
  }
  hits.sort((a, b) => b.length - a.length || latestOf(b) - latestOf(a))
  return hits.slice(0, cap)
}

/* ============================================================
   Rule pack — 17 behavioral detections
   ============================================================ */

export const IOA_RULES: IoaRule[] = [
  {
    id: 'auth-fail-success',
    name: 'Authentication Failures → Successful Login',
    intent: 'Password guessing that eventually WORKED from the same source.',
    severity: 'Critical',
    mitre: { tactic: 'Credential Access', technique: 'Brute Force', id: 'T1110' },
    windowMin: 30,
    minEvents: 3,
    tags: ['auth', 'identity', 'kill-chain'],
    behavior: 'A source floods failed logins (brute force / password spraying) and then a successful, session-creating authentication follows for an account that saw the failures.',
    whyItMatters: 'This is the canonical "the attack worked" moment — everything before was attempt, this is access. Stopping the chain here costs minutes; stopping it after lateral movement costs days.',
    howToConfirm: [
      'Open the successful-login alert and compare username + source IP against the failure burst.',
      'Check whether the account is privileged, service-type, or recently locked out.',
      'Pull the session source: known VPN pool, corporate egress, or foreign ASN?',
    ],
    detectNext: [
      'Alert on N failed auths → success per (source IP, account) pair, not per alert.',
      'Baseline per-account login geography; alert on first-seen country + prior failures.',
      'Correlate the new session with immediate privilege-group changes (net /localgroup, sudoers).',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.srcIP, (grp) => {
        const fails = grp.filter((a) => of(a, AUTH_FAIL))
        const wins = grp.filter((a) => of(a, AUTH_SUCCESS))
        if (!fails.length || !wins.length) return false
        // the successful account must have been among the targeted/failed ones (usernames only)
        const targeted = new Set(fails.map((f) => f.username).filter(Boolean))
        const matchedWins = wins.filter((w) => Boolean(w.username) && targeted.has(w.username))
        if (!matchedWins.length) return false
        return hasChronologicalPair(fails, matchedWins)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const failList = g.filter((a) => of(a, AUTH_FAIL))
        const targeted = new Set(failList.map((f) => f.username).filter(Boolean))
        const wins = g.filter((a) => of(a, AUTH_SUCCESS) && Boolean(a.username) && targeted.has(a.username))
        const user = wins[0]?.username || 'unknown user'
        return {
          entity: `${user} via ${g[0].srcIP}`,
          entityKey: `src:${g[0].srcIP}`,
          eventIds: [...failList, ...wins].map((a) => a.id).slice(0, 12),
          detail: `${failList.length} failed auth${failList.length === 1 ? '' : 's'} → ${wins.length} successful login${wins.length === 1 ? '' : 's'}`,
        }
      })
    },
  },

  {
    id: 'phish-payload',
    name: 'Phishing Lure → Click → Payload Execution',
    intent: 'The full phishing kill chain landing on one identity.',
    severity: 'Critical',
    mitre: { tactic: 'Initial Access', technique: 'Phishing: Spearphishing Link', id: 'T1566.002' },
    windowMin: 45,
    minEvents: 2,
    tags: ['email', 'user-focused', 'kill-chain'],
    behavior: 'A mailbox receives a lure (Email Gateway / BEC / spoof), the same identity then clicks through the proxy, and an execution-stage alert (malware dropper, PowerShell, script block) follows on their endpoint.',
    whyItMatters: 'Email is still the #1 initial-access vector. The click-to-execution bridge is where a reported phish becomes an incident — and where the analyst decides between "delete email" and "isolate host".',
    howToConfirm: [
      'Confirm the same user appears on all three stages (mailbox, proxy, endpoint).',
      'Extract the URL / attachment hash from the email evidence and pivot it in Threat Intel.',
      'Check the endpoint timeline after execution: persistence, C2, or file encryption activity?',
    ],
    detectNext: [
      'Chain mail.message-id → proxy referrer → EDR process ancestry into one case.',
      'Alert on any execution event within 15 min of a reported phish per user.',
      'Auto-request detonation of every attachment whose recipient clicked a link.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.username || a.hostname, (grp) => {
        const lure = grp.filter((a) => of(a, PHISH_LURE))
        const click = grp.filter((a) => of(a, PHISH_CLICK))
        const exec = grp.filter((a) => of(a, PAYLOAD_EXEC))
        if (!lure.length || !exec.length) return false
        if (!hasChronologicalPair(lure, exec)) return false
        if (click.length && (!hasChronologicalPair(lure, click) || !hasChronologicalPair(click, exec))) {
          return grp.length >= 2 && hasChronologicalPair(lure, exec)
        }
        return click.length > 0 || grp.length >= 2
      })
      if (!groups.length) return null
      const out: IoaMatchCore[] = []
      for (const g of groups) {
        const stages: AlertView[] = [
          ...g.filter((a) => of(a, PHISH_LURE)),
          ...g.filter((a) => of(a, PHISH_CLICK)),
          ...g.filter((a) => of(a, PAYLOAD_EXEC)),
        ]
        const uniqIds = Array.from(new Set(stages.map((a) => a.id)))
        if (uniqIds.length < 2) continue
        const who = g[0].username || g[0].hostname
        out.push({
          entity: who,
          entityKey: `id:${who}`,
          eventIds: uniqIds.slice(0, 12),
          detail: `${uniqIds.length}-stage chain on one identity: lure → click → execution`,
        })
      }
      return out.length ? out : null
    },
  },

  {
    id: 'c2-cadence',
    name: 'Repeating C2 / Tunnel Cadence',
    intent: 'An internal host phoning home more than once.',
    severity: 'Critical',
    mitre: { tactic: 'Command and Control', technique: 'Application Layer Protocol', id: 'T1071' },
    windowMin: 60,
    minEvents: 2,
    tags: ['c2', 'network', 'malware'],
    behavior: 'The same internal source generates repeated C2 beacon or DNS-tunnel detections — malware establishing a reliable channel, not a one-off probe.',
    whyItMatters: 'One C2 hit can be a blocked exploit; two is a session. Repeating cadence means the implant is alive, and every minute it stays alive it exfiltrates, moves laterally, or awaits orders.',
    howToConfirm: [
      'Compare destination infrastructure across the repeated hits — same ASN, same domain family?',
      'Pivot the destination IP / domain through Threat Intel (live lookup, not just curated).',
      'Check the source host for the process making the egress (EDR network events).',
    ],
    detectNext: [
      'Alert on ≥3 C2-family detections per source host per hour regardless of verdict.',
      'Baseline beacon jitter: alert on egress with near-constant inter-arrival times.',
      'Track first-seen external domains per subnet; alert before reputation feeds catch up.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.srcIP, (grp) => {
        const c2 = grp.filter((a) => of(a, C2))
        if (c2.length < 2) return false
        return distinct(c2.map((a) => a.dstIP)) >= 1
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const c2 = g.filter((a) => of(a, C2))
        return {
          entity: `host ${g[0].hostname || g[0].srcIP}`,
          entityKey: `src:${g[0].srcIP}`,
          eventIds: c2.map((a) => a.id).slice(0, 12),
          detail: `${c2.length} C2/tunnel events → ${distinct(c2.map((a) => a.dstIP))} destination(s)`,
        }
      })
    },
  },

  {
    id: 'recon-exploit',
    name: 'Reconnaissance → Exploitation Pivot',
    intent: 'Scouting that turned into an actual attack attempt.',
    severity: 'High',
    mitre: { tactic: 'Initial Access', technique: 'Exploit Public-Facing Application', id: 'T1190' },
    windowMin: 40,
    minEvents: 2,
    tags: ['perimeter', 'web', 'kill-chain'],
    behavior: 'A source performs port/service scanning and then directs exploit traffic (web attacks, auth attacks) at the services it just discovered.',
    whyItMatters: 'Recon alone is usually noise; recon followed by targeting is an attacker committing to a plan. The pivot tells you WHICH service they want — that is free defense prioritization.',
    howToConfirm: [
      'Verify the exploit attempts target ports/paths the recon touched.',
      'Check WAF/IDS verdicts on the exploit stage — blocked, or 200 OK responses?',
      'Look for the source in external reputation (GreyNoise / blocklists) to separate scanners from targeted attackers.',
    ],
    detectNext: [
      'Correlate scan targets with subsequent exploit destinations per source IP.',
      'Alert on recon sources that return within 24 h (reconnaissance is usually repeated).',
      'Instrument canary endpoints: any recon → canary interaction is high-fidelity IOA.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.srcIP, (grp) => {
        const rec = grp.filter((a) => of(a, RECON))
        const exp = grp.filter((a) => of(a, EXPLOIT))
        return rec.length >= 1 && exp.length >= 1 && hasChronologicalPair(rec, exp)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const rec = g.filter((a) => of(a, RECON))
        const exp = g.filter((a) => of(a, EXPLOIT))
        return {
          entity: `source ${g[0].srcIP}`,
          entityKey: `src:${g[0].srcIP}`,
          eventIds: [...rec, ...exp].map((a) => a.id).slice(0, 12),
          detail: `${rec.length} recon → ${exp.length} exploit attempt(s) on ${distinct(exp.map((a) => a.dstIP))} target(s)`,
        }
      })
    },
  },

  {
    id: 'dns-tunnel-volume',
    name: 'DNS Tunneling Channel Volume',
    intent: 'Covert channel hiding inside recursive DNS.',
    severity: 'High',
    mitre: { tactic: 'Command and Control', technique: 'DNS', id: 'T1071.004' },
    windowMin: 60,
    minEvents: 2,
    tags: ['dns', 'covert-channel', 'network'],
    behavior: 'Repeated DNS tunneling detections for one host — high-entropy subdomains or TXT-record bursts carrying data in both directions.',
    whyItMatters: 'DNS is allowed through almost every firewall. Attackers know this: it is the last covert channel left after egress filtering, and it supports both C2 AND bulk exfiltration.',
    howToConfirm: [
      'Sample the queried subdomains — encoded/hex/base32 blobs longer than ~30 chars are the tell.',
      'Compute the query volume ratio to that single authoritative NS vs. normal resolution.',
      'Identify the process issuing the queries (system daemons rarely tunnel).',
    ],
    detectNext: [
      'Per-host NXDOMAIN rate alerting — tunnel tooling floods nonexistent names.',
      'Entropy scoring on subdomain labels in the DNS pipeline, alert > threshold.',
      'Alert on any host resolving to a single external NS more than N× its baseline.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.hostname || a.srcIP, (grp) => grp.filter((a) => a.type === 'DNS Tunneling').length >= 2)
      if (!groups.length) return null
      return groups.map((g) => {
        const t = g.filter((a) => a.type === 'DNS Tunneling')
        const host = g[0].hostname
        const label = host || g[0].srcIP
        return {
          entity: host ? `host ${label}` : `source ${label}`,
          entityKey: host ? `host:${label}` : `src:${label}`,
          eventIds: t.map((a) => a.id).slice(0, 12),
          detail: `${t.length} tunneling events from one resolver client`,
        }
      })
    },
  },

  {
    id: 'lateral-fanout',
    name: 'Lateral Movement Fan-out',
    intent: 'One identity spreading across multiple machines.',
    severity: 'High',
    mitre: { tactic: 'Lateral Movement', technique: 'Remote Services', id: 'T1021' },
    windowMin: 45,
    minEvents: 2,
    tags: ['lateral', 'identity', 'kill-chain'],
    behavior: 'The same username generates remote-execution / lateral-movement alerts touching several distinct destination hosts — hands-on-keyboard propagation.',
    whyItMatters: 'Fan-out is the fingerprint of an operator, not automated malware. Malware spreads wide fast; operators pick targets. Counting distinct destinations per identity is the highest-signal lateral metric you have.',
    howToConfirm: [
      'Enumerate the touched hosts — do they share a role (file servers, DCs, build agents)?',
      'Check the auth protocol: WinRM/SMB/WMI with cached creds, or interactive RDP?',
      'Ask whether the account legitimately administers those hosts (service accounts lie).',
    ],
    detectNext: [
      'Alert when any identity touches > N distinct hosts via remote services in 30 min.',
      'Baseline admin-account host sets; alert on identities admining hosts outside their baseline.',
      'Detect remote-service auth followed by service creation on the destination (T1543.003 pairing).',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.username, (grp) => {
        const lat = grp.filter((a) => of(a, LATERAL))
        return lat.length >= 2 && distinct(lat.map((a) => a.dstIP || a.hostname)) >= 2
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const lat = g.filter((a) => of(a, LATERAL))
        return {
          entity: `account ${g[0].username}`,
          entityKey: `user:${g[0].username}`,
          eventIds: lat.map((a) => a.id).slice(0, 12),
          detail: `${lat.length} remote-exec events across ${distinct(lat.map((a) => a.dstIP || a.hostname))} hosts`,
        }
      })
    },
  },

  {
    id: 'exfil-staging',
    name: 'Data Staging → Exfiltration',
    intent: 'Collection behavior followed by egress.',
    severity: 'Critical',
    mitre: { tactic: 'Exfiltration', technique: 'Exfiltration Over Web Service', id: 'T1567' },
    windowMin: 90,
    minEvents: 2,
    tags: ['exfil', 'dlp', 'kill-chain'],
    behavior: 'A user triggers data-handling anomalies (mass download, USB copy, unusual share access) and then an exfiltration-class alert fires on their session.',
    whyItMatters: 'This is the last IOA before the data is gone. Post-breach exfil response is recovery; pre-egress interruption is prevention. The staging stage is your only warning shot.',
    howToConfirm: [
      'Quantify what was staged: file counts, share paths, sensitivity labels.',
      'Correlate the egress destination — personal cloud, new SaaS grant, raw FTP?',
      'Check employment signals if insider-class: resignation, PIP, access change.',
    ],
    detectNext: [
      'Sequence DLP staging events with egress volume per user, not per device.',
      'Alert on archive-creation + external upload inside 60 min per identity.',
      'Watermark sensitive exports and alert on watermark sightings off-network.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.username, (grp) => {
        const stage = grp.filter((a) => of(a, STAGING))
        const exf = grp.filter((a) => of(a, EXFIL))
        return stage.length >= 1 && exf.length >= 1 && hasChronologicalPair(stage, exf)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const stage = g.filter((a) => of(a, STAGING))
        const exf = g.filter((a) => of(a, EXFIL))
        return {
          entity: `account ${g[0].username}`,
          entityKey: `user:${g[0].username}`,
          eventIds: [...stage, ...exf].map((a) => a.id).slice(0, 12),
          detail: `${stage.length} staging signal(s) → ${exf.length} exfil event(s)`,
        }
      })
    },
  },

  {
    id: 'ransom-chain',
    name: 'Ransomware Kill Chain',
    intent: 'Pre-encryption behaviors converging on one host.',
    severity: 'Critical',
    mitre: { tactic: 'Impact', technique: 'Data Encrypted for Impact', id: 'T1486' },
    windowMin: 60,
    minEvents: 2,
    tags: ['ransomware', 'endpoint', 'kill-chain'],
    behavior: 'Malware/dropper or suspicious PowerShell activity on a host is followed (or accompanied) by ransomware-class detections — the classic pre-encryption sequence.',
    whyItMatters: 'Encryption is the FINISH line, not the alert. Every real defense decision happens in the minutes between dropper execution and mass file writes — isolation there saves the estate.',
    howToConfirm: [
      'Isolate FIRST, investigate second — this chain has near-zero false-positive history.',
      'Check for shadow-copy deletion, mass file renames, or backup-service kills on the host.',
      'Identify patient zero: which dropper/phish introduced the chain?',
    ],
    detectNext: [
      'Alert on vssadmin/shadow-copy deletion + script host execution within 10 min per host.',
      'Honey-file canaries in share roots; any write attempt is an instant critical.',
      'Detect entropy spikes in file-write patterns per process (encryption staging).',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.hostname, (grp) => {
        const pre = grp.filter((a) => of(a, ['Malware', 'Suspicious PowerShell', 'Script Blocked']))
        const rw = grp.filter((a) => a.type === 'Ransomware')
        return rw.length >= 1 && pre.length >= 1 && hasChronologicalPair(pre, rw)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const pre = g.filter((a) => of(a, ['Malware', 'Suspicious PowerShell', 'Script Blocked']))
        const rw = g.filter((a) => a.type === 'Ransomware')
        return {
          entity: `host ${g[0].hostname}`,
          entityKey: `host:${g[0].hostname}`,
          eventIds: [...pre, ...rw].map((a) => a.id).slice(0, 12),
          detail: `${pre.length} pre-encryption signal(s) + ransomware class on one host`,
        }
      })
    },
  },

  {
    id: 'mfa-fatigue',
    name: 'MFA Fatigue → Access Granted',
    intent: 'Push-bombing that eventually got approved.',
    severity: 'High',
    mitre: { tactic: 'Credential Access', technique: 'Multi-Factor Authentication Request Generation', id: 'T1621' },
    windowMin: 60,
    minEvents: 2,
    tags: ['identity', 'social', 'cloud'],
    behavior: 'A user accumulates repeated MFA push denials (fatigue) and then an access-class alert fires for their identity — someone approved at 2 a.m. to make it stop.',
    whyItMatters: 'MFA fatigue defeats "MFA-enabled" on paper. The deny-storm is visible, deniable, and the success is a single accidental tap — catching the storm BEFORE the tap is the whole game.',
    howToConfirm: [
      'Count push events per hour — >5 with mixed approvals is fatigue by definition.',
      'Check the approval device and location vs. the user baseline.',
      'Reset credentials AND re-register MFA — approval implies token compromise.',
    ],
    detectNext: [
      'Alert on ≥4 MFA denials per user per hour regardless of final outcome.',
      'Number-matching + alert on approvals from a different device than enrollment.',
      'Auto-revoke sessions on deny-storm detection, before an approval can land.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.username, (grp) => {
        const fatigue = grp.filter((a) => a.type === 'MFA Fatigue')
        const win = grp.filter((a) => of(a, AUTH_SUCCESS))
        return fatigue.length >= 2 || (fatigue.length >= 1 && win.length >= 1 && hasChronologicalPair(fatigue, win))
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const fatigue = g.filter((a) => a.type === 'MFA Fatigue')
        const win = g.filter((a) => of(a, AUTH_SUCCESS))
        return {
          entity: `account ${g[0].username}`,
          entityKey: `user:${g[0].username}`,
          eventIds: [...fatigue, ...win].map((a) => a.id).slice(0, 12),
          detail: win.length ? `${fatigue.length} push-burst(s) → access event` : `${fatigue.length} push-burst(s) in flight`,
        }
      })
    },
  },

  {
    id: 'cloud-takeover',
    name: 'Cloud Identity Takeover + Persistence',
    intent: 'Stolen cloud session turning into durable access.',
    severity: 'Critical',
    mitre: { tactic: 'Stealth', technique: 'Valid Accounts: Cloud Accounts', id: 'T1078.004' },
    windowMin: 90,
    minEvents: 2,
    tags: ['cloud', 'identity', 'persistence'],
    behavior: 'Anomalous cloud authentication (new country, no MFA) for an identity followed by OAuth grant, API abuse, or persistence-class activity under the same account.',
    whyItMatters: 'Cloud attackers do not need malware — they need your token. The takeover is bad; the OAuth grant they leave behind is what survives your incident response. Detect the grant, not just the login.',
    howToConfirm: [
      'Review every new OAuth consent under the account in the last 24 h — publisher, scopes, tenant.',
      'Check mailbox rules, app passwords, and token refresh artifacts for durable changes.',
      'Revoke refresh tokens (not just password) and audit downstream app access.',
    ],
    detectNext: [
      'Alert on first-seen OAuth consent per user with mail.read or app-role scopes.',
      'Correlate impossible-travel with any admin-plane action in the following hour.',
      'Alert on new inbox rules with forward/delete verbs per mailbox.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.username, (grp) => {
        const id = grp.filter((a) => of(a, CLOUD_ID))
        const persist = grp.filter((a) => of(a, CLOUD_PERSIST))
        return id.length >= 1 && persist.length >= 1 && hasChronologicalPair(id, persist)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const id = g.filter((a) => of(a, CLOUD_ID))
        const persist = g.filter((a) => of(a, CLOUD_PERSIST))
        return {
          entity: `account ${g[0].username}`,
          entityKey: `user:${g[0].username}`,
          eventIds: [...id, ...persist].map((a) => a.id).slice(0, 12),
          detail: `${id.length} identity anomaly(ies) → ${persist.length} persistence action(s)`,
        }
      })
    },
  },

  {
    id: 'kerberoast-lateral',
    name: 'Kerberoasting → Lateral Pivot',
    intent: 'Service-ticket cracking feeding remote execution.',
    severity: 'High',
    mitre: { tactic: 'Credential Access', technique: 'Kerberoasting', id: 'T1558.003' },
    windowMin: 60,
    minEvents: 2,
    tags: ['ad', 'identity', 'kill-chain'],
    behavior: 'Credential-access class alerts (kerberoast / ticket anomalies) for a user followed by lateral movement under the same identity — cracked service credentials in use.',
    whyItMatters: 'Kerberoasting turns any domain user into a service-account cracker. The pivot event is proof the crack SUCCEEDED — which converts a "monitor" alert into a full domain-compromise response.',
    howToConfirm: [
      'Identify which SPNs the user requested — admin-tier service accounts are game over.',
      'Check RC4 vs AES encryption on the tickets (RC4 = crackable, common in tooling).',
      'Compare the pivot host with the cracked account\u2019s legitimate admin scope.',
    ],
    detectNext: [
      'Alert on ≥5 TGS-REQ for RC4-encrypted SPNs per user in 10 min.',
      'Tier the SPN surface: no admin-tier service accounts with crackable encryption.',
      'Detect gMSA-less service accounts whose passwords age past 180 days.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.username, (grp) => {
        const cred = grp.filter((a) => a.type === 'Credential Access')
        const lat = grp.filter((a) => of(a, LATERAL))
        return cred.length >= 1 && lat.length >= 1 && hasChronologicalPair(cred, lat)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const cred = g.filter((a) => a.type === 'Credential Access')
        const lat = g.filter((a) => of(a, LATERAL))
        return {
          entity: `account ${g[0].username}`,
          entityKey: `user:${g[0].username}`,
          eventIds: [...cred, ...lat].map((a) => a.id).slice(0, 12),
          detail: `${cred.length} credential-access + ${lat.length} remote-exec event(s)`,
        }
      })
    },
  },

  {
    id: 'privesc-exec',
    name: 'Privilege Escalation → Remote Execution',
    intent: 'Local escalation converting into remote reach.',
    severity: 'High',
    mitre: { tactic: 'Privilege Escalation', technique: 'Scheduled Task/Job', id: 'T1053' },
    windowMin: 45,
    minEvents: 2,
    tags: ['endpoint', 'windows', 'kill-chain'],
    behavior: 'A host shows privilege-escalation activity followed by remote-execution or PowerShell stager alerts — attacker moving from user context to SYSTEM and then reaching outward.',
    whyItMatters: 'Escalation is where an endpoint compromise becomes infrastructure compromise. SYSTEM on one host plus remote reach is the seed of domain-wide impact.',
    howToConfirm: [
      'Identify the escalation vector (unpatched CVE? misconfigured service? UME bypass?).',
      'Map the scheduled task / service the persistence used and its binary path.',
      'Check whether the same pattern appears on peer hosts (campaign vs. isolated).',
    ],
    detectNext: [
      'Alert on new scheduled tasks / services whose parent is a script host.',
      'Detect token-manipulation primitives (SeDebugPrivilege use) outside known tooling.',
      'Baseline per-host admin-group changes; alert on any addition not from IT change control.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.hostname, (grp) => {
        const pv = grp.filter((a) => a.type === 'Privilege Escalation')
        const ex = grp.filter((a) => of(a, ['Remote Execution', 'Suspicious PowerShell']))
        return pv.length >= 1 && ex.length >= 1 && hasChronologicalPair(pv, ex)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const pv = g.filter((a) => a.type === 'Privilege Escalation')
        const ex = g.filter((a) => of(a, ['Remote Execution', 'Suspicious PowerShell']))
        return {
          entity: `host ${g[0].hostname}`,
          entityKey: `host:${g[0].hostname}`,
          eventIds: [...pv, ...ex].map((a) => a.id).slice(0, 12),
          detail: `${pv.length} escalation + ${ex.length} execution signal(s) on one host`,
        }
      })
    },
  },

  {
    id: 'webshell-persist',
    name: 'Web Exploit → Persistence Implant',
    intent: 'Front-door exploit leaving a back door behind.',
    severity: 'High',
    mitre: { tactic: 'Persistence', technique: 'Server Software Component: Web Shell', id: 'T1505.003' },
    windowMin: 90,
    minEvents: 2,
    tags: ['web', 'server', 'persistence'],
    behavior: 'Web-attack class alerts on a server followed by persistence-class detections — the exploit worked and something was installed to keep access alive.',
    whyItMatters: 'Patched CVEs do not remove installed web shells — that is why breached-then-patched servers keep getting re-breached. The persistence stage is what must be hunted AFTER every successful exploit.',
    howToConfirm: [
      'Diff web roots and app directories against a known-good build for the touched host.',
      'Inspect recently created files under web-accessible paths for script + exec patterns.',
      'Review the server\u2019s outbound connections since the exploit window.',
    ],
    detectNext: [
      'File-integrity-monitor web roots; alert on any write after deployment freeze.',
      'Alert on w3wp/nginx spawning cmd/powershell (the web-shell execution tell).',
      'Correlate public-CVE publication with exploit attempts against that component.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.hostname, (grp) => {
        const web = grp.filter((a) => of(a, ['Web Attack', 'XSS']))
        const per = grp.filter((a) => a.type === 'Persistence')
        return web.length >= 1 && per.length >= 1 && hasChronologicalPair(web, per)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const web = g.filter((a) => of(a, ['Web Attack', 'XSS']))
        const per = g.filter((a) => a.type === 'Persistence')
        return {
          entity: `server ${g[0].hostname}`,
          entityKey: `host:${g[0].hostname}`,
          eventIds: [...web, ...per].map((a) => a.id).slice(0, 12),
          detail: `${web.length} exploit event(s) → ${per.length} persistence signal(s)`,
        }
      })
    },
  },

  {
    id: 'container-escape',
    name: 'Container Escape Sequence',
    intent: 'Container anomaly reaching for the host.',
    severity: 'Critical',
    mitre: { tactic: 'Privilege Escalation', technique: 'Container Administration Command', id: 'T1609' },
    windowMin: 45,
    minEvents: 2,
    tags: ['cloud', 'container', 'kubernetes'],
    behavior: 'Container/K8s audit anomalies combined with privilege-escalation or remote-execution signals on the same node — a workload climbing toward host-level control.',
    whyItMatters: 'Kubernetes trusts its nodes. A workload that escapes the container boundary inherits the node\u2019s service account, its secrets, and usually the whole cluster\u2019s blast radius.',
    howToConfirm: [
      'Identify the pod and its service-account RBAC scope — what COULD it touch?',
      'Check for hostPath mounts, privileged: true, or hostNetwork in the workload spec.',
      'Pull K8s audit logs for exec/attach into the pod before the escape signals.',
    ],
    detectNext: [
      'Alert on privileged pods + hostPath in namespaces without a waiver.',
      'Detect service-account token use from nodes outside the pod\u2019s node.',
      'Alert on kubectl exec into pods running image-building or CI workloads.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.hostname, (grp) => {
        const c = grp.filter((a) => a.type === 'Container')
        const esc = grp.filter((a) => a.type === 'Privilege Escalation' || of(a, ['Remote Execution']))
        return c.length >= 1 && esc.length >= 1 && hasChronologicalPair(c, esc)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const c = g.filter((a) => a.type === 'Container')
        const esc = g.filter((a) => a.type === 'Privilege Escalation' || of(a, ['Remote Execution']))
        return {
          entity: `node ${g[0].hostname}`,
          entityKey: `host:${g[0].hostname}`,
          eventIds: [...c, ...esc].map((a) => a.id).slice(0, 12),
          detail: `${c.length} container anomaly(ies) + ${esc.length} escalation/execution signal(s)`,
        }
      })
    },
  },

  {
    id: 'ps-stager',
    name: 'Encoded PowerShell Stager',
    intent: 'Script-host activity that hides its payload.',
    severity: 'Medium',
    mitre: { tactic: 'Execution', technique: 'Command and Scripting Interpreter: PowerShell', id: 'T1059.001' },
    windowMin: 30,
    minEvents: 1,
    tags: ['endpoint', 'lotl', 'execution'],
    behavior: 'PowerShell-class detections — encoded commands, download cradles, or blocked script content. Living-off-the-land execution that deserves a look even when nothing else fired.',
    whyItMatters: 'Most commodity intrusions are driven by the tools already on the box. A single encoded stager is the cheapest early IOA you will ever get — most hosts never generate one at all.',
    howToConfirm: [
      'Decode the command line — anything base64 with -enc/-w hidden/-nop flags.',
      'Identify the parent process — office document, browser, or service host?',
      'Check for network connections opened by the same process afterward.',
    ],
    detectNext: [
      'Script-block logging pipeline: alert on decodable content + network in one process.',
      'Alert on PowerShell spawned by office applications outright.',
      'Track AMSI failures per host — repeated failures = repeated attempts.',
    ],
    evaluate: ({ alerts, windowMs }) => {
      const groups = matchingGroups(alerts, (a) => a.hostname, (grp) => {
        const ps = grp.filter((a) => a.type === 'Suspicious PowerShell')
        // aggressive-but-honest: a lone stager only matches inside a full window
        return ps.length >= 2 || (ps.length >= 1 && windowMs >= 30 * 60 * 1000)
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const ps = g.filter((a) => a.type === 'Suspicious PowerShell')
        return {
          entity: `host ${g[0].hostname}`,
          entityKey: `host:${g[0].hostname}`,
          eventIds: ps.map((a) => a.id).slice(0, 12),
          detail: `${ps.length} PowerShell stager event(s)`,
        }
      })
    },
  },

  {
    id: 'persist-firstseen',
    name: 'New Persistence Mechanism',
    intent: 'Anything installing a way to survive reboot.',
    severity: 'Medium',
    mitre: { tactic: 'Persistence', technique: 'Boot or Logon Autostart Execution', id: 'T1547' },
    windowMin: 45,
    minEvents: 1,
    tags: ['endpoint', 'persistence', 'server'],
    behavior: 'A persistence-class detection on a host — new service, scheduled task, run-key, or startup item. On most clean estates, legitimate new persistence is rare and change-controlled.',
    whyItMatters: 'Attackers plan to come back. Every persistence mechanism is a promise to return, and it is the highest-value hunt target because it persists in configuration, not memory.',
    howToConfirm: [
      'Map the mechanism: service, task, run key, WMI subscription, or startup folder.',
      'Verify the binary: signed publisher, path, first-seen date, hash reputation.',
      'Trace who/what created it — deployment tooling leaves fingerprints.',
    ],
    detectNext: [
      'Alert on autostart entries whose creating process is a script host or office app.',
      'FIM on services/tasks configuration; diff against a golden image per server role.',
      'Alert on any persistence created outside a change window on servers.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.hostname, (grp) => grp.some((a) => a.type === 'Persistence'))
      if (!groups.length) return null
      return groups.map((g) => {
        const per = g.filter((a) => a.type === 'Persistence')
        return {
          entity: `host ${g[0].hostname}`,
          entityKey: `host:${g[0].hostname}`,
          eventIds: per.map((a) => a.id).slice(0, 12),
          detail: `${per.length} persistence installation(s)`,
        }
      })
    },
  },

  {
    id: 'oauth-abuse',
    name: 'OAuth Grant / API Abuse Cluster',
    intent: 'Token-based access behaving like its owner.',
    severity: 'Medium',
    mitre: { tactic: 'Credential Access', technique: 'Steal Application Access Token', id: 'T1528' },
    windowMin: 60,
    minEvents: 2,
    tags: ['cloud', 'identity', 'api'],
    behavior: 'Repeated OAuth-grant or API-abuse alerts for one identity — token theft, consent phishing, or a compromised integration moving through the API plane.',
    whyItMatters: 'API abuse skips every endpoint control you own. Tokens work from anywhere, bypass MFA, and log in as "the app" — the identity anomaly is often the only signal you get.',
    howToConfirm: [
      'List the scopes of the granted application and whether the tenant allows user consent.',
      'Compare API call volume/geometry against the identity\u2019s 30-day baseline.',
      'Revoke the grant AND rotate the app secret; password resets do not kill tokens.',
    ],
    detectNext: [
      'Alert on consent grants to unverified publishers tenant-wide.',
      'Baseline per-app API call entropy; alert on new-graph-endpoint-first-use.',
      'Detect mail-forwarding rule creation following any new consent.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.username, (grp) => {
        const api = grp.filter((a) => a.type === 'OAuth Grant' || a.type === 'API Abuse')
        return api.length >= 2
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const api = g.filter((a) => a.type === 'OAuth Grant' || a.type === 'API Abuse')
        return {
          entity: `account ${g[0].username}`,
          entityKey: `user:${g[0].username}`,
          eventIds: api.map((a) => a.id).slice(0, 12),
          detail: `${api.length} token/API anomaly(ies) on one identity`,
        }
      })
    },
  },

  {
    id: 'supply-bec',
    name: 'Mail Trust Abuse (BEC / Spoof Chain)',
    intent: 'Identity-impersonation mail that humans are acting on.',
    severity: 'High',
    mitre: { tactic: 'Initial Access', technique: 'Phishing: Spearphishing via Service', id: 'T1566.003' },
    windowMin: 60,
    minEvents: 2,
    tags: ['email', 'fraud', 'social'],
    behavior: 'BEC or spoofing detections repeating for one identity/department — no malware, pure trust abuse. The IOA is the pattern, not an artifact.',
    whyItMatters: 'BEC causes the largest financial losses of any email attack class and often fires ZERO technical detections. Repetition is the only reliable tell: one spoof is noise, three is a campaign.',
    howToConfirm: [
      'Check display-name vs. actual reply-to/header mismatches across the messages.',
      'Look for financial/process language patterns (urgent transfer, invoice change).',
      'Warn the targeted recipients directly — user awareness is the only working control mid-campaign.',
    ],
    detectNext: [
      'Cluster lookalike domains per recipient department over 24 h windows.',
      'Alert on display-name spoofing of internal executives regardless of verdict.',
      'Track reply-chain hijacks: thread replies from first-seen external domains.',
    ],
    evaluate: ({ alerts }) => {
      const groups = matchingGroups(alerts, (a) => a.username || a.hostname, (grp) => {
        const bec = grp.filter((a) => a.type === 'BEC' || a.type === 'Spoofing')
        return bec.length >= 2
      })
      if (!groups.length) return null
      return groups.map((g) => {
        const bec = g.filter((a) => a.type === 'BEC' || a.type === 'Spoofing')
        return {
          entity: `${g[0].username ? `account ${g[0].username}` : `host ${g[0].hostname}`}`,
          entityKey: `${g[0].username ? 'user' : 'host'}:${g[0].username || g[0].hostname}`,
          eventIds: bec.map((a) => a.id).slice(0, 12),
          detail: `${bec.length} impersonation event(s) against one target`,
        }
      })
    },
  },
]

/* ============================================================
   Runner
   ============================================================ */

export function ruleWindowMs(rule: IoaRule, mode: RuleMode): number {
  const mult = mode === 'quiet' ? 0.75 : mode === 'aggressive' ? 1.5 : 1
  return rule.windowMin * 60_000 * mult
}

export function ruleMinEvents(rule: IoaRule, mode: RuleMode): number {
  if (mode === 'quiet') return rule.minEvents + 1
  if (mode === 'aggressive') return Math.max(1, rule.minEvents - 1)
  return rule.minEvents
}

/** Deterministic bucket key for an IOA window so dismissals expire cleanly across windows. */
export function windowKeyOf(isoTs: string, windowMin: number): string {
  const ms = new Date(isoTs).getTime()
  const bucketMs = Math.max(1, windowMin) * 60_000
  if (Number.isNaN(ms)) return '0'
  return String(Math.floor(ms / bucketMs))
}

function scoreMatch(rule: IoaRule, events: AlertView[], mode: RuleMode): number {
  let score = events.reduce((acc, a) => acc + SEV_W[a.severity], 0)
  score += Math.min(16, intelHostileCount(events) * 8)
  if (events.some((a) => a.chainId)) score += 6
  if (mode === 'aggressive') score -= 10
  if (mode === 'quiet') score += 5
  return Math.max(5, Math.min(100, Math.round(score)))
}

export interface IoaEvaluateOptions {
  configs?: IoaConfigs
  nowMs?: number
}

/** Correlate the current alert window into IOA matches. Pure — no I/O. */
export function evaluateIoa(alerts: AlertView[], opts: IoaEvaluateOptions = {}): IoaMatch[] {
  const nowMs = opts.nowMs ?? Date.now()
  const matches: IoaMatch[] = []

  for (const rule of IOA_RULES) {
    const cfg = opts.configs?.[rule.id] ?? {}
    if (cfg.enabled === false) continue
    const mode = cfg.mode ?? 'balanced'
    const windowMs = ruleWindowMs(rule, mode)
    const minEvents = ruleMinEvents(rule, mode)

    const inWindow = alerts.filter((a) => {
      const dt = ageMs(a, nowMs)
      return dt >= 0 && dt <= windowMs
    })
    if (inWindow.length < Math.max(1, minEvents)) continue

    let raw: IoaMatchCore | IoaMatchCore[] | null = null
    try {
      raw = rule.evaluate({ alerts: inWindow, windowMs, nowMs })
    } catch {
      raw = null // a rule must never break the view
    }
    if (!raw) continue
    const cores = Array.isArray(raw) ? raw : [raw]
    const roundedWinMin = Math.round(windowMs / 60_000)

    for (const core of cores) {
      const idSet = new Set(core.eventIds)
      const events = inWindow
        .filter((a) => idSet.has(a.id))
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      if (events.length < 1) continue
      // rule promised a multi-event behavior — respect the floor
      if (events.length < minEvents) continue

      const first = events[0]
      const last = events[events.length - 1]
      matches.push({
        ...core,
        ruleId: rule.id,
        ruleName: rule.name,
        severity: rule.severity,
        mitre: rule.mitre,
        windowMin: roundedWinMin,
        score: scoreMatch(rule, events, mode),
        firstSeen: first.createdAt,
        lastSeen: last.createdAt,
        windowKey: windowKeyOf(last.createdAt, roundedWinMin),
        events: events.map((a) => ({ alert: a })),
        intelHostile: intelHostileCount(events),
      })
    }
  }

  // highest score first, then most recent activity
  matches.sort((a, b) => b.score - a.score || new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime())
  return matches
}

/* ============================================================
   Analyst feedback state (localStorage-backed, payload-free)
   ============================================================ */

const STATE_KEY = 'ioa-analyst-state-v1'
const RULES_KEY = 'ioa-rule-configs-v1'

export interface StoredMatchState { state: MatchState; t: number }

export function loadMatchStates(): Record<string, StoredMatchState> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = JSON.parse(window.localStorage.getItem(STATE_KEY) ?? '{}') as Record<string, StoredMatchState>
    const now = Date.now()
    const pruned: Record<string, StoredMatchState> = {}
    for (const [k, v] of Object.entries(raw)) {
      if (!v) continue
      // prevent permanent suppression of recurring entities after dismissal TTL expires
      if (v.state === 'dismissed' && typeof v.t === 'number' && now - v.t > DISMISS_TTL_MS) continue
      pruned[k] = v
    }
    return pruned
  } catch {
    return {}
  }
}

export function saveMatchState(matchId: string, state: MatchState): void {
  if (typeof window === 'undefined') return
  try {
    const all = loadMatchStates()
    if (state === 'open') delete all[matchId]
    else all[matchId] = { state, t: Date.now() }
    window.localStorage.setItem(STATE_KEY, JSON.stringify(all))
  } catch {
    /* private mode — session-only feedback */
  }
}

export function loadRuleConfigs(): IoaConfigs {
  if (typeof window === 'undefined') return {}
  try {
    return JSON.parse(window.localStorage.getItem(RULES_KEY) ?? '{}') as IoaConfigs
  } catch {
    return {}
  }
}

/* ============================================================
   v33: rule performance telemetry
   A tuned rule pack needs numbers: how often each rule fires,
   how many of those fires the analyst confirmed vs dismissed.
   The fire history is a localStorage ring buffer of
   matchId → first-seen timestamp (capped, self-pruning).
   ============================================================ */

const TELEMETRY_KEY = 'ioa-fire-history-v1'
const MAX_TELEMETRY = 800

/** matchId → first-seen epoch ms */
export type IoaFireHistory = Record<string, number>

export function loadFireHistory(): IoaFireHistory {
  if (typeof window === 'undefined') return {}
  try {
    return JSON.parse(window.localStorage.getItem(TELEMETRY_KEY) ?? '{}') as IoaFireHistory
  } catch {
    return {}
  }
}

/** Record newly-sighted matches (existing ids keep their original first-seen). */
export function recordIoaFires(matches: Array<IoaMatch>): void {
  if (typeof window === 'undefined') return
  try {
    const hist = loadFireHistory()
    let changed = false
    const now = Date.now()
    for (const m of matches) {
      const id = matchId(m.ruleId, m.entityKey, m.windowKey)
      if (hist[id] == null) {
        hist[id] = now
        changed = true
      }
    }
    if (!changed) return
    // cap the payload: keep the newest MAX_TELEMETRY entries
    const entries = Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, MAX_TELEMETRY)
    window.localStorage.setItem(TELEMETRY_KEY, JSON.stringify(Object.fromEntries(entries)))
  } catch {
    /* private mode — telemetry is best-effort */
  }
}

export interface RuleTelemetry {
  /** total distinct matches ever recorded for the rule */
  fires: number
  /** distinct matches first sighted in the last 24h */
  fires24h: number
  confirmed: number
  dismissed: number
  /** confirmed / (confirmed + dismissed), or null with no verdicts yet */
  confirmRate: number | null
}

export function computeRuleTelemetry(): Record<string, RuleTelemetry> {
  const hist = loadFireHistory()
  const states = loadMatchStates()
  const cutoff = Date.now() - 24 * 3600 * 1000
  const byRule: Record<string, RuleTelemetry> = {}
  for (const [id, t] of Object.entries(hist)) {
    const ruleId = id.split('|')[0]
    const e = (byRule[ruleId] ??= { fires: 0, fires24h: 0, confirmed: 0, dismissed: 0, confirmRate: null })
    e.fires += 1
    if (t >= cutoff) e.fires24h += 1
  }
  for (const [id, st] of Object.entries(states)) {
    const ruleId = id.split('|')[0]
    const e = (byRule[ruleId] ??= { fires: 0, fires24h: 0, confirmed: 0, dismissed: 0, confirmRate: null })
    if (st.state === 'confirmed') e.confirmed += 1
    else if (st.state === 'dismissed') e.dismissed += 1
  }
  for (const e of Object.values(byRule)) {
    const decided = e.confirmed + e.dismissed
    e.confirmRate = decided ? e.confirmed / decided : null
  }
  return byRule
}

export function saveRuleConfigs(cfgs: IoaConfigs): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(RULES_KEY, JSON.stringify(cfgs))
  } catch {
    /* ignore */
  }
}

/** deterministic stable id for a match identity (pass windowKey to scope suppression to a window bucket) */
export function matchId(ruleId: string, entityKey: string, windowKey?: string): string {
  return windowKey ? `${ruleId}|${entityKey}|${windowKey}` : `${ruleId}|${entityKey}`
}
