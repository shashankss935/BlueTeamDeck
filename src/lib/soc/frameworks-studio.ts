// ============================================================
// BlueTeamDeck — Frameworks Enterprise Studio Engine (pure)
//
// Powers the v3 "2-levels-up" Framework Library workbench:
//   • Global instant search index across every framework
//   • MITRE ATT&CK Navigator v4.5 JSON layer exporter
//   • Attack-Chain & Incident Brief Builder + completeness scorer
//   • D3FEND ↔ ATT&CK v20.2 countermeasure matrix with hunt ideas
//   • TLP 2.0 mixing-rule calculator
//   • Admiralty (A-F × 1-6) brief-readiness combiner
//
// All ATT&CK data follows Enterprise v20.2 (Stealth TA0005 and
// Defense Impairment TA0112 — zero bare "Defense Evasion", zero
// retired technique IDs). All exports carry SIMULATED provenance.
// ============================================================

import { KILL_CHAIN_STAGES } from '@/lib/soc/kill-chain'
import { ATTACK_TECHNIQUES, type AttackTechnique } from '@/lib/soc/frameworks'
import {
  DIAMOND_VERTICES,
  PYRAMID_LEVELS,
  UNIFIED_KILL_CHAIN,
  NIST_CSF_FUNCTIONS,
  NIST_IR_PHASES,
  SANS_PICERL,
  STRIDE_THREATS,
  TLP_MARKINGS,
  TOOLKIT_SECTIONS,
} from '@/lib/soc/frameworks-extra'
import { CROSS_MAP_SCENARIOS } from '@/lib/soc/frameworks-advanced'

/* ---------------- 1. Global Framework Search ---------------- */

export type FrameworkTabKey = 'chain' | 'attack' | 'diamond' | 'pyramid' | 'toolkit' | 'use'

export interface FrameworkSearchEntry {
  id: string
  title: string
  subtitle: string
  badge: string
  tab: FrameworkTabKey
  /** optional stage number (1..7), technique id, or toolkit card id */
  target?: string
  keywords: string
}

let cachedIndex: FrameworkSearchEntry[] | null = null

