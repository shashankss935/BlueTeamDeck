// ============================================================
// U3 (v211.2) — SERVER-ONLY quiz data for the SOC-101 Foundations v56 upgrade.
//
// These knowledge-check and module-assessment banks carry the answer
// indices and explanations. Before U3 they lived inside the upgrade
// payload file — which the CLIENT imports (academy-curriculum -> the
// academy-upgrade barrel) — so every answer key shipped in the
// client JS bundle. They are now served exclusively through
// /api/soc/academy/quiz (GET strips answers; POST grades server-side).
//
// NEVER import this file from a client component or from any module
// the client reaches: tests/upgrade-quiz-bundle-leak-u3.test.ts scans
// both the sources and the built client chunks for these strings.
// ============================================================
import type { QuizBankEntry } from '../../academy-quiz-types'

export const SOC101_NEW_QUIZ: QuizBankEntry[] = [
    {
      id: 'l1u-01',
      questions: [
        {
          q: 'A phishing email contains a PDF attachment with a QR code and no links, and the secure email gateway passes it clean. Why did the gateway miss it?',
          options: [
            'The QR matrix was wrapped in a symmetric key that blocks inline mail-gateway URL parsing',
            'The destination URL sits inside a raster image, leaving no link text or href for URL scanners',
            'The gateway skips URL rewriting whenever a sender stays under its daily bulk-mail threshold',
            'The PDF carries a valid self-signed certificate that exempts attachments from link inspection',
          ],
          answer: 1,
          explain: 'Quishing embeds the destination as a rendered image, so there is no URL in message text for the scanner to extract, rewrite or detonate. Microsoft counted 145M+ QR-code phishing attempts in its 2025-2026 reporting — the lure is engineered around the control rather than against it.',
          hint: 'Revisit the quishing section: the URL never exists as text, which is the entire point of the technique.',
        },
        {
          q: 'A user admits scanning a campaign QR code with a personal phone, and the decoded page was a credential-harvest lookalike. What is the most defensible note for the ticket?',
          options: [
            'The scan occurred off the corporate LAN, confirming the phishing payload failed to reach internal assets',
            'The event falls entirely outside SOC scope and transfers to HR as an acceptable-use policy matter',
            'Personal-device activity lacks corporate telemetry, so log the page visit as reported, not observed',
            'Entra ID will replay the phone browser history within 72 hours, so defer closure until ingestion completes',
          ],
          answer: 2,
          explain: 'QR scans open on the personal camera, so the credential page is visited on a device the corporate proxy, EDR and device-posture checks never see. The honest ticket records the interaction as reported, states the telemetry gap, and recommends user-side actions — it never records a false clean.',
          hint: 'The lesson says a stated coverage gap is what makes the close defensible — find the exact wording.',
        },
        {
          q: 'Which pairing correctly matches the ATT&CK v19 additions to what they cover?',
          options: [
            'T1682 Web Session Cookie, T1683 Spearphishing Voice, and T1684 Poisoned Pipeline Execution',
            'T1682 Query Public AI Services, T1683 Generate Content, and T1684 Social Engineering (impersonation/spoofing)',
            'T1550.004 and T1566.004 introduced as new AI-assisted techniques that retired the v18 release',
            'T1682 Poisoned Pipeline Execution, T1683 AI Result Poisoning, and T1684 Direct Prompt Injection',
          ],
          answer: 1,
          explain: 'ATT&CK v19 (April 28, 2026) added the AI social-engineering vocabulary: T1682 (querying public AI services for reconnaissance), T1683 (generating content: .001 Written, .002 Audio-Visual) and T1684 (AI-assisted social engineering, .001 Impersonation and .002 Email Spoofing). T1550.004 and T1566.004 are pre-existing technique pages; T1677 was added in v18, and T1698/T1699/T1608.007 arrived in v20.',
          hint: 'The lesson labels lure reconnaissance and generated content with three technique numbers from one ATT&CK release.',
        },
        {
          q: 'A caller who sounds exactly like your CFO urgently asks finance to move funds and keep it quiet. The voice is a deepfake clone. Which control actually holds?',
          options: [
            'Callback verification using pre-existing directory contact details before releasing any funds',
            'Challenge-response security questions drawn from the executive biography posted on LinkedIn',
            'Careful listening by finance staff for vocoder artifacts or unnatural pauses in call audio',
            'Visual confirmation that inbound caller ID matches the CFO mobile number stored in contacts',
          ],
          answer: 0,
          explain: 'The only control that survives voice cloning is out-of-band verification through a known channel — never the contact details supplied inside the call. Deepfake quality defeated audio inspection, spoofed caller IDs defeat number checks, and T1682 reconnaissance scrapes the personal details security questions rely on.',
          hint: 'The help-desk section names the one identity proof a phone call cannot fake.',
        },
        {
          q: 'AI-written lures use your company\'s real terminology with flawless grammar. Which tell still sorts them at triage?',
          options: [
            'Urgency lacking verifiable vendor specifics, sent from a freshly registered lookalike domain',
            'Consistent syntax and accurate internal jargon, which generative models fail to reproduce reliably',
            'Presence of a mismatched Reply-To header, which automated phishing kits routinely leave blank',
            'Missing fiscal-calendar vocabulary, since scraping annual reports remains beyond LLM tooling',
          ],
          answer: 0,
          explain: 'Grammar-policing is dead — fluency is evidence in neither direction. What survives: urgency that has no vendor record, request-and-channel mismatch, and domain age — WHOIS creation date does the most work, which is why the lesson calls the fresh lookalike domain the evidence that never lies.',
          hint: 'Look for the section title that says "the tells that remain" — then check which ones involve behavior versus writing quality.',
        },
      ],
    },
    {
      id: 'l1u-02',
      questions: [
        {
          q: 'An alert shows a successful interactive sign-in with MFA satisfied from an unfamiliar residential ASN, no device registration. Why does session-token theft fit this picture?',
          options: [
            'The threat actor guessed the rolling TOTP code in real time before the prompt window expired',
            'Conditional Access only logs MFA-satisfied claims for enrolled, compliant corporate laptops',
            'Residential IP ranges bypass Entra ID entirely and authenticate directly to the Exchange mailbox',
            'A replayed session cookie presents pre-authenticated state, bypassing password and MFA prompts',
          ],
          answer: 3,
          explain: 'This is MITRE T1550.004, Web Session Cookie: the stealer copied the browser session token while it was live, and replaying it satisfies authentication checks because the token already asserts "authenticated." The tell is geometry — new ASN, new user-agent, no device registration — not the auth result.',
          hint: 'Revisit "What the stealer takes": the token tells the provider this person is already signed in.',
        },
        {
          q: 'You have confirmed a session-token replay on an executive account. Which containment order is correct?',
          options: [
            'Reset the account password first, allow replication, then revoke sessions and refresh tokens',
            'Revoke all sessions and refresh tokens first, then immediately rotate the account password',
            'Reset the account password alone, because stolen bearer tokens expire automatically in minutes',
            'Isolate the workstation first and let active cloud tokens time out before editing Entra ID',
          ],
          answer: 1,
          explain: 'The stolen cookie keeps authenticating until it is revoked — a password reset invalidates the password, not the session. Revoking sessions and refresh tokens first evicts the attacker; resetting second closes the door behind them. The cookie outlives the credential unless revocation comes first.',
          hint: 'The playbook section names the order explicitly in step four.',
        },
        {
          q: 'A user reports pasting a PowerShell command from a fake "verify you are human" CAPTCHA page into the Run dialog. What is the correct Tier-1 assessment?',
          options: [
            'Delivery-stage compromise: isolate the host and treat stored browser identities as exposed',
            'User-awareness coaching issue only, since no file attachment crossed the mail gateway filter',
            'Likely false positive, because clipboard text cannot launch executables on patched Windows hosts',
            'Browser zero-day exploitation, since the fake CAPTCHA page must have escaped the renderer sandbox',
          ],
          answer: 0,
          explain: 'This is ClickFix: the user executes the payload themselves, so there is no attachment and often no file on disk — fileless delivery. The endpoint is compromised and, critically for the next 48-72 hours, every browser credential, cookie and session token on it is exposed. The identity retro-hunt starts immediately.',
          hint: 'The lesson calls this fileless delivery the gateway never sees — and says what the user did is delivery-stage evidence.',
        },
        {
          q: 'Microsoft\'s StealC/Amadey reporting defines a window between credential theft and follow-on intrusion. How does it shape your retro-hunt?',
          options: [
            'Sweep backwards from alert creation, because exposure always occurs after initial SOC alerting',
            'Restrict scoping to EDR telemetry, because identity events fall outside the reported theft window',
            'Pivot forward from exposure time for logins, OAuth grants, rules and MFA changes (48-72h window)',
            'Pause investigation for 48-72 hours after alerting so adversary staging finishes before scoping',
          ],
          answer: 2,
          explain: 'The reported 48-72 hour window runs from theft to intrusion, so it opens at the exposure timestamp — a ClickFix paste, a phishing submission, a stealer detection — not at the alert. The retro-hunt covers sign-ins, OAuth consents, inbox rules and MFA registrations from exposure forward.',
          hint: 'The exposure timestamp is the anchor; the alert is just where the window finally became visible.',
        },
        {
          q: 'Why is a password reset insufficient on its own after a harvested session token?',
          options: [
            'Cloud session tokens reside outside tenant control and cannot be invalidated by administrators',
            'Password rotation invalidates credentials only; active cookies remain valid until revoked',
            'Password rotation compels adversaries to pivot into MFA-fatigue pushes that carry lower risk',
            'Session tokens bind cryptographically to original hardware and fail automatically on replay',
          ],
          answer: 1,
          explain: 'The session token answers "is this person already authenticated?" — it is never re-checked against the password. Replayed from the attacker machine it keeps working across password resets until sessions and refresh tokens are revoked. Device binding is precisely what un-bound cookie replay defeats.',
          hint: 'Connect the mechanic section to the playbook: what does the cookie say, and when does it stop saying it?',
        },
      ],
    },
]


  // --------------------------------------------------------
  // Module assessment — spans both new lessons
  // --------------------------------------------------------

