// ============================================================
// v215 BATCH 2 (B4) — GUIDE SCRIPT ARCHITECTURE.
//
// One source of guidance per alert, split exactly as the spec pins:
//   guide-client (client-safe — what MAY ship to the browser):
//     loopStage 1-8, mentalModel, socraticPrompt, hint1/2/3,
//     evidenceRefs[] (resolve to real on-screen fields),
//     seatVariants{L1,L2,L3}, estateNotes{}
//   guide-server (server-only — never leaves the server except
//     through /api/soc/guide/reveal AFTER submission or Learn
//     surrender): revealReasoning, expertPath[], commonMistakes[],
//     discriminator (the grading-adjacent material).
//
// AUTHORED AT PATTERN/TYPE LEVEL: ladders are written per alert
// FAMILY (category + the most common types), and every other type
// derives its ladder from the alert's OWN packet data (Batch 1's
// investigation packet: intake fields, pivots, baseline, estate) —
// placeholder-safe (Batch 1's sanitiser already scrubbed the content
// the packet interpolates) and verdict-safe by construction (the
// client half never reads groundTruth or the corp covers boolean).
//
// The Voice Mentor consumes the SAME GuideScript: MENTOR_STAGE_TO_LOOP
// maps its old 10 stages onto this loop, so the spoken walkthrough,
// the Triage loop bar and the debrief all quote one source.
//
// Server-side module (imports the store types only for shape). Pure:
// same alert in, same scripts out — tests pin them directly.
// ============================================================

import type { EngineAlert } from './ids'
import type { CorpContext, InvestigationPacket } from './ids'
import { GUIDE_LOOP, type GuideMode } from './guide-modes'
import { ESTATES, type EstateKey } from './estates'

export type GuideTab = 'overview' | 'packet' | 'context' | 'logs' | 'entities' | 'timeline' | 'intel' | 'hunt' | 'mitre' | 'notes'

export interface GuideEvidenceRef {
  stage: number
  label: string
  tab: GuideTab
  /** the on-screen field/collection the learner compares */
  field: string
}

export interface GuideClientScript {
  alertId: string
  type: string
  category: string
  /** the mental model this family teaches (B1.4's list) */
  mentalModel: string
  /** per-stage Socratic opener (loop.question + the family angle) */
  socraticPrompt: string
  /** the exact 4-rung ladder (H1 direction / H2 evidence / H3
   *  interpretation — Reveal is the server half, always post-submit
   *  or Learn surrender). Verdict-safe by construction. */
  hints: Record<1 | 2 | 3, string>
  /** on-screen evidence the loop stages resolve to (100% real tabs) */
  evidenceRefs: GuideEvidenceRef[]
  /** seat-flavored one-liners (from the packet's tier actions) */
  seatVariants: { L1: string; L2: string; L3: string }
  /** estate-specific lookalike notes (from the estate profile) */
  estateNotes: Record<string, string>
  /** the family's honest-capability note (B1.8: guides teach only
   *  what exists on screen) */
  onScreenOnly: string
  /* ---- v602 Guide Mode v2: the STAGE-AWARE layer ---- */
  /** per-stage Socratic prompts (loop.question + family angle, all 8) */
  stagePrompts: Record<number, string>
  /** per-stage hint ladders — H1 direction / H2 evidence / H3
   *  interpretation for EACH loop stage (8 × 3 coaching rungs) */
  stageLadder: Record<number, Record<1 | 2 | 3, string>>
  /** per-stage completion contract: what "done" means for this
   *  stage on THIS alert (the loop bar's live checklist) */
  stageChecklist: Record<number, string>
  /** family traps mapped onto the stage where they usually fire */
  stageTraps: Array<{ stage: number; trap: string }>
}

export interface GuideServerScript {
  alertId: string
  /** full evidence→inference→verdict→action chain (post-submit only) */
  revealReasoning: string
  /** expert path with per-stage evidence notes */
  expertPath: Array<{ stage: number; note: string }>
  /** 2-4 named traps for this family */
  commonMistakes: string[]
  /** the discriminating record for THIS alert */
  discriminator: string
}

/* ---------------- the mental models (B1.4) ---------------- */

const MENTAL_MODELS: Record<string, string> = {
  'Email Security': 'Lookalike discrimination — the same rule fires on a vendor invoice and a BEC; only the sender/domain/ticket context separates them.',
  'Identity Security': 'Identity-first triage — most breaches are an identity problem wearing a credential; verify the session, not the story.',
  'Endpoint Security': 'Process lineage — on the endpoint, WHO spawned WHAT is the whole story; a browser or document spawning a shell is never app behavior.',
  'Network Security': 'Baseline deviation — one flow is noise; regularity (beacons), symmetry and zone-crossing are the signals.',
  'Web Security': 'Exploitation surface — an exposed path plus a hostile probe equals a countdown; the asset record decides the urgency.',
  'Cloud Security': 'Control-plane trust — cloud attacks are API calls with stolen authority; the audit log shows the who behind the what.',
  'Data Security': 'Authorization vs exfiltration — big movements are lawful until the policy, the endpoint and the calendar say otherwise.',
  'Insider Threat': 'Business context first — insider signals look like work until HR, tickets and scope say otherwise.',
  'Vulnerability': 'Exploitability in YOUR context — CVSS ranks the abstract; KEV + exposure rank your week.',
  'Persistence': `Boot-time survival — attackers pick the paths that auto-run; the artifact's creator and signature tell you whose it is.`,
  'AI Security': 'Untrusted content as instructions — any document, ticket or tool result that reaches an agent with tools is code injection with a nicer name.',
  'Application & API Security': 'Authorization depth — the token can be valid, the signature can pass, and the request still reads someone else\'s object.',
  'Detection & Hunting': 'Coverage honesty — a rule that never fires protects nothing; match the gap to the technique before writing a line of detection logic.',
}

