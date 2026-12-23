// ============================================================
// CyberRange SOC — Corporate-context builder (v77)
//
// The records a real analyst at a real company pivots through
// alongside the security telemetry: HR status, change tickets,
// the CMDB asset record, and prior SOC activity on the same
// entities. The records AGREE or DISAGREE with the alert's
// activity exactly the way company records do in a live SOC:
//
//   - a Benign-True-Positive activity usually has a COVERING
//     change ticket, an approved-travel note or a scheduled job
//     trail in the asset notes — authorization evidence exists
//     and the analyst who checks it finds it
//   - a True-Positive activity sometimes has a LOOKALIKE ticket
//     (covers a different window/host — does NOT cover this) or
//     none at all; HR status contradicts the observed geo
//   - the same infra/host/user priors teach "have we seen this
//     adversary before" — returning-actor context
//
// Every fact here is derived from the alert's own entities and
// ground truth, so the records can never contradict the story
// the evidence tabs tell.
// ============================================================

import type {
  AssetContext, ChangeRecord, CorpContext, HrContext, PriorActivity,
} from './ids'
import { rr, pick } from './ids'

/* ---------------- shared name pools ---------------- */

const MANAGERS = ['R. Whitfield', 'D. Okafor', 'M. Lindqvist', 'S. Parmenter', 'A. Duval', 'J. Castellanos', 'T. Nakamura']
const IT_OWNERS = ['it-ops: platform team', 'it-ops: endpoint team', 'cloud-eng: infra', 'it-ops: network team', 'app-eng: web team', 'sec-eng: detection team']
const BUSINESS_OWNERS = ['Finance Ops', 'Corporate IT', 'Sales Operations', 'Engineering', 'Customer Support', 'Legal & Compliance']

const DEPT_BY_TEMPLATE: Record<string, string> = {
  'phishing-attachment': 'Finance', 'phishing-url-click': 'Sales', 'bec': 'Finance', 'email-spoofing': 'Marketing',
  'marketing-blast': 'Marketing', 'malware-dropper': 'Sales', 'ransomware': 'Finance', 'suspicious-powershell': 'Engineering',
  'insider-usb': 'Engineering', 'data-exfil': 'Finance', 'mass-download': 'Sales', 'impossible-travel': 'Sales',
  'mfa-fatigue': 'Engineering', 'cloud-key': 'Engineering', 'public-storage': 'Engineering', 'container-escape': 'Engineering',
  'lateral-psexec': 'IT Operations', 'lateral-wmi': 'IT Operations', 'kerberoasting': 'IT Operations',
  'sqli': 'Engineering', 'xss': 'Engineering', 'dns-tunneling': 'Engineering', 'c2-beacon': 'Sales',
  'insider-privilege': 'Customer Support', 'rogue-account': 'IT Operations', 'offhours-admin-session': 'IT Operations',
  'log-cleared': 'IT Operations', 'backup-exfil-lookalike': 'IT Operations', 'patch-wave-fleet': 'IT Operations',
  'authorized-scan': 'Security Engineering', 'port-scan': 'Security Engineering', 'software-update-powershell': 'Engineering',
  'crm-quarter-export': 'Sales', 'mail-autoresponder-links': 'Customer Support', 'vpn-mfa-flaky': 'Sales',
  'usb-charge-mount': 'Marketing', 'onboarding-lockout': 'Human Resources', 'cryptojacking': 'Engineering',
  'devtools-api-testing': 'Engineering', 'api-abuse': 'Engineering', 'supply-chain': 'Engineering',
}

const TITLES: Record<string, string[]> = {
  Finance: ['Accounts Payable Specialist', 'Financial Analyst', 'Controller'],
  Sales: ['Account Executive', 'Sales Development Rep', 'Regional Sales Manager'],
  Marketing: ['Content Manager', 'Marketing Specialist', 'Brand Manager'],
  Engineering: ['Software Engineer II', 'DevOps Engineer', 'Staff Software Engineer'],
  'IT Operations': ['Systems Administrator', 'IT Support Technician', 'Infrastructure Engineer'],
  'Customer Support': ['Support Specialist', 'Support Team Lead'],
  'Human Resources': ['HR Coordinator', 'Recruiting Partner'],
  'Security Engineering': ['Security Engineer', 'Penetration Tester'],
}

