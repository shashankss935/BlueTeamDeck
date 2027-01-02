// ============================================================
// Academy Labs — SERVER-ONLY grading, hints and AI feedback.
// Never import this from a client component: hints, checks and
// rubric evidence keywords must not ship in the browser bundle.
//
// Guide contract (enforced by the route via serverGuideGate):
//   Guide ON  (learn/guided) — hints + AI feedback available.
//   Guide OFF / Solo / live certification — zero hints, zero
//   AI coaching. Grading still runs (a score is not coaching)
//   and the debrief is the per-check pass/fail after submit.
// AI feedback rides the existing provider ladder
// (NVIDIA → GLM → Kimi → MiniMax) through aiChatDetailed and
// always falls back to deterministic feedback, labelled honestly.
// ============================================================

import { ACADEMY_CAPSTONES, ACADEMY_LABS, capstoneById, labById } from './catalog'
import { runLabTool, type RunResult } from './engine'

export interface LabCheck {
  id: string
  label: string
  weight: number
  kind: 'resultContains' | 'resultExcludes' | 'resultCountAtLeast' | 'resultCountAtMost' | 'inputUses' | 'findingsMention'
  /** any-of needles (case-insensitive) */
  needles?: string[]
  count?: number
}

interface LabGrading {
  hints: string[]
  checks: LabCheck[]
}

const c = (id: string, label: string, weight: number, kind: LabCheck['kind'], needles?: string[], count?: number): LabCheck =>
  ({ id, label, weight, kind, needles, count })

