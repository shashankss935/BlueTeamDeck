// ============================================================
// Academy lesson sequence layer (2027-01-02 counts-quality fix, §2)
//
// The audit found 36 finished-but-unreachable "ghost" lessons and
// 39 thin depth lessons appended at course ends with inflated
// minutes. This layer is the single, explicit fix:
//
//  • WIRED: 8 ghost lessons that filled real holes are now in the
//    curriculum — GCP (gcpu-01/02 + cloud-19707) into CLOUD-401,
//    scripting (l1x-script, l3x-script), daily queue craft
//    (l1q-01), detection data engineering (det-19702) and CTI
//    deception (cti-19701).
//  • RETIRED: 8 thin depth lessons that duplicated core lessons
//    were removed from source (d101-03, d101-06, d301-03,
//    dcloud-07/08/09, ddet-02, dcti-03); their unique points are
//    merged into the core lessons via SECTION_ADDITIONS below.
//    The remaining 28 ghost lessons duplicated core topics and
//    were deleted from their source files. Net count is
//    unchanged: 214 lessons, same per-course counts, 104 modules.
//  • SEQUENCE: LESSON_ORDER / MODULE_ORDER put depth lessons in
//    topical position (NET-401 DNS before HTTP/TLS/email/VPN and
//    the net-20 capstone last; CLOUD-401 grouped Microsoft →
//    SC-200 → AWS → GCP; Security+ and AD depth in order).
//    academy-modules applies the same order, so flattened module
//    order always equals lesson order (the audit invariant).
//  • MINUTES: honestMinutes() recomputes every lesson's mins from
//    its actual word count, both directions — core lessons were
//    understated, depth lessons claimed 18–34 min for ~650 words.
// ============================================================
import type { AcademyTrack, TrackLesson, TrackSection } from './academy-types'
import { GCPU_01, GCPU_02 } from './academy-lessons-gcpx'
import { L1_SCRIPTING, L3_SCRIPTING } from './academy-lessons-scripting'
import { L1_QUEUE_CRAFT } from './academy-lessons-m17'
import { CLOUD_19707 } from './academy-lessons-v197/cloud-401'
import { DET_19702 } from './academy-lessons-v197/det-401'
import { CTI_19701 } from './academy-lessons-v197/cti-401'

/** Ghost lessons wired into the curriculum, by track code. */
export const WIRED_LESSONS: Record<string, TrackLesson[]> = {
  'SOC-101': [L1_QUEUE_CRAFT, L1_SCRIPTING],
  'SOC-301': [L3_SCRIPTING],
  'CLOUD-401': [GCPU_01, GCPU_02, CLOUD_19707],
  'DET-401': [DET_19702],
  'CTI-401': [CTI_19701],
}

export const WIRED_LESSON_IDS: string[] = Object.values(WIRED_LESSONS).flatMap((ls) => ls.map((l) => l.id))

/** Thin depth lessons retired in this fix (removed from source). */
export const RETIRED_LESSON_IDS: string[] = [
  'd101-03', 'd101-06', 'd301-03', 'dcloud-07', 'dcloud-08', 'dcloud-09', 'ddet-02', 'dcti-03',
]

/** Canonical reading order per track — module-contiguous by design. */
export const LESSON_ORDER: Record<string, string[]> = {
  'SOC-101': ['m0-01', 'm0-02', 'm0-03', 'm0-04', 'm0-05', 'm0-06', 'm0-07', 'm0-08', 'l1-01', 'l1-02', 'l1q-01', 'l1-16', 'l1-17', 'd101-01', 'd101-02', 'l1-03', 'l1-04', 'l1-18', 'l1-05', 'l1-06', 'l1-07', 'l1-08', 'l1x-script', 'l1-19', 'l1-09', 'l1-10', 'l1-11', 'l1-12', 'l1-20', 'l1-21', 'd101-04', 'd101-05', 'l1-13', 'l1-14', 'l1-22', 'l1-23', 'l1-24', 'l1-15', 'l1-25', 'l1-26', 'l1u-01', 'l1u-02'],
  'SOC-201': ['l2-12', 'l2-04', 'l2-01', 'l2-15', 'l2-16', 'l2-17', 'l2-13', 'l2-02', 'l2-07', 'd201-01', 'd201-02', 'd201-03', 'l2-03', 'l2-24', 'l2-06', 'l2-05', 'l2-22', 'l2-23', 'l2-08', 'l2-18', 'l2-09', 'l2-10', 'l2-11', 'd201-04', 'd201-05', 'l2-19', 'l2-20', 'l2-21', 'l2-14', 'l2u-01', 'l2u-02'],
  'SOC-301': ['l3-11', 'l3-08', 'l3-12', 'l3-05', 'l3-01', 'l3-02', 'l3-17', 'l3-18', 'l3-13', 'l3-04', 'l3-03', 'l3-19', 'l3-20', 'd301-01', 'd301-02', 'd301-04', 'd301-05', 'd301-06', 'l3-14', 'l3-15', 'l3-09', 'l3-21', 'l3-16', 'l3x-script', 'l3-06', 'l3-22', 'l3-23', 'd301-07', 'd301-08', 'd301-09', 'l3-07', 'l3-10', 'l3-24', 'l3u-01', 'l3u-02'],
  'NET-401': ['net-01', 'net-02', 'net-03', 'net-17', 'net-18', 'net-04', 'net-05', 'net-06', 'net-13', 'net-14', 'dnet-02', 'net-24', 'net-25', 'net-26', 'net-09', 'dnet-01', 'net-27', 'net-11', 'net-10', 'net-15', 'net-12', 'net-07', 'net-08', 'net-16', 'net-19', 'net-21', 'net-22', 'net-23', 'net-28', 'netu-01', 'netu-02', 'net-20'],
  'CLOUD-401': ['cloud-01', 'cloud-02', 'cloud-09', 'cloud-10', 'cloud-03', 'cloud-04', 'cloud-05', 'cloud-11', 'cloud-12', 'dcloud-01', 'dcloud-02', 'dcloud-03', 'dcloud-04', 'dcloud-05', 'dcloud-06', 'cloud-06', 'cloud-13', 'cloud-14', 'gcpu-01', 'gcpu-02', 'cloud-19707', 'cloud-15', 'cloud-16', 'cloud-17', 'cloud-18', 'cloud-07', 'cloud-08', 'cloudu-01', 'cloudu-02'],
  'DET-401': ['det-bridge-01', 'det-01', 'det-02', 'det-09', 'det-10', 'det-03', 'det-04', 'det-11', 'det-12', 'det-13', 'det-14', 'ddet-01', 'det-19702', 'ddet-03', 'det-05', 'det-06', 'det-07', 'det-08', 'det-15', 'det-16', 'detu-01', 'detu-02'],
  'CTI-401': ['cti-01', 'cti-02', 'cti-03', 'cti-04', 'cti-05', 'cti-06', 'dcti-01', 'dcti-02', 'cti-09', 'cti-10', 'cti-11', 'cti-12', 'cti-13', 'cti-14', 'cti-15', 'cti-07', 'cti-08', 'dcti-04', 'dcti-05', 'cti-19701', 'cti-16', 'ctiu-01', 'ctiu-02'],
}