function employeeNameFor(username: string): string {
  // j.okoro → J. Okoro (already title-ish); fallback passes through
  const m = /^([a-z])\.[a-z-]+$/.exec(username)
  if (m) {
    const last = username.slice(2)
    return `${m[1].toUpperCase()}. ${last.charAt(0).toUpperCase()}${last.slice(1)}`
  }
  if (username.startsWith('svc_')) return `Service: ${username}`
  return username.charAt(0).toUpperCase() + username.slice(1)
}

/* ---------------- asset criticality by template ---------------- */

function assetFor(key: string, hostname: string, role: string, zone: string): AssetContext {
  const tier0 = /dc-|domain controller/i.test(hostname) || key === 'kerberoasting' || key === 'log-cleared' || key === 'offhours-admin-session'
  const tier1 = ['ransomware', 'data-exfil', 'cloud-key', 'container-escape', 'sqli', 'xss', 'lateral-psexec', 'lateral-wmi', 'public-storage', 'supply-chain', 'fw-block-flood', 'ddos'].includes(key)
  const tier3 = /wks-|lt-|dev|staging|sandbox|test/i.test(hostname) || key === 'authorized-scan' || key === 'devtools-api-testing' || key === 'usb-charge-mount'
  const criticality: AssetContext['criticality'] = tier0 ? 'Tier-0' : tier1 ? 'Tier-1' : tier3 ? 'Tier-3' : 'Tier-2'
  const internetFacing = /DMZ|Edge|Internet/i.test(zone) || ['sqli', 'xss', 'api-abuse', 'ddos', 'port-scan', 'ssh-bruteforce'].includes(key)
  const restrictedData = ['ransomware', 'data-exfil', 'mass-download', 'insider-usb', 'bec', 'phishing-attachment'].includes(key)
  return {
    name: hostname,
    role,
    criticality,
    businessOwner: pick(BUSINESS_OWNERS),
    itOwner: pick(IT_OWNERS),
    dataClassification: restrictedData ? 'Restricted (PII/PCI/PHI)' : criticality === 'Tier-0' || criticality === 'Tier-1' ? 'Confidential' : 'Internal',
    environment: tier3 && /dev|staging|test/i.test(hostname) ? 'Development' : 'Production',
    exposure: internetFacing ? 'internet-facing (DMZ)' : 'internal only',
    patchedWithin: `patch cycle: ${pick(['monthly', 'quarterly', 'bi-weekly'])}, last ${rr(4, 38)} days ago`,
    notes: [
      `CMDB entry current as of last asset scan (${rr(2, 21)} days ago)`,
      criticality === 'Tier-0'
        ? 'Tier-0: changes require CAB approval + SOC notification for ANY admin-plane activity'
        : criticality === 'Tier-1'
          ? 'Tier-1: production business service — maintenance windows enforced'
          : 'Standard workstation/asset — endpoint baseline policy applies',
    ],
  }
}

/* ---------------- HR context ---------------- */