export const LAB_GRADING: Record<string, LabGrading> = {
  'terminal-log-triage': {
    hints: [
      'Start with ls /cases, then read notes.txt before touching the log.',
      'grep failure /cases/auth.log pulls every failed logon in one command.',
      'Look at the last svc.backup line — check its action field carefully.',
    ],
    checks: [
      c('explored', 'Explored the case files', 20, 'resultContains', ['notes.txt', 'auth.log']),
      c('grepped', 'Filtered failures with grep', 25, 'inputUses', ['grep']),
      c('account', 'Findings name the targeted account', 20, 'findingsMention', ['svc.backup']),
      c('source', 'Findings name the source address', 15, 'findingsMention', ['203.0.113.77']),
      c('success', 'Findings state an attempt eventually succeeded', 20, 'findingsMention', ['success', 'succeeded', 'eventually']),
    ],
  },
  'spl-password-spray': {
    hints: [
      'Filter first: index=auth action=failure narrows to the noise you care about.',
      'stats count by user turns 60 events into one row per account.',
      'sort -count puts the sprayed account on top; check src_ip next.',
    ],
    checks: [
      c('ran', 'Search returned the sprayed account', 30, 'resultContains', ['svc.backup']),
      c('stats', 'Used stats aggregation', 20, 'inputUses', ['stats']),
      c('account', 'Findings name the account', 15, 'findingsMention', ['svc.backup']),
      c('source', 'Findings name the source', 15, 'findingsMention', ['203.0.113.77', 'vpn']),
      c('reasoning', 'Findings explain why it is not user error', 20, 'findingsMention', ['spray', 'brute', 'repeated', 'many failures', '17', '18']),
    ],
  },
  'spl-proxy-exfil': {
    hints: [
      'method=POST is the first cut — normal browsing here is GET.',
      'Add bytes_out>100000 to drop anything small, or stats by user.',
      'One user, one destination, megabytes — quantify it in findings.',
    ],
    checks: [
      c('ran', 'Search isolated the exfiltration traffic', 30, 'resultContains', ['pastebin-mirror', 's.nguyen']),
      c('filtered', 'Filtered on method or volume', 20, 'inputUses', ['post', 'bytes_out']),
      c('user', 'Findings name the user', 15, 'findingsMention', ['s.nguyen']),
      c('dest', 'Findings name the destination', 15, 'findingsMention', ['pastebin-mirror']),
      c('next', 'Findings give a next action', 20, 'findingsMention', ['isolate', 'block', 'disable', 'escalate', 'contain', 'interview']),
    ],
  },
  'kql-impossible-travel': {
    hints: [
      'SigninLogs | where RiskLevel == "high" is the fastest cut.',
      'Add and ResultType == 0 to keep only successful sign-ins.',
      'Project UserPrincipalName, Country, IPAddress for the report.',
    ],
    checks: [
      c('ran', 'Query returned the high-risk sign-ins', 30, 'resultContains', ['m.petrova']),
      c('where', 'Used a where filter', 15, 'inputUses', ['where']),
      c('user', 'Findings name the user', 15, 'findingsMention', ['m.petrova']),
      c('geo', 'Findings name the anomalous country or IP', 20, 'findingsMention', ['brazil', 'br', '203.0.113.201']),
      c('contain', 'Findings recommend containment', 20, 'findingsMention', ['revoke', 'reset', 'disable', 'mfa', 'block']),
    ],
  },
  'kql-process-tree': {
    hints: [
      'where Image contains "powershell" shows three PowerShells — only one is evil.',
      'Add and ParentImage contains "WINWORD" to isolate the document-spawned shell.',
      'Then search ParentImage contains "powershell" to see what it launched.',
    ],
    checks: [
      c('ran', 'Query found the malicious PowerShell', 30, 'resultContains', ['-enc', 'winword']),
      c('parent', 'Used parent-process reasoning', 20, 'inputUses', ['parentimage']),
      c('chain', 'Findings describe the chain', 25, 'findingsMention', ['winword', 'invoice', 'rundll32', 'certutil']),
      c('host', 'Findings name host and user', 25, 'findingsMention', ['ws-fin-014', 'a.rahman']),
    ],
  },
  'pcap-dns-tunnel': {
    hints: [
      'dns.qry.name contains "tunnel" isolates the encoded subdomains.',
      'frame.len > 500 separates bulk DNS from ordinary lookups.',
      'Combine them: dns.qry.name contains "tunnel" && frame.len > 500.',
    ],
    checks: [
      c('ran', 'Filter isolated tunnelling queries', 35, 'resultContains', ['tunnel.example.net']),
      c('precise', 'Filter excluded normal lookups', 15, 'resultExcludes', ['updates.example.net', 'docs.example.org']),
      c('domain', 'Findings name the domain', 15, 'findingsMention', ['tunnel.example.net']),
      c('host', 'Findings name the internal host', 15, 'findingsMention', ['10.20.4.31']),
      c('why', 'Findings explain the tunnelling signal', 20, 'findingsMention', ['encoded', 'long subdomain', 'large', 'txt', 'exfil']),
    ],
  },
  'pcap-http-post': {
    hints: [
      'http.request.method == "POST" is the whole first cut.',
      'Check frame.len — these are not small form posts.',
      'Compare ip.src with the DNS tunnelling host.',
    ],
    checks: [
      c('ran', 'Filter isolated the POSTs', 35, 'resultContains', ['198.51.100.77']),
      c('method', 'Filtered on the HTTP method', 15, 'inputUses', ['http.request.method']),
      c('dest', 'Findings name the destination', 15, 'findingsMention', ['198.51.100.77']),
      c('host', 'Findings name the source host', 15, 'findingsMention', ['10.20.4.31']),
      c('action', 'Findings give a network action', 20, 'findingsMention', ['block', 'isolate', 'proxy', 'firewall', 'quarantine']),
    ],
  },
  'sigma-encoded-powershell': {
    hints: [
      'Selection fields indent six spaces under selection:.',
      'Image|endswith: \'\\powershell.exe\' plus CommandLine|contains: \'-enc\'.',
      'The build script uses -File and Get-Service has no flags — your rule should spare both.',
    ],
    checks: [
      c('matched', 'Rule matched the encoded PowerShell', 40, 'resultContains', ['ws-fin-014', '-enc']),
      c('precise', 'Rule spared benign PowerShell', 25, 'resultExcludes', ['build.ps1', 'get-service']),
      c('count', 'Rule matched exactly the malicious event', 15, 'resultCountAtMost', undefined, 1),
      c('tuning', 'Findings include a tuning idea', 20, 'findingsMention', ['tuning', 'allowlist', 'filter', 'false positive', 'parent']),
    ],
  },
  'sigma-certutil-download': {
    hints: [
      'Image|endswith: \'\\certutil.exe\' anchors the LOLBin.',
      'CommandLine|contains: \'-urlcache\' is the download flag; -split and -f help too.',
      'Only one event in the dataset should match.',
    ],
    checks: [
      c('matched', 'Rule matched the certutil download', 40, 'resultContains', ['certutil', '198.51.100.77']),
      c('count', 'Rule matched exactly one event', 20, 'resultCountAtMost', undefined, 1),
      c('context', 'Findings name host, user or URL', 20, 'findingsMention', ['ws-fin-014', 'a.rahman', '198.51.100.77']),
      c('hunt', 'Findings say where else to hunt', 20, 'findingsMention', ['hunt', 'proxy', 'dns', 'other hosts', 'fleet', 'estate']),
    ],
  },
  'yara-webshell': {
    hints: [
      'The shell reads $_REQUEST and passes it to system( — key on both.',
      'all of them is stricter than any of them; strict wins here.',
      'nocase keeps the rule working if the actor changes capitalisation.',
    ],
    checks: [
      c('matched', 'Rule matched the webshell', 40, 'resultContains', ['shell.php']),
      c('precise', 'Rule spared benign files', 25, 'resultExcludes', ['invoice_viewer', 'readme', 'photo']),
      c('count', 'Rule matched exactly one file', 15, 'resultCountAtMost', undefined, 1),
      c('next', 'Findings give a collection next step', 20, 'findingsMention', ['collect', 'logs', 'image', 'preserve', 'hunt', 'web root', 'access log']),
    ],
  },
  'yara-loader': {
    hints: [
      'virtualalloc + payload.bin describes behaviour, not a filename.',
      'The download URL is a strong string but easy for an actor to rotate.',
      'all of them avoids matching the PowerShell updater by accident.',
    ],
    checks: [
      c('matched', 'Rule matched the loader', 40, 'resultContains', ['loader.bin']),
      c('precise', 'Rule spared other files', 20, 'resultExcludes', ['shell.php', 'update.ps1', 'invoice_viewer']),
      c('ioc', 'Findings name the indicator', 20, 'findingsMention', ['198.51.100.77', 'payload.bin']),
      c('evasion', 'Findings discuss evasion or hardening', 20, 'findingsMention', ['evade', 'evasion', 'obfuscat', 'rotate', 'harden', 'hex', 'import']),
    ],
  },
  'dfir-persistence': {
    hints: [
      'cat /cases/artifacts/persistence.txt holds four artifacts — one is legitimate.',
      'The RunKey value points into %TEMP% — that is the persistence.',
      'Prefetch and ShimCache prove execution; existence alone does not.',
    ],
    checks: [
      c('read', 'Read the persistence evidence', 25, 'resultContains', ['runkey', 'rundll32']),
      c('mechanism', 'Findings name the persistence mechanism', 25, 'findingsMention', ['run key', 'runkey', 'registry', 'hkcu']),
      c('executed', 'Findings prove execution', 25, 'findingsMention', ['prefetch', 'shimcache', 'executed', 'run count']),
      c('benign', 'Findings clear the legitimate task', 25, 'findingsMention', ['defrag', 'legitimate', 'benign', 'scheduleddefrag']),
    ],
  },
  'dfir-timeline': {
    hints: [
      'browser.txt gives the download time; process-tree.txt gives the chain.',
      'sha256sum /cases/iocs.txt produces the hash your report should cite.',
      'Order matters: download 09:01, shell 09:03, persistence 09:04, certutil 09:09.',
    ],
    checks: [
      c('evidence', 'Pulled browser and process evidence', 25, 'resultContains', ['invoice.docm']),
      c('hash', 'Hashed the IOC list', 20, 'inputUses', ['sha256sum']),
      c('timeline', 'Findings give an ordered timeline', 30, 'findingsMention', ['09:01', '09:03', 'download', 'powershell']),
      c('iocs', 'Findings list IOCs to block', 25, 'findingsMention', ['198.51.100.77', 'upd.dll', 'invoice.docm', 'tunnel']),
    ],
  },
}

