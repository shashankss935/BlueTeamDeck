// v233 — Hands-on investigation proof board (shared core).
// Client-safe by construction: this module NEVER imports ground truth,
// grading records, or server-only data. Pivots are derived only from the
// public (redacted) alert evidence the learner already may see, and every
// simulated record is labelled SIM. The same board/gate/scoring contract
// is reused by Alert Triage and Mail, and is the reusable component for
// IOC/IOA/Sigma/Hunt/Network/Vuln surfaces (see MODULE_PROOF_STANDARDS).

export type ProofColumn = 'for' | 'against' | 'unknown'
export type PivotKind =
  | 'identity' | 'ip' | 'domain' | 'hash' | 'host' | 'endpoint' | 'email'
  | 'siem' | 'network' | 'cloud' | 'cmdb' | 'change' | 'intel' | 'vuln'
  | 'vpn' | 'prior-cases' | 'scope' | 'baseline'

export interface PivotSpec { kind: PivotKind; label: string; searches: string }
export const PIVOT_CATALOGUE: PivotSpec[] = [
  { kind: 'identity', label: 'Identity Vault', searches: 'UPN, dept, manager, roles, MFA, risk, sign-ins, CA policy, devices, dormant/peer check (SIM)' },
  { kind: 'ip', label: 'IP address', searches: 'geo, ASN/ISP, reputation, first/last seen, other hosts/users touched' },
  { kind: 'domain', label: 'Domain / URL', searches: 'age, registrar, passive DNS, category, detonation' },
  { kind: 'hash', label: 'File hash', searches: 'reputation, signer, prevalence, first seen, other endpoints' },
  { kind: 'host', label: 'Hostname / EDR', searches: 'owner, OS, criticality, isolation status' },
  { kind: 'endpoint', label: 'Endpoint process', searches: 'process tree, parent/child, command line, persistence' },
  { kind: 'email', label: 'Email', searches: 'sender, SPF/DKIM/DMARC, headers, attachment/URL, other recipients, mailbox rules' },
  { kind: 'siem', label: 'SIEM log search', searches: 'raw events in window, same entity/rule, 7/30d baseline' },
  { kind: 'network', label: 'Network', searches: 'DNS, proxy, firewall allow/deny, NetFlow bytes, beacon interval' },
  { kind: 'cloud', label: 'Cloud audit', searches: 'audit trail, IAM changes, storage access, region anomalies' },
  { kind: 'cmdb', label: 'Asset / CMDB', searches: 'owner, business service, data classification, patch state' },
  { kind: 'change', label: 'Change management', searches: 'approved change / scanner / backup / pentest windows' },
  { kind: 'intel', label: 'Threat intel', searches: 'per-source reputation, confidence, freshness, LIVE vs SIM, conflicts shown' },
  { kind: 'vuln', label: 'Vulnerability', searches: 'CVE exposure evidence on this asset (honest empty if none recorded)' },
  { kind: 'vpn', label: 'VPN / physical', searches: 'VPN gateway, MFA push history, badge entry (honest empty if none recorded)' },
  { kind: 'prior-cases', label: 'Prior cases', searches: 'same entity/rule dispositions, tuning exceptions' },
  { kind: 'scope', label: 'Scope / blast radius', searches: 'related alerts/entities: one host or fifty?' },
  { kind: 'baseline', label: 'Peer baseline', searches: 'same user/host/rule 7d & 30d normal vs this event' },
]

export interface ProofItem {
  id: string
  claim: string
  source: string
  sourceKind: PivotKind | string
  timestamp: string
  reliability: 'high' | 'medium' | 'low'
  simulated: boolean
  column: ProofColumn
  why: string
}
export interface Falsification { statement: string; checkedPivot: PivotKind | '' }
export interface ProofSubmission {
  board: ProofItem[]
  falsification: Falsification
  confidence: number | null
  pivotsRun: PivotKind[]
  closureNote?: string
}

export interface ProofStandard {
  minItems: number; minSources: number; needAgainstOrUnknown: boolean
  needScope: boolean; needBaseline: boolean; needBusiness: boolean; label: string
}
export function proofStandard(severity: string, seat?: string): ProofStandard {
  const sev = String(severity || 'Medium')
  const critical = sev === 'Critical' || seat === 'L3'
  const high = sev === 'High' || seat === 'L2'
  if (critical) return { minItems: 4, minSources: 4, needAgainstOrUnknown: true, needScope: true, needBaseline: true, needBusiness: true, label: 'Critical/L3: 4 proof items from 4 sources + against/unknown + scope + baseline + business-context check' }
  if (high) return { minItems: 3, minSources: 3, needAgainstOrUnknown: true, needScope: true, needBaseline: true, needBusiness: false, label: 'High/L2: 3 proof items from 3 sources + against/unknown + scope + peer-baseline check' }
  return { minItems: 2, minSources: 2, needAgainstOrUnknown: true, needScope: false, needBaseline: false, needBusiness: false, label: 'Low/Medium/L1: 2 proof items from 2 sources + 1 against/unknown checked' }
}