export function buildFrameworkSearchIndex(): FrameworkSearchEntry[] {
  if (cachedIndex) return cachedIndex
  const entries: FrameworkSearchEntry[] = []

  for (const s of KILL_CHAIN_STAGES) {
    entries.push({
      id: `kc-${s.n}`,
      title: `Stage ${s.n}: ${s.stage}`,
      subtitle: s.behaviors[0] ?? 'Cyber Kill Chain stage',
      badge: 'Kill Chain',
      tab: 'chain',
      target: String(s.n),
      keywords: `${s.stage} ${s.behaviors.join(' ')} ${s.evidence.join(' ')}`.toLowerCase(),
    })
  }

  for (const t of ATTACK_TECHNIQUES) {
    entries.push({
      id: `attck-${t.id}`,
      title: `${t.id} — ${t.name}`,
      subtitle: `${t.tactic} · ${t.what.slice(0, 90)}`,
      badge: 'ATT&CK',
      tab: 'attack',
      target: t.id,
      keywords: `${t.id} ${t.name} ${t.tactic} ${t.what} ${t.sources.join(' ')}`.toLowerCase(),
    })
  }

  for (const v of DIAMOND_VERTICES) {
    entries.push({
      id: `dm-${v.id}`,
      title: `Diamond: ${v.name}`,
      subtitle: v.definition.slice(0, 95),
      badge: 'Diamond',
      tab: 'diamond',
      target: v.id,
      keywords: `${v.name} ${v.definition} ${v.pivots.join(' ')}`.toLowerCase(),
    })
  }

  for (const p of PYRAMID_LEVELS) {
    entries.push({
      id: `pyr-${p.n}`,
      title: `Pyramid L${p.n}: ${p.label} (${p.pain})`,
      subtitle: p.what.slice(0, 95),
      badge: 'Pyramid',
      tab: 'pyramid',
      target: String(p.n),
      keywords: `${p.label} ${p.pain} ${p.what} ${p.example}`.toLowerCase(),
    })
  }

  for (const sec of TOOLKIT_SECTIONS) {
    for (const item of sec.items) {
      entries.push({
        id: `tk-${item.id}`,
        title: item.name,
        subtitle: item.why.slice(0, 95),
        badge: 'Toolkit',
        tab: 'toolkit',
        target: item.id,
        keywords: `${item.name} ${item.tag} ${item.origin} ${item.why}`.toLowerCase(),
      })
    }
  }

  for (const u of UNIFIED_KILL_CHAIN) {
    entries.push({
      id: `ukc-${u.n}`,
      title: `UKC ${u.n}: ${u.name} (${u.cycle})`,
      subtitle: u.note.slice(0, 95),
      badge: 'UKC',
      tab: 'toolkit',
      target: 'ukc',
      keywords: `ukc unified kill chain ${u.cycle} ${u.name} ${u.note}`.toLowerCase(),
    })
  }

  for (const f of NIST_CSF_FUNCTIONS) {
    entries.push({
      id: `csf-${f.id}`,
      title: `NIST CSF ${f.id}: ${f.name}`,
      subtitle: f.purpose.slice(0, 95),
      badge: 'NIST CSF',
      tab: 'toolkit',
      target: 'nist-csf',
      keywords: `nist csf ${f.id} ${f.name} ${f.purpose} ${f.socWork}`.toLowerCase(),
    })
  }

  for (const p of NIST_IR_PHASES) {
    entries.push({
      id: `nir-${p.n}`,
      title: `NIST IR Phase ${p.n}: ${p.name}`,
      subtitle: p.goal.slice(0, 95),
      badge: 'NIST IR',
      tab: 'toolkit',
      target: 'nist-ir',
      keywords: `nist 800-61 ir ${p.name} ${p.goal}`.toLowerCase(),
    })
  }

  for (const s of SANS_PICERL) {
    entries.push({
      id: `picerl-${s.letter}`,
      title: `PICERL (${s.letter}): ${s.name}`,
      subtitle: s.action.slice(0, 95),
      badge: 'PICERL',
      tab: 'toolkit',
      target: 'picerl',
      keywords: `sans picerl ${s.name} ${s.action} ${s.floor}`.toLowerCase(),
    })
  }

  for (const st of STRIDE_THREATS) {
    entries.push({
      id: `stride-${st.letter}`,
      title: `STRIDE (${st.letter}): ${st.name}`,
      subtitle: st.example.slice(0, 95),
      badge: 'STRIDE',
      tab: 'toolkit',
      target: 'stride',
      keywords: `stride ${st.name} ${st.violates} ${st.example} ${st.socLens}`.toLowerCase(),
    })
  }

  for (const m of TLP_MARKINGS) {
    entries.push({
      id: `tlp-${m.id}`,
      title: m.label,
      subtitle: m.share,
      badge: 'TLP 2.0',
      tab: 'toolkit',
      target: 'tlp',
      keywords: `tlp ${m.label} ${m.share} ${m.use}`.toLowerCase(),
    })
  }

  for (const d of D3FEND_MATRIX_ITEMS) {
    entries.push({
      id: `d3-${d.d3}`,
      title: `${d.d3}: ${d.name}`,
      subtitle: `${d.tactic} · counters ${d.attckIds.join(', ')}`,
      badge: 'D3FEND',
      tab: 'toolkit',
      target: 'd3fend',
      keywords: `d3fend ${d.d3} ${d.name} ${d.tactic} ${d.attckIds.join(' ')} ${d.huntIdea}`.toLowerCase(),
    })
  }

  for (const sc of CROSS_MAP_SCENARIOS) {
    entries.push({
      id: `cm-${sc.id}`,
      title: `Cross-map: ${sc.title}`,
      subtitle: sc.summary.slice(0, 95),
      badge: 'Compare',
      tab: 'use',
      target: sc.id,
      keywords: `${sc.title} ${sc.summary} ${sc.attck.map((a) => `${a.id} ${a.name}`).join(' ')} ${sc.d3fend.id}`.toLowerCase(),
    })
  }

  cachedIndex = entries
  return entries
}