export interface CheckOutcome { id: string; label: string; weight: number; passed: boolean; earnedRatio?: number }
export interface GradeOutcome {
  ok: boolean
  error?: string
  score: number
  passed: boolean
  checks: CheckOutcome[]
  run: RunResult | null
  feedback: string
  feedbackSource: string
}

function checkPassed(check: LabCheck, input: string, findings: string, run: RunResult): boolean {
  const resultText = JSON.stringify(run.rows).toLowerCase()
  const has = (text: string) => (check.needles ?? []).some((n) => text.includes(n.toLowerCase()))
  switch (check.kind) {
    case 'resultContains': return run.ok && has(resultText)
    case 'resultExcludes': return run.ok && !has(resultText)
    case 'resultCountAtLeast': return run.ok && run.rows.length >= (check.count ?? 1)
    case 'resultCountAtMost': return run.ok && run.rows.length <= (check.count ?? 1) && run.rows.length >= 1
    case 'inputUses': return has(input.toLowerCase())
    case 'findingsMention': return has(findings.toLowerCase())
  }
}

export function deterministicFeedback(title: string, score: number, checks: CheckOutcome[]): string {
  const missed = checks.filter((x) => !x.passed)
  if (!missed.length) return `Strong work on ${title} — every check passed (${score}/100). Write up what you did while it is fresh; that note is your interview story.`
  const lines = missed.map((m) => `• ${m.label} (${m.weight} pts) — revisit this before resubmitting.`).join('\n')
  return `You scored ${score}/100 on ${title}. Still to earn:\n${lines}\nFix one check at a time, re-run, and resubmit — partial credit is kept per check.`
}