/** Per-module minimum proof standards (same gate, module-honest labels). */
export const MODULE_PROOF_STANDARDS: Record<string, { conclusion: string; standard: string }> = {
  triage: { conclusion: 'TP / FP / Benign TP', standard: 'severity-scaled proofStandard()' },
  mail: { conclusion: 'TP / FP / Benign TP + SEG action', standard: 'severity-scaled; email pivot required in practice' },
  intel: { conclusion: 'block / monitor / allowlist-with-expiry / needs-more-data', standard: '>=2 sources incl. freshness/shared-infra check; allowlist needs benign proof + expiry' },
  ioa: { conclusion: 'attacker-like / authorised-tool-like / tune', standard: 'behaviour timeline + change pivot; tuning needs FP-reduction AND FN-risk proof' },
  sigma: { conclusion: 'keep / tune / retire rule', standard: 'sample precision/recall proof pinned; field-availability check' },
  hunt: { conclusion: 'confirmed / refuted / inconclusive-with-gaps', standard: 'hypothesis + falsifier before query; baseline + log-health for empty result' },
  network: { conclusion: 'malicious / benign-explained / needs-more-data', standard: 'baseline deviation + destination purpose; volume alone never proves' },
  vuln: { conclusion: 'patch now / schedule / risk-accept+expiry / FP finding', standard: 'exposure proof pinned (scan/banner/path/owner); risk-accept needs expiry' },
  incidents: { conclusion: 'reopen / keep closed / escalate', standard: 'new-evidence board; timeline gaps marked UNKNOWN' },
}

export interface GateResult { ok: boolean; missing: string[]; items: number; sources: number; standard: ProofStandard }

/** AUDIT 2026-12-31 (MUST 12 — pin validation hardened): a proof item
 *  only counts when its claim is a real sentence (12+ chars, was 4),
 *  its source is named, and its sourceKind is a KNOWN pivot kind — a
 *  self-declared arbitrary string no longer manufactures "independent
 *  sources". Falsification statements must be 20+ chars (was 12). */
const KNOWN_SOURCE_KINDS = new Set<string>([
  'identity', 'ip', 'domain', 'hash', 'host', 'endpoint', 'email',
  'siem', 'network', 'cloud', 'cmdb', 'change', 'intel', 'vuln',
  'vpn', 'prior-cases', 'scope', 'baseline',
])
const MIN_CLAIM_CHARS = 12
const MIN_FALSIFICATION_CHARS = 20

export function evaluateProofGate(sub: Partial<ProofSubmission> | null | undefined, severity: string, seat?: string): GateResult {
  const standard = proofStandard(severity, seat)
  const board = Array.isArray(sub?.board)
    ? sub!.board.filter((p) => p
      && typeof p.claim === 'string' && p.claim.trim().length >= MIN_CLAIM_CHARS
      && typeof (p.source ?? '') === 'string' && String(p.source ?? '').trim().length >= 2
      && KNOWN_SOURCE_KINDS.has(String(p.sourceKind ?? '')))
    : []
  const sources = new Set(board.map((p) => String(p.sourceKind || p.source || ''))).size
  const pivots = new Set(Array.isArray(sub?.pivotsRun) ? sub!.pivotsRun : [])
  const missing: string[] = []
  if (board.length < standard.minItems) missing.push(`${board.length} of ${standard.minItems} proof items pinned — run a pivot and pin evidence`)
  if (sources < standard.minSources) missing.push(`${sources} of ${standard.minSources} independent proof sources — query one more source`)
  if (standard.needAgainstOrUnknown && !board.some((p) => p.column === 'against' || p.column === 'unknown'))
    missing.push('pin at least 1 AGAINST (benign explanation) or UNKNOWN item and check it')
  if (standard.needScope && !pivots.has('scope') && !board.some((p) => p.sourceKind === 'scope'))
    missing.push('run the scope / blast-radius pivot (one host or fifty?)')
  if (standard.needBaseline && !pivots.has('baseline') && !board.some((p) => p.sourceKind === 'baseline'))
    missing.push('run the peer-baseline pivot (7/30d normal)')
  if (standard.needBusiness && !pivots.has('change') && !pivots.has('cmdb') && !board.some((p) => p.sourceKind === 'change' || p.sourceKind === 'cmdb'))
    missing.push('run a business-context pivot (change ticket or CMDB)')
  const f = sub?.falsification
  if (!f || String(f.statement || '').trim().length < MIN_FALSIFICATION_CHARS) missing.push(`falsification check: state what would prove you wrong (${MIN_FALSIFICATION_CHARS}+ chars)`)
  else if (!f.checkedPivot) missing.push('falsification check: name the pivot you ran to check it')
  else if (!pivots.has(f.checkedPivot as PivotKind) && !board.some((p) => p.sourceKind === f.checkedPivot))
    missing.push(`falsification check claims the ${f.checkedPivot} pivot — run it (or pin its evidence) first`)
  const conf = sub?.confidence
  if (typeof conf !== 'number' || !Number.isFinite(conf) || conf < 0 || conf > 100) missing.push('state your confidence (0-100) before submitting')
  return { ok: missing.length === 0, missing, items: board.length, sources, standard }
}

