'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — v105 Mentor Lens
//
// Guided-mode support lives on the SURFACE, not behind a banner: any
// SOC term rendered through <Lens k="risk">risk</Lens> gets the dotted
// "there's a definition here" affordance and a hover/focus/touch popover
// with a one-breath, beginner-friendly definition. Same visual language
// (and the same .vm-gloss CSS) as the Academy inline glossary, so learners
// meet ONE consistent "tap to learn" pattern across the whole platform.
//
// Coexistence with the Academy glossary (glossary-inline.tsx): both bind
// delegated listeners on .vm-gloss. The Academy handler requires an
// enclosing .vm-gloss-scope (absent on SOC surfaces — it returns early);
// this handler requires data-def (absent on Academy terms — it returns
// early). Each only ever opens its own payload.
// ============================================================
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** the SOC term dictionary — one-breath definitions, no jargon loops */
export const LENS_DEFS: Record<string, string> = {
  risk: 'Risk score (0–100, Splunk Risk-Based Alerting style): severity × detection confidence × asset importance. It answers "how much attention does this deserve right now" — higher risk jumps the queue even at lower severity.',
  severity: 'How bad the alert WOULD be if it were real: Critical → High → Medium → Low → Info. Severity does NOT say whether it is true — that is your call to make.',
  sla: 'Service-Level Agreement — the clock a SOC contractually works against (e.g. Criticals triaged within 15 minutes). Live queues are sorted so the oldest high-severity alerts surface first.',
  mitre: 'MITRE ATT&CK — the industry-shared catalog of real adversary tactics (the WHY) and techniques (the HOW), each with an ID like T1566. Mapping alerts to ATT&CK makes patterns comparable across vendors.',
  kev: 'Known Exploited Vulnerabilities — the US CISA catalog of bugs adversaries are CONFIRMED using in the wild. A KEV-listed CVE jumps triage priority: exploitation is not hypothetical.',
  epss: 'Exploit Prediction Scoring System (0–100%): the probability a vulnerability gets exploited in the wild within 30 days. High EPSS + internet-facing asset = prioritize the patch.',
  cvss: 'Common Vulnerability Scoring System (0–10): the technical severity of a vulnerability — how bad it is in the abstract. CVSS says nothing about whether YOUR systems are exposed.',
  edr: 'Endpoint Detection & Response — the agent on laptops/servers (CrowdStrike, Defender, SentinelOne) that watches process, file and network behavior on the device itself.',
  ndr: 'Network Detection & Response — sensors that watch east-west and north-south traffic, so threats that never touch an endpoint (lateral movement, C2 beacons) are still visible.',
  waf: 'Web Application Firewall — sits in front of web apps and inspects HTTP for exploits (SQLi, XSS, path traversal). Its alerts are rule-based and often noisy — judge the payload, not the alert.',
  iam: 'Identity & Access Management — the system of accounts, roles and permissions (Okta, Entra ID, AWS IAM). Most real breaches start with an identity problem, not a malware problem.',
  mfa: 'Multi-Factor Authentication — a second proof beyond the password. MFA-fatigue alerts mean someone is spamming push prompts hoping a user taps Approve.',
  ioc: 'Indicator of Compromise — a concrete artifact you can match: an IP, domain, file hash, user-agent. IOCs answer "was THIS thing here?"',
  ioa: 'Indicator of Attack — behavior-based signal (a process spawning a powershell child, unusual WinRM usage). IOCs find known-bad things; IOAs find suspicious behavior even with no known-bad artifact.',
  ttp: 'Tactics, Techniques & Procedures — the adversary playbook: tactics are goals (Initial Access), techniques are methods (phishing), procedures are the specific habits of a group.',
  fp: 'False positive — the alert fired on benign activity. Tuning FPs (excluding the scanner subnet, whitelisting the backup job) is a core SOC skill: the goal is less noise, not ignored alarms.',
  tp: 'True positive — the detection caught genuinely malicious or policy-violating activity. Confirming a TP usually ends in escalation or containment.',
  beacon: 'A compromised host "phoning home" to its C2 server at machine-regular intervals. In the traffic view, look for the tell: same size, same destination, near-constant gaps.',
  pps: 'Packets per second — raw traffic intensity. Read it next to Mbps: many tiny packets (pps ≫ normal, throughput normal) usually means scanning; huge throughput at normal pps means bulk transfer.',
  escalation: 'Handing a confirmed or suspected-true alert to the next tier (L2/L3) or the IR team with your notes attached. Escalate when the evidence exceeds your access or the case needs deeper forensics.',
  containment: 'Stopping the bleed without destroying evidence: isolate the host, disable the account, block the domain at the firewall. Containment is reversible first, destructive only when it must be.',
  'kill-chain': 'The Intrusion Kill Chain: Recon → Weaponize → Deliver → Exploit → Install → C2 → Actions on Objective. Breaking ANY link stops the intrusion — you do not have to catch everything.',
  'cold-case': 'A stalled or unsolved historical case reopened for review. Cold-case work is where pattern-recognition skills compound: fresh eyes plus better tooling crack old mysteries.',
  aar: 'After-Action Report — the structured debrief after a shift or incident: what happened, what was handled well, what to change. SOCs that skip AARs repeat their mistakes.',
  'hunt-hypothesis': 'A threat hunt starts as a falsifiable statement ("an attacker would spawn powershell from WMI on a weekend"). You design queries to prove it WRONG — findings are what survives.',
  'entity-pivot': 'One entity (IP, host, user) traced across every module at once: its alerts, incident cases and wire frames side-by-side. Real SOCs pivot on entities, not on single alerts.',
  enrichment: 'The context automatically attached to an alert: GeoIP, ASN, WHOIS age, threat-intel reputation. Enrichment saves lookups — but always verify: intel feeds can be stale or wrong.',
  dmarc: 'Domain-based Message Authentication, Reporting & Conformance — the DNS policy that tells receiving servers what to do when SPF/DKIM fail (none / quarantine / reject). A DMARC fail on your own domain is a spoofing attempt in flight.',
  detonation: 'Sandbox detonation — executing an attachment or URL inside an isolated VM to watch what it actually does (process tree, network calls, dropped files). Verdicts are behavioral, so novel malware is still caught.',
}

