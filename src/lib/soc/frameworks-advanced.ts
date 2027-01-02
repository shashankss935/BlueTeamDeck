// ============================================================
// BlueTeamDeck — Advanced Frameworks Engine (pure, client-safe)
//
// Powers the interactive teaching widgets inside the Framework Library:
//   • Cross-Framework Scenario Mapper ("One Attack Through Every Lens")
//   • Pyramid-of-Pain Attacker Retool Simulator
//   • Risk Priority Calculator (CVSS + Exposure + Criticality + EPSS + KEV)
//   • Local mastery tracker helpers (SSR- and incognito-safe)
//
// All ATT&CK labels follow Enterprise v20.2 (Stealth TA0005 and
// Defense Impairment TA0112 — never bare "Defense Evasion" or retired IDs).
// Every example scenario is SIMULATED and uses verified template keys.
// ============================================================

import type { AnalystLevel } from '@/lib/soc/training/types'

export interface CrossMapTechnique {
  id: string
  tactic: string
  name: string
}

export interface CrossMapScenario {
  id: string
  title: string
  summary: string
  templateKey: string
  level: AnalystLevel
  killChain: { stage: string; n: number; note: string }
  attck: CrossMapTechnique[]
  diamond: {
    adversary: string
    capability: string
    infrastructure: string
    victim: string
  }
  pyramid: { level: number; label: string; note: string }
  d3fend: { id: string; name: string; action: string }
  picerl: { phase: string; action: string }
  stride: { letter: string; property: string; note: string }
  tlp: { marking: 'TLP:RED' | 'TLP:AMBER+STRICT' | 'TLP:AMBER' | 'TLP:GREEN'; reason: string }
  logHint: string
  pivotTip: string
}