export function searchFrameworks(query: string, limit = 12): FrameworkSearchEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const tokens = q.split(/\s+/).filter(Boolean)
  const index = buildFrameworkSearchIndex()
  const scored: Array<{ entry: FrameworkSearchEntry; score: number }> = []

  for (const entry of index) {
    const titleLc = entry.title.toLowerCase()
    const hay = `${titleLc} ${entry.subtitle.toLowerCase()} ${entry.keywords}`
    if (!tokens.every((tk) => hay.includes(tk))) continue
    let score = 0
    if (titleLc.startsWith(q)) score += 6
    else if (titleLc.includes(q)) score += 4
    if (entry.badge === 'ATT&CK' || entry.badge === 'Toolkit') score += 1
    scored.push({ entry, score })
  }

  return scored
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
    .slice(0, limit)
    .map((x) => x.entry)
}

/* ---------------- 2. MITRE ATT&CK Navigator v4.5 Export ---------------- */

export interface AttackNavigatorLayer {
  name: string
  versions: { attack: string; navigator: string; layer: string }
  domain: 'enterprise-attack'
  description: string
  techniques: Array<{
    techniqueID: string
    tactic: string
    score: number
    comment: string
    enabled: boolean
  }>
  gradient: {
    colors: string[]
    minValue: number
    maxValue: number
  }
  metadata: Array<{ name: string; value: string }>
}

function tacticSlug(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-')
}

export function buildAttackNavigatorLayer(
  techniques: AttackTechnique[],
  alertCounts: Record<string, number>,
  attackVersion: string,
): AttackNavigatorLayer {
  const rows = techniques.map((t) => {
    const count = alertCounts[t.id] ?? 0
    return {
      techniqueID: t.id,
      tactic: tacticSlug(t.tactic),
      score: count,
      comment: count > 0
        ? `BlueTeamDeck simulator exercises ${t.id} across ${count} linked alert template(s).`
        : `Curated teaching entry in BlueTeamDeck; no live alert template linked yet.`,
      enabled: true,
    }
  })

  const maxCount = rows.reduce((m, r) => Math.max(m, r.score), 1)

  return {
    name: 'BlueTeamDeck — Simulator ATT&CK Coverage',
    versions: {
      attack: attackVersion.replace(/^v/i, '').split('.')[0] || '20',
      navigator: '4.5',
      layer: '4.5',
    },
    domain: 'enterprise-attack',
    description: `SIMULATED training coverage exported from BlueTeamDeck (${attackVersion}). Generated client-side with zero ground-truth spoilers.`,
    techniques: rows,
    gradient: {
      colors: ['ffffff', 'dbeafe', '2563eb'].map((c) => c), // kept scheme-neutral; Navigator accepts 6-hex or css
      minValue: 0,
      maxValue: maxCount,
    },
    metadata: [
      { name: 'source', value: 'BlueTeamDeck Framework Library' },
      { name: 'provenance', value: 'SIMULATED / TRAINING' },
    ],
  }
}

/* ---------------- 3. D3FEND ↔ ATT&CK Countermeasure Matrix ---------------- */

export type D3fendTactic = 'Harden' | 'Detect' | 'Isolate' | 'Deceive' | 'Evict'

export interface D3fendMatrixItem {
  d3: string
  name: string
  tactic: D3fendTactic
  attckIds: string[]
  huntIdea: string
  tierOwner: 'L1' | 'L2' | 'L3'
  note: string
}

export const D3FEND_TACTICS: D3fendTactic[] = ['Harden', 'Detect', 'Isolate', 'Deceive', 'Evict']