let bound = false
/** delegated activation, bound once — hover, keyboard focus and touch tap */
function bindLens() {
  if (bound || typeof window === 'undefined') return
  bound = true
  let pop: HTMLDivElement | null = null
  const ensure = () => {
    if (pop && document.body.contains(pop)) return pop
    pop = document.createElement('div')
    pop.className = 'vm-gloss-pop'
    pop.setAttribute('role', 'tooltip')
    document.body.appendChild(pop)
    return pop
  }
  const show = (btn: HTMLElement) => {
    const def = btn.dataset.def
    if (!def) return
    const el = ensure()
    el.innerHTML = ''
    const p = document.createElement('p')
    p.textContent = def
    el.appendChild(p)
    const r = btn.getBoundingClientRect()
    el.style.left = `${Math.max(8, Math.min(window.innerWidth - 296, r.left))}px`
    el.style.top = `${Math.min(window.innerHeight - 140, r.bottom + 8)}px`
    el.classList.add('vm-gloss-pop-open')
  }
  const hide = () => pop?.classList.remove('vm-gloss-pop-open')
  document.addEventListener('pointerover', (e) => {
    const btn = (e.target as HTMLElement).closest?.('.lens-term')
    if (btn) show(btn as HTMLElement)
  })
  document.addEventListener('pointerout', (e) => {
    if ((e.target as HTMLElement).closest?.('.lens-term')) hide()
  })
  document.addEventListener('focusin', (e) => {
    const btn = (e.target as HTMLElement).closest?.('.lens-term')
    if (btn) show(btn as HTMLElement)
  })
  document.addEventListener('focusout', hide)
  document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest?.('.lens-term')
    if (btn) {
      if (pop?.classList.contains('vm-gloss-pop-open')) hide()
      else show(btn as HTMLElement)
    } else hide()
  })
  window.addEventListener('scroll', hide, { passive: true })
}

/** The dotted-underline term. Rendered as a real <button> so keyboard
 *  focus shows the definition too (WCAG — help is never hover-only). */
export function Lens({ k, className, children }: { k: string; className?: string; children?: ReactNode }) {
  useEffect(bindLens, [])
  const def = LENS_DEFS[k]
  if (!def) return <span className={className}>{children ?? k}</span>
  return (
    <button
      type="button"
      className={cn('vm-gloss lens-term', className)}
      data-def={def}
      aria-label={`${typeof children === 'string' ? children : k} — definition`}
    >{children ?? k}</button>
  )
}