export type Disposition5 = 'True Positive' | 'False Positive' | 'Benign True Positive' | 'True Negative' | 'False Negative'
export function gradeDisposition(chosen: string, truth: string, confidence: number | null, sub?: Partial<ProofSubmission> | null) {
  const correct = chosen === truth
  const conf = typeof confidence === 'number' ? Math.max(0, Math.min(100, confidence)) : 50
  // Brier-style calibration: overconfident wrong costs most.
  const calibration = Math.round(100 - Math.pow(conf / 100 - (correct ? 1 : 0), 2) * 100)
  const board = sub?.board ?? []
  const sources = new Set(board.map((p) => p.sourceKind)).size
  const evidenceQuality = Math.min(100, board.length * 18 + sources * 14 + (board.some((p) => p.column !== 'for') ? 16 : 0))
  const pivots = sub?.pivotsRun ?? []
  const unique = new Set(pivots).size
  const pivotEfficiency = pivots.length === 0 ? 0 : Math.max(0, Math.min(100, Math.round((unique / pivots.length) * 70 + Math.min(unique, 5) * 6)))
  const falsificationDone = !!sub?.falsification && sub.falsification.statement.trim().length >= 12 && !!sub.falsification.checkedPivot
  return {
    correct, chosen, truth, calibration, evidenceQuality, pivotEfficiency, falsificationDone,
    explanation: correct
      ? `Correct disposition (${truth}). Calibration ${calibration}/100, evidence quality ${evidenceQuality}/100.`
      : chosen === 'False Positive' && truth === 'Benign True Positive'
        ? 'FP vs Benign TP: the detection fired correctly on real activity that was authorised/expected — that is Benign TP, not a rule error (FP).'
        : chosen === 'Benign True Positive' && truth === 'False Positive'
          ? 'Benign TP vs FP: the rule matched wrongly (logic/parsing error) — that is FP, not authorised real activity (Benign TP).'
          : `Incorrect — truth was ${truth}. Calibration ${calibration}/100 (overconfident wrong verdicts cost most).`,
  }
}

/** Socratic hints: priced ladder, never reveals verdict/decisive proof.
 *  Guide OFF (solo/review/certification/global off) returns null. */
export const SOCRATIC_HINT_PRICE: Record<1 | 2 | 3, number> = { 1: 2, 2: 5, 3: 10 }
export function socraticHint(mode: string, rung: 1 | 2 | 3, focus = 'this alert'): { text: string; priceXp: number } | null {
  if (mode === 'solo' || mode === 'review' || mode === 'off' || mode === 'certification') return null
  const texts: Record<1 | 2 | 3, string> = {
    1: `Where would proof about ${focus} live if it were benign — and where if it were malicious? Name both sources before querying either.`,
    2: `What would you expect to see in identity, change-ticket, and peer-baseline records if this were authorised work? Which one have you not checked yet?`,
    3: `Pick the strongest explanation against your current lean. Which single pivot could kill it, and what result would change your mind? Run that pivot and pin what it actually shows.`,
  }
  return { text: texts[rung], priceXp: mode === 'learn' ? 0 : SOCRATIC_HINT_PRICE[rung] }
}

export const SPOILER_RE = /\b(?:sandbox_verdict|feed_verdict|verdict|disposition|groundTruth|eventKind)=|\bbenign=(?:true|false)\b|"groundTruth"\s*:|"eventKind"\s*:/i
export function spoilerScan(payload: unknown): { hits: number; sample: string[] } {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload ?? '')
  const matches = text.match(new RegExp(SPOILER_RE.source, 'gi')) ?? []
  return { hits: matches.length, sample: matches.slice(0, 5) }
}

// ---------- pivots derived from PUBLIC alert evidence only ----------
type AnyRec = Record<string, any>
function item(kind: PivotKind, claim: string, source: string, ts: string, rel: ProofItem['reliability'] = 'medium'): Omit<ProofItem, 'column' | 'why'> {
  return { id: `${kind}:${claim.slice(0, 80)}`, claim: claim.slice(0, 400), source, sourceKind: kind, timestamp: ts || 'time not recorded', reliability: rel, simulated: true }
}
export interface PivotResult { kind: PivotKind; label: string; simulated: true; empty: boolean; note: string; items: Array<Omit<ProofItem, 'column' | 'why'>> }