export const CROSS_MAP_SCENARIOS: CrossMapScenario[] = [
  {
    id: 'mfa-fatigue-case',
    title: 'MFA Push Fatigue → Cloud Takeover',
    summary: 'An attacker with a leaked password sends repeated MFA push prompts late at night until a tired employee taps Approve.',
    templateKey: 'mfa-fatigue',
    level: 'L1',
    killChain: {
      stage: 'Exploitation → Installation',
      n: 4,
      note: 'No malware file was dropped — valid credentials plus an approved push achieved access, then an attacker-added MFA method created persistence.',
    },
    attck: [
      { id: 'T1621', tactic: 'Credential Access', name: 'MFA Request Generation' },
      { id: 'T1078', tactic: 'Initial Access', name: 'Valid Accounts' },
      { id: 'T1098', tactic: 'Persistence', name: 'Account Manipulation' },
    ],
    diamond: {
      adversary: 'Initial-access broker targeting remote finance staff (unattributed)',
      capability: 'Valid password replay + scripted MFA push bombing',
      infrastructure: 'Rotating residential VPN exits (multiple countries in 2 hours)',
      victim: 'Remote corporate employee with push-only MFA enabled',
    },
    pyramid: {
      level: 6,
      label: 'TTPs',
      note: 'Blocking the VPN IP fails immediately; detecting "≥5 denied MFA pushes followed by 1 approval from a new ASN" catches every re-attempt.',
    },
    d3fend: {
      id: 'D3-SER',
      name: 'Session termination / revocation',
      action: 'Revoke all Entra refresh tokens immediately, force password reset, and switch the user to number-matching / FIDO2 MFA.',
    },
    picerl: {
      phase: 'Containment (step 3)',
      action: 'Disable the account temporarily, revoke active sessions, and inspect any newly registered MFA methods or inbox rules before unlocking.',
    },
    stride: {
      letter: 'S',
      property: 'Spoofing',
      note: 'The attacker impersonates a legitimate employee during sign-in using a stolen password and social-engineered push approval.',
    },
    tlp: {
      marking: 'TLP:AMBER+STRICT',
      reason: 'Contains employee identity, sign-in IPs, and MFA policy gaps — keep strictly inside your own organization.',
    },
    logHint: 'Entra SignInLogs: ResultType=500121 (MFA denied) × 9 in 4m → ResultType=0 (Approved) from unfamiliar ASN + AuditLogs: StrongAuthenticationMethod added',
    pivotTip: 'Pivot from the source IP and ASN across all users in the past 7 days to check if other accounts received push prompts.',
  },
  {
    id: 'kerberoasting-case',
    title: 'Kerberoasting (Bulk TGS Requests)',
    summary: 'A compromised domain workstation requests RC4-encrypted Kerberos service tickets for many SPN accounts to crack passwords offline.',
    templateKey: 'kerberoasting',
    level: 'L2',
    killChain: {
      stage: 'Actions on Objectives (Creds)',
      n: 7,
      note: 'Already inside the domain, the attacker harvests ticket material quietly so offline cracking can escalate privileges to Tier-0.',
    },
    attck: [
      { id: 'T1558.003', tactic: 'Credential Access', name: 'Kerberoasting' },
      { id: 'T1021.002', tactic: 'Lateral Movement', name: 'SMB/Windows Admin Shares' },
    ],
    diamond: {
      adversary: 'Operator with low-privilege domain foothold seeking service admin rights',
      capability: 'Bulk SPN TGS request script forcing weak RC4 (0x17) encryption',
      infrastructure: 'Compromised internal workstation querying the Domain Controller',
      victim: 'Active Directory service accounts with non-rotating weak passwords',
    },
    pyramid: {
      level: 4,
      label: 'Network & host artifacts',
      note: 'Event 4769 with TicketEncryptionType=0x17 across dozens of SPNs in seconds survives tool renaming and requires changing the whole attack technique.',
    },
    d3fend: {
      id: 'D3-URA',
      name: 'Authentication Event Analysis',
      action: 'Alert on high-volume 4769 RC4 ticket bursts from one host/user, migrate SPNs to gMSA, and enforce AES-only Kerberos.',
    },
    picerl: {
      phase: 'Eradication (step 4)',
      action: 'Isolate the requesting workstation, hunt what originally compromised it, and rotate passwords on every targeted service account.',
    },
    stride: {
      letter: 'E',
      property: 'Elevation of Privilege',
      note: 'Cracking a privileged SPN password lets a standard user jump to SQL, app, or domain-level rights.',
    },
    tlp: {
      marking: 'TLP:AMBER+STRICT',
      reason: 'Exposes internal Active Directory SPN names and Domain Controller authentication paths — never share outside the org.',
    },
    logHint: 'Windows Security 4769: 18 unique ServiceName values requested in 12s | TicketEncryptionType: 0x17 (RC4-HMAC) | IpAddress: 10.14.22.41',
    pivotTip: 'First verify whether the requesting account is a normal service scanner — then trace parent process on the source workstation.',
  },
  {
    id: 'bec-wire-case',
    title: 'Executive BEC Wire Fraud Attempt',
    summary: 'An external lookalike domain spoofs an executive display name to rush finance staff into approving a fraudulent wire transfer.',
    templateKey: 'bec',
    level: 'L1',
    killChain: {
      stage: 'Delivery → Actions',
      n: 3,
      note: 'No exploit or malware exists here — social engineering over email tries to trigger an authorized-looking financial transfer directly.',
    },
    attck: [
      { id: 'T1566.002', tactic: 'Initial Access', name: 'Spearphishing Link' },
      { id: 'T1036', tactic: 'Stealth', name: 'Masquerading' },
    ],
    diamond: {
      adversary: 'Financially motivated BEC group tracking executive travel or org charts',
      capability: 'Display-name spoofing + urgency pressure + mule bank instructions',
      infrastructure: 'Lookalike domain registered days earlier with failing DMARC alignment',
      victim: 'Accounts Payable / Finance approver authorized to initiate wires',
    },
    pyramid: {
      level: 3,
      label: 'Domain names',
      note: 'Blocking the lookalike domain protects everyone today; adding mail-auth enforcement (DMARC reject) + out-of-band wire callback raises pain to TTP level.',
    },
    d3fend: {
      id: 'D3-SMP',
      name: 'Session / Messaging Protection',
      action: 'Enforce strict SPF/DKIM/DMARC alignment, add external-sender banners, and purge the message from every recipient mailbox.',
    },
    picerl: {
      phase: 'Identification (step 2)',
      action: 'Scope EVERY mailbox that received or replied to the thread, check if funds were sent, and trigger bank recall immediately if any transfer moved.',
    },
    stride: {
      letter: 'S',
      property: 'Spoofing',
      note: 'The sender mimics a trusted executive identity so the recipient trusts the bank-account change request.',
    },
    tlp: {
      marking: 'TLP:AMBER',
      reason: 'Share indicators with your email vendor, bank fraud desk, and trusted peers — strip customer names and exact wire amounts.',
    },
    logHint: 'Mail Gateway: From="CFO <cfo@merid1an-example.com>" | Return-Path=bounce@fresh-mail.example | SPF=softfail DKIM=none DMARC=fail',
    pivotTip: 'Search the entire mail gateway by Reply-To domain and message-ID to catch silent replies from executives or assistants.',
  },
  {
    id: 'ransomware-case',
    title: 'Ransomware Mass File Encryption',
    summary: 'An endpoint begins rapidly renaming and encrypting user/share files while attempting to break recovery controls and alert pipelines.',
    templateKey: 'ransomware',
    level: 'L3',
    killChain: {
      stage: 'Actions on Objectives',
      n: 7,
      note: 'Encryption is the loudest, final stage — containment stops spread immediately, then IR walks backward to find how entry and staging happened.',
    },
    attck: [
      { id: 'T1486', tactic: 'Impact', name: 'Data Encrypted for Impact' },
      { id: 'T1685.005', tactic: 'Defense Impairment', name: 'Clear Windows Event Logs' },
      { id: 'T1021.002', tactic: 'Lateral Movement', name: 'SMB/Windows Admin Shares' },
    ],
    diamond: {
      adversary: 'Ransomware operator aiming for double extortion (encrypt + leak pressure)',
      capability: 'High-speed file encryptor + shadow-copy / event-log tampering',
      infrastructure: 'Staging share + compromised admin credentials moving over SMB',
      victim: 'Shared file servers and endpoints without immutable offline backups',
    },
    pyramid: {
      level: 5,
      label: 'Tools',
      note: 'Even before a hash hits threat feeds, honeyfile alarms and rapid rename-burst detections catch unknown encryptors in seconds.',
    },
    d3fend: {
      id: 'D3-HFD',
      name: 'Honeyfiles',
      action: 'Isolate infected hosts at EDR/network level immediately, disable compromised admin creds, and verify offline backups are intact before rebuilding.',
    },
    picerl: {
      phase: 'Containment (step 3)',
      action: 'Isolate impacted hosts while preserving memory/disk evidence — never wipe or pay before scoping lateral reach and backup health.',
    },
    stride: {
      letter: 'T',
      property: 'Tampering',
      note: 'Files and recovery artifacts are altered/encrypted, destroying data integrity and availability simultaneously.',
    },
    tlp: {
      marking: 'TLP:RED',
      reason: 'Active extortion incidents carry legal, cyber-insurance, and regulatory exposure — restrict live details to named IR stakeholders only.',
    },
    logHint: 'EDR: 4,200+ file rename/write ops in 90s (.locked) + Security 1102 / Event Log cleared + SMB fan-out to 6 file shares',
    pivotTip: 'Map patient-zero first by earliest encryptor write time, then inspect egress logs honestly before claiming whether data was stolen.',
  },
  {
    id: 'oauth-abuse-case',
    title: 'Illicit OAuth Consent (Mail Scope)',
    summary: 'A user approves a lookalike cloud app granting delegated Mail.Read/offline_access tokens — bypassing password resets and MFA later.',
    templateKey: 'oauth-abuse',
    level: 'L2',
    killChain: {
      stage: 'Installation → C2',
      n: 5,
      note: 'The OAuth grant itself becomes silent cloud persistence that reads email over legitimate HTTPS APIs without touching endpoints.',
    },
    attck: [
      { id: 'T1528', tactic: 'Credential Access', name: 'Steal Application Access Token' },
      { id: 'T1530', tactic: 'Collection', name: 'Data from Cloud Storage Object' },
      { id: 'T1098', tactic: 'Persistence', name: 'Account Manipulation' },
    ],
    diamond: {
      adversary: 'Cloud-focused intrusion group abusing multi-tenant SaaS OAuth apps',
      capability: 'Unverified app requesting high-risk delegated Graph mail scopes',
      infrastructure: 'External SaaS callback domain pulling mail via Microsoft Graph API',
      victim: 'Cloud mailbox user permitted to self-consent to third-party apps',
    },
    pyramid: {
      level: 4,
      label: 'Network & host artifacts',
      note: 'App IDs get re-registered, so hunt the behavioral pattern: unverified publisher + Mail.Read/Mail.ReadWrite + offline_access granted by non-admin.',
    },
    d3fend: {
      id: 'D3-SER',
      name: 'Session termination / revocation',
      action: 'Revoke the enterprise app grant, invalidate issued refresh tokens, switch tenant to Admin-Consent-Only workflow, and audit mailbox reads.',
    },
    picerl: {
      phase: 'Recovery (step 5)',
      action: 'Confirm the app grant is removed for ALL users, check OfficeActivity MailItemsAccessed for exposure, and notify affected mailbox owners.',
    },
    stride: {
      letter: 'I',
      property: 'Information Disclosure',
      note: 'Delegated read tokens expose confidential email threads and attachments continuously without tripping login alerts.',
    },
    tlp: {
      marking: 'TLP:GREEN',
      reason: 'Once anonymized, the malicious OAuth App ID and publisher indicators can help peer security teams block the same phishing app.',
    },
    logHint: 'Entra AuditLogs: "Consent to application" | PublisherVerified=false | Scopes="Mail.Read offline_access" | Follow-on: Graph API MailItemsAccessed',
    pivotTip: 'Check whether any OTHER user in the tenant consented to the same AppId or replyUrl domain — OAuth phishes almost always hit batches.',
  },
]