/** Canonical module order per track (same sequence, module grain). */
export const MODULE_ORDER: Record<string, string[]> = {
  'SOC-101': ['soc101-m0', 'soc101-m1', 'soc101-m9', 'soc101-m16', 'soc101-m2', 'soc101-m10', 'soc101-m3', 'soc101-m4', 'soc101-m11', 'soc101-m5', 'soc101-m6', 'soc101-m12', 'soc101-m17', 'soc101-m7', 'soc101-m13', 'soc101-m8', 'soc101-m14', 'soc101-m15'],
  'SOC-201': ['soc201-m1', 'soc201-m2', 'soc201-m11', 'soc201-m3', 'soc201-m4', 'soc201-m5', 'soc201-m18', 'soc201-m6', 'soc201-m12', 'soc201-m7', 'soc201-m13', 'soc201-m8', 'soc201-m14', 'soc201-m9', 'soc201-m19', 'soc201-m15', 'soc201-m16', 'soc201-m10', 'soc201-m17'],
  'SOC-301': ['soc301-m1', 'soc301-m2', 'soc301-m3', 'soc301-m10', 'soc301-m4', 'soc301-m11', 'soc301-m16', 'soc301-m5', 'soc301-m6', 'soc301-m12', 'soc301-m7', 'soc301-m8', 'soc301-m13', 'soc301-m17', 'soc301-m9', 'soc301-m14', 'soc301-m15'],
  'NET-401': ['net401-m1', 'net401-m2', 'net401-m3', 'net401-m5', 'net401-m12', 'net401-m10', 'net401-m4', 'net401-m16', 'net401-m11', 'net401-m6', 'net401-m7', 'net401-m8', 'net401-m13', 'net401-m14', 'net401-m15', 'net401-m9'],
  'CLOUD-401': ['cloud401-m1', 'cloud401-m5', 'cloud401-m2', 'cloud401-m3', 'cloud401-m6', 'cloud401-m11', 'cloud401-m7', 'cloud401-m12', 'cloud401-m8', 'cloud401-m9', 'cloud401-m4', 'cloud401-m10'],
  'DET-401': ['det401-m0', 'det401-m1', 'det401-m5', 'det401-m2', 'det401-m6', 'det401-m7', 'det401-m10', 'det401-m3', 'det401-m4', 'det401-m8', 'det401-m9'],
  'CTI-401': ['cti401-m1', 'cti401-m2', 'cti401-m10', 'cti401-m4', 'cti401-m5', 'cti401-m6', 'cti401-m7', 'cti401-m3', 'cti401-m11', 'cti401-m8', 'cti401-m9'],
}

/** Module membership changes (wired/retired lessons, DNS into the
 *  protocol module, AWS lessons grouped, capstone module last). */