export const D3FEND_MATRIX_ITEMS: D3fendMatrixItem[] = [
  {
    d3: 'D3-SCD',
    name: 'Software Configuration',
    tactic: 'Harden',
    attckIds: ['T1059.001', 'T1566.002'],
    huntIdea: 'Audit hosts running PowerShell Constrained Language Mode disabled or Office macro execution allowed.',
    tierOwner: 'L3',
    note: 'Remove unnecessary scripting and macro runpaths before an attacker ever clicks execute.',
  },
  {
    d3: 'D3-KBEn',
    name: 'Keylength / Legacy Auth Blocking',
    tactic: 'Harden',
    attckIds: ['T1558.003', 'T1110'],
    huntIdea: 'Security 4769 | where TicketEncryptionType == "0x17" | summarize count() by AccountName, IpAddress',
    tierOwner: 'L2',
    note: 'Migrate service accounts to gMSA and disable RC4 Kerberos downgrades.',
  },
  {
    d3: 'D3-SMP',
    name: 'Session & Messaging Protection',
    tactic: 'Harden',
    attckIds: ['T1566.002', 'T1528', 'T1078'],
    huntIdea: 'Entra SignInLogs where ConditionalAccessStatus == "notApplied" and AuthenticationRequirement == "singleFactorAuthentication"',
    tierOwner: 'L2',
    note: 'Enforce DMARC reject, FIDO2/number-matching MFA, and token binding.',
  },
  {
    d3: 'D3-PLA',
    name: 'Process Lineage Analysis',
    tactic: 'Detect',
    attckIds: ['T1059.001', 'T1053.005', 'T1036'],
    huntIdea: 'DeviceProcessEvents | where InitiatingProcessFileName in~ ("winword.exe","excel.exe") and FileName in~ ("powershell.exe","cmd.exe")',
    tierOwner: 'L1',
    note: 'Catch suspicious parent-child chains — survives binary renaming and hash rotation.',
  },
  {
    d3: 'D3-URA',
    name: 'Authentication Event Analysis',
    tactic: 'Detect',
    attckIds: ['T1110', 'T1621', 'T1558.003'],
    huntIdea: 'Entra SignInLogs | where ResultType == "500121" | summarize denials=count() by UserPrincipalName, bin(TimeGenerated, 10m) | where denials >= 5',
    tierOwner: 'L1',
    note: 'Behavior-based identity detections catch MFA fatigue, sprays, and Kerberoasting bursts.',
  },
  {
    d3: 'D3-NCPA',
    name: 'Network Connection Profile Analysis',
    tactic: 'Detect',
    attckIds: ['T1048', 'T1021.002'],
    huntIdea: 'Proxy/NetFlow group by src_ip, dst_ip — flag steady inter-arrival variance (< 20%) over 30+ requests.',
    tierOwner: 'L2',
    note: 'JA3/JARM fingerprints and beacon cadence survive IP and domain rotation.',
  },
  {
    d3: 'D3-FPCA',
    name: 'File Creation Process Analysis',
    tactic: 'Detect',
    attckIds: ['T1486', 'T1564'],
    huntIdea: 'DeviceFileEvents | summarize renames=count() by DeviceName, InitiatingProcessFileName, bin(TimeGenerated, 1m) | where renames > 150',
    tierOwner: 'L2',
    note: 'Focus on WHO wrote or renamed files at scale rather than chasing static file hashes.',
  },
  {
    d3: 'D3-NTA',
    name: 'Network Segmentation / Isolation',
    tactic: 'Isolate',
    attckIds: ['T1021.002', 'T1486'],
    huntIdea: 'Firewall DENY logs on TCP/445 and TCP/3389 between workstation VLANs — any hit is high signal.',
    tierOwner: 'L2',
    note: 'Block workstation-to-workstation SMB/RDP to stop lateral spread cold.',
  },
  {
    d3: 'D3-ECV',
    name: 'Execution Sandboxing',
    tactic: 'Isolate',
    attckIds: ['T1566.002', 'T1027'],
    huntIdea: 'Track detonated attachment verdicts where outbound callback occurred inside sandbox.',
    tierOwner: 'L1',
    note: 'Open untrusted attachments and links inside isolated environments first.',
  },
  {
    d3: 'D3-HFD',
    name: 'Honeyfiles & Canaries',
    tactic: 'Deceive',
    attckIds: ['T1486', 'T1530'],
    huntIdea: 'Alert immediately on any read/modify/delete touching canary share \\\\files\\__DO_NOT_OPEN_PAYROLL.xlsx.',
    tierOwner: 'L1',
    note: 'Near-zero false positives: legitimate staff never touch decoy files.',
  },
  {
    d3: 'D3-DMO',
    name: 'Decoy Network Resources',
    tactic: 'Deceive',
    attckIds: ['T1021.002', 'T1558.003'],
    huntIdea: 'Flag any Kerberos TGS request targeting decoy SPN svc_backup_canary.',
    tierOwner: 'L3',
    note: 'Turns quiet internal enumeration into an immediate high-confidence tripwire.',
  },
  {
    d3: 'D3-SER',
    name: 'Session Termination / Revocation',
    tactic: 'Evict',
    attckIds: ['T1078', 'T1528', 'T1621'],
    huntIdea: 'Verify post-reset audit shows zero token refreshes from the prior ASN within 60 minutes.',
    tierOwner: 'L1',
    note: 'Password reset alone leaves refresh tokens and OAuth grants alive — revoke both.',
  },
  {
    d3: 'D3-REV',
    name: 'Artifact Eviction & Re-Hunt',
    tactic: 'Evict',
    attckIds: ['T1053.005', 'T1098', 'T1685.005'],
    huntIdea: 'Re-run Security 4698/4697 + Entra AuditLogs across the full fleet 24h after cleanup to confirm zero regrowth.',
    tierOwner: 'L2',
    note: 'Eviction without verification is just a pause until the attacker reconnects.',
  },
]