export function gradeLab(labId: string, input: string, findings: string): GradeOutcome {
  const lab = labById(labId)
  const grading = LAB_GRADING[labId]
  if (!lab || !grading) return { ok: false, error: 'Unknown lab.', score: 0, passed: false, checks: [], run: null, feedback: '', feedbackSource: 'deterministic' }
  const run = runLabTool(lab.tool, input.slice(0, 8000), lab.datasetId)
  const checks = grading.checks.map((check) => ({
    id: check.id, label: check.label, weight: check.weight,
    passed: checkPassed(check, input, findings, run),
  }))
  const total = checks.reduce((s, x) => s + x.weight, 0) || 1
  const earned = checks.filter((x) => x.passed).reduce((s, x) => s + x.weight, 0)
  const score = Math.round((earned / total) * 100)
  return {
    ok: true, score, passed: score >= 70, checks, run,
    feedback: deterministicFeedback(lab.title, score, checks),
    feedbackSource: 'deterministic',
  }
}

export function labHints(labId: string): string[] | null {
  return LAB_GRADING[labId]?.hints ?? null
}

// ------------------------------------------------------------------
// Capstone rubric grading — evidence-keyword scoring per criterion.
// Deterministic and auditable: a criterion earns its weight in
// proportion to the evidence groups the report actually covers.
// ------------------------------------------------------------------