export const MODULE_LESSON_OVERRIDES: Record<string, string[]> = {
  'soc101-m1': ['l1-01', 'l1-02', 'l1q-01'],
  'soc101-m4': ['l1-07', 'l1-08', 'l1x-script'],
  'soc101-m16': ['d101-01', 'd101-02'],
  'soc101-m17': ['d101-04', 'd101-05'],
  'soc301-m7': ['l3-16', 'l3x-script'],
  'soc301-m16': ['d301-01', 'd301-02', 'd301-04', 'd301-05', 'd301-06'],
  'net401-m3': ['net-04', 'net-05', 'net-06', 'net-13', 'net-14'],
  'net401-m5': ['dnet-02'],
  'net401-m16': ['dnet-01'],
  'cloud401-m3': ['cloud-05'],
  'cloud401-m7': ['cloud-06', 'cloud-13', 'cloud-14'],
  'cloud401-m12': ['gcpu-01', 'gcpu-02', 'cloud-19707'],
  'det401-m10': ['ddet-01', 'det-19702', 'ddet-03'],
  'cti401-m11': ['dcti-04', 'dcti-05', 'cti-19701'],
}

interface SequencableModule { id: string; lessonIds: string[] }

/** Reorder one track's modules to MODULE_ORDER, applying membership
 *  overrides. Throws if the flattened order drifts from LESSON_ORDER. */
export function sequenceModules<T extends SequencableModule>(trackCode: string, modules: T[]): T[] {
  const order = MODULE_ORDER[trackCode]
  if (!order) return modules
  const byId = new Map(modules.map((m) => [m.id, m]))
  const sequenced = order.map((id) => {
    const mod = byId.get(id)
    if (!mod) throw new Error(`sequenceModules(${trackCode}): module ${id} not found`)
    const override = MODULE_LESSON_OVERRIDES[id]
    return override ? { ...mod, lessonIds: [...override] } : mod
  })
  const extra = modules.filter((m) => !order.includes(m.id))
  if (extra.length) {
    throw new Error(`sequenceModules(${trackCode}): modules missing from MODULE_ORDER: ${extra.map((m) => m.id).join(', ')}`)
  }
  const flat = sequenced.flatMap((m) => m.lessonIds)
  const expected = LESSON_ORDER[trackCode]
  if (JSON.stringify(flat) !== JSON.stringify(expected)) {
    throw new Error(`sequenceModules(${trackCode}): module order does not flatten to LESSON_ORDER`)
  }
  return sequenced
}

/** Wire ghost lessons in, append gap-fill/merge sections, and sort
 *  every track to LESSON_ORDER. Throws on any id drift. */
export function applyLessonSequence(tracks: AcademyTrack[]): AcademyTrack[] {
  return tracks.map((t) => {
    const order = LESSON_ORDER[t.code]
    if (!order) return t
    const byId = new Map<string, TrackLesson>()
    for (const l of t.lessons) {
      if (RETIRED_LESSON_IDS.includes(l.id)) continue
      byId.set(l.id, l)
    }
    for (const l of WIRED_LESSONS[t.code] ?? []) {
      if (byId.has(l.id)) throw new Error(`applyLessonSequence(${t.code}): wired lesson collision ${l.id}`)
      byId.set(l.id, l)
    }
    const lessons = order.map((id) => {
      const lesson = byId.get(id)
      if (!lesson) throw new Error(`applyLessonSequence(${t.code}): lesson ${id} in LESSON_ORDER not found`)
      const additions = SECTION_ADDITIONS[id]
      if (!additions?.length) return lesson
      const fresh = additions.filter((s) => !lesson.sections.some((x) => x.h === s.h))
      if (!fresh.length) return lesson
      // Keep a trailing '2026 reality check' section last (the
      // currency overlay's contract): gap-fill sections land
      // before it, a reality-check addition itself appends.
      const last = lesson.sections[lesson.sections.length - 1]
      if (last?.h === '2026 reality check' && !fresh.some((x) => x.h === '2026 reality check')) {
        return { ...lesson, sections: [...lesson.sections.slice(0, -1), ...fresh, last] }
      }
      return { ...lesson, sections: [...lesson.sections, ...fresh] }
    })
    const extra = [...byId.keys()].filter((id) => !order.includes(id))
    if (extra.length) {
      throw new Error(`applyLessonSequence(${t.code}): lessons missing from LESSON_ORDER: ${extra.join(', ')}`)
    }
    return { ...t, lessons }
  })
}