export function runPivot(alert: AnyRec, kind: PivotKind): PivotResult {
  const ev: AnyRec = alert?.evidence ?? {}
  const corp: AnyRec = ev.corp ?? {}
  const ts = String(alert?.eventTime ?? alert?.createdAt ?? '')
  const items: PivotResult['items'] = []
  const push = (claim: unknown, source: string, t = ts, rel: ProofItem['reliability'] = 'medium') => {
    const c = String(claim ?? '').trim(); if (c) items.push(item(kind, c, source, t, rel))
  }
  switch (kind) {
    case 'identity': {
      const hr = corp.hr; const idn = ev.identity
      if (hr) push(`Identity Vault (SIM): ${hr.employee} — ${hr.title}, ${hr.department}, manager ${hr.manager}, site ${hr.site}, status ${hr.status}${hr.travelNote ? `; ${hr.travelNote}` : ''}`, 'Identity Vault (SIM)', ts, 'high')
      if (alert?.username) push(`Account under investigation: ${alert.username}${idn ? ` (${idn.accountType}, privilege ${idn.privilegeLevel})` : ''}`, 'Identity Vault (SIM)')
      if (idn?.mfa) push(`MFA: ${idn.mfa.method}, registered ${idn.mfa.registered}; events: ${(idn.mfa.events ?? []).map((e: AnyRec) => `${e.ts} ${e.method} ${e.result}`).join('; ') || 'none recorded'}`, 'Identity Vault (SIM)')
      for (const a of (idn?.authHistory ?? []).slice(0, 6)) push(`Sign-in ${a.ts}: ${a.user} ${a.result} via ${a.method} from ${a.src}${a.geo ? ` (${a.geo})` : ''}${a.note ? ` — ${a.note}` : ''}`, 'IdP sign-in logs (SIM)', a.ts, 'high')
      for (const s of (idn?.sessions ?? []).slice(0, 4)) push(`Session ${s.id}: ${s.status}, src ${s.src} (${s.geo}), device ${s.device}, trust ${s.trust}`, 'IdP sessions (SIM)', s.startedAt)
      for (const r of (idn?.riskSignals ?? [])) push(`ID Protection risk signal: ${r}`, 'Identity risk (SIM)')
      if (idn?.passwordChangedAt) push(`Last password change: ${idn.passwordChangedAt}`, 'Identity Vault (SIM)')
      if (corp.peerBaseline) push(`Peer comparison: ${corp.peerBaseline}`, 'Identity peer baseline (SIM)')
      break
    }
    case 'ip': {
      const en = alert?.enrichment ?? {}
      push(`Source IP ${alert?.srcIP} → destination ${alert?.dstIP}:${alert?.dstPort ?? ''} (${alert?.protocol ?? ''})`, 'Network record (SIM)', ts, 'high')
      if (en.srcGeo || en.srcASN) push(`Geo/ASN (SIM): ${en.srcGeo ?? ''} ${en.srcASN ?? ''}`, 'IP enrichment (SIM)')
      if (en.ipReputation) push(`IP reputation (SIM, single source — corroborate): ${en.ipReputation}`, 'IP reputation (SIM)', ts, 'low')
      for (const e of (alert?.entities ?? []).filter((x: AnyRec) => x.type === 'ip')) push(`IP entity ${e.value}${e.role ? ` (${e.role})` : ''}${e.detail ? ` — ${e.detail}` : ''}`, 'Entity graph (SIM)')
      break
    }
    case 'domain': {
      const en = alert?.enrichment ?? {}
      if (en.indicator) push(`Indicator ${en.indicator} (${en.indicatorType ?? 'domain'}), registrar ${en.registrar ?? 'not recorded'}, age ${en.whoisAge ?? 'not recorded'}`, 'Domain/WHOIS (SIM)')
      if (en.domainReputation) push(`Domain reputation (SIM, corroborate): ${en.domainReputation}`, 'Domain reputation (SIM)', ts, 'low')
      for (const p of (en.passiveDns ?? [])) push(`Passive DNS: ${p.domain} first ${p.firstSeen} last ${p.lastSeen}`, 'Passive DNS (SIM)', p.lastSeen)
      for (const e of (alert?.entities ?? []).filter((x: AnyRec) => x.type === 'domain')) push(`Domain entity ${e.value}${e.detail ? ` — ${e.detail}` : ''}`, 'Entity graph (SIM)')
      break
    }
    case 'hash': {
      const f = ev.file
      if (f) push(`File ${f.name} (${f.type}) sha256 ${f.sha256}, sandbox score ${f.sandbox?.score}: ${(f.sandbox?.behaviors ?? []).join('; ')}`, 'File/sandbox (SIM)', ts, 'high')
      for (const x of (ev.endpoint?.files ?? [])) push(`Endpoint file ${x.path} sha256 ${x.sha256} action ${x.action}`, 'EDR file record (SIM)')
      for (const e of (alert?.entities ?? []).filter((x: AnyRec) => x.type === 'file')) push(`File entity ${e.value}${e.detail ? ` — ${e.detail}` : ''}`, 'Entity graph (SIM)')
      break
    }
    case 'host': {
      if (corp.asset) push(`CMDB host ${corp.asset.name}: ${corp.asset.role}, ${corp.asset.criticality}, owner ${corp.asset.businessOwner}/${corp.asset.itOwner}, ${corp.asset.dataClassification}, ${corp.asset.environment}, exposure ${corp.asset.exposure}`, 'CMDB (SIM)', ts, 'high')
      if (alert?.hostname) push(`Hostname ${alert.hostname}${alert.deviceInfo ? ` — ${alert.deviceInfo}` : ''}`, 'EDR host record (SIM)')
      if (ev.endpoint) push(`Device ${ev.endpoint.deviceId}, OS ${ev.endpoint.os}, agent ${ev.endpoint.agentVersion}, logged-in user ${ev.endpoint.loggedInUser}`, 'EDR host record (SIM)')
      break
    }
    case 'endpoint': {
      for (const p of (ev.endpoint?.processTree ?? []).slice(0, 8)) push(`Process ${p.name} (pid ${p.pid})${p.parent ? ` parent ${p.parent}` : ''}: ${p.cmd}`, 'EDR process tree (SIM)', ts, 'high')
      for (const p of (ev.endpoint?.persistence ?? [])) push(`Persistence: ${p}`, 'EDR persistence (SIM)', ts, 'high')
      break
    }
    case 'email': {
      const m = ev.email
      if (m) {
        push(`From ${m.from}${m.replyTo ? ` reply-to ${m.replyTo}` : ''}, subject "${m.subject}", recipients ${(m.recipients ?? []).join(', ')}`, 'Email headers (SIM)', ts, 'high')
        push(`Auth chain: SPF ${m.spf} · DKIM ${m.dkim} · DMARC ${m.dmarc} · delivery ${m.deliveryStatus}`, 'Email auth (SIM)', ts, 'high')
        for (const a of (m.attachments ?? [])) push(`Attachment ${a.name} (${a.type}, ${a.size}) sha256 ${a.sha256}`, 'Email attachment (SIM)')
        for (const u of (m.urls ?? [])) push(`URL in message: ${u.url}`, 'Email URL (SIM)')
      }
      break
    }
    case 'siem': {
      for (const l of (ev.logs ?? []).slice(0, 8)) push(`[${l.source}] ${l.text}`, `SIEM log: ${l.source} (SIM)`, l.ts, 'high')
      for (const q of (alert?.huntQueries ?? []).slice(0, 3)) push(`Preset query (${q.engine}) ${q.label}: ${q.query}`, 'SIEM query catalogue (SIM)')
      break
    }
    case 'network': {
      const n = ev.network
      for (const c of (n?.connections ?? []).slice(0, 6)) push(`Connection ${c.ts} ${c.proto} ${c.src} → ${c.dst}:${c.dstPort} ${c.info}`, 'Network flow (SIM)', c.ts, 'high')
      for (const d of (n?.dns ?? []).slice(0, 6)) push(`DNS ${d.ts} ${d.query} (${d.qtype}) → ${d.answer}`, 'DNS logs (SIM)', d.ts)
      if (n?.beacon) push(`Beacon pattern: every ~${n.beacon.intervalSec}s, jitter ${n.beacon.jitterPct}%, ${n.beacon.count} contacts — compare with software-update periodicity`, 'Network beacon analysis (SIM)')
      if (n?.bytesIn != null || n?.bytesOut != null) push(`Bytes in ${n.bytesIn ?? '?'} / out ${n.bytesOut ?? '?'} — asymmetry needs a business explanation either way`, 'NetFlow (SIM)')
      break
    }
    case 'cloud': {
      const c = ev.cloud
      if (c) { push(`Cloud account ${c.account} (${c.provider})`, 'Cloud audit (SIM)')
        for (const a of (c.apiCalls ?? []).slice(0, 8)) push(`API ${a.ts}: ${a.call} on ${a.resource}`, 'Cloud audit trail (SIM)', a.ts, 'high') }
      break
    }
    case 'cmdb': {
      if (corp.asset) { push(`Asset ${corp.asset.name}: ${corp.asset.role}, criticality ${corp.asset.criticality}, classification ${corp.asset.dataClassification}, exposure ${corp.asset.exposure}, patched ${corp.asset.patchedWithin}`, 'CMDB (SIM)', ts, 'high')
        for (const note of (corp.asset.notes ?? [])) push(`CMDB note: ${note}`, 'CMDB (SIM)') }
      if (alert?.packet?.intake) push(`Intake context: estate ${alert.packet.intake.estate}, asset role ${alert.packet.intake.assetRole}, criticality ${alert.packet.intake.criticality}, zone ${alert.packet.intake.zone}`, 'CMDB/intake (SIM)')
      break
    }
    case 'change': {
      for (const ch of (corp.changes ?? [])) push(`Change ${ch.id} "${ch.title}" window ${ch.window}, requester ${ch.requester}, approver ${ch.approver} — read the window/host yourself and decide if it covers this activity. ${ch.note ?? ''}`, 'Change management (SIM)', ts, 'high')
      if (alert?.packet?.baseline?.changeCheck) push(`Baseline change check: ${alert.packet.baseline.changeCheck}`, 'Change management (SIM)')
      break
    }
    case 'intel': {
      const en = alert?.enrichment ?? {}
      for (const h of (en.intelHits ?? [])) push(`Intel (SIM) ${h.source}: ${h.verdict} — confidence ${h.confidence}${h.firstSeen ? `, first ${h.firstSeen}` : ''}${h.lastSeen ? `, last ${h.lastSeen}` : ''}. Conflicting sources stay conflicting; check freshness.`, `Threat intel: ${h.source} (SIM)`, h.lastSeen ?? ts, 'low')
      if (en.intelProvider) push(`Primary intel provider consulted (SIM): ${en.intelProvider}`, 'Threat intel (SIM)', ts, 'low')
      break
    }
    case 'vuln': break // honest empty unless asset patch data exists
    case 'vpn': {
      for (const s of (ev.identity?.sessions ?? [])) push(`Session/VPN evidence: ${s.id} ${s.status} from ${s.src} (${s.geo}) device ${s.device}`, 'VPN/session logs (SIM)', s.startedAt)
      break
    }
    case 'prior-cases': {
      for (const p of (corp.priors ?? [])) push(`Prior activity ${p.when}: ${p.what} — outcome: ${p.outcome} (matched ${p.sameEntity})`, 'Prior cases (SIM)', p.when)
      break
    }
    case 'scope': {
      for (const e of (alert?.entities ?? [])) push(`Scope entity ${e.type}: ${e.value}${e.role ? ` (${e.role})` : ''} — search this entity across the queue before verdict`, 'Scope search (SIM)')
      if (alert?.relatedUsers?.length) push(`Related users: ${alert.relatedUsers.join(', ')}`, 'Scope search (SIM)')
      if (alert?.relatedAssets?.length) push(`Related assets: ${alert.relatedAssets.join(', ')}`, 'Scope search (SIM)')
      if (alert?.repeatCount) push(`Repeat-cluster count for this detection fingerprint: ${alert.repeatCount} alert(s) in pool`, 'Scope search (SIM)', ts, 'high')
      if (alert?.chainLabel) push(`Campaign chain: ${alert.chainLabel} — check peers before scoping containment`, 'Scope search (SIM)')
      break
    }
    case 'baseline': {
      if (alert?.packet?.baseline) { push(`30-day normal: ${alert.packet.baseline.normal30d}`, 'Peer baseline (SIM)', ts, 'high')
        push(`Actor role baseline: ${alert.packet.baseline.role}`, 'Peer baseline (SIM)') }
      if (corp.peerBaseline) push(`Peer baseline: ${corp.peerBaseline}`, 'Peer baseline (SIM)', ts, 'high')
      break
    }
  }
  if (kind === 'vuln' && corp.asset) push(`Patch state from CMDB: ${corp.asset.patchedWithin}. No CVE/exposure record is attached to this alert — do not invent one; check Vuln module for the asset.`, 'CMDB patch state (SIM)')
  const spec = PIVOT_CATALOGUE.find((p) => p.kind === kind)
  return {
    kind, label: spec?.label ?? kind, simulated: true, empty: items.length === 0,
    note: items.length === 0
      ? `No records / log source unavailable for ${spec?.label ?? kind} on this alert (SIM). State that uncertainty on the board instead of guessing.`
      : `${items.length} simulated record(s) — pin what matters to FOR / AGAINST / UNKNOWN and say why.`,
    items: items.slice(0, 12),
  }
}