/** criterion id → evidence groups; each group is any-of needles */
const CAPSTONE_EVIDENCE: Record<string, Record<string, string[][]>> = {
  'capstone-l1-shift': {
    summary: [['severity', 'critical', 'high'], ['escalat', 'handover', 'shift lead']],
    evidence: [['svc.backup'], ['203.0.113.77'], ['invoice.docm', 'winword'], ['4625', 'failures']],
    classification: [['true positive', 'malicious', 'real attack'], ['false positive', 'benign', 'normal logon', 'noise']],
    escalation: [['disable', 'reset password', 'lock'], ['isolate', 'block'], ['escalate', 'level 2', 'l2']],
    handover: [['open question', 'next check', 'follow up', 'pending'], ['timeline', 'times', 'overnight']],
  },
  'capstone-l2-intrusion': {
    timeline: [['invoice.docm', 'download'], ['powershell', '-enc', 'encoded'], ['rundll32', 'persistence', 'run key'], ['certutil'], ['proxy', 'post', 'exfil']],
    scope: [['ws-fin-014'], ['a.rahman'], ['other hosts', 'fleet', 'estate', 'search', 'hunt']],
    containment: [['isolate'], ['persistence', 'run key', 'remove'], ['reset', 'revoke'], ['block']],
    impact: [['bytes', 'mb', 'megabyte', 'volume'], ['pastebin-mirror', 'destination']],
    detection: [['sigma', 'yara', 'spl', 'kql', 'rule', 'query'], ['alert', 'detect', 'monitor']],
  },
  'capstone-l3-hunt': {
    hypothesis: [['hypothesis'], ['data source', 'telemetry', 'dataset', 'logs']],
    hunt: [['query', 'filter', 'spl', 'kql'], ['pivot'], ['negative', 'no other', 'not found', 'ruled out']],
    forensics: [['prefetch', 'shimcache'], ['run key', 'persistence'], ['executed']],
    detection: [['sigma'], ['yara'], ['false positive', 'tuning', 'allowlist']],
    risk: [['residual', 'remaining risk', 'limit'], ['next hunt', 'follow-up hunt', 'future']],
  },
  'capstone-networking': {
    dns: [['tunnel.example.net'], ['frame.len', 'large', 'oversized', '940'], ['dns.qry.name', 'subdomain', 'encoded']],
    http: [['post'], ['198.51.100.77'], ['cleartext', 'plain http', 'unencrypted']],
    correlation: [['10.20.4.31'], ['same host', 'same source', 'both channels']],
    controls: [['block'], ['dns', 'resolver', 'egress'], ['proxy', 'firewall'], ['alert', 'threshold', 'monitor']],
  },
  'capstone-cloud-identity': {
    timeline: [['m.petrova'], ['brazil', 'br'], ['germany', 'de', 'normal']],
    assessment: [['impossible travel'], ['high risk', 'risklevel', 'risk level'], ['exchange', 'mailbox']],
    containment: [['revoke', 'sessions'], ['reset'], ['mfa'], ['forwarding', 'inbox rule', 'rules']],
    policy: [['conditional access'], ['mfa', 'multifactor', 'multi-factor'], ['legacy auth', 'compliant device', 'risk-based']],
  },
  'capstone-detection': {
    coverage: [['powershell'], ['certutil'], ['dns', 'tunnel', 'office', 'winword']],
    precision: [['false positive'], ['build.ps1', 'benign', 'get-service', 'normal dns'], ['test', 'matched', 'spared']],
    triage: [['level 1', 'l1', 'triage'], ['isolate', 'escalate', 'first']],
    lifecycle: [['tuning'], ['owner', 'review', 'cadence'], ['drift', 'version', 'test']],
  },
  'capstone-cti': {
    ttps: [['phishing', 'lure', 'invoice'], ['powershell'], ['persistence'], ['dns tunnel', 'tunnelling', 'exfiltration'], ['att&ck', 'mitre', 'technique']],
    indicators: [['198.51.100.77', '203.0.113.77'], ['confidence'], ['expiry', 'expire', 'shelf life']],
    inference: [['inference', 'assess', 'likely'], ['observed', 'observation'], ['attribution', 'cannot attribute', 'unknown actor']],
    collection: [['collect', 'collection'], ['requirement', 'gap', 'next']],
  },
}