export interface PyramidRetoolEvent {
  id: 'hash' | 'ip' | 'domain' | 'tool' | 'c2'
  label: string
  action: string
  breaksUpTo: 1 | 2 | 3 | 4 | 5
  attackerCost: string
  timeToRotate: string
  lesson: string
}

export const PYRAMID_RETOOL_EVENTS: PyramidRetoolEvent[] = [
  {
    id: 'hash',
    label: 'Change hash',
    action: 'Recompile / pad 1 byte',
    breaksUpTo: 1,
    attackerCost: 'Free',
    timeToRotate: '10 seconds',
    lesson: 'Flipping a single byte creates a brand-new SHA-256. Hash blocks stop yesterday’s file — every layer above keeps firing.',
  },
  {
    id: 'ip',
    label: 'Rotate IP',
    action: 'Spin up new cloud VPS',
    breaksUpTo: 2,
    attackerCost: '$5–$20',
    timeToRotate: '5 minutes',
    lesson: 'Cheap VPS hosting and VPNs wipe out both hash and IP blocks instantly. Domain, artifact, tool, and TTP rules survive.',
  },
  {
    id: 'domain',
    label: 'New domain',
    action: 'Register lookalike DNS name',
    breaksUpTo: 3,
    attackerCost: '$10–$50',
    timeToRotate: '15–60 minutes',
    lesson: 'A fresh domain defeats hashes, IPs, and domain blocklists — but the implant still sends the same URIs, JA3, and behavior.',
  },
  {
    id: 'tool',
    label: 'Rebuild tool',
    action: 'Modify URIs, User-Agent & code',
    breaksUpTo: 4,
    attackerCost: 'Days of dev work',
    timeToRotate: '1–5 days',
    lesson: 'Changing artifacts hurts — the attacker must edit and re-test malware. Tool-behavior and TTP detections still catch the run.',
  },
  {
    id: 'c2',
    label: 'Switch C2',
    action: 'Abandon entire beacon framework',
    breaksUpTo: 5,
    attackerCost: 'Weeks + retraining',
    timeToRotate: '2–6 weeks',
    lesson: 'Switching toolchains breaks signature/tool rules — only TTP detections (level 6) keep working until the crew changes how they operate.',
  },
]