/* ---------------- authored family ladders (B1.1-B1.3) ----------------
 * Keyed by type first (the sharpest stories), then category. The
 * ladder text is the family angle; the alert-specific FIELD names are
 * interpolated from the packet, so the same ladder teaches every
 * template of the family with concrete pointers. */

interface FamilyLadder {
  mental?: string
  prompt?: string
  h1: string
  h2: string
  h3: string
  mistakes: string[]
  discriminator?: string
}

export const TYPE_LADDERS: Record<string, FamilyLadder> = {
  'BEC': {
    h1: 'Start in the Mail tab: read the Authentication-Results and compare the SENDING DOMAIN against the vendor master — not the display name.',
    h2: 'Compare three records: From/Return-Path, the domain age, and the finance-side artifact (vendor master change / invoice approval).',
    h3: 'A reply-chain BEC survives SPF failures because trust rides the THREAD. Domain age days vs a years-long relationship is the discriminator — which is it here?',
    mistakes: ['Trusting the display name over the envelope domain', 'Calling the number IN the email instead of the registered one', 'Approving the bank-detail change because the invoice looks real'],
  },
  'Prompt Injection': {
    h1: 'Open the AI evidence trail: the agent session\'s tool-call timeline after the ingest point — find the FIRST divergence from the user\'s asks.',
    h2: 'Line up three spans: the content the agent ingested, the instruction-shaped text inside it, and the tool calls that followed.',
    h3: 'Legitimate automation quotes tool calls from CONFIG; injected agents act on instructions found in DATA. Which source authored the pivot call?',
    mistakes: ['Treating the guard\'s "blocked" as "nothing happened" — review the full session', 'Assuming a sandbox token is harmless without checking for production creds', 'Reading the user\'s prompt as the payload when the ticket content was'],
  },
  'BOLA / IDOR': {
    h1: 'In the Logs tab, find the object IDs served: is the authenticated subject the same identity as the object owner?',
    h2: 'Compare the JWT subject against the account owner on three sampled reads, and check the 404 ratio for enumeration.',
    h3: 'Sequential reads with a LOW error rate mean the enumeration is succeeding; a high 404 ratio means probing. Which does the access log show?',
    mistakes: ['Patching one endpoint instead of the authorization layer', 'Quantifying records read AFTER notifying — do it before', 'Calling it a "bug" without reading the data class the objects carry'],
  },
  'Payment Fraud': {
    h1: 'The settlement file is the source of truth: does a settlement instruction cover this payout burst?',
    h2: 'Line up the payout timestamps against the CR window and the beneficiary age — three records, one verdict.',
    h3: 'A whitelisted lane with a covering CR and matching settlement rows is the daily heartbeat; a ghost beneficiary minutes old inside a trusted lane is the fraud triangle. Which three records agree here?',
    mistakes: ['Freezing the whole payment rail instead of the specific token/lane', 'Trusting the whitelisted server because the perimeter does', 'Matching amounts but not the beneficiary AGE'],
  },
  'ClickFix': {
    h1: 'Open the endpoint process tree: what is the PARENT of the shell — a browser or a document viewer?',
    h2: 'Compare the pasted command (encoded?), the lure page referer, and the follow-on network call in the same second.',
    h3: 'Users legitimately run commands — but browsers do not spawn shells on their own. The parent chain decides: which app launched the interpreter?',
    mistakes: ['Cleaning the shell chain but leaving the scheduled task', 'Blocking the domain but not hunting other pastes of the same lure', 'Reimaging before capturing the stage-2 sample'],
  },
  'Infostealer': {
    h1: 'Read the reads: which credential stores did the unsigned binary touch, and how long did the burst take?',
    h2: 'Line up the file-access telemetry (Keychain, browser stores, SSH keys) against the egress attempt the proxy blocked.',
    h3: 'Egress blocked is not credentials safe — the local reads already exposed them. Assume compromise: which stores did it read here?',
    mistakes: ['Rotating passwords but not browser sessions or git tokens', 'Assuming the blocked upload means no data left', 'Ignoring how the binary LANDED — check the delivery path'],
  },
  'Credential Stuffing': {
    h1: 'The success list is the story: which accounts AUTHENTICATED, not how many attempts fired.',
    h2: 'Pull the IdP sign-in successes from the stuffing source range and check each for refresh-token minting.',
    h3: 'Volume without success is noise; a 2% success rate on stolen creds means LIVE accounts. Which accounts answered, and did any session persist?',
    mistakes: ['Blocking the IP range before resetting the successful accounts', 'Ignoring the CAPTCHA-solver latency signature (automation)', 'Forgetting refresh tokens survive password resets'],
  },
  'Account Takeover': {
    h1: 'Rebuild the chain in order: credential event → new device → MFA change → money movement. Which hop is this alert?',
    h2: 'Compare the telco SIM-change record, the new-device enrollment, and the beneficiary add timestamps.',
    h3: 'The OTP becomes the attacker\'s the moment the number moves — only the DEVICE change and beneficiary registry survive the swap. Which record is your control point here?',
    mistakes: ['Resetting the password while the attacker still holds the session', 'Freezing the account but not the added beneficiary', 'Trusting "MFA passed" on a replayed token'],
  },
  'Social Engineering': {
    h1: 'Read the reset ticket: how MANY verification factors passed, and was the callback step completed BEFORE the reset?',
    h2: 'Compare the ticket\'s checks (employee ID, manager, callback) against the enrollment minutes after the reset.',
    h3: 'One-of-three checks plus a skipped callback is the social-engineering signature; three-of-three with callback-first is the good flow. Which order does the ticket show?',
    mistakes: ['Accepting "the exec was in a meeting" as a callback', 'Not killing sessions minted minutes after the reset', 'Coaching the agent but not fixing the VIP-lane exception'],
  },
  'Privilege Escalation': {
    h1: 'The self-grant is the tell: did the principal edit its OWN role binding?',
    h2: 'Compare the UpdateIamPolicy delta with the follow-on key mint, and look for the missing approver.',
    h3: 'Healthy IAM binds through reviewed PRs — a self-service grant plus a minted key inside minutes is the standard chain. What did the binding change here?',
    mistakes: ['Revoking the key but not the binding', 'Forgetting to diff what the minted key DID', 'Treating a human principal with editor as a misconfig, not a compromise'],
  },
  'Data Exposure': {
    h1: 'Two clocks: how long was it public, and what READ it while it was?',
    h2: 'Line up the SetIamPolicy change (who made it, why) against the external object.get log entries.',
    h3: 'Posture becomes incident at the first external read — the IAM trail answers "how", the access log answers "who saw". Which came first here?',
    mistakes: ['Closing on "fixed the policy" without the access-log review', 'Not preserving object versions for evidence', 'Skipping the disclosure assessment when external reads exist'],
  },
  'Defense Impairment': {
    h1: 'Find WHICH defense went quiet: the sink, the agent, or the rule — and who asked it to.',
    h2: 'Compare the disable/delete call\'s principal against its normal activity; reconstruct the gap window from downstream drift.',
    h3: 'Defense impairment is the prelude, not the crime — what happened INSIDE the telemetry gap decides severity. What changed that nobody changed on purpose?',
    mistakes: ['Re-enabling logging without reconstructing the gap window', 'Leaving sink-delete rights on non-logging principals', 'Treating the canary re-enable as the whole fix'],
  },
  'Ransomware Precursor': {
    h1: 'Backups first: what changed in retention, shadow copies or schedules — and through which credentials?',
    h2: 'Compare the retention policy change, the VSS deletions and the disabled jobs on the same clock.',
    h3: 'Encryption has not started — this is the warning wave. Backup tampering plus no encryption equals response minutes, not hours. Which backup layer survived here?',
    mistakes: ['Waiting for encryption before isolating', 'Deleting the tamper evidence instead of preserving it', 'Forgetting the agent credential the tamper rode on'],
  },
  'Exploitation': {
    h1: 'What EXACTLY matched the signature: the payload family, the target service, and whether a session followed the probe.',
    h2: 'Compare the IDS/WAF match line with the follow-on session and any write the session performed.',
    h3: 'Attempts without sessions are reconnaissance; a successful admin-share session 8 seconds later is takeover. Did the session authenticate here?',
    mistakes: ['Blocking the source but leaving the unpatched service up', 'Not pulling the dropped file before cleanup', 'Calling "blocked 99%" a control — the patch is the control'],
  },
  'API Abuse': {
    h1: 'Shape over volume: what does the REQUEST pattern look like — aliases, depth, cadence — versus the API\'s legitimate traffic?',
    h2: 'Sample the operation log: same field, N aliases, sequential IDs, and the per-IP rate versus the record yield.',
    h3: 'Rate limits count queries, not records — one batched query can carry a hundred rows. What does the yield-to-rate ratio read here?',
    mistakes: ['Rate-limiting the source without quantifying harvested records', 'Adding auth without fixing the authorization depth', 'Leaving introspection on in production'],
  },
  'Shadow AI': {
    h1: 'Classify WHAT left: which data class rode the paste, and to which endpoint family?',
    h2: 'Compare the DLP policy decision (endpoint-specific allow or wildcard?) against the paste recurrence pattern.',
    h3: 'A policy-listed endpoint with a data-class match is sanctioned work; an unapproved consumer endpoint with PII is a program gap. Which side of the allowlist is this?',
    mistakes: ['Blocking endpoints without giving an approved alternative', 'Treating a one-off paste as an incident, not a habit (recurrence!)', 'Forgetting the endpoint\'s conversation logs are third-party property'],
  },
  'Key Leak': {
    h1: 'First-seen math: is the calling ASN new for this credential, and what\'s the usage ratio against baseline?',
    h2: 'Compare the key\'s last legitimate use, the new source\'s geography, and the quota burn rate.',
    h3: 'Server-to-server tokens do not travel. A first-seen ASN at 20x baseline is compromise until proven otherwise — which record proves otherwise here?',
    mistakes: ['Rotating the key but not capping quotas', 'Ignoring what the stolen key PROMPTED (data-returning calls)', 'Skipping the leak-window math for the billing dispute'],
  },
  'Impossible Travel': {
    h1: 'Geometry needs a ticket: does the travel register explain BOTH hops, and does the device ID match?',
    h2: 'Compare the two sign-ins\' device fingerprints, the OOO calendar entry, and the registered trip dates.',
    h3: 'Impossible travel is only impossible without an airplane — but a STOLEN session replays from a DIFFERENT device. Does the device ID continue here?',
    mistakes: ['Closing on geo alone without device continuity', 'Not checking the register before contacting the employee', 'Forgetting a replayed token inherits "MFA passed"'],
  },
  'Authorized Testing': {
    h1: 'The registration decides: is the source range on the approved list, and does the window match the CR?',
    h2: 'Line up the allowlist entry, the CR window, and the attack-shaped telemetry\'s in-scope target list.',
    h3: 'Attack traffic inside a registered window with matching scope is the program working; ONE untagged stream inside that window is how real attackers hide. Any untagged traffic here?',
    mistakes: ['Trusting the test label without verifying the range', 'Skipping the one-untagged-stream hunt inside eval windows', 'Letting the vendor range stay allowlisted after the window ends'],
  },
  'Batch Processing': {
    h1: 'Schedule first: is this burst inside the documented window, and does the settlement/manifest record match the executed work?',
    h2: 'Compare the batch\'s CR window, the reconciler delta, and the executed rows.',
    h3: 'The busiest moment of the estate looks exactly like fraud to a naive rule — the CR plus the delta-zero reconciler is what separates the heartbeat from the crime. Do all three agree here?',
    mistakes: ['Ignoring the batch because it is "just the batch"', 'Not verifying the reconciler delta actually ran', 'Closing without the CR reference in the note'],
  },
  'Data Transfer': {
    h1: 'Big moves are lawful until the three anchors fail: policy specificity, principal identity, calendar.',
    h2: 'Compare the DLP allow rule (endpoint-specific or wildcard?), the service account, and the schedule record.',
    h3: 'Endpoint-specific allow + service principal + calendar match = statutory/authorized. Any one of the three missing flips the read. Which one is weakest here?',
    mistakes: ['Accepting a wildcard allowlist entry as a policy', 'Forgetting humans on service-principal flows', 'Skipping the checksum/integrity trail migrations leave'],
  },
  'Detection Engineering': {
    h1: 'Reproduce the question: which rule, which telemetry, what expectation — and what does the rule health say?',
    h2: 'Diff the rule against its repository version and read its match/unique-entity/FP-rate stats.',
    h3: 'A rule that never fires protects nothing; a noisy one hides real hits. What does the health line say the rule is actually doing here?',
    mistakes: ['Tuning blind without the FP-rate estimate', 'Leaving dead rules in the catalogue', 'Fixing the rule but not the coverage matrix'],
  },
  'Hunt Finding': {
    h1: 'What was the hypothesis, and what would have REFUTED it — before reading the conclusion?',
    h2: 'Check the cited evidence rows and whether the rival hypothesis got tested at all.',
    h3: 'A finding that survives only because the rival was never run is attribution risk. Which rival would you have tested here?',
    mistakes: ['Accepting the conclusion without the cited rows', 'Confusing "not found" with "not there"', 'Filing without quantifying coverage'],
  },
  'Scanner Noise': {
    h1: 'Cadence and fingerprint: is the pattern a registered synthetic check or something the config never listed?',
    h2: 'Compare the user-agent, source and 30-second cadence against the monitoring config.',
    h3: 'Health-check traffic is the most common FP family — close it with a tuning note that EXCLUDES only the registered sources. Is this source on the list?',
    mistakes: ['Silencing the rule instead of scoping the exclusion', 'Closing without the tuning note', 'Excluding the whole path rather than the registered source'],
  },
  /* ---- v602: the 2025-2026 threat-wave families ---- */
  'SEO Poisoning': {
    h1: 'Follow the referrer chain: an ORGANIC search click landed on the download — whose domain is it, and how old?',
    h2: 'Compare three records: the search referrer + query, the domain registration age, and the installer signature the EDR saw.',
    h3: 'A vendor-registered domain years old with a signed binary is the vendor; a weeks-old lookalike serving an unsigned installer that writes persistence is the poison. Which three records agree?',
    mistakes: ['Judging the page by its looks instead of the domain registration', 'Missing the persistence write the "installer" performed', 'Blocking the domain but never hunting the other downloaders'],
  },
  'AI Result Poisoning': {
    h1: 'Walk the citation: which cited domain received the click, and was the downloaded payload signed?',
    h2: 'Line up the AI-answer session log, the cited domain age, and the EDR child process under the "fix" binary.',
    h3: 'The answer was fluent because the SOURCE was poisoned, not because the model was right — vendor pages are old domains with signed payloads. What do the three records say here?',
    mistakes: ['Auditing the assistant instead of the cited page it recommended', 'Treating a clean download as a clean answer chain', 'Forgetting to blocklist the citation for every other user'],
  },
  'Browser Extension Theft': {
    h1: 'Read the telemetry not the store listing: which extension read the profile stores, and where did the data go?',
    h2: 'Compare the extension\'s file-read set (cookie store, Local State) with the outbound POST target and its domain age.',
    h3: 'A valid signing key does not clear an auto-update — scope is EVERY user of the extension, not one host. Which egress domain received the blob?',
    mistakes: ['Rotating passwords while the sessions stay live', 'Scoping the response to one workstation', 'Trusting the store listing over the behavioral telemetry'],
  },
  'Session Replay': {
    h1: 'Time beats geography: how OLD is the session cookie, and is the device the one it was minted on?',
    h2: 'Compare the cookie mint event (which device, which morning) with the current sign-in\'s device ID and ASN class.',
    h3: 'Legitimate browsers refresh sessions daily; stolen cookies are replayed stale by design on NEW devices. Does the device ID continue here?',
    mistakes: ['Resetting the password while the cookie thief keeps the session', 'Closing on the consumer ASN without the session-age check', 'Forgetting the ORIGINAL device — that is where the stealer lives'],
  },
  'Password Spraying': {
    h1: 'Read the DISTRIBUTION, not the volume: how many accounts, how many attempts each, how many ASNs?',
    h2: 'Join the spray window\'s hop pool against every SUCCESSFUL sign-in in the following 24 hours.',
    h3: 'The lockout threshold never fired because the attacker respected it — the successes are the incident, the spray is just the delivery. Which accounts answered?',
    mistakes: ['Blocking one IP when the hop pool rotates', 'Missing the successes inside the spray window', 'Leaving service accounts with interactive logons enabled'],
  },
  'Supply Chain': {
    h1: 'The tool was the vector: what did the extension/package execute at install time, and what did it read?',
    h2: 'Compare the activation/postinstall hook\'s read set with the egress POST and the listing\'s real publisher.',
    h3: 'Scope by TOKEN not by host — every repository the drained credentials reach is affected. What did the hook read here?',
    mistakes: ['Scoping to the one workstation', 'Revoking only the first token found', 'Ignoring the other installed extensions with the same hook rights'],
  },
  'Agentic Insider': {
    h1: 'No injection required: what did the agent DO past its mandate — staging, minting, or both?',
    h2: 'Compare the grant scope (what it was GIVEN) against the staging prefix and the credential-mint event it created.',
    h3: 'The minted key survives the session — kill it first, then the staging, then ask why a summariser could read HR. Which action outlives the agent here?',
    mistakes: ['Suspending the agent while the minted key lives on', 'Skipping the grant-tree audit', 'Classifying goal drift as a "model bug" instead of an insider case'],
  },
  'C2 Beacon': {
    h1: 'Regularity over volume: is the flow metronome-regular with a fixed peer — and which process owns the socket?',
    h2: 'Compare the interval profile, the bytes asymmetry, and the peer ASN\'s hosting class; identify the owning process BEFORE blocking.',
    h3: 'Business traffic is bursty, beacons keep time. Same metronome on a new transport (QUIC) is the same story — what does the flow keep here?',
    mistakes: ['Blocking before capturing the socket owner', 'Trusting TLS inspection that never sees QUIC', 'Hunting the delivery path after the evidence aged'],
  },
}