/** FN/TN exercise prompts (public). Answer keys live server-side only.
 * Wave-10: FN/TN exist ONLY as hunt/coverage exercises like these —
 * never as fake queue alerts (a false negative by definition did
 * not fire; a true negative is the absence of an incident). The
 * queue bank therefore contains TP/BTP/FP templates only, pinned
 * in tests/quality-alerts-calibration.test.ts. */
export interface ProofExercise { id: string; kind: 'false-negative' | 'true-negative'; estate: string; title: string; brief: string; choices: string[] }
export const PROOF_EXERCISES: ProofExercise[] = [
  { id: 'fn-identity-1', kind: 'false-negative', estate: 'identity', title: 'The alert that never fired: token replay', brief: 'Incident report: a refresh token was replayed from a second ASN 6 hours after a normal sign-in. No alert fired. Which chain link most likely broke?', choices: ['No log source for token use', 'Threshold set above the observed count', 'Suppression rule for the user', 'Parsing gap dropped the ASN field', 'Rule logic only checked password sign-ins'] },
  { id: 'fn-finance-1', kind: 'false-negative', estate: 'finance/banking', title: 'Missed detection: slow payment-file exfil', brief: 'DLP later found nightly 2 MB payment-file uploads to a personal drive over 19 days. The volume rule (50 MB/day) never fired. Best fix with FP cost stated?', choices: ['Lower volume threshold to 1 MB/day for all users', 'Destination-aware rule: finance file types to non-corporate storage, any volume', 'Block all cloud storage', 'Alert on every upload'] },
  { id: 'fn-appsec-1', kind: 'false-negative', estate: 'application/API security', title: 'Missed detection: BOLA probing', brief: 'API logs show sequential object IDs enumerated with 403s, then one 200. WAF rule only counted 5xx. Root cause category?', choices: ['Collection: API logs not onboarded', 'Logic: rule watched wrong status class', 'Triage: alert fired and was closed', 'Tuning: suppression window'] },
  { id: 'fn-ai-1', kind: 'false-negative', estate: 'AI workload', title: 'Missed detection: prompt-injection data pull', brief: 'An internal AI agent summarised restricted tickets for an unauthorised user via tool calls. No DLP alert. What proof would you search first?', choices: ['Agent tool-call audit + ticket ACL check', 'GPU utilisation graph', 'Model temperature settings', 'User satisfaction survey'] },
  { id: 'tn-quiet-1', kind: 'true-negative', estate: 'endpoint', title: 'Quiet queue calibration', brief: 'Shift slice: 14 low-severity alerts, all known scanner/backup/service-account patterns inside approved windows, baselines flat. Correct close?', choices: ['Escalate all as suspected intrusion', 'Prove known-good per pattern (window+owner+baseline), close as TN/no incident', 'Close without checking to save time', 'Open a major incident'] },
  { id: 'tn-network-1', kind: 'true-negative', estate: 'network', title: 'High volume, no incident', brief: 'Top talker is the backup server replicating to the DR site inside its change window; bytes match 30d baseline. Correct disposition of the volume alert?', choices: ['True Positive — volume is proof', 'Benign explanation proven by window+baseline; close, note restraint', 'False Negative', 'Needs containment of backup server'] },
  { id: 'fn-k8s-blindspot', kind: 'false-negative', estate: 'cloud/Kubernetes', title: 'Missed detection: unlogged exec into prod pod', brief: 'Post-incident review shows an attacker ran kubectl exec inside a payment namespace pod. Audit logs exist for API create/delete, but no alert fired for exec. Which gap caused the miss?', choices: ['API server audit policy excluded pods/exec subresource', 'DNS resolver cache expired', 'Container image was signed', 'Pod CPU limit was too high'] },
  { id: 'fn-siem-suppression', kind: 'false-negative', estate: 'SIEM engineering', title: 'Missed detection: overly broad suppression rule', brief: 'A real credential-stuffing burst hit the SSO portal from 40 IPs without firing an alert. Investigation finds a 6-month-old exclusion for the SSO service subnet still active. Root cause?', choices: ['Expired broad suppression masked real malicious source traffic', 'Clock skew on the domain controller', 'MFA push notification delay', 'Missing TLS certificate on intranet wiki'] },
  { id: 'tn-dr-rehearsal', kind: 'true-negative', estate: 'finance/banking', title: 'Scheduled DR failover rehearsal', brief: 'During a signed-off Sunday disaster-recovery window, core banking read replicas shifted to the secondary region and triggered cross-region replication notices. All hashes and approvers match change CHG-4412. Correct close?', choices: ['Escalate as ransomware exfiltration immediately', 'Verify change ticket window, approver, and destination account match; close as TN/no incident', 'Delete the replication rule permanently', 'Disable the DBA account without checking change control'] },
  { id: 'tn-patch-reboot', kind: 'true-negative', estate: 'endpoint', title: 'Post-patch fleet reboot spike', brief: 'At 02:15 UTC on Patch Tuesday, 180 servers generated Event 6005/6006 restarts and temporary service-stop events. Endpoint ring-2 maintenance window matches WSUS deployment ID. Best analyst decision?', choices: ['Declare a wiper outbreak across all 180 hosts', 'Correlate host list and timestamp against ring-2 maintenance record; close as TN/no incident once confirmed', 'Ignore all server restarts without checking the maintenance window', 'Quarantine every domain controller'] },
  { id: 'fn-edr-tamper-gap', kind: 'false-negative', estate: 'endpoint', title: 'Missed detection: sensor stopped, no alert', brief: 'Ransomware staging ran for 40 minutes after the EDR sensor service was stopped. The tamper rule required the sensor heartbeat AND a process-stop event; the heartbeat collector was down that night. Which link broke?', choices: ['Collection: heartbeat telemetry missing, so the join never matched', 'Threshold: 40 minutes below the alert window', 'Triage: alert fired and was closed as maintenance', 'Parsing: hostname field dropped'] },
  { id: 'fn-dns-doh-bypass', kind: 'false-negative', estate: 'network', title: 'Missed detection: DNS over HTTPS bypass', brief: 'Malware resolved C2 domains via DNS-over-HTTPS to a public resolver. The DNS tunnelling rule saw zero queries from the host. Best coverage fix?', choices: ['Lower the DNS entropy threshold', 'Egress policy: block/redirect unauthorised DoH resolvers and alert on DoH SNI from endpoints', 'Alert on every HTTPS connection', 'Disable DNS logging'] },
  { id: 'fn-cloudtrail-region', kind: 'false-negative', estate: 'cloud', title: 'Missed detection: unused-region activity', brief: 'An attacker created instances in a cloud region the company never uses. The cloud rules only evaluated the two production regions. Root cause category?', choices: ['Logic: region allowlist in the rule excluded the attack region', 'Collection: CloudTrail disabled globally', 'Threshold: instance count too low', 'Triage: alert closed as cost noise'] },
  { id: 'fn-mail-rule-blindspot', kind: 'false-negative', estate: 'email/identity', title: 'Missed detection: inbox rule via Graph', brief: 'A forwarding rule was created through the Graph API; the mailbox-audit rule only watched Exchange PowerShell cmdlets. Which proof would you hunt first?', choices: ['Graph audit log for inbox-rule creation across the tenant', 'SMTP banner history', 'Mailbox size report', 'Spam filter statistics'] },
  { id: 'fn-lolbin-allowlist', kind: 'false-negative', estate: 'endpoint', title: 'Missed detection: signed-binary abuse', brief: 'An attacker ran a signed Microsoft binary with attacker-controlled arguments. The rule allowlisted the binary by signer alone. Best fix with FP cost stated?', choices: ['Block the signed binary fleet-wide', 'Argument-aware logic: signer plus command-line/parent/destination checks, tuned on the FP corpus', 'Alert on every signed binary execution', 'Remove EDR from servers'] },
  { id: 'tn-scanner-window', kind: 'true-negative', estate: 'network', title: 'Vulnerability scan inside its window', brief: 'An authenticated scan touched 400 hosts from the scanner address inside the weekly window; credential use matches the scan account and findings landed in the vuln platform. Correct close?', choices: ['Escalate as lateral movement', 'Verify scanner address, account and window; close as TN/no incident and link the scan job', 'Block the scanner address permanently', 'Reset every scanned host credential'] },
  { id: 'tn-ceo-travel', kind: 'true-negative', estate: 'identity', title: 'Executive sign-in from abroad', brief: 'An executive signed in from a conference city with the managed laptop, FIDO2 satisfied, travel record filed, and peer executives show the same pattern. Correct disposition?', choices: ['Revoke all sessions immediately', 'Verify device, MFA method and travel record; close as TN/no incident with evidence noted', 'Close without checking because of seniority', 'Open a major incident'] },
  { id: 'tn-backup-immutable', kind: 'true-negative', estate: 'endpoint', title: 'Backup volume spike after migration', brief: 'Backup egress tripled the week a file server migrated; destination is the immutable vault, job accounting matches source bytes, restore test passed. Correct close?', choices: ['Treat as exfiltration and isolate the server', 'Verify destination ownership, job accounting and restore test; close as TN/no incident', 'Delete the backup rule', 'Ignore all future backup alerts'] },
  { id: 'tn-ai-eval-harness', kind: 'true-negative', estate: 'AI workload', title: 'Agent tool calls in sandbox tenant', brief: 'An agent crossed tool boundaries repeatedly, all inside the sandbox tenant against mock tools with synthetic data during an evaluation run. Correct disposition?', choices: ['Disable the agent platform', 'Verify tenant, mock endpoints and synthetic data; close as TN/no incident, keep the eval evidence', 'Escalate as insider exfiltration', 'Block all agent tool calls'] },
  { id: 'tn-cert-rotation', kind: 'true-negative', estate: 'identity', title: 'Federation certificate rotation', brief: 'The SAML signing certificate rotated with old/new overlap, metadata stayed on the IdP vendor domain, and the rotation matches the calendar. Correct close?', choices: ['Treat as token forgery and disable federation', 'Verify overlap window, metadata ownership and calendar; close as TN/no incident', 'Close without checking the metadata endpoint', 'Reset all user passwords'] },
]
