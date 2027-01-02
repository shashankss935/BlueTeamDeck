// ============================================================
// BlueTeamDeck SOC Simulator — v152 F4: completion overlay for the 2026-wave
// lessons (platform review Finding 4).
//
// The review verified that the 25 new lessons run a shorter arc
// than the 152 legacy lessons: no "Why this lesson exists"
// opener with its BUILDS ON declaration, no normal-vs-suspicious
// baseline, no evidence artifacts, no interview prep, no summary.
// (The 8 M0 lessons already carry the full overlay from v93; the
// worked investigations inside the new lessons were verified as
// high quality — what was missing is the surrounding scaffolding.)
//
// This overlay supplies exactly those fields for the 17 remaining
// new lessons (14 upgrade wave + v134 bridge + 2 scripting), keyed
// by lesson id and merged by the standard enrichment layer. The
// reader runs before the upgrade layer splices currency sections,
// so intro/prereqs land in their correct pedagogical position.
//
// All evidence artifacts are SYNTHETIC TRAINING DATA written for
// the lesson; public addresses use RFC 5737 documentation ranges,
// internal use RFC 1918 space. Every artifact is labeled as such.
// ============================================================

import type { TrackEnrichment } from './academy-enrich'

const B = (context: string, normal: string, suspicious: string, note: string) => ({ context, normal, suspicious, note })
const R = (label: string, note: string) => ({ label, note })
const SUM = (keyPoints: string[], next: string) => ({ keyPoints, next })

/** SOC-101 wave: scripting + AI-shifted landscape + infostealers. */
export const SOC101_WAVE_ENRICH: TrackEnrichment = {
  'l1q-01': {
    intro: `The queue is the job: most L1 failures are ordering failures, not knowledge failures — the critical alert worked third, the aging tail nobody owned, the handover that restarted the investigation. This lesson exists to make the daily rhythm deliberate: severity, decay and blast radius decide order; habits keep the tail visible; ticket discipline makes the work survive the shift change.`,
    prereqs: ['l1-01', 'l1-02'],
    baseline: [
      B(`Queue ordering`, `Worked by severity, age and blast radius; aging tail reviewed first`, `Strict FIFO while a critical alert ages behind password resets`, `Order is a risk decision — state it, do not inherit it from arrival time`),
      B(`Ticket notes`, `Contemporaneous: checked, showed, unknown, next action with owner`, `Reconstructed at handover from memory and browser tabs`, `The note is the evidence the next analyst and the auditor actually read`),
      B(`Escalation timing`, `Early and specific: ruled out X and Y, cannot explain Z`, `Late and vague, after the timebox silently expired`, `A specific ask gets a useful answer in one round`),
    ],
    evidence: [{
      label: 'Queue snapshot at shift start', source: 'SIEM queue export (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA — 07:00 queue, worked in this order:
#1 CRIT  impossible travel, finance admin        age 12m  blast: payments
#2 HIGH  EDR tamper attempt, one workstation     age 40m  blast: host
#3 MED   password spray, no success              age 3h   blast: tenant-wide, decaying
# tail: 9 LOW informational, oldest 26h — reviewed, two closed as known-benign with notes`,
      fields: [
        { name: "age + blast columns", meaning: `ordering inputs: a young critical with payment blast radius outranks an old medium` },
        { name: "decaying spray", meaning: `no success and source blocked: risk falls with time, so it queues behind live compromise signs` },
        { name: "tail reviewed", meaning: `the aging tail is owned explicitly, not discovered by the next shift` },
      ],
      proves: 'That ordering was a stated risk decision, reproducible by the next analyst',
      doesNotProve: 'That the verdicts are correct — ordering discipline and investigation quality are separate claims',
      correlateWith: ['the tickets themselves', 'handover notes'],
    }],
    interview: [
      'Two alerts: a 3-hour-old medium with no success and a 12-minute critical on a finance admin. What order, and what do you write down about the choice?',
      'What belongs in a ticket note so L2 never has to restart your investigation?',
      'When do you escalate a low-severity alert you cannot explain?',
    ],
    refs: [
      R('NIST SP 800-61 Rev. 3', 'incident handling functions the queue feeds'),
      R('ITIL incident management', 'priority as impact x urgency, the queue-ordering ancestor'),
    ],
    summary: SUM([
      'Order by severity, decay and blast radius — never by arrival alone.',
      'Notes written during the work are the handover; memory is not.',
      'Own the aging tail explicitly every shift.',
    ], 'Security foundations next: the vocabulary every ticket is written in.'),
  },
  'l1x-script': {
    intro: `Every serious SOC task becomes a script eventually: the same enrichment across forty hosts, the same log pull for every ticket, the same pivot three times a day. This lesson exists because the copy-paste ceiling is real — analysts who cannot bend PowerShell, Bash and Python to the evidence workflow stay slower than the queue. The on-shift problem: automate the boring middle (pull, parse, join) without ever letting the script destroy evidence or hide its own steps.`,
    // v153: l1-19 (Practical SIEM Craft) sits five lessons AFTER this one in
    // the published order — a prerequisite the learner has not met yet (the
    // live-ops audit's builds-on inversion). The true upstream lesson is
    // l1-08 (SIEM fundamentals); scripting needs SIEM concepts, not the
    // craft lesson that follows it.
    prereqs: ['l1-07', 'l1-08'],
    baseline: [
      B(`Script origin and storage`, `Scripts versioned in the team repo with review, run from a fixed path`, `Scripts saved to %TEMP% or Desktop, one-off copies under new filenames, no history of changes`, `The script that exists only on your desktop does not exist for the next shift — location and versioning are evidence-workflow items, not style`),
      B(`Parser behavior on bad input`, `Explicit error handling; a malformed line is counted and skipped`, `Silent failure: the loop stops at the first bad line and the output looks complete`, `A count of skipped lines in the output is the difference between a trustworthy parse and a silent hole`),
      B(`Output discipline`, `Timestamped output files with the input range and row counts stated`, `Output overwriting the input; no provenance header; numbers with no counts`, `The output must say which input and how many rows, or it cannot be re-verified by a stranger at 03:00`),
    ],
    evidence: [{
      label: 'A parse script and its provenance-header output', source: 'Analyst workstation (synthetic training data)',
      kind: 'query',
      content: `# get_failed_logons.ps1 — SYNTHETIC TRAINING DATA
param([string]$Log = ".\\\\auth.csv", [string]$Out = ".\\\\failed.csv")
$in = Import-Csv $Log
$failed = $in | Where-Object { $_.outcome -eq "failure" }
$failed | Export-Csv $Out -NoTypeInformation
"input=$Log rows=$($in.Count) failed=$($failed.Count) utc=$(Get-Date -AsUTC -Format s)" |
  Add-Content .\\\\run.log

# run.log after three runs:
input=.\\\\auth.csv rows=4103 failed=297 utc=2026-11-30T14:02:11Z
input=.\\\\auth.csv rows=4103 failed=297 utc=2026-11-30T14:05:48Z
input=.\\\\auth.csv rows=4103 failed=297 utc=2026-11-30T14:09:02Z`,
      fields: [
        { name: "rows= / failed= counters", meaning: `the parse's own audit trail — reproducible by anyone who re-runs it` },
        { name: "utc= run timestamp", meaning: "provenance: when this output was produced, against which input" },
        { name: "identical counters across runs", meaning: "the script is deterministic — a number that changes between identical runs is a bug, not a finding" },
      ],
      proves: 'That the enrichment step is reproducible and auditable — the ticket can cite the script and its counters as the method',
      doesNotProve: 'That the underlying log is complete — a parse of a partial export is still a parse of a partial export',
      correlateWith: ['the original CSV export', 'the SIEM search that produced it'],
    }],
    interview: [
      'Why must an analyst script write its provenance (input, row counts, run time) into its own output?',
      'Your parser silently stopped at the first malformed line and the output looks complete. How would you have caught it in the script design?',
      'PowerShell vs Bash vs Python on the L1 desk: what decides which one you reach for?',
    ],
    refs: [
      R('PowerShell 7 documentation — about_Parameters and approved verbs', 'the habits that keep scripts readable by the whole team'),
      R('Python 3 — argparse and pathlib', 'the standard-library core that covers most analyst needs without frameworks'),
    ],
    summary: SUM([
      'Script the boring middle (pull, parse, join) and keep the judgment ends (decide, conclude) human.',
      'Parse from a copy, never the live evidence; the input file is immutable the moment it is evidence.',
      'Provenance headers (input, counts, UTC run time) make script output verifiable by strangers.',
      'Count skipped lines out loud — silent skipping is how holes in the evidence get hidden.',
    ], 'Next: the 2026 threat landscape you will actually point those scripts at — AI-shifted lures, quishing and infostealers.'),
  },

  'l1u-01': {
    intro: `The class of attacks this lesson names did not exist when most SOC training was written: voice-cloned executives, QR codes that defeat link scanners, and lures written by language models in perfect local grammar. The on-shift problem is specific: your user reports "a weird phone call and a QR in a PDF", the mail gateway shows nothing, and the old heuristics (bad grammar, dodgy links) return silence. This lesson is the recognition layer for the AI-shifted threat landscape — what the lures look like now, and what evidence still betrays them.`,
    prereqs: ['l1-12', 'l1-24'],
    baseline: [
      B(`Mail-gateway verdict on QR lures`, `Clean pass — the URL lives inside an image, so URL filters see no href`, `The absence of verdicts on image-only mail is itself the screening signal`, `Quishing is engineered around the control, not against it: no link text, nothing to scan`),
      B(`Sender-domain age on AI-era lures`, `Established vendor domains, SPF/DKIM/DMARC aligned`, `Lookalike domains days or hours old, registered through bulk registrars`, `Six-day-old domain plus passing DMARC is the standard modern lure fingerprint`),
      B(`Lure language quality`, `Vendor mail reads professionally`, `Also professional now — AI-written lures have no grammar tells left`, `The grammar heuristic is dead; the domain-age and payload-shape heuristics carry the load it used to`),
    ],
    evidence: [{
      label: 'The quishing mail the gateway passed clean', source: 'Secure email gateway (synthetic training data)',
      kind: 'email',
      content: `From: "Payroll Services" <no-reply@payro1l-portal-secure.com>
Subject: Payslip available — scan to view
DKIM: pass (d=payro1l-portal-secure.com)  SPF: pass  DMARC: pass
Attachment: Payslip_2026.pdf (image-heavy, no links in text)
  [PDF page renders a QR code targeting hxxps://m.earn-view[.]top/ps]
Domain age (WHOIS): registered 6 days before delivery
Recipient count on this sender: 37`,
      fields: [
        { name: "DKIM/SPF/DMARC all pass", meaning: "authentication proves the lookalike domain controls its own mail — it says nothing about who is behind it" },
        { name: "QR-only payload", meaning: "the destination URL never exists as text, so the URL scanner had nothing to scan" },
        { name: "6-day domain age", meaning: "the infrastructure-freshness signal that survives every content filter" },
        { name: "37 recipients", meaning: "one campaign — the hunt expands to all recipients, not just the reporter" },
      ],
      proves: 'A delivery attempt to 37 mailboxes from freshly-registered lookalike infrastructure',
      doesNotProve: 'Any click or credential loss — that is proxy/EDR territory, and the absence of a verdict is not a verdict',
      correlateWith: ['the proxy log for decoded QR destinations', 'EDR telemetry on the reporter'],
    }],
    interview: [
      'Why did the secure email gateway pass a phishing mail with all three authentication checks passing — and what does that teach about DMARC?',
      'A user scanned a campaign QR with a personal phone. What can the SOC still verify, and what is genuinely lost?',
      'Which of your traditional phishing heuristics died with AI-written lures, and which still work?',
    ],
    refs: [
      R('Microsoft Digital Defense Report 2025-2026 — 145M+ QR-phishing attempts', 'the scale and the pattern of the quishing wave'),
      R('MITRE ATT&CK v20 — T1566.004 Spearphishing Voice; T1682/T1683/T1684 AI-era techniques', 'the technique identifiers the objectives cite'),
      R('Resemble AI 2025 deepfake incident report — 1,567 verified incidents', 'the voice-clone case counts behind the vishing material'),
    ],
    summary: SUM([
      'AI shifted the lure layer: grammar is no longer a tell, and QR payloads defeat link scanning by construction.',
      'Authentication (SPF/DKIM/DMARC) proves domain control, not sender intent — lookalikes pass all three by design.',
      'Domain age and infrastructure freshness are the surviving triage signals for the modern lure.',
      'A QR report expands to a hunt: all recipients, decoded destinations, and the proxy record of any visit.',
    ], 'Next: the infostealer economy that harvests what these lures capture — and the "valid login" alerts it produces.'),
  },

  'l1u-02': {
    intro: `The most dangerous alert of 2026 reads like a user having a good day: valid credentials, MFA satisfied, no malware on disk. This lesson exists because infostealers changed the entry economics — a stealer log bought for dollars carries live session tokens that replay as perfectly valid logins, and the SOC only sees the aftermath: an impossible-travel sign-in or a "new device" event. The on-shift problem: recognize which alerts are stealer-log fingerprints, and know the 48-72 hour window between sale and intrusion.`,
    prereqs: ['l1-11', 'l1-24'],
    baseline: [
      B(`Sign-in geography and ASN`, `Consistent home/office ASN pairs, gradual history`, `A login from a residential proxy ASN in a country the user has never visited, hours after their last true login`, `Geometry is evidence, not verdict — VPNs exist for travelers; the ASN pattern and the timing gap make the read`),
      B(`Session-token replay fingerprints`, `Device ID stable across the user\'s sessions`, `A session that authenticates from a new ASN with the OLD device ID — the token traveled, the device did not`, `The replay leaves the session bound to a device that was somewhere else: that contradiction is the signal`),
      B(`Post-compromise OAuth hygiene`, `No consent grants to unknown apps`, `OAuth grants and inbox rules appearing within hours of an impossible-travel login`, `Attackers convert sessions into persistence exactly there — sweep grants and rules on every replay case`),
    ],
    evidence: [{
      label: 'The replayed session in the sign-in log', source: 'Identity provider sign-in logs (synthetic training data)',
      kind: 'entra',
      content: `06:59:12Z  m.okafor  151.101.1.6 (AS54113, US-CA)   device=DESKTOP-9K2LPQ  success  MFA: satisfied (push)
11:02:44Z  m.okafor  185.220.101.34 (AS205100, exit-node pool)  device=DESKTOP-9K2LPQ  success  MFA: not required
11:04:10Z  m.okafor  same exit-node                    device=DESKTOP-9K2LPQ  OAuth grant: "Document Sync Pro"
11:06:31Z  m.okafor  same exit-node                    inbox rule created: move mail from "bank" -> RSS Feeds`,
      fields: [
        { name: "06:59 true login", meaning: `the user\'s real device and ASN — the baseline every later event is judged against` },
        { name: "11:02 same device ID, new ASN", meaning: "the token traveled but the device did not — the replay signature" },
        { name: "MFA: not required at 11:02", meaning: "the session token satisfied authentication — MFA was already answered at 06:59" },
        { name: "11:04 OAuth grant + 11:06 inbox rule", meaning: "session converted to persistence — revoke both, in that order" },
      ],
      proves: 'Session-token replay: a live session in possession of someone who is not the user, then persistence installation',
      doesNotProve: 'How the token was harvested — the stealer-log sale itself is invisible; treat the entry vector as unknown unless found',
      correlateWith: ['EDR telemetry on the true device for stealer fingerprints', 'the OAuth audit log', 'mail rules audit'],
    }],
    interview: [
      'A login shows valid credentials, MFA satisfied, and no malware on the endpoint. Why is that combination now a red flag rather than a clean bill?',
      'Why do you revoke sessions BEFORE resetting the password on a stealer-log case, and in what order do you sweep OAuth grants and inbox rules?',
      'What is the practical meaning of the 48-72 hour intrusion window for triage priority?',
    ],
    refs: [
      R('Microsoft DCU / DOJ / Europol — the May 21 2025 Lumma Stealer disruption', 'the takedown case the timeline material cites'),
      R('MITRE ATT&CK v20 — T1550.004 Web Session Cookie (Valid Accounts: Session Cookies)', 'the technique identifier for token replay'),
      R('Microsoft Digital Defense Report 2025-2026 — StealC/Amadey 48-72h intrusion-window finding', 'the sale-to-intrusion interval'),
    ],
    summary: SUM([
      'Stealer logs sell live session tokens; replays present as valid logins with no malware anywhere.',
      'The replay signature: old device ID on a new ASN, MFA "not required", minutes before OAuth grants and inbox rules.',
      'Revocation order on every stealer case: sessions first, then credentials, then grants and rules.',
      'The 48-72 hour sale-to-intrusion window sets the urgency — the later you are, the closer the intrusion.',
    ], 'Next: the L2 investigation of the modern entry chain — AiTM kits, MFA fatigue and full token abuse.'),
  },
}