export function evaluatePyramidRotation(breaksUpTo: number): Array<{ level: number; status: 'breaks' | 'survives' }> {
  return [1, 2, 3, 4, 5, 6].map((level) => ({
    level,
    status: level <= breaksUpTo ? 'breaks' : 'survives',
  }))
}

export type ExposureLevel = 'internet' | 'corp' | 'isolated'
export type AssetCriticality = 'crown' | 'standard' | 'lab'

export interface RiskPriorityInput {
  cvss: number
  exposure: ExposureLevel
  criticality: AssetCriticality
  epss: number // 0..1
  kev: boolean
}

export interface RiskPriorityResult {
  priority: 'P0' | 'P1' | 'P2' | 'P3'
  label: string
  sla: string
  score: number // 0..100
  reasons: string[]
}

export function computeRiskPriority(input: RiskPriorityInput): RiskPriorityResult {
  const cvss = Math.max(0, Math.min(10, input.cvss))
  const epss = Math.max(0, Math.min(1, input.epss))
  const reasons: string[] = []

  // Weighted base: CVSS matters, but reachability + active exploitation decide urgency.
  const cvssPts = cvss * 4.2 // 0..42
  const exposurePts = input.exposure === 'internet' ? 22 : input.exposure === 'corp' ? 10 : -14
  const critPts = input.criticality === 'crown' ? 18 : input.criticality === 'standard' ? 8 : -10
  const epssPts = Math.round(epss * 18) // 0..18
  const kevPts = input.kev ? 22 : 0

  const score = Math.max(0, Math.min(100, Math.round(cvssPts + exposurePts + critPts + epssPts + kevPts)))

  if (input.kev) {
    reasons.push('On CISA KEV: attackers are actively exploiting this flaw in the wild right now.')
  } else {
    reasons.push('Not on CISA KEV: no confirmed active-exploitation mandate yet.')
  }

  if (input.exposure === 'internet') {
    reasons.push('Internet-facing: anyone outside can probe and trigger it without stepping inside first.')
  } else if (input.exposure === 'corp') {
    reasons.push('Internal corporate network: requires an internal foothold or compromised user first.')
  } else {
    reasons.push('Isolated / offline segment: unreachable from outside, sharply lowering real-world likelihood.')
  }

  if (input.criticality === 'crown') {
    reasons.push('Crown-jewel asset: compromise impacts core business data, identity, or production uptime.')
  } else if (input.criticality === 'standard') {
    reasons.push('Standard business asset: meaningful impact, lower blast radius than crown-jewel systems.')
  } else {
    reasons.push('Lab / test asset: minimal production blast radius — schedule behind live systems.')
  }

  if (epss >= 0.5) {
    reasons.push(`High EPSS (${Math.round(epss * 100)}%): strong near-term exploitation probability in the next 30 days.`)
  } else if (epss >= 0.1) {
    reasons.push(`Moderate EPSS (${Math.round(epss * 100)}%): monitor closely and prioritize reachable hosts.`)
  } else {
    reasons.push(`Low EPSS (${Math.round(epss * 100)}%): low observed likelihood of exploitation in the next 30 days.`)
  }

  if (score >= 80 || (input.kev && input.exposure === 'internet')) {
    return { priority: 'P0', label: 'Patch Tonight', sla: 'Emergency · ≤ 24 hours', score, reasons }
  }
  if (score >= 58 || (input.kev && input.exposure === 'corp')) {
    return { priority: 'P1', label: 'Next Patch Window', sla: 'Urgent · ≤ 7 days', score, reasons }
  }
  if (score >= 34) {
    return { priority: 'P2', label: 'Normal SLA', sla: 'Planned · ≤ 30 days', score, reasons }
  }
  return { priority: 'P3', label: 'Accept / Decommission', sla: 'Low · ≤ 90 days or compensate', score, reasons }
}