function hrFor(key: string, username: string, groundTruth: string): HrContext {
  const dept = DEPT_BY_TEMPLATE[key] ?? 'Corporate Services'
  const title = pick(TITLES[dept] ?? ['Operations Specialist'])
  const isService = username.startsWith('svc_')
  const isInsider = ['insider-usb', 'insider-privilege', 'data-exfil'].includes(key)
  // geo-sensitive templates: HR either knows about the travel or does not.
  const geoTemplate = ['impossible-travel', 'vpn-geo-change', 'cloud-suspicious-login', 'vpn-takeover', 'password-spray'].includes(key)
  // v77 contract: benign geo anomalies carry approved travel on file
  // (deterministic — the triage lesson is "check HR before doubting the
  // user"); true positives never do (the travel story does not exist).
  const travelApproved = groundTruth === 'Benign True Positive'
  const base: HrContext = {
    employee: employeeNameFor(username),
    title: isService ? 'Service account (non-human)' : title,
    department: isService ? 'IT Operations (system)' : dept,
    manager: pick(MANAGERS),
    site: 'HQ — Ashburn, US',
    hireDate: `${2015 + rr(0, 10)}-${String(rr(1, 12)).padStart(2, '0')}-${String(rr(1, 28)).padStart(2, '0')}`,
    status: 'active — on site',
    flags: [],
  }
  if (isService) {
    base.flags.push('service account — owning team must confirm scheduled activity', 'no HR record: check with the registered system owner')
    return base
  }
  if (geoTemplate) {
    if (travelApproved) {
      base.status = 'active — approved travel'
      base.travelNote = `approved travel: ${pick(['Frankfurt, DE', 'Singapore', 'São Paulo, BR', 'Sydney, AU', 'Toronto, CA'])}, ${pick(['Mon–Thu this week', 'this week (conference)', 'returning Friday'])} — filed and approved`
    } else {
      base.status = rr(0, 9) < 5 ? 'active — remote' : 'active — on site'
      base.travelNote = 'no travel on file — HR has NO approved travel matching this location'
      base.flags.push('observed geo does not match any filed travel (verify via SOC manager before contacting the employee)')
    }
  }
  if (isInsider && groundTruth === 'True Positive') {
    base.flags.push(pick(['notice period ends in 2 weeks (insider signal — route via SOC manager)', 'performance-improvement plan active (HR-gated, verify via SOC manager)']))
  } else if (isInsider) {
    base.flags.push('still active, no separation indicators on file')
  }
  if (key === 'onboarding-lockout') {
    base.hireDate = `${2026}-${String(rr(8, 11)).padStart(2, '0')}-${String(rr(1, 28)).padStart(2, '0')}`
    base.flags.push('new hire — first 2 weeks (MFA enrollment helpdesk spike is expected)')
  }
  if (key === 'batch-logins' || key === 'new-hire-anomaly') {
    base.flags.push('department onboarding wave this month — HR confirms 6 new starters')
  }
  return base
}

/* ---------------- change tickets ---------------- */