/** SOC-201 wave: AiTM kits + deepfake fraud. */
export const SOC201_WAVE_ENRICH: TrackEnrichment = {
  'l2u-01': {
    intro: `The entry chain this lesson investigates is the 2026 default: an adversary-in-the-middle kit that proxies the real login page, harvests the credentials AND the MFA approval in real time, then replays the session — no malware, no password reuse, nothing the traditional playbook expects. The on-shift problem: the mailbox was accessed "successfully" and the only anomaly is geometry and timing, so the investigation has to run on tokens, sessions and consent grants rather than on processes and files.`,
    prereqs: ['l2-05', 'l2-11'],
    baseline: [
      B(`Sign-in sequence around an AiTM capture`, `User -> corporate ASN -> tenant, consistent device and MFA method`, `A single sign-in from an unfamiliar datacenter ASN, device registration absent, then token-grant bursts`, `The kit signs in WITH the stolen session; the read is the ASN-class and the missing device history`),
      B(`MFA method on replayed sessions`, `The method the user actually enrolled (push, biometric)`, `Method "none" or "satisfied by claim in token" on a session that carries the user's own device ID`, `Token replay satisfied MFA by construction — an authentication log with no authentication event is the tell`),
      B(`Mailbox behavior after capture`, `Normal send/receive hours, familiar folders and rules`, `Inbox rules that hide replies (move to hidden folder, RSS trick), forwarders to external domains, delegation changes`, `The mail-side persistence trio: the attacker lives in the mailbox after the session expires`),
    ],
    evidence: [{
      label: 'The AiTM capture-and-replay sequence across two logs', source: 'Identity provider + mail audit logs (synthetic training data)',
      kind: 'entra',
      content: `# sign-in log (synthetic):
09:41:07Z  j.mercer  212.80.12.9 (AS48896, web-host pool)  success
           device=none  MFA: satisfied by claim in token  auth: token-replay
09:41:09Z  j.mercer  same  OAuth grant: "Mail.ReadWrite, Mail.Send"
# mail audit (synthetic), 4 minutes later:
09:45:22Z  New-InboxRule -Name "." -MoveToFolder "RSS Feeds" -From "finance@bank"
09:46:03Z  Set-Mailbox -ForwardingAddress kmisc@outlook-domain.example
09:52:41Z  SendAs j.mercer -> vendor-payments@supplier-domain.example  (wire change PDF)`,
      fields: [
        { name: "auth: token-replay", meaning: `the provider\'s own classification of a session that arrived pre-authenticated` },
        { name: "AS48896 web-host pool", meaning: "the ASN class: residential proxies look human, datacenter pools look like kits — read the class, not the country" },
        { name: "Mail.ReadWrite/Mail.Send grant", meaning: "the attacker minted app access that outlives the session" },
        { name: "RSS-folder rule + external forwarder", meaning: "reply-hiding plus exfiltration channel — the mailbox is converted, not just read" },
      ],
      proves: 'An AiTM-style capture followed by token-based mailbox conversion with fraud staging',
      doesNotProve: 'The kit infrastructure itself — the proxy domain lives in the lure mail the user deleted; entry vector is presumed, not proven, unless the mail is recovered',
      correlateWith: ['the original lure mail in the user\'s deleted items', 'the OAuth consent audit log', 'the wire-change PDF in sent items'],
    }],
    interview: [
      'Walk me through why "MFA satisfied by claim in token" is an anomaly rather than a pass.',
      'An AiTM kit captures a session on Monday and the mailbox shows no rule changes for two days. What does that tell you and what do you still sweep?',
      'Why is session and grant revocation (not password reset) the first move on token abuse?',
    ],
    refs: [
      R('Microsoft Digital Defense Report 2025-2026 — AiTM kit evolution and MFA-fatigue telemetry', 'the pattern counts'),
      R('MITRE ATT&CK v20 — T1550.004 Web Session Cookie; T1114 Mailbox Access', 'the replay and mailbox techniques'),
    ],
    summary: SUM([
      'AiTM kits harvest the authenticated session, not the password — replay reads as valid login with no device history.',
      'Session token satisfies MFA by construction; the mail-side conversion (rules, forwarders, grants) is the durable persistence.',
      'ASN class (datacenter vs residential) plus missing device history is the geometry read that survives.',
      'Containment order: revoke sessions and grants, then credentials, then sweep rules and forwarders.',
    ], 'Next: the deepfake layer on top of this chain — the money-loss incident where the voice was the lure.'),
  },

  'l2u-02': {
    intro: `A CFO approves a wire transfer on a video call with people who were not there. This lesson exists because deepfake fraud collapses the last human verification layer — callback confirmation — when the callback number itself is part of the scam, and the money is already moving by the time the SOC hears about it. The on-shift problem: run the money-loss incident backwards (mailbox, call platform, payment channel) while a recall clock ticks, and keep the evidence clean enough for the fraud case that follows.`,
    prereqs: ['l2-01', 'l2u-01'],
    baseline: [
      B(`Call-platform guest links`, `Known vendors, scheduled meetings, domain-aligned invitations`, `Urgent unscheduled guest links on lookalike platforms; calendar invites created minutes before the call`, `The meeting itself is delivery evidence — platform logs are the pcap of this fraud class`),
      B(`Recall window behavior`, `The payment channel\'s standard dispute clock`, `Minutes matter: the first hour decides whether the receiving account still holds the funds`, `Time-to-first-bank-call is the metric that separates a recovered case from a loss case`),
      B(`Mailbox evidence around the loss`, `Normal approval threads in the real executive\'s own style`, `Approval mails that quote amounts matching the call, sent from lookalike domains or compromised partners`, `The call ends the trust question; the mail thread documents the trail — both are evidence`),
    ],
    evidence: [{
      label: 'The deepfake video-call incident, three-source timeline', source: 'Call platform + mail + payment channel logs (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA — the EUR 310,000 deepfake call
09:12Z  calendar invite: "Urgent — supplier call" (created 09:04Z, external guest link)
09:17Z  video call joins: 3 participants, none from claimed vendor ASN; audio-only for "CFO"
09:31Z  call platform: guest user uploads payment-instruction PDF
09:33Z  mail (lookalike domain supplier-payments[.]co): "as agreed on our call" + same PDF
09:38Z  payment platform: EUR 310,000 transfer approved — approver: the real CFO token (replayed)
09:52Z  SOC case opened: finance called about "strange quiet call"   <- recall clock starts
10:04Z  bank recall initiated; receiving account frozen at 10:31Z  (53 minutes)`,
      fields: [
        { name: "invite created 8 minutes before the call", meaning: "urgency engineered to bypass scheduling norms" },
        { name: "audio-only CFO", meaning: "the tell deepfakes still show: video costs quality, voice clones hide behind audio-only" },
        { name: "approver: real CFO token", meaning: "the payment approval rode a replayed session — this is the l2u-01 chain with money attached" },
        { name: "09:52 recall clock", meaning: `the case's own clock: minutes to first bank call decided the freeze outcome` },
      ],
      proves: 'A coordinated deepfake-assisted fraud with a replayed-session payment approval and a frozen-but-recoverable transfer',
      doesNotProve: 'The identity of the deepfake operators — attribution of the call is out of SOC reach; the case file documents the chain, not the actors',
      correlateWith: ['the CFO\'s sign-in log for the replayed session', 'the payment-platform audit trail', 'the calendar and call-platform records'],
    }],
    interview: [
      'Why does a deepfake call get audio-only for the executive, and how does that help the investigation?',
      'The recall clock is the real incident clock on money-loss cases. What are the first three actions that spend it best?',
      'How do you keep the deepfake case file clean for the fraud team and the bank\'s dispute process?',
    ],
    refs: [
      R('Resemble AI 2025 deepfake incident report — 1,567 incidents, $1.28B losses', 'the scale of the fraud class'),
      R('Microsoft Digital Defense Report 2025-2026 — 93% of vishing calls kept victims on the line', 'the social-engineering pressure numbers'),
    ],
    summary: SUM([
      'Deepfake calls are delivery evidence: platform logs, guest links and join times are the pcap of this class.',
      'Audio-only participants and minutes-old invites are the surviving tells of a cloned-voice call.',
      'The recall clock starts at first human suspicion — the first hour decides recovery.',
      'The payment approval usually rides a replayed session; run the identity chain in parallel with the fraud clock.',
    ], 'Next: the L3 hunting techniques that find these chains before the loss — stealer-to-ransomware pipeline hunting.'),
  },
}