/** Word count of everything a learner reads in a lesson. */
export function lessonWords(lesson: TrackLesson): number {
  let n = 0
  const walk = (v: unknown): void => {
    if (typeof v === 'string') n += v.split(/\s+/).filter(Boolean).length
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk({ ...lesson, mins: 0 })
  return n
}

/**
 * Honest minutes, both directions: technical reading plus the
 * worked example and practice prompts at ~140 words/minute,
 * floored at 5 so a short depth lesson still budgets its
 * exercises. Recomputed from the final lesson object, so the
 * number can never drift from the content again.
 */
export function honestMinutes(tracks: AcademyTrack[]): AcademyTrack[] {
  return tracks.map((t) => ({
    ...t,
    lessons: t.lessons.map((l) => ({ ...l, mins: Math.max(5, Math.round(lessonWords(l) / 140)) })),
  }))
}

/**
 * Original gap-fill and merge sections (2027-01-02): cert-blueprint
 * holes the audit named, plus the unique points of the retired
 * thin depth lessons, folded into the core lesson that owns the
 * topic instead of living as a duplicate lesson.
 */
export const SECTION_ADDITIONS: Record<string, TrackSection[]> = {
  // Retired d101-03 (GRC) + ghost l1-19703 (BC/DR) merged here;
  // Security+ gaps: data classification, threat modeling.
  'l1-16': [{
    h: 'Governance, classification and threat modeling an L1 actually uses',
    md: `Governance sounds like paperwork until it decides your ticket. **Data classification** (public → internal → confidential → restricted, or your employer's labels) sets handling: a restricted spreadsheet leaving by personal mail is an incident at any volume, while the same bytes of public marketing copy are a coaching note — always read the label before the size. **Threat modeling** is the structured version of "what could go wrong here": name the asset, the trust boundary it crosses, and the abuse case (STRIDE is the common checklist — spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege). You will rarely run a full model at L1, but you inherit its output: the detection that fired exists because someone modeled that abuse case, and your escalation is stronger when it names the boundary crossed. **Business continuity / disaster recovery (BC/DR)** bounds response choices: recovery time and recovery point objectives (RTO/RPO) tell you whether "isolate the server now" costs minutes or a trading day, and the DR runbook — not improvisation — decides failover order during ransomware. Governance, risk and compliance (GRC) closes the loop: risk registers record accepted exposure, audits test whether controls operate, and your ticket evidence is frequently the artifact both consume. Write tickets as if an auditor and a DR coordinator will read them, because eventually both will.`,
  }],
  // CySA+ gaps: tabletop exercises, legal hold.
  'l1-13': [{
    h: 'Tabletop exercises and legal hold: response before and after the incident',
    md: `Two response duties sit outside the live incident. A **tabletop exercise** is a facilitated walk-through of a hypothetical incident — no systems touched — where the SOC, IT, legal, communications and business owners rehearse decisions: who can authorize isolating the payment platform, who calls the regulator, what gets said publicly and when. Its product is not a score; it is the list of decisions nobody owned, found cheaply. Analysts who have sat one escalate faster because the authority map is already in their head. A **legal hold** is the opposite end: once litigation, investigation or regulation is reasonably anticipated, counsel directs preservation — routine deletion, mailbox auto-purge, log rotation and device reimaging stop for in-scope material, and chain of custody starts. For the SOC this changes hands-on work immediately: image before rebuild, export logs before retention expires, record who touched what, and never "clean up" a held mailbox or host. Containment still proceeds, but every destructive step needs the hold owner's explicit clearance. If you are unsure whether a hold applies, ask before you wipe — preservation mistakes are the ones that cannot be undone.`,
  }],
  // Retired d101-06 (vulnerability language) merged here.
  'l1-23': [{
    h: 'Reading a vulnerability record without being misled by it',
    md: `A CVE record is a claim, not a verdict. Read it in order: the **affected product and version range** (does your estate even run it, and is the vulnerable component reachable?), the **CVSS vector** rather than the headline score (attack vector and privileges required tell you who can exploit it; scope tells you what else falls), **exploit maturity** (proof-of-concept, weaponized, or listed in CISA's Known Exploited Vulnerabilities catalog — KEV listing outranks a higher CVSS with no exploitation), and **exposure** (internet-facing and identity-adjacent assets first). EPSS adds a probability that exploitation will be observed soon; it complements, never replaces, KEV and exposure. The analyst sentence that survives review names all four: "CVE on the VPN gateway, network-exploitable with no privileges, KEV-listed, internet-facing — patch or mitigate today; the higher-CVSS database flaw is internal-only with no known exploitation and waits for the window." Exposure language — attack surface, blast radius, compensating control — is how that ordering gets defended to the business.`,
  }],
  // Queue craft: retired ghost l1q-02 (shift craft) merged here.
  'l1q-01': [{
    h: 'Ticket discipline and tool handling across the working day',
    md: `Queue craft fails in the ticket, not the tool. Write the note while the evidence is on screen: what fired, what you checked, what each check showed, what remains unknown, and the exact next action with an owner. Two minutes of contemporaneous notes beat twenty minutes of reconstruction at handover, and they are what L2, auditors and the next shift actually read. Timebox rabbit holes — if a low-severity alert has consumed its budget without new evidence, escalate or park it with the reason recorded; silent aging is the only unforgivable queue state. Handle tools read-only first: searches, lookups and exports before any state-changing action, and every change (disable, isolate, block) tied to a ticket and verified after execution. Ask for help early and specifically — "I have ruled out X and Y, I cannot explain Z" gets a useful answer in one round; "this looks weird" starts the investigation over. The working day rhythm that survives: clear the aging tail first, batch enrichment lookups, protect one deep-work block for the hard case, and hand over in writing even when the next analyst sits beside you.`,
  }],
  // Security+ gap: WPA3 (wireless) — net-14 owns VPN/Wi-Fi.
  'net-14': [{
    h: 'WPA3 and what changes for wireless monitoring',
    md: `WPA3 replaces WPA2's pre-shared-key handshake with **SAE (Simultaneous Authentication of Equals)**, which resists offline dictionary attacks against captured handshakes — the classic WPA2 capture-and-crack path largely closes. **Protected management frames (PMF, 802.11w)** become mandatory, blunting deauthentication floods that used to force clients off a network (and onto a rogue twin). Enterprise mode adds optional 192-bit suites; transition modes that accept both WPA2 and WPA3 clients re-open downgrade paths and are where monitoring should concentrate. For the SOC: a deauth storm against a WPA3-only SSID is more likely misconfiguration or RF interference than a working evil-twin attack, while clients associating to a same-name WPA2-only BSSID beside your WPA3 estate is exactly the downgrade signature to hunt. Log BSSID, AKM suite and PMF status per association; without those fields wireless alerts are unanswerable.`,
  }],
  // Security+ gap: SAML — hybrid identity owns federation abuse.
  'cloud-08': [{
    h: 'SAML federation: assertions, signing and the Golden SAML pattern',
    md: `SAML single sign-on moves trust to a signed XML assertion: the identity provider authenticates the user and signs claims (who, which groups, authentication time) that the service provider accepts without seeing a password. The security therefore lives in **signing-key custody and validation strictness**. Attacks follow the seams: assertion replay inside its validity window, XML signature wrapping (a validly signed element beside an attacker-controlled one the parser actually reads), and **Golden SAML** — theft of the IdP token-signing certificate lets an attacker forge assertions for any user, including admins, bypassing MFA entirely because the forged assertion can claim it already happened. Detection is census work: inventory signing certificates and their expiry/rotation, alert on assertions for privileged users with no matching IdP authentication event, watch for impossible claim combinations (MFA claimed from a legacy-auth session), and treat IdP signing-key access as tier-zero. Rotation after suspected theft must invalidate the old certificate at every service provider, or the forgery window stays open.`,
  }],
  // Retired dcloud-07 merged here (Entra risk / CA / token replay).
  'cloud-09': [{
    h: 'Conditional Access evaluation and token replay, read as evidence',
    md: `When a sign-in succeeds somewhere it should not, reconstruct the policy decision before blaming the user. Conditional Access evaluates signals — user risk, sign-in risk, device state, client app, location — against every enabled policy; the sign-in log's policy-by-policy result shows which policies applied, which were report-only, and which grant controls (MFA, compliant device) were satisfied or bypassed by a remembered session. **Token replay** breaks the intuition that MFA was "done": a stolen refresh token or session cookie replays an already-satisfied decision from a new device, so the evidence is geometry — same token family, new ASN/device, impossible travel between refreshes — not a fresh MFA prompt. Response order matters: revoke sessions and refresh tokens first (password reset alone leaves replayed tokens alive), then reset credentials, then hunt what the session touched. Report-only policies are your rehearsal space: run the would-block census there before enforcing, and keep break-glass accounts excluded, monitored and alarmed rather than exempt and forgotten.`,
  }],
  // SC-200 gap: Purview — M365 audit lesson owns it.
  'cloud-05': [{
    h: 'Microsoft Purview: audit, eDiscovery and retention as SOC evidence',
    md: `The unified audit log is one surface of **Microsoft Purview**, the compliance plane that also holds eDiscovery, retention policies and data-loss prevention. For investigations the distinctions matter. **Purview Audit** records mailbox, SharePoint, Teams and Entra activity; standard retention is time-boxed, so export early on serious cases and note the retention limit as a stated blind spot. **eDiscovery** (content search and holds) is how legal preserves and collects mailboxes and sites — SOC analysts request it, rarely run it, and must never let routine cleanup race a hold. **Retention policies and labels** decide what still exists to find; a mailbox rule that deletes mail may fail against a retention label, which changes impact assessment. DLP policy matches are leads, not verdicts: a match shows classified content moved, not intent. Name the exact Purview surface in every request — "check Purview" gets you a shrug, "Audit search for New-InboxRule plus eDiscovery hold on the mailbox" gets you evidence.`,
  }],
  // SC-200 gap: Azure Policy — Azure control plane lesson owns it.
  'cloud-11': [{
    h: 'Azure Policy: the guardrail that also writes your evidence',
    md: `Azure Policy evaluates resources against rules at creation and continuously: **deny** effects block non-compliant deployments, **audit** effects record them, and **deployIfNotExists / modify** effects remediate — for example auto-attaching diagnostic settings so new resources start logging to your workspace. For the SOC it is both control and sensor. A deny event is a blocked misconfiguration with an actor attached; a compliance scan flipping a subscription non-compliant after a policy assignment change is a control-plane event worth the same attention as an RBAC grant. The classic failure is telemetry-shaped: resources created outside policy scope (new subscription, excluded management group, exemption granted quietly) never get diagnostic settings, so the absence of logs is a policy finding, not proof of quiet. Hunt the exemptions and assignment changes in the Activity Log, keep policy definitions in code review like detections, and treat "policy says compliant" as a claim to sample, not a conclusion.`,
  }],
  // Retired dcloud-08 merged here (AWS control plane / IAM persistence).
  'cloud-13': [{
    h: 'IAM persistence sweep: the second account you must assume exists',
    md: `Closing an AWS compromise on the first found credential is how incidents recur. Sweep persistence as a census, not a search: new IAM users and access keys, keys created for existing users, login profiles added to programmatic accounts, roles with external or wildcard trust, inline policies attached outside your infrastructure-as-code, Lambda functions and layers (code that runs on a schedule is persistence with a trigger), and EC2 key pairs or user-data changes. CloudTrail management events name the actor for each — join creation events to the compromised principal and to change tickets, and treat every unexplained creation inside the window as attacker-owned until proven otherwise. GuardDuty findings triage the same way: the finding is a lead with a resource attached; your job is the surrounding census (what else did that principal create, assume or read?). Eradication order: disable keys and revoke sessions before deleting, so you can still observe attempted reuse, then remove, then re-run the census and diff it against the pre-incident baseline.`,
  }],
  // Retired dcloud-09 merged here (Kubernetes/container IR).
  'cloud-15': [{
    h: 'Container incident response: audit log, provenance, escape',
    md: `Kubernetes IR stands on three evidence legs. The **API audit log** records who did what to the cluster — exec into pods, secret reads, RBAC changes, privileged pod creation — at a verbosity you must choose before the incident; Metadata level hides the request bodies you will want. **Image provenance** answers whether the running workload is the one you shipped: digest versus tag, registry history, admission-policy decisions; a mutable tag pulled at 03:00 is a finding even if the image scans clean. **Runtime escape** is the boundary question: privileged containers, hostPath mounts, host network/PID namespaces and excessive service-account tokens turn a pod compromise into a node compromise, so containment isolates the node, not just the pod, when those are present. Preserve before you delete: pod spec, logs, audit slice and image digest first — ` + '`kubectl delete`' + ` is evidence destruction with good intentions. Then rotate every secret the pod could read; in Kubernetes, assume the service-account token was taken.`,
  }],
  // Factual gap: named Volatility plugins (memory forensics depth).
  'd301-01': [{
    h: 'The Volatility 3 plugin card: from image to proof',
    md: `Name the plugins or the lesson is folklore. On a Windows image the working sequence is: ` + '`windows.info`' + ` (confirm the image parses and which symbols loaded), ` + '`windows.pslist`' + ` versus ` + '`windows.psscan`' + ` (linked-list processes versus pool-scan finds — a process in psscan but not pslist is unlinked/hidden until explained), ` + '`windows.pstree`' + ` (parentage that exposes injection hosts and odd spawns), ` + '`windows.cmdline`' + ` (the command lines disk forensics wishes it had), ` + '`windows.dlllist`' + ` and ` + '`windows.ldrmodules`' + ` (loaded modules; discrepancies between the three loader lists flag manually mapped code), ` + '`windows.handles`' + ` (open files, keys, mutexes — attribution glue), ` + '`windows.malfind`' + ` (private executable regions with no backing file: injected code candidates to dump and hash), and ` + '`windows.netscan`' + ` (connections and listeners, including closed ones the live host forgot). Linux images mirror it: ` + '`linux.pslist`' + `, ` + '`linux.bash`' + ` (recovered shell history from memory), ` + '`linux.lsof`' + `. Discipline: every plugin output is a lead; the proof is two plugins agreeing (malfind region + netscan socket owned by the same PID) plus a dumped artifact hashed and compared.`,
  }],
  // Retired d301-03 merged here (evtx gaps/carving).
  'l3-20': [{
    h: 'EVTX gaps, clearing and carving: reading the holes',
    md: `Event logs testify twice: in what they record and in where they stop. A **gap** — record IDs jumping, a channel silent while its neighbours continue — has innocent causes (retention rollover, service restart, clock change) and hostile ones, so bound it first: first and last surviving record, neighbouring channels' continuity, and the System log's service events around the edges. **Clearing** announces itself when auditing is on (Security 1102, System 104) but a cleared log with auditing disabled leaves only the gap and the file timestamps. **Carving** recovers records from unallocated space inside .evtx files and from volume shadow copies; carved records are fragments — cite them as recovered, with offsets, never as if the log were intact. The defensible sentence separates the three: what the surviving log proves, what the gap bounds in time, and what carving recovered. Absence of an event inside a proven gap proves nothing, and saying so plainly is what makes the rest of the report believable.`,
  }],
  // BTL2 tools gap: Velociraptor / Chainsaw / CALDERA.
  'l3-07': [{
    h: 'The BTL2 bench: Velociraptor, Chainsaw and CALDERA in one workflow',
    md: `Three open tools cover most scale-forensics and validation work. **Velociraptor** is fleet collection and hunting: VQL queries and artifact packs run across endpoints to pull files, registry keys, event logs or live process state from thousands of hosts in minutes — the answer to "where else does this artifact exist?" without touching each machine. **Chainsaw** is fast EVTX hunting: it parses Windows event logs at speed and matches Sigma rules and built-in detections, turning a folder of .evtx files from one host (or a Velociraptor collection from many) into a timeline of hits. **CALDERA** is adversary emulation: ATT&CK-mapped abilities executed by agents on test hosts to prove whether telemetry and detections actually fire end to end. The workflow joins them: emulate with CALDERA, collect with Velociraptor, hunt the logs with Chainsaw, and record which stage saw what. A detection that has never survived that loop is a hypothesis, and the honest coverage map says so.`,
  }],
  // Factual gap: real tshark commands + TLS 1.3 certificate correction.
  'dnet-01': [{
    h: 'tshark command card — and the TLS 1.3 correction',
    md: 'Reconstruction is commands, not vibes. Start with the conversation census: `tshark -r case.pcap -q -z conv,tcp` (who talked, how much, how long) and `-z io,stat,60` for per-minute shape. Slice by hypothesis with display filters: `tshark -r case.pcap -Y "dns.qry.name contains \\"example\\"" -T fields -e frame.time_epoch -e ip.src -e dns.qry.name` exports evidence rows you can join elsewhere; `-Y "tls.handshake.type == 1" -T fields -e ip.dst -e tls.handshake.extensions_server_name` lists SNI destinations; follow one stream with `-z follow,tcp,ascii,3`. Export objects only where lawful: `--export-objects http,out/`. **Correction that matters:** in TLS 1.2 the server certificate crossed in cleartext and could be read from a capture; in **TLS 1.3 the certificate is encrypted** inside the handshake, so a passive capture shows SNI (unless ECH hides it), timing, sizes and the ClientHello fingerprint — not the certificate. Any workflow that promises certificate details from a TLS 1.3 capture is selling fiction; get certificate evidence from the endpoint, the proxy, or active scanning instead.',
  }],
  'dnet-02': [{
    h: 'Hunting DNS tunnelling with tshark, concretely',
    md: 'Tunnelling hides in query shape, so export the shape: `tshark -r case.pcap -Y "dns.flags.response == 0" -T fields -e frame.time_epoch -e ip.src -e dns.qry.name -e dns.qry.type` gives every question with its type; TXT/NULL-heavy mixes, long high-entropy labels and a single parent domain absorbing thousands of unique subdomains are the tunnelling grammar. Aggregate before you accuse: count queries per registrable domain, label-length distribution, and response sizes — CDN and anti-spam lookups also generate long names, but they do not generate unique-per-query payloads at beacon regularity. Pair with resolver logs (the capture shows the wire, the resolver shows which client asked) and state the vantage limit: DoH/DoT clients bypass both, so a clean DNS capture bounds only the plaintext path.',
  }],
  // MISP / OpenCTI depth (generic product-lab fix).
  'dcti-01': [{
    h: 'MISP at working depth: galaxies, sightings, decay and sharing groups',
    md: `A MISP event is only as good as its context. **Galaxies** attach structured knowledge — threat actor, malware family, ATT&CK technique clusters — so an indicator inherits meaning instead of floating as a bare hash. **Sightings** record that your sensors actually saw an attribute, separating "shared with us" from "observed here"; sighting counts are how you argue an indicator is live in your estate. **Warninglists** flag known-benign values (public resolvers, update servers) before they become blocks, and **decay models** age attributes by type so a two-year-old IP stops paging people. Sharing is mechanical, not vibes: distribution levels and **sharing groups** decide which organisations receive an event, and TLP tags must match that machinery or the platform will happily over-share. The analyst workflow: ingest with provenance intact, enrich against galaxies, check warninglists, set decay, then export only what your controls can act on — and record sightings back, because the community's next decision depends on your observation.`,
  }],
  'dcti-02': [{
    h: 'OpenCTI at working depth: connectors, confidence and the graph',
    md: `OpenCTI's value is the knowledge graph: STIX objects (indicators, malware, threat actors, attack patterns) joined by typed relationships, so "which campaigns used this infrastructure, and what else did they touch?" is a traversal, not a memory test. **Connectors** feed it — import connectors pull feeds and reports, enrichment connectors add context, export connectors push to controls — and each connector is a trust decision with its own confidence defaults. **Confidence and marking definitions** (TLP, statement markings) travel with objects; an indicator without provenance or expiry is a future false positive. Analyst craft: work in **workbenches** before publishing, validate relationships the extractor guessed, set ` + '`valid_until`' + ` so stale indicators retire themselves, and use the graph to find the second-order question — the shared certificate, the reused registrar pattern — that a flat indicator list hides. Publish products per audience from the same graph: indicators for controls, narrative for leadership, never one undifferentiated dump.`,
  }],
  // CTI frameworks gap: Admiralty; retired dcti-03 (ACH) merged here.
  'cti-03': [{
    h: 'Admiralty grading and Analysis of Competing Hypotheses',
    md: `Grade every source before you quote it. The **Admiralty Code** pairs source reliability (A = completely reliable through E = unreliable, F = cannot judge) with information credibility (1 = confirmed through 5 = improbable, 6 = cannot judge): an A1 report can drive action, an E4 forum post is a lead requiring corroboration, and the grade must travel with the claim into every product. For the judgment itself, **Analysis of Competing Hypotheses (ACH)** disciplines the instinct to collect confirming evidence: list genuinely rival hypotheses, score each piece of evidence for consistency with *all* of them, and weight diagnostic evidence — facts that disprove a rival — above piles of detail consistent with everything. The output is a ranked hypothesis set with the disconfirming evidence named, plus what collection would separate the survivors. Diamond Model vertices (adversary, capability, infrastructure, victim) and the Pyramid of Pain (hashes cheap to change, TTPs expensive) frame the same work from the adversary's side; Admiralty and ACH keep your side honest.`,
  }],
  // DET gaps: Sigma correlation, F1, DeTTECT.
  'det-03': [{
    h: 'Sigma correlation rules: when one event is not the detection',
    md: `Single-event Sigma rules miss behaviour that only exists as a pattern. **Correlation rules** join a base rule's matches over time: ` + '`event_count`' + ` (ten failed logons from one source in five minutes), ` + '`value_count`' + ` (one account touching many distinct hosts — spraying geometry), ` + '`temporal`' + ` (two different events co-occurring, such as shadow-copy deletion near mass file renames) and ` + '`temporal_ordered`' + ` (sequence matters: service installed, then first outbound connection). Author them with the same discipline as base rules: group-by keys chosen to match the behaviour (account, host, source), timespans justified by the technique rather than copied from examples, and thresholds set from your benign baseline, not round numbers. Test both directions — synthetic attack sequences must fire, and a week of benign traffic must not — because a correlation rule multiplies whatever noise its base rule emits. Where your backend cannot run correlations natively, say so in the rule metadata instead of silently shipping the base rule alone.`,
  }],
  'det-06': [{
    h: 'Precision, recall and F1: efficacy numbers that cannot be gamed singly',
    md: `Report detection quality as a pair, never a single number. **Precision** is the share of alerts that were real (true positives over all alerts); **recall** is the share of real activity you caught (true positives over all real cases, estimated from emulation, red-team results and retrospective hunts). Tuning for precision alone deletes recall — a rule that never fires has perfect precision and no value — while chasing recall floods the queue. The **F1 score** (harmonic mean of the two) is a useful single summary for comparing rule versions, provided the underlying counts and the recall denominator's method are stated beside it. Efficacy reviews should show all three, per rule, with alert volume: "precision 0.82, recall 0.64 against CALDERA/atomic test set, F1 0.72, 14 alerts/week" is a decision-grade sentence; "the rule works well" is not.`,
  }],
  'det-16': [{
    h: 'DeTTECT: scoring data-source quality, not just technique coverage',
    md: `Coverage maps lie when they count a technique as covered because a rule mentions it. **DeTTECT** scores the substrate: for each ATT&CK technique it records which data sources you actually collect, their quality (fields present, retention, timeliness), and the detection and visibility scores that follow — then emits Navigator layers that distinguish "detected", "visible but not detected" and "blind". The governance habit it enforces: every coverage claim names its data source and quality, gaps become collection requirements with owners, and purple-team results update scores instead of living in a slide. Use it at rule-review time — a new detection raises a technique's score only when its telemetry is proven in production — and at budget time, where "these twelve techniques are blind for want of one log source" is the strongest funding sentence a detection team can write.`,
  }],
  'l1x-script': [{
    h: '2026 reality check',
    md: `Analyst scripting in 2026 runs beside AI assistants that draft code fluently and wrongly: plausible PowerShell with invented parameters, Python that silently drops malformed rows. The discipline in this lesson is the control — read every line, parse from copies, print provenance counters, and re-run for determinism before any number reaches a ticket. PowerShell 7, modern Bash and Python 3 remain the desk trio; what changed is that generating a script is now free, so verifying one is the skill that distinguishes analysts. Treat AI-drafted code exactly like a stranger's script from a forum: untrusted until read, tested on a copy, and proven reproducible.`,
  }],
  'l3x-script': [{
    h: '2026 reality check',
    md: `Hunt automation now sits between two pressures: telemetry volume that makes console-only hunting untenable, and AI copilots that summarise confidently from samples they chose. The scripted hunt remains the defensible middle — hypothesis stated, filters reviewable, joins explicit, queue reproducible next quarter when the same question returns. API rate limits, schema drift and retention tiers are the practical failure modes; a hunt script that records its data window, row counts at each collapse stage and schema assumptions survives all three. Archive the script with the hunt report, version it like a detection, and let the copilot draft — never decide — the next hypothesis.`,
  }],
  // Reality-check sections for the wired v197 lessons.
  'cloud-19707': [{
    h: '2026 reality check',
    md: `GCP estates keep failing the same audit: Admin Activity logs exist everywhere and are read almost nowhere, while Data Access logging — the plane that proves object reads — was never enabled on the storage and BigQuery datasets that matter, usually for cost reasons decided without a risk conversation. Service-account keys remain the standing credential of choice in inherited projects, long-lived and widely copied, even though workload identity federation removes the need in most pipelines. The checks that pay: census Data Access enrolment per sensitive service, age every service-account key and impersonation chain, list org-level IAM bindings with human members, and confirm organisation policies actually deny the shapes you assume are impossible. Treat any project where those four questions cannot be answered from logs as unmonitored, whatever the dashboard says.`,
  }],
  'det-19702': [{
    h: '2026 reality check',
    md: `Detection data engineering is where budgets now bite: ingestion-priced SIEMs punish verbose sources, so schema discipline, field selection at the collector and tiered retention decide what history you can afford to hunt. Parquet-backed lakehouse storage has made long-retention hunting realistic for teams that normalise once and query many times, but only when the schema contract is enforced — a renamed field silently empties a year of detections. The standing checks: cost per source against detections actually fired from it, field-population rates on the fields your rules join on, schema-change review wired into collector updates, and a quarterly restore-and-query drill proving the cheap tier is readable under incident pressure, not just writable.`,
  }],
  'cti-19701': [{
    h: '2026 reality check',
    md: `Deception works when it is graded like a sensor, not planted like a decoration. Honeytokens in code repositories, cloud credentials that page on first use, and canary documents in file shares still produce some of the highest-fidelity alerts available, because legitimate use is near zero by construction. The failures are operational: tokens nobody monitors, canaries the backup system triggers weekly until the team mutes them, and deception assets absent from the asset inventory so responders chase their own tripwires. Keep a register of every planted artifact with its owner and expected silence, test each tripwire on a schedule, and measure time-to-page like any other detection. A deception layer that has never fired in anger or in test is a hypothesis, not a control.`,
  }],
}