function changesFor(key: string, hostname: string, groundTruth: string): ChangeRecord[] {
  const out: ChangeRecord[] = []
  const benign = groundTruth === 'Benign True Positive'
  const chg = (id: number, title: string, window: string, covers: boolean, note: string): ChangeRecord =>
    ({ id: `CHG-${4020 + id}`, title, window, requester: pick(MANAGERS), approver: pick(['CAB (approved)', 'Emergency CAB (retro-approved)', 'CAB (approved)']), covers, note })

  // templates whose benign story is scheduled/authorized work.
  // v215 (A1): the new benign twins + the lookalike TICKET-side of the
  // new attack templates — a listed ATTACK key with TP truth gets the
  // lookalike window (does-not-cover), the benign twin gets the
  // covering record. That is the whole evidence-tension mechanism.
  const scheduledWork: Record<string, string> = {
    'software-update-powershell': 'Deploy workstation update package via PowerShell',
    'patch-wave-fleet': 'Monthly endpoint patch wave (fleet-wide)',
    'backup-exfil-lookalike': 'Nightly backup consolidation to off-site vault',
    'admin-psexec-legit': 'Remote management tooling rollout (PsExec baseline)',
    'authorized-scan': 'Quarterly vulnerability scan — authorized ranges',
    'legacy-scanner-bug': 'Legacy scanner replacement (staged)',
    'offhours-admin-session': 'Planned maintenance: admin session window',
    'log-cleared': 'Log rotation policy change (SIEM team)',
    'container-escape': 'Node pool upgrade (K8s 1.29)',
    'fw-block-flood': 'Firewall policy push — edge ruleset refresh',
    // ---- v215 finance (bfsi) ----
    'payout-api-velocity-nocturne': 'Partner settlement batch window extension (evening)',
    'whitelisted-payout-fraud': 'Partner settlement batch window (whitelisted lane)',
    'penny-drop-weekend': 'Beneficiary verification batch — weekend sweep',
    'ben-eod-settlement-cr': 'EOD settlement batch — approved window (pay-switch)',
    'ben-vapt-bola-whitelisted': 'Authorised VAPT engagement — statement API in scope (vendor range)',
    'ben-treasury-regexport': 'Treasury regulatory export — fortnightly filing',
    'ben-teller-bulk-pii-cr': 'Branch quarterly audit — statement sampling (seeded)',
    'ben-recon-batch-rerun': 'Reconciliation retry window — settlement leg repair',
    // ---- v215 appsec/cloud ----
    'ben-terraform-iam-deploy': 'Terraform IAM deploy via CI (merged plan)',
    'ben-partner-api-burst': 'Partner integration UAT load window (agreed)',
    'ben-analytics-migration-s3': 'Analytics re-platform — storage migration (CR)',
    'ben-chaos-drill-terminated': 'Chaos drill — staging cell termination plan',
    // ---- v215 AI ----
    'ben-approved-ai-automation': 'Approved enterprise AI copilot — support digest (policy envelope)',
    'ben-ai-load-eval': 'Model capacity evaluation — scheduled window',
    'ben-redteam-llm-eval': 'Purple-team LLM robustness eval — window + corpus approved',
    // ---- v215 endpoint / OT / MNC ----
    'ben-sccm-intune-powershell': 'Patch Tuesday — SCCM fleet wave (monthly)',
    'ben-purple-team-canary': 'Purple-team exercise window (canary-tagged detections)',
    'ben-helpdesk-reset-verified': 'VIP MFA reset — verified callback (ITSM approved)',
    'ben-ot-vendor-window': 'OT vendor maintenance window — badge + ticket on file',
    'ben-backup-sweep-night': 'Nightly backup sweep — estate-wide window',
    'ben-vuln-scan-authorized': 'Quarterly vulnerability scan — registered appliance ranges',
  }
  if (scheduledWork[key]) {
    if (benign) {
      out.push(chg(rr(1, 400), scheduledWork[key], `${pick(['Mon', 'Tue', 'Wed', 'Thu', 'Sun'])} 0${rr(1, 4)}:00–0${rr(4, 6)}:00 UTC (approved, this week)`, true,
        'window and target list match this activity — authorization confirmed'))
    } else {
      // lookalike ticket: same flavor, does NOT cover this activity
      out.push(chg(rr(1, 400), scheduledWork[key], `${pick(['Mon', 'Tue', 'Wed'])} 02:00–04:00 UTC (approved, LAST week)`, false,
        `window closed before this activity; target list does not include ${hostname}`))
    }
  }
  // endpoint execution templates: a covering ticket only for BTP
  if (['suspicious-powershell', 'malware-dropper', 'registry-autorun', 'persistence-sched-task'].includes(key) && benign) {
    out.push(chg(rr(1, 400), 'Endpoint hardening pilot — scripted remediation', 'this week (approved)', true,
      'signed script from the platform team executes exactly this pattern on pilot hosts'))
  }
  // identity templates: never a ticket for attacker logins
  if (['impossible-travel', 'mfa-fatigue', 'password-spray', 'vpn-takeover'].includes(key)) {
    if (benign) out.push(chg(rr(1, 400), 'Identity migration — staged re-auth wave', 'this week (approved)', true, 'staged re-authentication expected from travel locations'))
    else out.push(chg(rr(1, 400), 'Identity migration — staged re-auth wave', 'next week (approved, not started)', false, 'migration has not begun — no ticket covers foreign-geo sign-ins'))
  }
  // cloud: CI key rotation tickets
  if (key === 'cloud-key' || key === 'public-storage') {
    if (benign) out.push(chg(rr(1, 400), 'CI pipeline key rotation (quarterly)', 'yesterday (completed)', true, 'rotation completed — new key in use from the registered runner ASN'))
    else out.push(chg(rr(1, 400), 'CI pipeline key rotation (quarterly)', 'scheduled next month', false, 'rotation has not run — the exposed key should not appear from this ASN'))
  }
  return out
}

/* ---------------- prior activity ---------------- */