/* ---------------- 4. TLP 2.0 Mixing-Rule Calculator ---------------- */

export type TlpCode = 'CLEAR' | 'GREEN' | 'AMBER' | 'AMBER+STRICT' | 'RED'

export const TLP_ORDER: TlpCode[] = ['CLEAR', 'GREEN', 'AMBER', 'AMBER+STRICT', 'RED']

export const TLP_DESC: Record<TlpCode, { label: string; audience: string }> = {
  CLEAR: { label: 'TLP:CLEAR', audience: 'Public — unlimited disclosure' },
  GREEN: { label: 'TLP:GREEN', audience: 'Peer community / ISACs (no public posting)' },
  AMBER: { label: 'TLP:AMBER', audience: 'Your organization + affected clients/partners (need-to-know)' },
  'AMBER+STRICT': { label: 'TLP:AMBER+STRICT', audience: 'Your organization ONLY (no third parties/clients)' },
  RED: { label: 'TLP:RED', audience: 'Named meeting/incident participants ONLY' },
}

export function computeTlpFloor(
  intendedAudience: TlpCode,
  quotedSources: TlpCode[],
): { floor: TlpCode; raisedBySource: boolean; allowed: boolean; advice: string } {
  const intendedIdx = TLP_ORDER.indexOf(intendedAudience)
  let maxSourceIdx = 0
  for (const s of quotedSources) {
    maxSourceIdx = Math.max(maxSourceIdx, TLP_ORDER.indexOf(s))
  }
  const floorIdx = Math.max(intendedIdx, maxSourceIdx)
  const floor = TLP_ORDER[floorIdx]!
  const raisedBySource = maxSourceIdx > intendedIdx
  const allowed = !raisedBySource

  const advice = raisedBySource
    ? `BLOCKED: Your report quotes ${TLP_DESC[TLP_ORDER[maxSourceIdx]!].label} material, so you cannot release it to ${TLP_DESC[intendedAudience].label}. Mark the whole report ${TLP_DESC[floor].label}, OR remove/redact that source quote with explicit originator permission.`
    : `SAFE: Marking this report ${TLP_DESC[floor].label} respects every quoted source and fits your intended audience.`

  return { floor, raisedBySource, allowed, advice }
}

/* ---------------- 5. Admiralty (A-F × 1-6) Combiner ---------------- */

export type AdmiraltyRel = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
export type AdmiraltyCred = '1' | '2' | '3' | '4' | '5' | '6'

export function evaluateAdmiraltyRating(rel: AdmiraltyRel, cred: AdmiraltyCred): {
  code: string
  tier: 'confirmed' | 'corroborate' | 'hypothesis' | 'unassessed'
  headline: string
  briefGuidance: string
} {
  const code = `${rel}${cred}`
  if (cred === '6' || rel === 'F') {
    return {
      code,
      tier: 'unassessed',
      headline: 'Unassessed / Insufficient history',
      briefGuidance: 'Do NOT cite as fact. Log as a lead and seek independent telemetry (logs, DNS, EDR) first.',
    }
  }
  if ((rel === 'A' || rel === 'B') && (cred === '1' || cred === '2')) {
    return {
      code,
      tier: 'confirmed',
      headline: 'High confidence — brief-ready',
      briefGuidance: 'Safe to include in executive/CISO briefs and trigger containment playbooks, while keeping source provenance attached.',
    }
  }
  if ((rel === 'A' || rel === 'B' || rel === 'C') && (cred === '1' || cred === '2' || cred === '3')) {
    return {
      code,
      tier: 'corroborate',
      headline: 'Moderate confidence — corroborate',
      briefGuidance: 'Label clearly as "assessed/consistent with" rather than proven fact; run a quick internal hunt to confirm.',
    }
  }
  return {
    code,
    tier: 'hypothesis',
    headline: 'Low confidence — hypothesis only',
    briefGuidance: 'Never present as an active breach claim to leadership. Use strictly to form a threat-hunting hypothesis.',
  }
}