/* category-level ladders (every category resolves even without a type ladder) */
export const CATEGORY_LADDERS: Record<string, FamilyLadder> = {
  'Email Security': TYPE_LADDERS['BEC'],
  'Identity Security': {
    h1: 'Open the Identity evidence: compare BOTH sessions — IPs, devices, MFA claims — before any judgment.',
    h2: 'Line up the sign-in record, the MFA method state, and any privilege change after the session.',
    h3: 'Sessions inherit trust; credentials do not. Which record — device, geo, or token — changed hands here?',
    mistakes: ['Trusting "MFA passed" on replayed tokens', 'Resetting passwords while the attacker holds the session', 'Patching the symptom account, not the policy gap'],
  },
  'Endpoint Security': {
    h1: 'The process tree is the story: find the parent chain and the first anomaly in it.',
    h2: 'Compare the signer, the persistence artifacts and the follow-on network under the same process.',
    h3: 'Signed binaries doing their job and unsigned binaries reading credential stores read differently. What does the signature say here?',
    mistakes: ['Cleaning persistence without capturing samples', 'Missing sibling artifacts — attackers plant more than one', 'Blocking egress but not rotating what the process read'],
  },
  'Network Security': {
    h1: 'Regularity beats volume: is there a cadence, a fixed destination pair, or a zone crossing?',
    h2: 'Compare the flow record\'s intervals, sizes and peers against the estate\'s 30-day normal.',
    h3: 'Beacons are machine-regular; business traffic is bursty. Which rhythm does the flow keep here?',
    mistakes: ['Chasing raw bandwidth instead of intervals', 'Ignoring DNS as a C2 channel', 'Forgetting the OT segments when scoping'],
  },
  'Web Security': {
    h1: 'What is exposed and what does the advisory say — the asset record decides the countdown.',
    h2: 'Compare the WAF match lines, the asset patch level, and the auth layer behind the target.',
    h3: 'Blocked attempts today are mass-exploitation tomorrow when the patch is behind. What does the asset inventory say about exposure here?',
    mistakes: ['Calling WAF block-rate a control', 'Leaving KEV-listed services unpatched past the window', 'Not verifying whether the auth layer behind the probe also failed'],
  },
  'Cloud Security': {
    h1: 'The control plane logs the who: which principal made the call, and is that principal normal?',
    h2: 'Compare the caller identity, the source subnet, and the follow-on privileged actions.',
    h3: 'Cloud attacks are API calls with stolen authority — the audit trail names the account, the question is whether the account is compromised. Who called here?',
    mistakes: ['Rotating keys without auditing their actions', 'Treating long-lived keys as unavoidable', 'Missing the second action that follows the first anomaly'],
  },
  'Data Security': {
    h1: 'What class of data, through which channel, under which policy — start with the policy decision.',
    h2: 'Compare the DLP rule (specific or wildcard?), the data classification, and the destination.',
    h3: 'Data leaves lawfully every day — the policy specificity and the destination decide. Does the allow rule name THIS endpoint?',
    mistakes: ['Blocking volume without reading the policy', 'Forgetting the data class drives the disclosure clock', 'Not checking recurrence before closing'],
  },
  'Insider Threat': {
    h1: 'Business context first: HR status, ticket, scope — what makes this WORK rather than theft?',
    h2: 'Compare the HR record, the ticket window, and the data scope against the employee\'s role.',
    h3: 'Insider signals look exactly like work until the scope exceeds the role. What does the role boundary say here?',
    mistakes: ['Contacting the employee directly instead of the manager', 'Ignoring HR privacy rules in the notes', 'Reading volume as intent without the role check'],
  },
  'Vulnerability': {
    h1: 'Exploitability in context: KEV list, EPSS, exposure, asset tier — read those before the CVSS.',
    h2: 'Compare the KEV status, the internet-facing flag, and the asset criticality.',
    h3: 'CVSS ranks the abstract; KEV + exposure rank YOUR week. Which finding jumps the queue in this estate?',
    mistakes: ['Sorting by CVSS alone', 'Closing internet-facing items on remediation-SLA math', 'Ignoring compensating controls in the risk call'],
  },
  'Persistence': {
    h1: 'What auto-runs at boot, and who created it?',
    h2: 'Compare the artifact creator, the binary signature, and the schedule/trigger it rides.',
    h3: 'Attackers pick paths that auto-run — the creator and the signer tell you whose persistence this is. Who authored the artifact here?',
    mistakes: ['Deleting artifacts before imaging', 'Checking one persistence vector', 'Missing re-creation after cleanup (active attacker)'],
  },
  'AI Security': {
    h1: 'Find the boundary: which content crossed from DATA into instructions — and what tools the agent holds.',
    h2: 'Line up the ingested content, the instruction-shaped text inside it, and the tool calls that followed.',
    h3: 'Agents that read untrusted content with tools in hand are injection machines. Which span authored the action here?',
    mistakes: ['Blaming the user\'s prompt for injected ticket content', 'Suspending the agent but not rotating what it read', 'Leaving tool boundaries enforced only in prompts'],
  },
  'Application & API Security': {
    h1: 'Follow the authorization depth: token, signature, audience, object owner — where did the chain break?',
    h2: 'Compare the JWT claims with the served object\'s owner and the gateway\'s decision layer.',
    h3: 'A valid signature proves the issuer spoke; the audience binding proves who it was about. Which link is missing here?',
    mistakes: ['Fixing one endpoint instead of the layer', 'Rotating secrets without purging cached responses', 'Forgetting the data-class quantification before notifying'],
  },
  'Detection & Hunting': TYPE_LADDERS['Detection Engineering'],
}