/* ---------------- local mastery progress (SSR- & incognito-safe) ---------------- */

export const FRAMEWORKS_PROGRESS_KEY = 'btd-frameworks-progress-v1'
const FRAMEWORKS_PROGRESS_EVENT = 'btd-frameworks-progress-change'

export interface FrameworksProgress {
  tabs: string[]
  stages: number[]
  toolkit: string[]
  retools: string[]
}

export function emptyFrameworksProgress(): FrameworksProgress {
  return { tabs: ['chain'], stages: [1], toolkit: [], retools: [] }
}

export function parseFrameworksProgress(raw: string): FrameworksProgress {
  if (!raw) return emptyFrameworksProgress()
  try {
    const parsed = JSON.parse(raw) as Partial<FrameworksProgress>
    const tabs = Array.isArray(parsed.tabs) ? parsed.tabs.filter((x): x is string => typeof x === 'string') : ['chain']
    const stages = Array.isArray(parsed.stages) ? parsed.stages.filter((x): x is number => typeof x === 'number' && x >= 1 && x <= 7) : [1]
    const toolkit = Array.isArray(parsed.toolkit) ? parsed.toolkit.filter((x): x is string => typeof x === 'string') : []
    const retools = Array.isArray(parsed.retools) ? parsed.retools.filter((x): x is string => typeof x === 'string') : []
    return {
      tabs: tabs.length ? tabs : ['chain'],
      stages: stages.length ? stages : [1],
      toolkit,
      retools,
    }
  } catch {
    return emptyFrameworksProgress()
  }
}

export function readFrameworksProgressRaw(): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(FRAMEWORKS_PROGRESS_KEY) ?? ''
  } catch {
    return ''
  }
}

export function readFrameworksProgress(): FrameworksProgress {
  return parseFrameworksProgress(readFrameworksProgressRaw())
}

export function subscribeFrameworksProgress(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === FRAMEWORKS_PROGRESS_KEY) onChange()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(FRAMEWORKS_PROGRESS_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(FRAMEWORKS_PROGRESS_EVENT, onChange)
  }
}

export function writeFrameworksProgress(progress: FrameworksProgress): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(FRAMEWORKS_PROGRESS_KEY, JSON.stringify(progress))
    window.dispatchEvent(new Event(FRAMEWORKS_PROGRESS_EVENT))
  } catch {
    // Ignore storage quota or restricted-mode errors
  }
}