export function gradeCapstone(capstoneId: string, report: string): GradeOutcome {
  const capstone = capstoneById(capstoneId)
  const evidence = CAPSTONE_EVIDENCE[capstoneId]
  if (!capstone || !evidence) return { ok: false, error: 'Unknown capstone.', score: 0, passed: false, checks: [], run: null, feedback: '', feedbackSource: 'deterministic' }
  const text = report.toLowerCase()
  const words = report.trim().split(/\s+/).filter(Boolean).length
  const checks: CheckOutcome[] = capstone.rubric.map((criterion) => {
    const groups = evidence[criterion.id] ?? []
    const covered = groups.filter((g) => g.some((n) => text.includes(n))).length
    // A report under 150 words cannot evidence a capstone, however
    // many keywords it stuffs.
    const ratio = groups.length && words >= 150 ? covered / groups.length : 0
    return {
      id: criterion.id,
      label: `${criterion.label} — ${covered}/${groups.length} evidence groups covered`,
      weight: criterion.weight,
      passed: ratio >= 0.99,
      earnedRatio: ratio,
    }
  })
  const total = checks.reduce((s, x) => s + x.weight, 0) || 1
  const earned = checks.reduce((s, x) => s + x.weight * (x.earnedRatio ?? (x.passed ? 1 : 0)), 0)
  const score = Math.round((earned / total) * 100)
  const feedback = words < 150
    ? `Your report is ${words} words — a capstone report needs at least 150 words of real analysis before evidence scoring applies. Use the deliverable sections as headings and cite evidence under each.`
    : deterministicFeedback(capstone.title, score, checks)
  return { ok: true, score, passed: score >= capstone.passMark, checks, run: null, feedback, feedbackSource: 'deterministic' }
}

// ------------------------------------------------------------------
// AI feedback — Guide ON only (route enforces), ladder + fallback
// ------------------------------------------------------------------

export async function aiFeedback(args: {
  title: string
  score: number
  checks: CheckOutcome[]
  submissionExcerpt: string
  userId?: string
  userRole?: string | null
  isGuest?: boolean
  budgetChecked?: boolean
}): Promise<{ feedback: string; source: string }> {
  const fallback = deterministicFeedback(args.title, args.score, args.checks)
  try {
    const { aiChatDetailed } = await import('../ai')
    const missed = args.checks.filter((x) => !x.passed).map((x) => x.label).join('; ') || 'none'
    const result = await aiChatDetailed({
      system: 'You are a SOC Academy tutor giving feedback on a simulated training lab. Be specific, kind and brief (under 180 words). Never invent evidence the learner did not cite. The deterministic score is final; do not re-grade.',
      user: `Lab/capstone: ${args.title}\nDeterministic score: ${args.score}/100\nChecks not yet earned: ${missed}\nLearner submission excerpt:\n${args.submissionExcerpt.slice(0, 3000)}\n\nGive feedback: what was strong, the single most valuable fix, and one concrete next step.`,
      prefer: 'nvidia',
      guideMode: 'guided',
      timeoutMs: 30_000,
      userId: args.userId,
      userRole: args.userRole,
      isGuest: args.isGuest,
      budgetChecked: args.budgetChecked,
    })
    if (result.text?.trim()) {
      const source = result.provider === 'zai' ? 'glm' : (result.provider ?? 'deterministic')
      return { feedback: result.text.trim().slice(0, 4000), source }
    }
  } catch {
    // fall through to deterministic — feedback must never hard-fail
  }
  return { feedback: fallback, source: 'deterministic' }
}

export const LAB_COUNTS = { labs: ACADEMY_LABS.length, capstones: ACADEMY_CAPSTONES.length }