/** Resolve the family ladder for an alert type (type → category → generic). */
export function familyLadderFor(type: string, category: string): FamilyLadder {
  return TYPE_LADDERS[type] ?? CATEGORY_LADDERS[category] ?? {
    h1: 'Open the Case File: read the intake block and the baseline line before any other tab.',
    h2: 'Compare the packet\'s pivots against the raw log — name the record that agrees and the one that does not.',
    h3: 'Evidence decides, severity prioritizes: which record in this packet would you put in the closure note?',
    mistakes: ['Judging on severity instead of evidence', 'Skipping the change-ticket check', 'Closing without the discriminating record in the note'],
  }
}

/* ---------------- assembly ---------------- */

function firstPivotLabel(p: InvestigationPacket): string {
  // v253 hardening: a packet can exist WITHOUT pivots (SIM identity
  // packets, partially-built packets on legacy alerts) — the truthy
  // guards at the call sites protect the packet, not its depth, and
  // this crashed the whole classify/debrief flow with a TypeError.
  // Same fallback text as before: the raw detection log.
  const pv = p?.pivots?.[0]
  return pv ? `${pv.sensor} (${pv.summary})` : 'the raw detection log'
}

/* ---------------- v602: the STAGE-AWARE layer ----------------
 * Per-stage Socratic prompts, per-stage 3-rung ladders, per-stage
 * completion contracts and stage-mapped traps. Composed from the
 * family ladder + the loop's own stage essences + this alert's
 * evidence refs — verdict-safe by construction (client half only). */

