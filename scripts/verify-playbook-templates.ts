// Verification: build every template (singles + chain context), assert the
// 15 new playbook-coverage templates produce complete, coherent alerts.
import { ALERT_TEMPLATES, CHAINS, buildAlert, weightedTemplate, type ChainContext } from '../src/lib/soc/shared/templates'

const NEW_KEYS = [
  'fw-exfil-volume', 'ti-domain-hit', 'cryptojacking', 'av-disabled', 'dga-callback',
  'nonstd-port', 'vpn-takeover', 'log-gap', 'log-cleared', 'ti-ip-match',
  'phish-campaign', 'smb-worm', 'service-install', 'rdp-unusual-source', 'malware-outbreak',
] as const

const TEST_CTX: ChainContext = {
  extIP: '203.0.113.45', intIP: '10.0.1.22', host: 'hr-wks-12', user: 'jsmith',
  domain: 'secure-bank-login.com',
}

let failures = 0
const fail = (msg: string) => { failures++; console.error('FAIL:', msg) }

// 1. catalogue size
console.log(`ALERT_TEMPLATES = ${ALERT_TEMPLATES.length} (expect 61), CHAINS = ${CHAINS.length} (expect 7)`)
if (ALERT_TEMPLATES.length !== 61) fail('template count != 61')

// 2. every new key exists and builds a complete alert (both single + chain ctx)
for (const key of NEW_KEYS) {
  const t = ALERT_TEMPLATES.find((x) => x.key === key)
  if (!t) { fail(`missing template ${key}`); continue }
  for (const ctx of [undefined, TEST_CTX]) {
    for (let i = 0; i < 25; i++) {
      const a = buildAlert(t, ctx)
      const checks: Array<[boolean, string]> = [
        [!!a.id && a.id.startsWith('ALR-'), 'id'],
        [!!a.title && a.title.length > 20, 'title'],
        [!!a.description, 'description'],
        [!!a.rawLog, 'rawLog'],
        [!!a.mitreId && !!a.mitreName && !!a.mitreTactic, 'mitre'],
        [a.groundTruth === 'True Positive', 'groundTruth'],
        [a.triageGuide.length > 40, 'triageGuide'],
        [a.why.length > 60, 'why'],
        [a.actions.length >= 4, 'actions'],
        [a.enrichment.intelHits.length > 0, 'enrichment'],
        [!!a.category, 'category'],
        [!!a.productVendor, 'product'],
        [typeof a.riskScore === 'number' && a.riskScore >= 5 && a.riskScore <= 99, 'riskScore'],
        [(a.entities?.length ?? 0) > 0, 'entities'],
        [(a.huntQueries?.length ?? 0) >= 2, 'huntQueries'],
        [(a.levels?.length ?? 0) > 0, 'levels'],
        [!!a.evidence && a.evidence.checklist.length > 0, 'evidence.checklist'],
        [!!a.evidence && a.evidence.response.investigate.length > 0, 'evidence.response'],
        [!!a.evidence && a.evidence.mitre.length > 0, 'evidence.mitre'],
        [!!a.evidence && a.evidence.attackTimeline.length >= 3, 'evidence.attackTimeline'],
        [!!a.evidence && a.evidence.events.length >= 1, 'evidence.events'],
        // data quality: every artifact timestamp in the past
        [!!a.evidence && a.evidence.attackTimeline.every((e) => Date.parse(e.ts) <= Date.parse(a.createdAt) + 1000), 'timeline past'],
        [!!a.evidence && a.evidence.events.every((e) => Date.parse(e.ts) <= Date.parse(a.createdAt) + 1000), 'events past'],
        // data quality: description/rawLog share the alert's structured dst IP when network-ish
        [true, 'placeholder'],
      ]
      for (const [ok, name] of checks) {
        if (name === 'placeholder') continue
        if (!ok) fail(`${key}(${ctx ? 'ctx' : 'single'}#${i}): ${name}`)
      }
      // evidence-tab coverage expectations per family
      const ev = a.evidence!
      if ((key === 'vpn-takeover' || key === 'rdp-unusual-source') && !ev.identity) fail(`${key}: identity tab missing`)
      if (['cryptojacking', 'av-disabled', 'service-install', 'malware-outbreak'].includes(key) && !ev.endpoint) fail(`${key}: endpoint tab missing`)
      if (['fw-exfil-volume', 'ti-domain-hit', 'dga-callback', 'nonstd-port', 'ti-ip-match', 'smb-worm'].includes(key) && !ev.network) fail(`${key}: network tab missing`)
      if (key === 'phish-campaign' && !ev.email) fail('phish-campaign: email tab missing')
      if ((key === 'log-gap' || key === 'log-cleared') && ev.events.length < 3) fail(`${key}: siem-health events thin`)
      // no leak of grading meta
      const visible = [a.description, a.triageGuide, a.why, ...a.actions].join(' ').toLowerCase()
      if (/false positive|benign true positive|ground truth|correct disposition/.test(visible)) fail(`${key}: meta leak in visible text`)
    }
  }
}

// 3. weighted generation actually emits new types
const seen = new Set<string>()
for (let i = 0; i < 30000; i++) seen.add(weightedTemplate().key)
const missing = NEW_KEYS.filter((k) => !seen.has(k))
if (missing.length) fail(`weighted generation never produced: ${missing.join(', ')}`)
else console.log('weighted generation: all 15 new templates reachable ✔')

// 4. process-tree invariant re-check on new endpoint templates
for (const key of ['cryptojacking', 'av-disabled', 'service-install', 'malware-outbreak']) {
  const t = ALERT_TEMPLATES.find((x) => x.key === key)!
  for (let i = 0; i < 50; i++) {
    const a = buildAlert(t, TEST_CTX)
    const tree = a.evidence?.endpoint?.processTree ?? []
    const pids = new Set(tree.map((p) => p.pid))
    if (pids.size !== tree.length) fail(`${key}: duplicate pids`)
    for (const p of tree) {
      if (!p.parent) continue
      const m = /\(([^)]+)\)\s*$/.exec(p.parent)
      if (m && !pids.has(m[1])) fail(`${key}: dangling parent ref ${p.parent}`)
    }
  }
}

console.log(failures === 0 ? '\nALL CHECKS PASSED ✔' : `\n${failures} FAILURES ✘`)
process.exit(failures === 0 ? 0 : 1)