export const SOC101_NEW_REWIND: QuizBankEntry = {
    id: 'soc101-m15',
    questions: [
      {
        q: 'Which pairing of MITRE technique to observed behavior is correct for the 2026 lure-and-theft chain?',
        options: [
          'T1566.004 — Spearphishing Voice; T1550.004 — Web Session Cookie replay',
          'T1566.004 — QR-code phishing; T1550.004 — AI-generated lure drafting',
          'T1683 — Web Session Cookie replay; T1550.004 — voice-clone vishing',
          'T1550.004 — Poisoned Pipeline Execution; T1566.004 — help-desk MFA',
        ],
        answer: 0,
        explain: 'The verified technique pages are T1566.004 for voice phishing (a pre-existing page v19 refreshed — under Phishing / Initial Access; the call is the kill-chain Delivery stage, not an ATT&CK tactic) and T1550.004 for Web Session Cookie replay — the mechanism behind "valid login, MFA satisfied" alerts. T1683 covers AI content generation; T1677 is Poisoned Pipeline Execution from v18.',
        hint: 'One technique is about the voice on the phone; the other is about the cookie in the browser.',
      },
      {
        q: 'A QR campaign\'s decoded domain was registered six days ago, and its SPF, DKIM and DMARC all pass. What is the correct verdict logic?',
        options: [
          'Passing all three checks validates the sender as a legitimate third-party payroll vendor',
          'Full SPF, DKIM and DMARC alignment cannot technically validate on a six-day-old domain',
          'Passing checks proves sender control only; six-day domain age remains hostile evidence',
          'Only DMARC alignment applies to QR phishing, because embedded images bypass SPF and DKIM',
        ],
        answer: 2,
        explain: 'Attackers register their own lookalike domains and configure textbook authentication — Microsoft counted 46M+ business-email impersonation attacks riding on exactly that. The pass proves domain ownership, not legitimacy; the six-day WHOIS age is the identity evidence, and it points one way.',
        hint: 'The l1-20 lesson taught this first: authentication proves the sender owns the domain, not that the domain is yours.',
      },
      {
        q: 'Microsoft\'s 2026 Digital Defense Report found 93% of vishing attackers kept at least one target on the line for 20+ seconds — long enough to run the social-engineering script. What belongs in the SOC response to any call-based report?',
        options: [
          'Request the victim call recording so the SOC can run acoustic deepfake classification',
          'Search only email-gateway message logs for spoofed headers matching the caller ID',
          'Close the ticket as informational because PSTN voice calls leave zero SOC telemetry',
          'Audit MFA registrations, help-desk reset tickets, and session geometry for that user',
        ],
        answer: 3,
        explain: 'The call is the payload: no hash, no URL, no attachment — the damage happens in identity telemetry. MFA-method registrations, help-desk tickets that granted resets and new session geometry are where a voice-phishing compromise shows up, which is why the help desk is treated as a privileged endpoint.',
        hint: 'The lesson says the call is the payload — so ask where a successful call would leave evidence.',
      },
      {
        q: 'Lumma Stealer was disrupted by Microsoft, Europol and the DOJ on May 21, 2025, and Trend Micro reported it operational again by July 22, 2025. What is the durable Tier-1 lesson?',
        options: [
          'Joint seizures permanently dismantle MaaS families, so legacy watchlists can be retired',
          'Every contained verdict needs watchpoints that catch returning panels and delivery pivots',
          'Infrastructure seizures render stolen stealer logs encrypted and unreadable by brokers',
          'Takedowns force every displaced affiliate permanently from email links to SMS lures',
        ],
        answer: 1,
        explain: 'Lumma returned within weeks — hosting moved off Cloudflare to Selectel, delivery shifted to fileless ClickFix pages and AI-generated GitHub repositories, and the MaaS operation continued. Every "contained" verdict includes a recurrence tripwire: post-takedown watchpoints for panel patterns, hosting pivots and delivery shapes.',
        hint: 'The l1-13 reality check named this: recovery criteria include the answer to which tripwires catch it coming back.',
      },
      {
        q: 'A ClickFix paste was reported Monday. Wednesday, a "valid login, MFA satisfied" alert fires for the same user from a new residential ASN with no device registration. What happened, and what comes first?',
        options: [
          'Cookie replay inside the 48-72h window: revoke sessions and tokens before password reset',
          'Credential stuffing or spray hit: rotate the password first and archive the incident',
          'Benign dual-VPN overlap during travel: mark benign true positive and add an exclusion',
          'MFA push-bombing attempt: block the originating caller number and close out the alert',
        ],
        answer: 0,
        explain: 'The Monday paste was delivery-stage evidence; the Wednesday alert is the replay predicted by the 48-72 hour StealC/Amadey window. Containment order matters: sessions and refresh tokens revoked first — the cookie outlives the credential — then password reset, then OAuth grants, inbox rules and MFA registrations reviewed from exposure forward.',
        hint: 'Connect both lessons: the pasted command is delivery, the valid login is the payload, and revocation beats rotation.',
      },
    ],
}