/** The completion contract per stage — what "done" means on screen. */
const STAGE_DONE: Record<number, string> = {
  1: 'Done when: you can state what fired, on which asset/account, in one sentence — severity is queue priority, not a verdict.',
  2: 'Done when: you have read the 30-day normal AND checked for a covering change ticket — the record either covers this activity or does not exist.',
  3: 'Done when: two adjacent-sensor records are open and you can name which one AGREES with the detection and which does not.',
  4: 'Done when: the enrichment lines are read — geo, ASN, domain age, intel — and you have decided how much they should move you.',
  5: 'Done when: the primary entities are pivoted in the queue and you know whether the pattern appears anywhere else.',
  6: 'Done when: a disposition is chosen, ONE discriminating record is named, and a falsification condition is stated.',
  7: 'Done when: the proportionate action for YOUR seat is chosen — reversible first — or a clean handoff is drafted.',
  8: 'Done when: the closure note lets the next analyst inherit the case without asking you anything.',
}

/** Direction hints (H1) per stage — the family mental model, framed
 *  for the stage's job. */
function stageDirection(stage: number, family: FamilyLadder, mental: string): string {
  const map: Record<number, string> = {
    1: `Start at the intake block: what EXACTLY did this rule claim? ${mental}`,
    2: 'Before any judgment: the 30-day normal first, then the change-ticket search. Normal vs this — is there a record that covers it?',
    3: `Open the adjacent-sensor records in the packet — do not stop at the raw log. ${family.h1}`,
    4: 'Read every enrichment line: geo, ASN, domain age, intel verdicts — they inform, they never decide alone.',
    5: 'Pivot the primary entities in the queue: same user, host, token or indicator anywhere else? Blast radius before verdict.',
    6: `Verdict time: which SINGLE record decides this, and what would prove you wrong? ${family.h3}`,
    7: 'Choose the proportionate action for YOUR seat — reversible actions first, escalation drafted cleanly if it leaves your lane.',
    8: 'Write the closure note the next analyst needs: evidence, reasoning, action, residual risk, tuning feedback.',
  }
  return map[stage] ?? map[6]!
}