/* ---------------- 6. Attack-Chain & Incident Brief Builder ---------------- */

export type StageVerdict = 'supported' | 'suspected' | 'not-observed' | 'not-applicable'

export interface IncidentBriefInput {
  title: string
  tlp: TlpCode
  admiraltyRel: AdmiraltyRel
  admiraltyCred: AdmiraltyCred
  picerlPhase: string
  stageStatuses: Record<number, StageVerdict>
  techniqueIds: string[]
  d3fendIds: string[]
  residualRisk: string
}

export function scoreIncidentReport(input: IncidentBriefInput): {
  score: number
  checks: Array<{ label: string; ok: boolean }>
} {
  const stageCount = Object.values(input.stageStatuses).filter(Boolean).length
  const checks = [
    { label: 'Incident title named', ok: input.title.trim().length >= 6 },
    { label: 'All 7 Kill Chain stages classified', ok: stageCount === 7 },
    { label: 'At least 1 ATT&CK v20.2 technique tagged', ok: input.techniqueIds.length >= 1 },
    { label: 'At least 1 D3FEND countermeasure linked', ok: input.d3fendIds.length >= 1 },
    { label: 'PICERL phase selected', ok: input.picerlPhase.trim().length > 0 },
    { label: 'Residual risk / blind spot documented', ok: input.residualRisk.trim().length >= 15 },
  ]
  const passed = checks.filter((c) => c.ok).length
  return { score: Math.round((passed / checks.length) * 100), checks }
}

export function buildIncidentReportMarkdown(input: IncidentBriefInput): string {
  const adm = evaluateAdmiraltyRating(input.admiraltyRel, input.admiraltyCred)
  const lines: string[] = [
    `# ${input.title.trim() || 'Untitled Incident Brief'}`,
    '',
    `- **Provenance:** SIMULATED / TRAINING (BlueTeamDeck Framework Library)`,
    `- **Handling:** ${TLP_DESC[input.tlp].label} — ${TLP_DESC[input.tlp].audience}`,
    `- **Confidence:** ${adm.code} (${adm.headline})`,
    `- **SANS PICERL Phase:** ${input.picerlPhase || 'Not selected'}`,
    '',
    '## Cyber Kill Chain Classification',
    '| Stage | Name | Status |',
    '| --- | --- | --- |',
    ...KILL_CHAIN_STAGES.map((s) => `| ${s.n} | ${s.stage} | ${(input.stageStatuses[s.n] ?? 'not-observed').replace('-', ' ')} |`),
    '',
    '## MITRE ATT&CK v20.2 Techniques',
    ...(input.techniqueIds.length
      ? input.techniqueIds.map((id) => {
        const t = ATTACK_TECHNIQUES.find((x) => x.id === id)
        return t ? `- \`${t.id}\` **${t.name}** (${t.tactic})` : `- \`${id}\``
      })
      : ['- _None selected yet_']),
    '',
    '## D3FEND Countermeasures & Remediation',
    ...(input.d3fendIds.length
      ? input.d3fendIds.map((d3) => {
        const c = D3FEND_MATRIX_ITEMS.find((x) => x.d3 === d3)
        return c ? `- \`${c.d3}\` **${c.name}** (${c.tactic} · ${c.tierOwner}) — ${c.note}` : `- \`${d3}\``
      })
      : ['- _None selected yet_']),
    '',
    '## Residual Risk & Evidence Blind Spots',
    input.residualRisk.trim() || '_Document what telemetry was unavailable or what this investigation could NOT prove._',
    '',
  ]
  return lines.join('\n')
}