function priorsFor(key: string, groundTruth: string, srcIP: string, hostname: string, username: string): PriorActivity[] {
  const out: PriorActivity[] = []
  const push = (when: string, what: string, outcome: string, sameEntity: string) => out.push({ when, what, outcome, sameEntity })
  const tp = groundTruth === 'True Positive'

  if (tp) {
    // returning actor: same attacker infra seen before
    push('11 days ago', `Low-severity proxy block: same destination ASN (${srcIP.split('.').slice(0, 2).join('.')}.x) hit a download-crystal pattern`, 'closed — blocked at proxy, no host follow-up', `attacker infra ${srcIP}`)
    push('5 weeks ago', 'Phishing campaign wave (finance-themed) — 14 messages purged', 'closed — mail purge + credential reset for 3 users', 'same campaign family (finance theme)')
  } else if (groundTruth === 'Benign True Positive') {
    push('last month', `Same pattern from ${hostname} during the scheduled window`, 'closed benign — matched the change record', `host ${hostname}`)
  } else {
    // false positives repeat — that's WHY the rule is noisy
    push('9 days ago', 'Same rule fired on the same team during batch work', 'closed FP — rule tuning ticket OPEN (RT-1183)', `host ${hostname}`)
    push('4 weeks ago', 'Same rule fired after a vendor update', 'closed FP — vendor behavior confirmed', `user ${username}`)
  }
  if (['impossible-travel', 'vpn-geo-change'].includes(key)) {
    push('7 weeks ago', `Impossible-travel alert for ${username} during the approved conference trip`, tp ? 'closed benign — travel verified' : 'closed benign — travel verified (check before assuming)', `user ${username}`)
  }
  return out.slice(0, rr(2, 3))
}

/* ---------------- peer baseline ---------------- */

function peerBaselineFor(key: string, dept: string): string | undefined {
  const map: Record<string, string> = {
    'crm-quarter-export': `3 of 6 ${dept.toLowerCase()} analysts run bulk exports at quarter close — volume matches peers`,
    'mass-download': `peak download hours for ${dept.toLowerCase()}: end of month; current volume is 4× the peer median`,
    'software-update-powershell': 'update scripts fleet-visible: 214 workstations show the same pattern this morning',
    'patch-wave-fleet': 'fleet telemetry: 87% of workstations show the patch wave in the same window',
    'mail-autoresponder-links': 'autoresponder bursts tracked org-wide: 12 mailboxes in the last week, all benign',
    'vpn-mfa-flaky': 'IdP health: push-MFA latency elevated for 40 min (provider incident INC-8871) — retry wave explains the failures',
    'batch-logins': 'peer group: 5 colleagues signed in from the same VPN egress in the same window (normal)',
    'cryptojacking': 'cloud cost anomaly board: no other project shows compute spikes (isolated to this identity)',
    'dns-tunneling': 'resolver baseline: this host\'s query volume is 30× the workgroup median',
    'c2-beacon': 'workgroup baseline: no peer workstation shows periodic egress to this ASN',
    'insider-usb': 'DLP policy: USB mounts are blocked org-wide except Engineering (hardware-token exemption list)',
  }
  return map[key]
}

/* ---------------- main builder ---------------- */

export interface CorpInput {
  key: string                 // template key
  hostname: string
  username: string
  srcIP: string
  zone?: string
  role?: string               // asset role from KEY_META
  groundTruth: string         // 'True Positive' | 'False Positive' | 'Benign True Positive'
}

/** Build the corporate-context bundle for an alert. Deterministic per
 *  alert values (no extra RNG draws beyond the shared pools) so campaign
 *  stages and seeded replays stay coherent. */
export function buildCorpContext(inp: CorpInput): CorpContext {
  const { key, hostname, username, srcIP, groundTruth } = inp
  const dept = DEPT_BY_TEMPLATE[key] ?? 'Corporate Services'
  return {
    hr: hrFor(key, username, groundTruth),
    changes: changesFor(key, hostname, groundTruth),
    asset: assetFor(key, hostname, inp.role ?? 'Corporate asset', inp.zone ?? 'Internal corporate'),
    priors: priorsFor(key, groundTruth, srcIP, hostname, username),
    peerBaseline: peerBaselineFor(key, dept),
  }
}