/** SOC-301 wave: Python hunting + stealer pipeline + ATT&CK v20. */
export const SOC301_WAVE_ENRICH: TrackEnrichment = {
  'l3x-script': {
    intro: `Hunting at L3 volume is programming: the questions are joins across weeks of telemetry that no console search expresses well, and the hunt is only real if it is re-runnable, reviewable and cached. This lesson exists because the gap between "I ran a query" and "I maintain a hunt" is exactly the gap between L2 and L3 — and the tool for closing it is Python. The on-shift problem: turn a hypothesis into a parameterized script with caching and honest denominators, so the hunt is an artifact, not an evening.`,
    prereqs: ['l3-05', 'l3-19'],
    baseline: [
      B(`API pull discipline`, `Bounded time windows, paged, retry-with-backoff, cached raw responses`, `Full-history pulls on every run; uncached re-pulls that trip rate limits mid-hunt`, `The cache is not convenience — it is reproducibility: the hunt\'s numbers must survive a re-run`),
      B(`Hunt script review trail`, `Script version, parameters and output range recorded with every run`, `Hunt results that cannot name the script version that produced them`, `A hunt output without provenance is a rumor with numbers attached`),
      B(`Baseline denominators`, `Rare-item math stated against a declared population and window`, `Rarity claimed with no denominator — "only 3 hosts" out of how many, over what window?`, `The honest-denominator rule is what separates anomaly math from superstition`),
    ],
    evidence: [{
      label: 'A hunt script and its self-documenting output header', source: 'Analyst workstation (synthetic training data)',
      kind: 'query',
      content: `# hunt_beacon_candidates.py — SYNTHETIC TRAINING DATA
# params: --window 14d --interval '>=60s±10%' --min-events 30 --pop all-corp
# cache: ./cache/flows_2026-11-16_2026-11-30.parquet (pulled once, reused 9x)
Out[1]: beacon candidates: 11 hosts (population 4,812, window 14d, 0.23%)
        top: WS-0142 -> 203.0.113.99:443  interval=60s CoV=0.17  sessions=1,912
        next steps -> named in output: verify with pcap window; check EDR on WS-0142`,
      fields: [
        { name: "population 4,812 / window 14d", meaning: "the declared denominator — 11 hosts is rare BECAUSE the population is named" },
        { name: "CoV=0.17", meaning: "interval regularity: under 0.3 is machine-paced, and the number belongs in the case file" },
        { name: "cache reused 9x", meaning: "the pull happened once; re-runs are cheap and identical — reproducible by construction" },
        { name: "named next steps", meaning: "the script ends where judgment begins, and says so" },
      ],
      proves: 'A re-runnable, reviewable hunt artifact with honest statistics and a stated population',
      doesNotProve: 'Maliciousness of any candidate — the script names candidates; verification is human work',
      correlateWith: ['the cached raw flow data', 'EDR telemetry on the top candidates'],
    }],
    interview: [
      'Why does a hunt script need a declared population and window before its "rare" claim means anything?',
      'What does response caching buy the hunt beyond speed?',
      'Where is the boundary between script surface and human conclusion in your hunts — and why does it exist at all?',
    ],
    refs: [
      R('Python 3 — requests, pandas and pyarrow documentation', 'the standard hunting stack the lesson uses'),
      R('The CI matrix pattern from detection engineering (DET-401)', 'the same versioning discipline applied to hunts'),
    ],
    summary: SUM([
      'A hunt is a script with parameters, a cache and honest denominators — not a console query.',
      'Declared populations and windows are what make rarity claims math instead of superstition.',
      'Cache the raw pulls; re-runs must be cheap, identical and rate-limit-safe.',
      'The script names candidates with statistics; verification and conclusion stay human.',
    ], 'Next: hunting the stealer-to-ransomware pipeline — the chain that turns today\'s log-in into next month\'s encryption event.'),
  },

  'l3u-01': {
    intro: `The pipeline this lesson hunts has a shape: a stealer log sold, an access broker monetizing it, hands-on-keyboard entry, then ransomware pre-positioning — with weeks between the steps. It exists because Lumma-class operations industrialized exactly this chain, and the SOC\'s only winning move is to catch the middle: the replayed sessions, the broker fingerprints, the pre-encryption staging. The on-shift problem: find the pipeline in your own telemetry before the last stage finds you.`,
    prereqs: ['l3-14', 'l3-17'],
    baseline: [
      B(`Stealer-canvas fingerprints at L3`, `None: no stealer telemetry is the baseline`, `Browser-credential-store access, anomalous LSASS reads, clipboard-hijack patterns on any host`, `Any single fingerprint on any host means the pipeline's first stage ran somewhere in your estate`),
      B(`Access-broker entry shapes`, `Standard vendor VPN, corporate ASN, expected device`, `Datacenter-ASN sign-ins with the user's own device ID in the 48-72h window after log-sale visibility`, `The broker's signature is geometry-plus-token: right device, wrong network, right hours after harvest`),
      B(`Pre-positioning indicators`, `Normal admin hours, change-ticketed tooling`, `Shadow-copy deletion, backup-agent kills, mass file-touch patterns OUTSIDE any change window`, `The final minutes before encryption are documented and page-worthy: vssadmin/wbadmin/taskkill patterns`),
    ],
    evidence: [{
      label: 'The pipeline walked end-to-end in one estate', source: 'SIEM multi-source join (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA — pipeline timeline, one company:
D+0   02:14Z  WS-0142: browser credential store read by unsigned "upd.exe" (EDR)
D+0   02:41Z  WS-0142: outbound session to exit-node pool, 210 KB up  (proxy)
D+2   19:07Z  j.alvarez sign-in: valid, device ID matches, ASN = datacenter pool
D+2   19:31Z  j.alvarez: RDP to FRT-APP-02, service install "TollHelper"  (4624/7045)
D+9   03:58Z  FRT-APP-02: vssadmin delete shadows; taskkill backup-agent; 212 MB .7z staged
D+9   04:19Z  egress resumes: 9 MB outbound to fresh domain in 4 minutes
# hunting joins that found each stage: EDR-browser-store -> proxy upload;
# sign-in geometry vs device ID -> 7045 service installs; mass file-touch outside windows`,
      fields: [
        { name: "D+0 to D+2 spacing", meaning: "the broker window: log sale to hands-on-keyboard entry — two days to catch the replay" },
        { name: "device ID matches, ASN does not", meaning: "the token traveled, the device did not — the broker signature" },
        { name: "D+9 03:58 precursors", meaning: "shadow-copy deletion and backup kills: the last exit before encryption — minutes, not hours" },
        { name: "the three join patterns listed", meaning: "the hunt IS the joins: each stage is findable days before the next begins" },
      ],
      proves: 'The full stealer-to-ransomware chain, each stage discoverable in available telemetry',
      doesNotProve: "The broker\'s identity or the buyer's identity — the case file names infrastructure and timing, not people",
      correlateWith: ['EDR process telemetry', 'sign-in logs', 'file-touch volume windows', 'proxy egress'],
    }],
    interview: [
      'Walk the stealer-to-ransomware pipeline and name the telemetry that betrays each stage.',
      'Why is the 48-72 hour broker window the SOC\'s best catch point, and what join finds it?',
      'The final pre-encryption indicators (shadow-copy deletion, backup kills) are page-worthy. Why minutes and not hours?',
    ],
    refs: [
      R('Microsoft DCU — the May 2025 Lumma disruption and its weeks-later resurgence (Trend Micro)', 'the case the pipeline stages are modeled on'),
      R('MITRE ATT&CK v20 — T1555 credential stores; T1078 valid accounts; T1486 encryption', 'the stage identifiers'),
    ],
    summary: SUM([
      'The pipeline: stealer log, broker monetization, replayed entry, then pre-positioning and encryption weeks later.',
      'The broker signature is geometry-plus-token: right device ID on the wrong ASN, days after harvest.',
      'Pre-encryption precursors (shadow-copy deletion, backup kills) are page-now indicators.',
      'Hunting = joining the stages: each one is visible days before the next begins.',
    ], 'Next: running those hunts against ATT&CK v20 behaviors and turning the coverage review into detection strategy.'),
  },

  'l3u-02': {
    intro: `ATT&CK v20 gave the trade its 2026 vocabulary — new techniques for the AI-era behaviors this course has been teaching, and the coverage question becomes sharp: which of the adversary behaviors your estate actually faces have a detection, a partial, or a silent nothing? This lesson exists to run that review as an engineering exercise: score coverage from rule inventory, rank gaps by threat weight and feasibility, and convert the ranked top into costed fixes — the hunt-side mirror of DET-401\'s authoring discipline.`,
    prereqs: ['l3-17', 'l3-22'],
    baseline: [
      B(`Coverage-map honesty`, `Every technique cell scored detection/partial/none from what rules actually fire on`, `Cells filled by optimism, by vendor marketing, or by "we could see it if we looked"`, `The map is only as good as its harshest none-cells — optimism here is a false inventory`),
      B(`Gap ranking discipline`, `Gaps ranked by threat weight × feasibility, costed in engineer-days`, `Gaps ranked by loudness in meetings or by ease of the first fix`, `The rank order is the quarter\'s detection budget; anything else is mood-driven engineering`),
      B(`Behavior-first detection strategy`, `Detections stated as behaviors (process, sequence, effect) not signatures`, `Signature-only coverage for techniques whose implementation churns monthly`, `Behavior-first survives adversary tooling churn — the v20 lesson in one line`),
    ],
    evidence: [{
      label: 'A scored coverage layer for one adversary profile', source: 'Rule inventory × ATT&CK v20 layer (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA — coverage snapshot, one profile (top rows):
Technique                          Weight   Coverage   Evidence
T1555.003 cred store: WebData     HIGH     partial    2 rules fire on browser-store reads, none on clipboard hooks
T1566.004 phishing: voice         HIGH     none       no rule; vishing path = helpdesk MFA reset
T1683 content generation (AI)     MED      none       no rule; lure-quality shift unobservable from wire alone
T1486 data encrypted: impact     HIGH     detection  precursor pack (vssadmin/wbadmin/taskkill) + 3 tuned
Ranked gaps -> fix proposals (costed):
1. voice-phishing path: helpdesk MFA-reset alert        2 eng-days  FP forecast: low (reset storms only)
2. clipboard-hook cred theft: extend existing 2 rules  1 eng-day   FP forecast: medium (legit clipboard mgrs)`,
      fields: [
        { name: "Weight column", meaning: "threat-weighted priority — from your own profile of who actually attacks you" },
        { name: `Coverage scored partial/none with cause`, meaning: `honesty: "none" names the missing rule, "partial" names the half-coverage cause` },
        { name: "costed fix proposals with FP forecasts", meaning: "the conversion step that makes a review an engineering plan" },
      ],
      proves: 'A threat-weighted, honestly-scored coverage picture convertible into a quarter\'s detection work',
      doesNotProve: 'That scored detection rules fire correctly on live traffic — scoring is inventory, validation is purple-team work',
      correlateWith: ['the rule inventory exports', 'purple-team validation results', 'incident history for the weight column'],
    }],
    interview: [
      'Score your coverage honestly: what does a "partial" cell have to name before it is honest?',
      'How do threat weight and feasibility combine in your gap ranking — give me a case where the loudest gap is not first.',
      'Why does behavior-first detection survive tooling churn better than signatures?',
    ],
    refs: [
      R('MITRE ATT&CK v20 release notes (current)', 'the vocabulary this coverage review runs on'),
      R('MITRE ATT&CK Navigator — layer format and scoring conventions', 'the artifact the coverage map produces'),
    ],
    summary: SUM([
      'Coverage maps are scored from what rules actually fire on — optimism is a false inventory.',
      'Rank gaps by threat weight and feasibility, costed in engineer-days; convert the top to fixes with FP forecasts.',
      'Behavior-first detections survive adversary tool churn; signatures do not.',
      'The coverage snapshot is the artifact management can read — build it for the reader, not the folder.',
    ], 'Next: the networking elective\'s 2026 wire — HTTP/3, QUIC and the C2 channels that ride them.'),
  },
}

/** NET-401 wave: HTTP/3-QUIC + 2026 C2. */
export const NET401_WAVE_ENRICH: TrackEnrichment = {
  'netu-01': {
    intro: `HTTP/3 moved the web onto QUIC over UDP, and the SOC\'s wire visibility changed shape overnight: the fields you trained on (SNI on the TCP handshake, the five-tuple grammar of sessions) either moved into encrypted QUIC frames or vanished entirely. This lesson exists because a protocol migration is a visibility incident in slow motion — the on-shift problem is knowing exactly which evidence survived (flow records, destination IPs, timing, volume) and which is now inside the encryption, so an investigation states its gaps honestly.`,
    prereqs: ['net-06', 'net-08'],
    baseline: [
      B(`QUIC/HTTP3 traffic share`, `A steady, growing baseline share on the standard UDP/443 pattern`, `A sudden estate-wide QUIC surge with no browser-deployment change to explain it`, `Protocol share is a baseline you should be charting already; migrations announce themselves there first`),
      B(`What flow records still prove for QUIC`, `Destination, timing, volume, and the UDP/443 pattern`, `The interior: URLs, SNI-equivalents, streams — all encrypted in QUIC frames`, `Flows survive every encryption era: pair, hour, volume — the lesson\'s judgment trio keeps working`),
      B(`Middlebox and tooling posture`, `IDS/proxy stacks QUIC-aware per vendor guidance, documented gaps`, `Silent QUIC handling: dropped, unlogged, or "passed" without inspection — nobody wrote down which`, `An undocumented handling mode is a blind spot wearing a "healthy" status`),
    ],
    evidence: [{
      label: 'The same beacon seen by TCP-era and QUIC-era telemetry', source: 'Flow export + proxy logs (synthetic training data)',
      kind: 'netflow',
      content: `# SYNTHETIC TRAINING DATA — one C2 channel, two protocols:
# TCP/TLS era (what you trained on):
proxy: 14:02:11  host=WS-0142  dest=203.0.113.99:443  SNI=cdn-metrics[.]top  url=/m  bytes_out=2,140
# QUIC/HTTP3 era (what the wire shows now):
flow:  14:02:11  host=WS-0142  dest=203.0.113.99 udp/443  bytes=2,140  duration=0.8s
                                    (SNI: encrypted in Initial packet; URL: inside QUIC frames)
# what survived: pair + interval + volume.  what did not: SNI and URL without TLS keylog.`,
      fields: [
        { name: "dest + bytes + duration in the flow", meaning: "the trio that survives every encryption era — this is still a findable beacon" },
        { name: "SNI encrypted in Initial", meaning: "the QUIC change: name information moved inside encryption; filtering on it requires the middlebox stack to decrypt" },
        { name: "bytes=2,140 identical", meaning: `the volume shape is unchanged by the protocol — the lesson\'s judgment trio keeps working` },
      ],
      proves: 'Destination, timing and volume of every conversation — the metadata backbone of wire investigation',
      doesNotProve: 'Content, URL or SNI for QUIC sessions without explicit decryption — state that gap in the report',
      correlateWith: ['endpoint DNS for name resolution', 'EDR process attribution for the QUIC speaker'],
    }],
    interview: [
      'QUIC encrypts the SNI. What exactly survives in flow records, and what do you tell the report reader about the gap?',
      'How do you distinguish a browser-deployment-driven QUIC surge from an attacker hiding in the protocol?',
      'Why is your IDS/proxy stack\'s QUIC handling mode (dropped/unlogged/passed) a SOC finding either way?',
    ],
    refs: [
      R('RFC 9000 — QUIC transport (2021); RFC 9114 — HTTP/3', 'the protocol definitions the evidence changes come from'),
      R('RFC 9146/9204 — QUIC DATAGRAM and network-device guidance', 'the middlebox posture material'),
    ],
    summary: SUM([
      'QUIC moved SNI and URL inside encryption; destination, timing and volume survive untouched.',
      'Chart protocol share — migrations announce themselves as baseline shifts before they become blind spots.',
      'A middlebox\'s undocumented QUIC mode is a finding: dropped, unlogged and passed-uninspected each mean different work.',
      'State the QUIC content gap in every report that rides on flow records alone.',
    ], 'Next: the C2 channels built on this and trusted services — encrypted DNS, fronting and social-platform beacons.'),
  },

  'netu-02': {
    intro: `The 2026 C2 stack hides in the open: encrypted DNS tunnels that ride DoH endpoints, fronting through CDNs and trusted SaaS so the SNI is a household name, and beacons shaped like social-platform notification traffic. This lesson exists because every control you name out loud — "block unknown domains", "alert on odd SNIs" — is exactly the control this stack was engineered around. The on-shift problem: detect on behavior the adversary cannot avoid (pair, hour, volume, personality mismatch) rather than on names they rent cheaply.`,
    prereqs: ['net-11', 'netu-01'],
    baseline: [
      B(`DoH/DoT usage shape`, `Client browsers to the enterprise-selected resolver, steady share`, `A single host to a non-standard DoH endpoint, sessions sized like queries but timing like beacons`, `The tunnel\'s tell is not the protocol; it is the volume-by-timing mismatch on a name-resolution service`),
      B(`Trusted-front SNI patterns`, `CDN/SaaS destinations consistent with each host\'s browsing profile`, `POST-heavy low-volume regular sessions to household-name domains from ONE host with no matching browsing context`, `Fronting rides the name; the behavior (POST cadence, no browse-context) is the detection surface`),
      B(`Social-platform beacon shape`, `Notification-paced traffic, irregular but user-correlated, both directions`, `Machine-regular intervals, asymmetric bytes, outside any notification pattern, fresh accounts`, `The impersonation is protocol-level; the regularity math (CoV, interval) is the tell that survives it`),
    ],
    evidence: [{
      label: 'Three 2026 C2 channels, one behavioral read', source: 'Proxy + DNS + flow telemetry (synthetic training data)',
      kind: 'proxy',
      content: `# SYNTHETIC TRAINING DATA — three channels from one campaign:
A) DoH tunnel:  host=WS-0142  dest=doh.fresh-resolver[.]top
   sessions: 60/hour steady, ~380 bytes each, 0 user-visible browsing at that host
   -> name-resolution service, beacon timing, wrong volume: TUNNEL
B) Trusted front: host=WS-0142  dest=cdn.household-name[.]com (SNI passes allow-list)
   POST /sync every 120s ± 8s, 1.1 KB up / 300 B down, no GET context, no session cookies
   -> household name, POST-cadence, no browse-context: FRONTS C2
C) Social beacon: dest=social-platform CDN, interval 45s CoV 0.19, asymmetric 2.1KB/180B
   pattern matches no known notification cadence for that platform, account age: 3 days
   -> protocol impersonation, machine regularity: BEACON`,
      fields: [
        { name: "60/hour × 380 bytes on a resolver", meaning: "volume-by-timing mismatch: resolution traffic that behaves like a channel" },
        { name: "POST every 120s ± 8s on an allow-listed name", meaning: "fronting signature: the name is rented, the cadence is the channel" },
        { name: "CoV 0.19 on 45s intervals", meaning: "interval regularity math — machine-paced regardless of which app it imitates" },
        { name: "account age 3 days", meaning: "infrastructure freshness again: the cheapest surviving signal across all three channels" },
      ],
      proves: 'Three distinguishable C2 transport shapes — each caught by behavior the channel cannot avoid',
      doesNotProve: 'Payload or intent — content is encrypted; the report says transport-identified, content-unknown',
      correlateWith: ['EDR process attribution on WS-0142', 'the interval-regularity math across a longer window'],
    }],
    interview: [
      'Name the three 2026 C2 transports and the single behavioral read that catches each.',
      'Why does an allow-listed SNI not acquit a destination — what still convicts fronting traffic?',
      'Which signals survive infrastructure rental (fresh domains, household names), and why exactly those?',
    ],
    refs: [
      R('MITRE ATT&CK v20 — T1090.003 internal proxy, T1071.001 Web Protocols, T1132.001 data-encoding', 'the technique identifiers for these transports'),
    ],
    summary: SUM([
      '2026 C2 rides trusted names: DoH endpoints, CDN fronts, social-platform shapes.',
      'Pair-hour-volume and interval-regularity math are the behaviors transports cannot avoid.',
      'Freshness (domain/account age) remains the cheapest signal across all rented infrastructure.',
      'Report honestly: transport identified by behavior; content stays unknown without decryption.',
    ], 'Next: the cloud track\'s version of the same story — device-code phishing and token abuse at cloud scale.'),
  },
}

/** CLOUD-401 wave: device-code phishing + AI agents/SaaS. */
export const CLOUD401_WAVE_ENRICH: TrackEnrichment = {
  'gcpu-01': {
    intro: `CLOUD-401 taught Microsoft and AWS planes in depth and left GCP as a mention — yet the audit question is identical: which log proves the action, and was it even being collected? This lesson exists because GCP splits that answer in two: Admin Activity logs are always on, Data Access logs are opt-in per service, and confusing the two manufactures false assurance.`,
    prereqs: ['cloud-01', 'cloud-06'],
    baseline: [
      B(`Admin Activity plane`, `Always-on management events: IAM changes, resource creation, policy edits`, `Assumed to also prove object reads — it does not`, `Management events prove configuration, never data access`),
      B(`Data Access enrolment`, `Enabled deliberately on sensitive services, cost accepted in peacetime`, `Never enabled; zero rows read as zero activity`, `Absence in an unenrolled plane proves nothing`),
      B(`Log scope`, `Project, folder and organisation sinks understood; org sink catches new projects`, `Project-only sinks that new projects silently escape`, `Scope decides which estates your evidence covers`),
    ],
    evidence: [{
      label: 'GCP audit log slice', source: 'Cloud Audit Logs export (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA
{ "logName": "projects/fin-prod/logs/cloudaudit.googleapis.com%2Factivity",
  "protoPayload": { "methodName": "storage.buckets.update",
    "authenticationInfo": { "principalEmail": "svc-deploy@fin-prod.iam.gserviceaccount.com" },
    "resourceName": "projects/_/buckets/fin-exports" } }
# Data Access log for the same bucket: NOT ENROLLED — object reads unprovable`,
      fields: [
        { name: "methodName", meaning: `the management verb: configuration changed, by the named principal` },
        { name: "principalEmail", meaning: `service-account actor — join to key age and impersonation chain` },
        { name: "NOT ENROLLED note", meaning: `the blind spot stated as a finding, not hidden by a clean search` },
      ],
      proves: 'That the bucket policy changed, by that service account, at that time',
      doesNotProve: 'Whether anyone read the objects afterwards — that plane was never collected',
      correlateWith: ['IAM policy diff', 'Data Access enrolment census'],
    }],
    interview: [
      'A bucket was made public for six hours and Data Access logging was off. What can you prove, and what must the report state?',
      'Why is Admin Activity always-on but Data Access opt-in, and who should own that decision?',
      'Where do folder- and organisation-level sinks change your evidence coverage?',
    ],
    refs: [
      R('Google Cloud Audit Logs documentation', 'the four log types and their retention'),
      R('GCP IAM best practices', 'service-account hygiene the logs audit'),
    ],
    summary: SUM([
      'Admin Activity proves configuration; Data Access proves reads — never confuse them.',
      'Enrolment is a peacetime decision; absence in an unenrolled plane proves nothing.',
      'Scope sinks at folder/organisation level or new projects escape evidence.',
    ], 'Next: GCP identity abuse — service accounts, bindings and workload identity.'),
  },
  'gcpu-02': {
    intro: `GCP identity abuse rarely looks like a password attack: it looks like a service account doing exactly what its bindings allow, from somewhere it should never be. This lesson exists to read bindings, keys and impersonation chains as the attack surface, and to replace standing keys with workload identity before an incident forces the issue.`,
    prereqs: ['gcpu-01', 'cloud-14'],
    baseline: [
      B(`Service-account keys`, `Rare, short-lived, inventoried; federation preferred`, `Years-old user-managed keys copied into CI variables and laptops`, `A key is a password that never expires until you make it`),
      B(`IAM bindings`, `Least-privilege roles, conditions, group-based grants`, `Primitive Owner/Editor on projects, direct user bindings, no conditions`, `Bindings are the paths-to-admin census — read them as surface`),
      B(`Impersonation chains`, `Short, logged, purpose-bound token creator grants`, `Chains that let a low-privilege identity mint admin tokens unnoticed`, `Impersonation joins identities; audit the joins, not just the nodes`),
    ],
    evidence: [{
      label: 'Binding and key census extract', source: 'GCP IAM policy export (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA
binding: roles/storage.admin  member: serviceAccount:etl@fin-prod.iam.gserviceaccount.com
key: etl key created 2024-03-11, last used 2026-12-30 from ASN never seen before
binding: roles/iam.serviceAccountTokenCreator  member: user:contractor@example.com
  -> can impersonate etl@ -> storage.admin on fin-exports`,
      fields: [
        { name: "key age + new ASN", meaning: `a dormant credential resurrecting from new geography is the finding` },
        { name: "TokenCreator binding", meaning: `the impersonation join that turns a contractor login into storage admin` },
        { name: "primitive scope", meaning: `storage.admin on the project, not one bucket — blast radius by binding` },
      ],
      proves: 'That a standing path from contractor identity to storage admin existed and a dormant key woke up',
      doesNotProve: 'Who used the key — attribution needs the Data Access and network planes joined',
      correlateWith: ['Admin Activity log', 'key usage census'],
    }],
    interview: [
      'Why does deleting a leaked service-account key not close the incident by itself?',
      'What makes an impersonation chain more dangerous than a single over-privileged account?',
      'When does workload identity federation remove the key problem entirely?',
    ],
    refs: [
      R('GCP service account best practices', 'keyless authentication patterns'),
      R('Workload Identity Federation documentation', 'external identity exchange without stored keys'),
    ],
    summary: SUM([
      'Bindings, keys and impersonation chains are the GCP attack surface.',
      'Dormant keys resurrecting from new ASNs are findings, not noise.',
      'Federation beats rotation: remove the standing credential where possible.',
    ], 'Next: GCP operations depth — the standing audit that keeps this surface honest.'),
  },
  'cloud-19707': {
    intro: `Knowing the GCP planes is not the same as operating them: estates drift, bindings accumulate, and the monthly review is where a forged token or a dormant key surfaces before data loss does. This lesson exists to turn the audit planes, service-account economics and org-policy perimeter into a standing review with outputs an owner can act on.`,
    prereqs: ['gcpu-01', 'gcpu-02'],
    baseline: [
      B(`Paths-to-admin census`, `Counted, versioned, diffed monthly; growth explained per path`, `Unknown until an incident enumerates it for you`, `The diff is the detection: unexplained growth is the alert`),
      B(`Org-policy perimeter`, `Constraints deny dangerous shapes (public buckets, SA key creation)`, `Policies assumed from a slide, exemptions granted quietly`, `A constraint that can be exempted silently is a suggestion`),
      B(`Multi-cloud join`, `One grammar across Azure, AWS and GCP: verb, principal, census`, `Three consoles, three vocabularies, no joined timeline`, `Attackers cross clouds in one story; evidence must too`),
    ],
    evidence: [{
      label: 'Monthly GCP surface review extract', source: 'Cloud asset inventory export (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA — monthly diff
paths-to-admin: 13 -> 17  (4 explained: time-boxed migration grants, ticketed)
SA keys older than 180d: 6   Data Access enrolment gaps: 2 sensitive services
org-policy exemptions granted this month: 1 (no ticket reference) <- investigate`,
      fields: [
        { name: "paths-to-admin diff", meaning: `growth decomposed into explained and unexplained — the review product` },
        { name: "key age census", meaning: `standing credentials made visible before they are abused` },
        { name: "exemption without ticket", meaning: `the guardrail hole with an actor and a timestamp` },
      ],
      proves: 'That the admin surface grew and one exemption lacks an owner or ticket',
      doesNotProve: 'That the growth is malicious — decomposition comes before verdict',
      correlateWith: ['IAM binding census', 'change tickets'],
    }],
    interview: [
      'What makes a monthly surface review a detection rather than a report?',
      'Which org-policy constraint would you propose first for a typical estate, and what shape does it eliminate?',
      'How do you join one actor story across Azure, AWS and GCP evidence?',
    ],
    refs: [
      R('GCP organisation policy documentation', 'constraint catalogue and exemption mechanics'),
      R('Cloud Asset Inventory', 'the census source for surface reviews'),
    ],
    summary: SUM([
      'Diff the surface monthly; unexplained growth is the alert.',
      'Org policies make dangerous shapes impossible — audit the exemptions.',
      'One investigative grammar, three cloud dialects.',
    ], 'Next: Kubernetes and container security, where identity meets workload.'),
  },
  'cloudu-01': {
    intro: `The cloud entry technique this lesson investigates needs no phishing page and no password capture: a device-code flow shows the user a code and a link, and approving it (often after a helpdesk-style vishing nudge) hands the adversary an authenticated session in the tenant. It exists because the attack moved from credentials to authorization flows, and the investigation must read OAuth grant logs, device-code sign-in patterns and conditional-access gaps rather than password hashes. The on-shift problem: recognize the device-code fingerprint and unwind what the granted token can reach.`,
    prereqs: ['cloud-02', 'cloud-03'],
    baseline: [
      B(`Device-code sign-in patterns`, `Rare, user-initiated from constrained devices, expected geographies`, `Device-code flows completed from ASNs the user has never used, initiated minutes after a phone contact`, `The flow is legitimate; the context is the attack — read initiation, ASN and grant together`),
      B(`OAuth grant hygiene`, `Known first-party apps; admin-consented line-of-business tools`, `Fresh consent grants to unknown multi-tenant apps with Mail.Read/Sites.ReadWrite, granted outside change windows`, `The grant IS the persistence: it outlives sessions and survives password resets`),
      B(`Token replay geometry`, `Conditional-access compliant sessions from expected device classes`, `Tokens satisfying MFA claims from datacenter ASNs on unregistered devices`, `The token carries the user\'s satisfied claims to wherever it was copied`),
    ],
    evidence: [{
      label: 'The device-code capture and its grant trail', source: 'Entra ID sign-in + consent audit logs (synthetic training data)',
      kind: 'entra',
      content: `# SYNTHETIC TRAINING DATA — the grant that followed a vishing call:
09:58Z  phone: "IT support" -> user: "read me the code on your screen"        (vishing nudge)
10:01:44Z  sign-in: deviceCode flow  user=r.stevens  device=unregistered
           ASN=AS205100 (exit pool)   status=success  MFA: satisfied by claim
10:01:52Z  consent: "Docu-Sign PDF Tools" (multi-tenant app, age 4 days)
           scopes: Mail.ReadWrite  Sites.ReadWrite.All  offline_access
10:04Z    app sign-ins begin: service-principal sessions from 3 ASNs, quiet fetch pattern
# the unwind: revoke grants + sessions -> rotate -> sweep rules/search-history for lateral scope`,
      fields: [
        { name: "deviceCode flow + unregistered device", meaning: "the legitimate flow completing in an illegitimate context — the fingerprint" },
        { name: "MFA satisfied by claim", meaning: `the token inherits the user\'s prior MFA — no new challenge is ever seen` },
        { name: "offline_access scope", meaning: "refresh tokens: the grant renews itself until revoked — password resets do not touch it" },
        { name: "app age 4 days", meaning: "freshness again: the infrastructure signal that survives every consent-prompt warning" },
      ],
      proves: 'A device-code capture converted into durable app-based persistence',
      doesNotProve: 'The vishing call itself — phone contact is asserted from timing, known only from the user interview',
      correlateWith: ['the consent audit log', 'service-principal sign-in history', 'the user\'s phone/contact claims'],
    }],
    interview: [
      'Why does resetting the user\'s password NOT remediate a device-code grant, and what does?',
      'What makes a device-code sign-in fingerprint distinguishable from a legitimate one on a constrained device?',
      'Walk the unwind order: grants, sessions, credentials — and what each stops.',
    ],
    refs: [
      R('Microsoft identity platform documentation — device-code flow and OAuth 2.0 grant semantics', 'the flow behavior the fingerprint comes from'),
      R('Microsoft Digital Defense Report 2025-2026 — device-code and token-attack telemetry', 'the pattern counts'),
    ],
    summary: SUM([
      'Device-code capture needs no password: one code, one approval, one authenticated session.',
      'The grant with offline_access outlives sessions and password resets — revoke the grant itself.',
      'Read the fingerprint as context: unregistered device, exit-pool ASN, minutes after contact.',
      'Unwind order: revoke grants and sessions, rotate credentials, sweep for scope the token reached.',
    ], 'Next: the agent layer — AI apps and SaaS supply chains, where consent abuse becomes tenant-scale.'),
  },

  'cloudu-02': {
    intro: `AI agents joined the tenant the way apps did — with consent screens nobody read and OAuth scopes nobody costed — and the 2026 supply-chain question lands on the identity plane: what can a "helpful" agent reach, and who approved it? This lesson exists because agent abuse (rogue OAuth apps, over-scoped connectors, agent-to-agent consent chains) is now the cloud-path equivalent of unmanaged software, and the investigation is an identity-permission audit run at incident speed. The on-shift problem: find the abusive grant chain, bound the blast radius, and document the tenant exposure honestly.`,
    prereqs: ['cloud-04', 'cloudu-01'],
    baseline: [
      B(`Agent/connector inventory`, `Curated list, every agent\'s scopes and data reach documented`, `Shadow agents discovered mid-incident: nobody can say who approved them or what they read`, `The inventory gap IS the finding — an unmanaged agent is an unmanaged data path`),
      B(`Consent-chain depth`, `Direct user consents to known publishers`, `Multi-hop chains: agent -> connector -> secondary tenant, each hop re-scoping access`, `Every hop multiplies reach; the chain diagram belongs in the case file`),
      B(`Agent activity shape`, `Human-paced prompts, working-hours sessions, scoped reads`, `Continuous scheduled fetches, full-dataset reads, off-hours bursts from service principals`, `The activity shape betrays purpose regardless of what the consent screen said`),
    ],
    evidence: [{
      label: 'The rogue-agent consent chain and its fetch pattern', source: 'Consent audit + service-principal activity logs (synthetic training data)',
      kind: 'entra',
      content: `# SYNTHETIC TRAINING DATA — one shadow agent, three hops:
H1  user consent: "SmartDoc Agent" (publisher domain 6 days old)
    scopes: Files.Read.All  Mail.Read  Sites.ReadWrite.All  offline_access
H2  agent -> connector "archive-sync" (different publisher, consented BY the agent service account)
    connector scopes: Sites.ReadWrite.All + full-document export permission
H3  connector -> cross-tenant SaaS "archive-storage" (external tenant, age 3 days)
activity: 02:00-04:00 nightly, 4.1 GB external egress, sessions from 2 ASNs
# the read that found it: consent-audit join of agent-consent events vs publisher age + egress by principal`,
      fields: [
        { name: "H1 publisher age 6 days", meaning: "freshness on the consent path — same cheap signal, identity plane" },
        { name: "H2 agent consents for ITSELF", meaning: "the escalation hop: a service account granting further scopes multiplies reach silently" },
        { name: `nightly 4.1 GB egress`, meaning: `activity shape: scheduled full-dataset reads are not "helpfulness" — they are collection` },
        { name: "the consent-audit join", meaning: "the detection: consent events × publisher age × principal egress finds shadow chains" },
      ],
      proves: 'A shadow-agent consent chain with escalating scopes and scheduled bulk exfiltration',
      doesNotProve: 'The publisher\'s intent — a fresh publisher may be legitimate; the case documents exposure and behavior, not motive',
      correlateWith: ['the consent audit log', 'service-principal activity', 'tenant egress records'],
    }],
    interview: [
      'How does an agent consenting on behalf of itself escalate access, and which log shows the hop?',
      'What makes nightly full-dataset reads by a service principal a finding regardless of consent-screen intent?',
      'Walk the shadow-agent audit: what does the consent × freshness × egress join find that inventory misses?',
    ],
    refs: [
      R('Microsoft Entra consent framework — admin vs user consent, permission classifications', 'the semantics the chain abuses'),
      R('Microsoft Digital Defense Report 2025-2026 — AI-agent and OAuth-abuse telemetry', 'the pattern counts for the agent wave'),
    ],
    summary: SUM([
      'Agents inherit the OAuth abuse model: unread scopes, offline_access, self-escalating consents.',
      'Consent chains multiply reach hop by hop; diagram them in the case file.',
      'The detection join: consent events × publisher age × principal egress — freshness again.',
      'Activity shape (nightly full reads) convicts regardless of what the consent screen promised.',
    ], 'Next: the detection track\'s bridge — turning investigation instincts into engineering discipline.'),
  },
}

/** DET-401 wave: bridge + ATT&CK v20 authoring + AI-attack detection. */
export const DET401_WAVE_ENRICH: TrackEnrichment = {
  'det-19702': {
    intro: `Detections are only as good as the data pipeline under them: schemas drift, fields empty out, ingestion bills grow, and rules keep firing on yesterday shape of the data. This lesson exists because detection engineers who cannot engineer data — schema contracts, cost models, parquet-scale storage — ship rules that silently stop meaning anything.`,
    prereqs: ['det-13', 'det-14'],
    baseline: [
      B(`Schema contract`, `Versioned fields, change review, field-population monitored`, `Collector update renames a field; joins empty out silently`, `A renamed field is a detection outage with no error message`),
      B(`Cost model`, `Cost per source weighed against detections fired from it`, `Verbose sources ingested forever because nobody owns the bill`, `Unpriced telemetry gets cut in a panic, usually the wrong source`),
      B(`Retention tiers`, `Hot tier for alerting, parquet lake for retrospective hunting`, `Everything hot until finance deletes history wholesale`, `Tiering decided in peacetime beats deletion decided in a budget meeting`),
    ],
    evidence: [{
      label: 'Field-population and cost extract', source: 'SIEM ingestion report (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA — weekly data-quality gate
source=edr_process  field=process.command_line  populated=98.2%  cost=$1,840/mo  rules_fired=41
source=proxy        field=url.category          populated=61.0%  cost=$2,310/mo  rules_fired=3  <- fix or cut
schema change: auth.result -> auth.outcome (collector v9) — 6 rules join on old name`,
      fields: [
        { name: "populated %", meaning: `the gate: below threshold, rules joining on the field are fiction` },
        { name: "cost vs rules fired", meaning: `the economics sentence for keeping, fixing or cutting a source` },
        { name: "schema change line", meaning: `the silent outage, caught by contract review instead of an incident` },
      ],
      proves: 'That one source is expensive and thin, and a schema change threatens six rules',
      doesNotProve: 'That the detections themselves are good — data quality is necessary, not sufficient',
      correlateWith: ['rule registry', 'collector change log'],
    }],
    interview: [
      'A field your rules join on drops from 98% to 60% populated. What do you do before the next alert?',
      'How do you argue to keep an expensive source, in numbers a budget owner accepts?',
      'What belongs in a schema contract between collector owners and detection engineers?',
    ],
    refs: [
      R('Apache Parquet format documentation', 'columnar storage for hunting-scale retention'),
      R('ECS / CIM schema references', 'normalisation targets the contract pins'),
    ],
    summary: SUM([
      'Schema contracts prevent silent detection outages.',
      'Price every source against the detections it feeds.',
      'Tier retention deliberately; hunt the lake, alert on the hot tier.',
    ], 'Next: efficacy — proving the detections on this pipeline actually work.'),
  },
  'det-bridge-01': {
    intro: `This bridge exists because the jump from SOC-201 investigator to DET-401 detection engineer used to be a cliff: two vocabularies, no shared artifact, no on-ramp. It carries exactly four things across the gap — the behavioral spec (what to detect, stated as adversary behavior), the query-shaping budget (what your data can answer at what cost), the tuning loop (false-positive budget as an engineering number), and the content lifecycle (rules are living artifacts under review). The on-shift problem it solves: an L2 with a strong hypothesis and no idea how it becomes a rule.`,
    prereqs: ['l2-05', 'l2-11'],
    baseline: [
      B(`Behavioral spec discipline`, `Every rule backed by a spec: technique, behavior, data source, expected FP rate`, `Rules promoted from "it fired once on an incident" with no spec or FP budget`, `A rule without a spec is superstition that fires — the bridge\'s first artifact is the spec`),
      B(`Query cost awareness`, `Search windows and indices chosen to the question; cost estimated before the rule ships`, `Full-fleet broad scans every 5 minutes because "thorough"`, `The budget is real: an expensive true rule starves three cheap ones`),
      B(`Tuning loop health`, `FP rate tracked against the declared budget; tuning is scheduled work`, `FP complaints handled by exceptions ("add another exclusion") with no loop back into the rule`, `Exceptions accrete silently into a rule that detects nothing but its exceptions`),
    ],
    evidence: [{
      label: 'One hypothesis crossed the bridge into one rule', source: 'Detection engineering workspace (synthetic training data)',
      kind: 'rule',
      content: `# SYNTHETIC TRAINING DATA — the bridge artifacts, one case:
SPEC (behavior):
  technique: T1550.004 session replay (from the SOC-201 case vocabulary)
  behavior: sign-in with known device ID from ASN class the device has never used
  data: Entra sign-in logs    FP budget: < 2/wk fleet-wide
QUERY (shaped):
  timeframe 14d; joins: sign-in x device-history x ASN-class table
  est. cost: 0.4 core-min/run  schedule: 15-min
LIFECYCLE:
  v1 shipped -> FP wk1: 11 (VPN concentrator ASN misclassified)
  v1.1: ASN-class table fix  -> FP wk2: 1  -> promoted, review quarterly`,
      fields: [
        { name: "behavior stated as technique + observable", meaning: "the spec: what adversary behavior, on what data, at what FP budget" },
        { name: "est. cost 0.4 core-min/run", meaning: "the budget half: cost is part of the design, not an afterthought" },
        { name: "v1 -> v1.1 with FP counts", meaning: "the loop: FP measured against budget, fix versioned, rule promoted" },
      ],
      proves: 'The investigator-to-engineer transfer: hypothesis -> spec -> shaped query -> tuned lifecycle',
      doesNotProve: 'That the rule fires correctly on the next real case — that is purple-team validation, the next lesson\'s territory',
      correlateWith: ['the original SOC-201 case timeline', 'the platform rule inventory'],
    }],
    interview: [
      'What are the four artifacts that carry an L2 hypothesis across into a DET-401 rule?',
      'Why is a false-positive budget an engineering number and not a preference?',
      'When a rule\'s exceptions accumulate, what has actually happened to the detection?',
    ],
    refs: [
      R('Detection engineering practices — spec-first rule authoring (DET-401 core reading)', 'the discipline this bridge lands on'),
      R('MITRE ATT&CK — technique-to-data-source mappings', 'the vocabulary join between case and query'),
    ],
    summary: SUM([
      'The bridge artifacts: behavioral spec, shaped query with cost, FP budget, versioned lifecycle.',
      'A rule without a spec is superstition that fires; a rule without a budget is a queue killer.',
      'Exceptions accreting is the slow death of a detection — schedule the loop back into the rule.',
      'Crossing disciplines means carrying vocabulary, not talent — the four artifacts ARE the carry.',
    ], 'Next: authoring for ATT&CK v20 — structured content that makes coverage reviewable.'),
  },

  'detu-01': {
    intro: `ATT&CK v20 gave detection authors a new vocabulary and a higher bar: content must state its technique, its data source and its confidence, and be reviewable as structured content rather than as tribal lore in a query file. This lesson exists because authoring for v20 is the difference between a rule collection and a coverage asset — and because the AI-era techniques landed in v20 with no mature detection corpus, so early, honest authoring is high-value. The on-shift problem: write a rule that a reviewer can score against its technique, and a corpus that a coverage review can read.`,
    prereqs: ['det-bridge-01', 'l3u-02'],
    baseline: [
      B(`Content structure`, `Rules carry technique, data source, confidence, FP notes, author and version`, `Query files with no metadata — the corpus is unreadable by any review process`, `Structured content is what makes coverage REVIEWABLE — the metadata is the product`),
      B(`Technique fidelity`, `Rule logic maps to the stated technique\'s behavior definition`, `Technique tag for marketing, logic detecting something adjacent`, `A mis-tagged rule inflates coverage scores — the honest map dies of these`),
      B(`Confidence and FP statements`, `Confidence from measurement (validated fires, FP counts)`, `Confidence from author reputation or optimism`, `The measured number is the only one the next maintainer can build on`),
    ],
    evidence: [{
      label: 'One rule, structured for v20 review', source: 'Detection content repository (synthetic training data)',
      kind: 'rule',
      content: `# SYNTHETIC TRAINING DATA — one content unit, v20-structured:
id: DET-2026-118
technique: T1550.004 (Valid Accounts: Session Cookies)
data_source: entra_signin, device_registry
behavior: replayed session signature (device-ID known, ASN class new)
confidence: 0.87 (validated on 14 purple-team replays, 2 FPs in 30d)
fp_notes: VPN concentrator ASN reclassification; see exceptions ledger
author/version: dtanaka v3 (2026-11-30)   review: quarterly
query: [the shaped query body]
coverage-links: T1550.004, T1078.004, session-replay campaign`,
      fields: [
        { name: "technique + data_source", meaning: "the v20 join: what behavior, from what telemetry — reviewable by construction" },
        { name: "confidence 0.87 (14 replays, 2 FPs)", meaning: "measured, not felt — the number a maintainer can extend" },
        { name: "exceptions ledger link", meaning: "the FP history lives WITH the rule — accretion becomes visible" },
      ],
      proves: 'A reviewable, honestly-scored content unit that a coverage review can consume directly',
      doesNotProve: 'Fleet-wide correctness — confidence is measured on the validation corpus; production drift needs the loop',
      correlateWith: ['the purple-team validation corpus', 'the coverage map layer'],
    }],
    interview: [
      'What does a rule need before a reviewer can score it against its technique?',
      'Why does a mis-tagged rule do more damage than a missing one?',
      'Where do confidence numbers come from when they are honest, and what happens when they are not?',
    ],
    refs: [
      R('MITRE ATT&CK v20 detection guidance and data-source schema', 'the structured-content contract'),
      R('Detection content lifecycle practices — authoring for review (DET-401 corpus)', 'the authoring discipline'),
    ],
    summary: SUM([
      'v20 authoring = structured content: technique, data source, measured confidence, FP ledger, version.',
      'Mis-tagged rules corrupt coverage maps — worse than gaps, because they hide the gap.',
      'Confidence is measured (validated fires / FP counts), never reputational.',
      'The corpus a coverage review can read is the asset; the query collection is not.',
    ], 'Next: detecting the AI-assisted attack wave — quishing, deepfakes and LLM- written malware.'),
  },

  'detu-02': {
    intro: `The AI-assisted attack wave is not one technique — it is a quality shift across the whole chain: lures written at native-speaker level, voice clones that pass callback verification, and malware whose variants churn faster than signature lifecycles. This lesson exists because the detection answer to AI-assisted attacks is behavioral: the content quality is un-detectable, but the infrastructure freshness, the session geometry, the cadence math and the variant-stable behaviors all remain. The on-shift problem: detect the wave\'s signatures-of-consequence (fresh infrastructure, replayed sessions, machine-paced cadence) rather than its content.`,
    prereqs: ['detu-01', 'l1u-01'],
    baseline: [
      B(`Detection anchor for AI-era lures`, `Domain-age, sender infrastructure and payload-shape rules`, `Grammar/keyword rules still carrying weight they no longer earn`, `The content is un-detectable; the infrastructure freshness IS the detection`),
      B(`Voice-clone path coverage`, `Helpdesk MFA-reset alerts and callback-anomaly detection`, `Nothing on the vishing path — the clone defeats the human, and no rule catches the reset that follows`, `The technique lands at the helpdesk; the DETECTABLE event is the unexplained MFA-method change`),
      B(`Variant-stable behavior coverage`, `Behavioral rules on the family-defining actions (cred-store reads, session use)`, `Signature pack churning to keep pace with AI-written variants`, `Variants churn; the behaviors that define the family do not — anchor there`),
    ],
    evidence: [{
      label: 'The AI-wave detection set, scored against its techniques', source: 'Detection content repository (synthetic training data)',
      kind: 'rule',
      content: `# SYNTHETIC TRAINING DATA — three rules for one AI-assisted campaign:
R1 lure-layer: domain-age(<14d) x bulk-sender x image-payload
   technique: T1566.004/T1566.003   confidence 0.91 (18 replays, 1 FP/30d)
R2 voice-path: MFA-method-change within 4h of helpdesk contact + no ticket
   technique: T1566.004 + T1111 (multi-factor fatigue path)
   confidence 0.78 (helpdesk false-positives bounded by ticket join)
R3 variant-stable: browser-cred-store read by unsigned binary (family behavior)
   technique: T1555.003   confidence 0.95 — variant-proof by construction
# content quality (grammar, voice realism): NOT DETECTABLE — and not attempted.`,
      fields: [
        { name: "R1 domain-age anchor", meaning: "infrastructure freshness: the lure-layer signal that AI content cannot fake away" },
        { name: "R2 the reset event", meaning: "the detectable consequence of the voice clone — the human failed, the log did not" },
        { name: "R3 cred-store behavior", meaning: "family-stable: the one anchor that outlives AI-written variant churn" },
      ],
      proves: 'A behavioral detection set that survives the AI quality shift',
      doesNotProve: 'Anything about content quality or actor intent — the wave\'s content layer is explicitly out of detection scope',
      correlateWith: ['the campaign timeline from SOC-101/201 cases', 'the coverage map rows for T1566 family'],
    }],
    interview: [
      'Why is infrastructure freshness the surviving detection anchor for AI-written lures?',
      'The voice clone defeats the human — which log event is the detectable shadow of that failure?',
      'Why do family-stable behaviors outlive AI-written variant churn where signatures do not?',
    ],
    refs: [
      R('MITRE ATT&CK v20 — T1682/T1683/T1684 AI-era techniques and detection notes', 'the wave\'s technique identifiers'),
      R('Microsoft Digital Defense Report 2025-2026 — AI-assisted attack telemetry', 'the pattern counts'),
    ],
    summary: SUM([
      'AI shifted content quality; it cannot shift domain age, session geometry or cadence math.',
      'The voice-clone path is detectable at its consequence: unexplained MFA-method changes.',
      'Anchor variant-churning malware on family-stable behaviors, not signatures.',
      'Detection scope statement: content quality is out of scope — say so in the rule notes.',
    ], 'Next: the intelligence track\'s 2026 cycle — disruption operations and AI in analysis.'),
  },
}

/** CTI-401 wave: disruption/post-takedown + AI in the cycle. */
export const CTI401_WAVE_ENRICH: TrackEnrichment = {
  'cti-19701': {
    intro: `Intelligence that never touches a control is commentary. Deception closes the loop: planted credentials, canary documents and honeytokens turn adversary curiosity into high-fidelity alerts, and grading those tripwires like sensors tells you whether your intelligence about actor behaviour was right. This lesson exists to operationalise intel, not just publish it.`,
    prereqs: ['cti-07', 'cti-08'],
    baseline: [
      B(`Honeytoken silence`, `Planted, registered, monitored; legitimate use near zero`, `Tokens planted and forgotten, or triggered weekly by backups until muted`, `A tripwire nobody watches is decoration`),
      B(`Operationalization loop`, `Intel -> control or tripwire -> observation -> revised intel`, `Reports published, nothing changed, nobody measured`, `The loop closing is the product; the report is an intermediate`),
      B(`Deception grading`, `Time-to-page and false-trigger rate measured like any sensor`, `Assumed effective because it exists`, `Ungraded deception is a hypothesis, not a control`),
    ],
    evidence: [{
      label: 'Honeytoken tripwire event', source: 'Deception platform alert (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA
2026-12-28T02:14Z canary credential used: AKIA-CANARY-EXAMPLE from 203.0.113.44
  planted: repo wiki page, owner=cti-team, expected silence=total
  first use since planting (74 days) — page SOC, preserve source, hunt sibling tokens`,
      fields: [
        { name: "expected silence", meaning: `legitimate use near zero is what makes the alert high-fidelity` },
        { name: "owner + planting record", meaning: `the register that stops responders chasing their own tripwires` },
        { name: "sibling tokens", meaning: `one trip means check the whole deception layer for the same actor` },
      ],
      proves: 'That someone used a credential that exists only to be stolen',
      doesNotProve: 'Who, or how far they got — the tripwire starts the investigation, it does not finish it',
      correlateWith: ['cloud audit log for the source', 'deception register'],
    }],
    interview: [
      'Why is a honeytoken alert higher fidelity than most signature alerts?',
      'What operational failures turn deception into noise?',
      'How does a tripwire observation revise the intelligence that planted it?',
    ],
    refs: [
      R('MITRE Engage', 'deception planning framework'),
      R('Canarytokens documentation', 'practical token types and alerting'),
    ],
    summary: SUM([
      'Deception turns intel into observation: plant, register, monitor, grade.',
      'Expected silence is the fidelity mechanism.',
      'Close the loop: observations revise the intelligence that planted the trap.',
    ], 'Next: sharing communities and proving CTI value to the people who fund it.'),
  },
  'ctiu-01': {
    intro: `Disruption operations — Lumma\'s May 2025 takedown, its weeks-later resurgence, the takedown-pipeline of sinkhole-and-seize — changed what CTI has to deliver: post-takedown ecosystem intelligence, not just actor profiles. This lesson exists because your consumers now ask "what actually changed when the banner came down" and the honest answer requires tracking infrastructure migration, brand recycling and affiliate dispersion across providers. The on-shift problem: read a takedown\'s aftermath as a map of who rebuilt, where, and how fast.`,
    prereqs: ['cti-04', 'cti-11'],
    baseline: [
      B(`Post-takedown tracking posture`, `Standing infrastructure watch on disrupted families (hosting, DNS, panels)`, `Takedown treated as closure — no watch, then surprise at resurgence reporting`, `Every "contained" verdict carries a watch obligation; Lumma rebuilt inside weeks`),
      B(`Brand-recycling awareness`, `Family names retired with their operators`, `The same affiliate tooling reappearing under a new brand on new hosting — names are rented too`, `Track capability and affiliates, not just brand: the ecosystem reconstitutes faster than the name does`),
      B(`Consumer guidance after disruption`, `Calibrated "what changed for YOU" notes per consumer`, `Generic "X is taken down, relax" notes to stakeholders`, `The honest read: infrastructure moved, some capability degraded, your watchpoints are THESE`),
    ],
    evidence: [{
      label: 'One disruption, read as an aftermath map', source: 'Multi-source infrastructure tracking (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA — the aftermath map pattern:
D0    takedown announced (sinkhole + C2 seizure, coordinated)
D+3   40% of panel infrastructure dark; 30% on new hosting (AS range shifted)
D+9   first rebuilt panel observed on Selectel-class hosting (the migration pivot)
D+21  affiliate dispersion: 3 successor brands sharing loader lineage
D+28  campaign volume back to 70% of pre-takedown (per vendor telemetry)
# the CTI product that follows: "what changed for YOU" per consumer:
  SOC watchpoints: new panel ASNs, loader hashes re-scanned
  leadership: degradation was weeks, not quarters — plan and budget accordingly`,
      fields: [
        { name: `D+3 infrastructure split`, meaning: `the honest first read: dark vs migrated — never "defeated"` },
        { name: "D+9 hosting pivot", meaning: "the migration signature: families hop providers, watch the class not the name" },
        { name: "D+21 successor brands sharing lineage", meaning: "affiliate dispersion — the ecosystem reconstitutes under new labels" },
        { name: "D+28 70% volume", meaning: "the number leadership needs: disruption buys weeks-to-months, not permanence" },
      ],
      proves: 'A calibrated aftermath picture: what degraded, what migrated, what reconstituted, and on what clock',
      doesNotProve: 'Permanent degradation of adversary capability — resurgence numbers contradict that reading by design',
      correlateWith: ['vendor resurgence telemetry', 'the hosting-migration watch', 'campaign volume series'],
    }],
    interview: [
      'What does a disruption actually degrade, and what does it merely displace? Give the Lumma-class pattern.',
      'Why must every "contained" verdict carry a standing watch, and what does that watch look like?',
      'Your leadership asks "so is the threat gone?" after a takedown headline. Give the honest one-paragraph answer.',
    ],
    refs: [
      R('Microsoft DCU / DOJ / Europol — the May 21 2025 Lumma disruption announcement', 'the operation the lesson models'),
      R('Trend Micro — Lumma resurgence reporting, July 2025', 'the migration-pivot case the watch discipline comes from'),
    ],
    summary: SUM([
      'Disruption degrades infrastructure temporarily and displaces it geographically — weeks-to-months, not permanence.',
      'Track hosting migration and affiliate lineage; brand names are rented as cheaply as domains.',
      'The CTI product after a takedown is consumer-specific watchpoints, not a relieved headline.',
      'Standing watches on disrupted families are the tax every "contained" verdict pays.',
    ], 'Next: AI in the intelligence cycle itself — what the machines do to collection and analysis.'),
  },

  'ctiu-02': {
    intro: `The intelligence cycle got its own AI wave: LLM-assisted collection triage, draft analysis, summary generation — and deepfake-aware tradecraft on the adversary side of the same tools. This lesson exists because CTI\'s product discipline survives only if the analyst owns the verification pass and the estimative language stays calibrated when a machine drafts it. The on-shift problem: use the acceleration (queries, summaries, polish) without letting hallucinated event IDs or fabricated sourcing reach a product, and without prompt-injected sources steering the analysis.`,
    prereqs: ['cti-03', 'cti-13'],
    baseline: [
      B(`LLM-assisted collection triage`, `Machine drafts, human verifies sources, provenance preserved per item`, `Accepted machine triage with unverifiable citations — hallucinated URLs in a product`, `The verification pass is the product\'s immune system; it is not optional overhead`),
      B(`Estimative language with machine drafts`, `Confidence words calibrated to evidence, checked line by line`, `Machine-drafted confidence that reads authoritative regardless of the evidence`, `Calibration is the CTI craft; an LLM draft starts at "needs recalibration", not "ready"`),
      B(`Adversary-side awareness`, `Sources treated as data — sanitized, sandboxed, never executed`, `Prompt injection from adversary-controlled text steering the analysis unnoticed`, `Adversary content is an input, never an instruction — the tradecraft rule, now on the model layer`),
    ],
    evidence: [{
      label: 'A machine-drafted paragraph before and after the verification pass', source: 'CTI analysis workspace (synthetic training data)',
      kind: 'other',
      content: `# SYNTHETIC TRAINING DATA — the same paragraph, two states:
MACHINE DRAFT:
"The APT group Lazarus Noble (active since 2019) used KillDisk2026 against
European utilities in March, per CISA advisory AA25-XXX. Confidence: high."
HUMAN VERIFICATION PASS:
  "Lazarus Noble" — no such cluster in any tracked set; name is a fabrication.
  "KillDisk2026" — not in any sample corpus; tool name hallucinated.
  "AA25-XXX" — the cited advisory does not exist; the real source is a
    vendor blog reporting *capability claims*, not incidents.
REWRITTEN PRODUCT LINE:
"An actor using disk-wiper tradecraft was *claimed* in vendor reporting
(verification pending — no confirmed utility-sector incidents). Confidence: low."
# the calibration difference is the product.`,
      fields: [
        { name: "fabricated cluster name", meaning: "the classic LLM failure: fluent, specific, nonexistent — caught only by checking against tracked sets" },
        { name: "hallucinated tool name", meaning: "specificity is not evidence; every named thing must exist somewhere checkable" },
        { name: "nonexistent advisory citation", meaning: "the worst failure class: an authoritative-looking source that must be opened to disprove" },
        { name: "rewritten line with pending-verification framing", meaning: "the calibrated product: claim sourced, confidence low, verification named" },
      ],
      proves: 'The verification pass catching hallucinated entities and a fabricated citation before publication',
      doesNotProve: 'That all machine drafts fail — the pass is the difference between acceleration with safety and acceleration without it',
      correlateWith: ['the tracked-actor sets', 'the original vendor source', 'the estimative-language table'],
    }],
    interview: [
      'Why is "specific and fluent" the dangerous shape of an LLM hallucination in intelligence work?',
      'What does the verification pass check, item by item, before any machine-drafted line reaches a product?',
      'How does prompt injection through adversary-controlled source text threaten the cycle — and what is the tradecraft answer?',
    ],
    refs: [
      R('ICD 203 — Analytic Tradecraft Standards (estimative language and sourcing)', 'the calibration standard the drafts must meet'),
      R('NIST AI Risk Management Framework — verification and provenance practices', 'the machine-layer controls'),
    ],
    summary: SUM([
      'LLMs accelerate collection triage, drafting and polish — and hallucinate fluent specifics with full confidence.',
      'The verification pass is the immune system: every name, tool and citation checked against something real.',
      'Machine-drafted estimative language starts at needs-recalibration, not ready.',
      'Adversary content is data, never instructions — the injection risk is tradecraft, not paranoia.',
    ], 'Next: sharing and proving CTI value — the community layer that makes the cycle worth running.'),
  },
}