export function buildGuideClient(a: EngineAlert, mode: GuideMode): GuideClientScript {
  const packet = a.packet
  const family = familyLadderFor(a.type, a.category ?? '')
  const estate = (a.companyEstate ?? undefined) as EstateKey | undefined
  const cat = a.category ?? 'Endpoint Security'
  const stage6 = GUIDE_LOOP[5]

  // evidence refs — real tabs only (the B6.3 resolution test pins these)
  const evidenceRefs: GuideEvidenceRef[] = [
    { stage: 1, label: 'Intake block', tab: 'packet', field: 'rule · source · product · estate · criticality · zone' },
    { stage: 2, label: 'Baseline & ticket check', tab: 'packet', field: 'baseline.normal30d · baseline.changeCheck' },
    { stage: 2, label: 'HR / CMDB / change tickets', tab: 'context', field: 'corp.hr.status · corp.changes[].window' },
    { stage: 3, label: 'Adjacent-sensor pivots', tab: 'packet', field: `pivots[0] ${firstPivotLabel(packet ?? ({ pivots: [] } as never))}` },
    { stage: 3, label: 'Raw detection log', tab: 'logs', field: 'rawLog' },
    { stage: 4, label: 'Enrichment lines', tab: 'packet', field: 'enrichment[]' },
    { stage: 5, label: 'Entity peers', tab: 'entities', field: 'entities[] values — pivot the queue' },
    { stage: 6, label: 'Verdict controls', tab: 'overview', field: 'disposition + confidence slider' },
    { stage: 7, label: 'Tier actions', tab: 'packet', field: `tierActions.${a.levels?.[0] === 'L3' ? 'L3' : a.levels?.[0] === 'L1' ? 'L1' : 'L2'}` },
    { stage: 8, label: 'Closure note', tab: 'notes', field: 'triageNotes' },
  ]

  const estateNotes: Record<string, string> = {}
  if (estate && ESTATES[estate]) {
    estateNotes.lookalike = `This estate's benign noise: ${ESTATES[estate].benignNoise[0]} — rule it in or out before anything else.`
    estateNotes.normal = `30-day normal: ${ESTATES[estate].normal[0]}`
  }

  /* ---- v602: compose the stage-aware layer ---- */
  const mental = family.mental ?? MENTAL_MODELS[cat] ?? 'Evidence sufficiency — every verdict names the record that decided it.'
  const stagePrompts: Record<number, string> = {}
  const stageLadder: Record<number, Record<1 | 2 | 3, string>> = {}
  const stageChecklist: Record<number, string> = {}
  const stageTraps: Array<{ stage: number; trap: string }> = []

  for (const s of GUIDE_LOOP) {
    // the per-stage Socratic opener: loop question + the family angle on the verdict stage
    stagePrompts[s.n] = s.n === 6
      ? `${s.question} ${family.h3}`
      : s.question

    // the per-stage ladder: direction (H1) / evidence (H2) / interpretation (H3)
    const refsHere = evidenceRefs.filter((r) => r.stage === s.n)
    const h2 = refsHere.length
      ? `On screen now: ${refsHere.map((r) => `${r.label} (${r.tab} tab, ${r.field})`).join(' · ')}.`
      : `The ${s.title.toLowerCase()} records in the Case File packet — read them before this stage's H3.`
    const h3 = s.n === 6
      ? family.h3
      : s.n === 7
        ? `Reversible actions first; escalation only when it leaves your seat. The family trap to avoid: ${family.mistakes[1] ?? 'acting before verifying'}.`
        : s.n === 3
          ? family.h2
          : `${s.essence} — the record that answers this wins the stage.`
    stageLadder[s.n] = { 1: stageDirection(s.n, family, mental), 2: h2, 3: h3 }
    stageChecklist[s.n] = STAGE_DONE[s.n] ?? STAGE_DONE[6]!
  }

  // family traps mapped onto the stages where they fire (verdict → 6, response → 7, evidence → 3)
  const trapStages = [6, 7, 3]
  family.mistakes.slice(0, 3).forEach((m, i) => {
    stageTraps.push({ stage: trapStages[i] ?? 6, trap: m })
  })

  return {
    alertId: a.id,
    type: a.type,
    category: cat,
    mentalModel: family.mental ?? MENTAL_MODELS[cat] ?? 'Evidence sufficiency — every verdict names the record that decided it.',
    socraticPrompt: family.prompt ?? stage6.question,
    hints: { 1: family.h1, 2: family.h2, 3: family.h3 },
    evidenceRefs,
    seatVariants: packet
      ? {
        L1: packet.tierActions.L1[0] ?? 'Verify baseline, pivot, classify, escalate cleanly.',
        L2: packet.tierActions.L2[0] ?? 'Correlate 2-3 sources, scope, contain proportionally.',
        L3: packet.tierActions.L3[0] ?? 'Trace the chain, verify eviction, propose the detection change.',
      }
      : { L1: 'Verify baseline + ticket, classify, escalate.', L2: 'Correlate, scope, contain.', L3: 'Chain, eviction, detection gaps.' },
    estateNotes,
    onScreenOnly: 'This guide teaches only what is on screen: the Case File packet, the evidence tabs, the entity pivots and the verdict controls. No external tools are assumed.',
    stagePrompts,
    stageLadder,
    stageChecklist,
    stageTraps,
  }
}

export function buildGuideServer(a: EngineAlert): GuideServerScript {
  const packet = a.packet
  const family = familyLadderFor(a.type, a.category ?? '')
  const corp: CorpContext | undefined = a.evidence?.corp
  const ticket = corp?.changes?.[0]
  const gt = a.groundTruth

  // reveal reasoning — the full chain, always justified by the alert's own records
  const ticketLine = ticket
    ? (ticket.covers
      ? `the change record ${ticket.id} covers this exact activity (window ${ticket.window}) — the authorization evidence exists and was found`
      : `the change record ${ticket.id} does NOT cover this activity (${ticket.note}) — the lookalike ticket is the tell`)
    : 'no change ticket or maintenance window exists for this activity — the missing authorization is itself the answer'
  const revealReasoning = [
    `Ground truth: ${gt}.`,
    `Evidence chain: ${ticketLine}.`,
    packet ? `The packet's ${firstPivotLabel(packet)} and the 30-day normal ("${packet?.baseline?.normal30d ?? 'unscoped'}") are the discriminating records.` : 'The raw log plus the estate baseline are the discriminating records.',
    `Action for this seat: ${a.actions?.[0] ?? 'proportionate containment or a clean escalation'}.`,
    `Why lookalikes were ruled out: ${a.why ?? 'the discriminating record did not support the benign read'}.`,
  ].join(' ')

  const expertPath = [
    { stage: 1, note: `Intake: rule ${a.detectionRule ?? a.type}, ${a.source}, estate ${a.companyEstate ?? 'rotating'}, criticality ${packet?.intake?.criticality ?? 'unknown'}.` },
    { stage: 2, note: `Baseline: ${packet?.baseline?.normal30d ?? 'the estate 30-day normal'}; change check: ${ticket ? `${ticket.id} — ${ticket.window}` : 'none on file'}.` },
    { stage: 3, note: `Pivots: ${packet?.pivots?.map((p) => p.sensor).join(' → ') || 'raw log only'} — ${packet ? 'adjacent-sensor records read in order' : 'the single record read'}.` },
    { stage: 4, note: `Enrichment: ${packet?.enrichment?.[0] ?? 'intel consulted'}.` },
    { stage: 5, note: `Scope: ${a.entities?.slice(0, 2).map((e) => `${e.type} ${e.value}`).join(', ') ?? 'the alert\'s own entities'} — no peers beyond the chain.` },
    { stage: 6, note: `Verdict: ${gt}${(a as { classification?: string }).classification ? `, stated as ${(a as { classification?: string }).classification}` : ''}; discriminating record: ${family.discriminator ?? 'the change-ticket check vs the event window'}.` },
    { stage: 7, note: `Action: ${a.actions?.[0] ?? 'contain reversibly first'} — seat-proportionate.` },
    { stage: 8, note: `Closure: ground truth + the deciding record + residual risk noted${(a as { classification?: string }).classification ? '' : ' — written at submit time'}.` },
  ]

  return {
    alertId: a.id,
    revealReasoning,
    expertPath,
    commonMistakes: family.mistakes,
    discriminator: family.discriminator ?? (ticket ? `the change-ticket window vs this event (${ticket.id})` : 'the change-ticket check: none on file'),
  }
}
