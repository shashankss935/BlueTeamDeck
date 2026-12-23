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
            'The QR code was generated with an encryption key the gateway cannot decrypt',
            'The destination URL lives inside the QR image, so there is no link text or href for the URL scanner to read',
            'The gateway only scans URLs for bulk senders delivering more than 5,000 messages per day',
            'The PDF was digitally signed by the attacker, which exempts attachments from URL scanning',
          ],
          answer: 1,
          explain: 'Quishing works by embedding the destination as a rendered image: there is no URL in message text for the scanner to extract, rewrite or detonate. That is exactly why Microsoft counted 145M+ QR-code phishing attempts in its 2025-2026 reporting — the lure is engineered around the control, not against it.',
          hint: 'Revisit the quishing section: the URL never exists as text, which is the entire point of the technique.',
        },
        {
          q: 'A user admits scanning a campaign QR code with a personal phone, and the decoded page was a credential-harvest lookalike. What is the most defensible note for the ticket?',
          options: [
            'The personal phone proves the campaign failed, because it left the corporate network before any payload executed',
            'The incident belongs to HR now, because the policy violation happened on a personal device',
            'No corporate telemetry covers the personal device, so the credential-page interaction is a documented visibility gap — record it as reported, not observed',
            'The phone session will appear in Entra sign-in logs within 72 hours, so the ticket can simply wait for the replay',
          ],
          answer: 2,
          explain: 'QR scans open on the personal camera, so the credential page is visited on a device the corporate proxy, EDR and device-posture checks never see. The honest ticket records the interaction as reported, states the telemetry gap, and recommends user-side actions — it never records a false clean.',
          hint: 'The lesson says a stated coverage gap is what makes the close defensible — find the exact wording.',
        },
        {
          q: 'Which pairing correctly matches the ATT&CK v19 additions to what they cover?',
          options: [
            'T1682 Web Session Cookie, T1683 Spearphishing Voice, and T1684 Poisoned Pipeline Execution',
            'T1682 and T1683 were v18 additions, and v19 added no AI techniques at all',
            'T1550.004 and T1566.004 are the v19 AI techniques, replacing the v18 set',
            'T1682 Query Public AI Services, T1683 Generate Content, and T1684 for AI-assisted social engineering, impersonation and email spoofing',
          ],
          answer: 3,
          explain: 'ATT&CK v19 (April 28, 2026) added the AI social-engineering vocabulary: T1682 (attackers querying public AI services for reconnaissance), T1683 (generating content) and T1684 (AI-assisted social engineering, impersonation and email spoofing). T1550.004 and T1566.004 are separate, pre-existing technique pages; T1677 is a v18 addition.',
          hint: 'The lesson labels lure reconnaissance and generated content with three technique numbers from one ATT&CK release.',
        },
        {
          q: 'A caller who sounds exactly like your CFO urgently asks finance to move funds and keep it quiet. The voice is a deepfake clone. Which control actually holds?',
          options: [
            'Callback verification through contact details the company already owns, before any money moves',
            'Asking the caller a security question whose answer is available on LinkedIn',
            'Listening carefully for robotic artifacts in the audio quality',
            'Checking that the caller ID matches the CFO\'s known phone number',
          ],
          answer: 0,
          explain: 'The only control that survives voice cloning is out-of-band verification through a known channel — never the contact details supplied inside the call. Deepfake quality defeated audio inspection, cloned or spoofed caller IDs defeat number checks, and T1682 reconnaissance scrapes exactly the personal details security questions rely on.',
          hint: 'The help-desk section names the one identity proof a phone call cannot fake.',
        },
        {
          q: 'AI-written lures use your company\'s real terminology with flawless grammar. Which tell still sorts them at triage?',
          options: [
            'Urgency without verifiable specifics, riding on a freshly registered lookalike domain',
            'Perfect grammar and correct jargon, which AI tools still cannot produce reliably',
            'A Reply-To header, which AI-generated campaigns never bother to set',
            'The absence of fiscal-calendar terminology, since AI cannot scrape annual reports',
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
            'Because the attacker brute-forced the MFA challenge in real time during the sign-in',
            'Because MFA-satisfied alerts only ever fire for the legitimate user\'s own registered devices',
            'Because residential ASNs bypass the identity provider and authenticate directly against the mailbox',
            'Because a replayed session token is presented as an already-authenticated session — no password typed, no MFA challenged, every check passed with stolen material',
          ],
          answer: 3,
          explain: 'This is MITRE T1550.004, Web Session Cookie: the stealer copied the browser\'s session token while the session was live, and replaying it satisfies every authentication check because the token itself says "already authenticated." The tell is geometry — new ASN, new user-agent, no device registration — not authentication results.',
          hint: 'Revisit "What the stealer takes": the token tells the provider this person is already signed in.',
        },
        {
          q: 'You have confirmed a session-token replay on an executive account. Which containment order is correct?',
          options: [
            'Reset the password first, then revoke sessions and refresh tokens',
            'Revoke all sessions and refresh tokens first, then reset the password',
            'Reset the password only — live tokens expire within minutes anyway',
            'Isolate the endpoint and wait for the tokens to age out before touching the identity layer',
          ],
          answer: 1,
          explain: 'The stolen cookie keeps authenticating until it is revoked — a password reset invalidates the password, not the session. Revoking sessions and refresh tokens first evicts the attacker; resetting second closes the door behind them. The lesson\'s sentence: the cookie outlives the credential unless revocation comes first.',
          hint: 'The playbook section names the order explicitly in step four.',
        },
        {
          q: 'A user reports pasting a PowerShell command from a fake "verify you are human" CAPTCHA page into the Run dialog. What is the correct Tier-1 assessment?',
          options: [
            'Delivery-stage evidence: the endpoint is compromised and every browser identity on it should be treated as stolen',
            'A user-education failure only, since nothing was downloaded and no executable file was created',
            'A false positive, because pasted text cannot execute malware on a patched endpoint',
            'Evidence of exploitation, because the CAPTCHA page must have contained a browser exploit',
          ],
          answer: 0,
          explain: 'This is ClickFix: the user executes the payload themselves, so there is no attachment and often no file at all — fileless delivery. The endpoint is compromised and, more importantly for the next 48-72 hours, every browser credential, cookie and session token on it is stolen. The identity retro-hunt starts immediately.',
          hint: 'The lesson calls this fileless delivery the gateway never sees — and says what the user did is delivery-stage evidence.',
        },
        {
          q: 'Microsoft\'s StealC/Amadey reporting defines a window between credential theft and follow-on intrusion. How does it shape your retro-hunt?',
          options: [
            'Search from the alert timestamp backward, because credential exposure always follows the first alert',
            'Hunt only the endpoint, because the identity layer is outside the window the reporting describes',
            'Search from the exposure timestamp forward for sign-ins, OAuth grants, inbox rules and MFA registrations — intrusions frequently land within 48-72 hours of theft',
            'Wait 48-72 hours after the alert before hunting, so the attacker has finished their moves',
          ],
          answer: 2,
          explain: 'The reported 48-72 hour window runs from theft to intrusion, which means it opens at the exposure timestamp — a ClickFix paste, a phishing submission, a stealer detection — not at the alert. The retro-hunt covers sign-ins, OAuth consents, inbox rules and MFA registrations from exposure forward.',
          hint: 'The exposure timestamp is the anchor; the alert is just where the window finally became visible.',
        },
        {
          q: 'Why is a password reset insufficient on its own after a harvested session token?',
          options: [
            'Because the token is stored in the identity provider\'s cloud and cannot be revoked by anyone',
            'Because the reset invalidates the password, not the live session — the stolen cookie keeps authenticating until sessions and refresh tokens are revoked',
            'Because the reset forces the attacker to switch to MFA-fatigue attacks, which are harmless',
            'Because tokens are cryptographically bound to the device that created them and die on any other machine',
          ],
          answer: 1,
          explain: 'The session token answers "is this person already authenticated?" — it is never re-checked against the password. Replayed from the attacker\'s machine it keeps working across password resets until sessions and refresh tokens are revoked. Device binding is exactly what replay defeats, which is why T1550.004 bypasses MFA entirely.',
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
          'T1566.004 — QR-code phishing; T1550.004 — AI content generation',
          'T1683 — session-token replay; T1550.004 — vishing and voice cloning',
          'T1550.004 — Poisoned Pipeline Execution; T1566.004 — help-desk MFA resets',
        ],
        answer: 0,
        explain: 'The verified technique pages are T1566.004 for voice phishing (a pre-existing page v19 refreshed — it stays under Phishing / Initial Access; the call is the kill-chain Delivery stage, not an ATT&CK tactic) and T1550.004 for Web Session Cookie replay — the mechanism behind "valid login, MFA satisfied" alerts. T1683 covers AI content generation; T1677 is Poisoned Pipeline Execution from v18.',
        hint: 'One technique is about the voice on the phone; the other is about the cookie in the browser.',
      },
      {
        q: 'A QR campaign\'s decoded domain was registered six days ago, and its SPF, DKIM and DMARC all pass. What is the correct verdict logic?',
          options: [
            'The authentication passes prove the campaign is a legitimate payroll platform',
            'A full authentication pass cannot occur on a domain registered only six days ago',
            'The passes prove only that the sender owns the lookalike domain — domain age and identity evidence decide, and six days is hostile',
            'Only DMARC failures matter for QR campaigns, since the QR bypasses SPF and DKIM',
          ],
          answer: 2,
        explain: 'Attackers register their own lookalike domains and configure textbook authentication — Microsoft counted 46M+ business-email impersonation attacks riding on exactly that. The pass proves domain ownership, not legitimacy; the six-day WHOIS age is the identity evidence, and it points one way.',
        hint: 'The l1-20 lesson taught this first: authentication proves the sender owns the domain, not that the domain is yours.',
      },
      {
        q: 'Microsoft\'s 2026 Digital Defense Report found 93% of vishing attackers kept at least one target on the line for 20+ seconds — long enough to run the social-engineering script. What belongs in the SOC response to any call-based report?',
          options: [
            'Ask the victim to forward the call recording to the SOC for voice analysis',
            'Check only the mail gateway for messages from the caller\'s phone number',
            'Close the ticket as informational, since voice calls leave no logs for the SOC to check',
            'Check MFA-method registrations, help-desk reset tickets and new session geometry for the affected user',
          ],
          answer: 3,
        explain: 'The call is the payload: no hash, no URL, no attachment — the damage happens in identity telemetry. MFA-method registrations, help-desk tickets that granted resets and new session geometry are where a voice-phishing compromise shows up, which is why the help desk is treated as a privileged endpoint.',
        hint: 'The lesson says the call is the payload — so ask where a successful call would leave evidence.',
      },
      {
        q: 'Lumma Stealer was disrupted by Microsoft, Europol and the DOJ on May 21, 2025, and Trend Micro reported it operational again by July 22, 2025. What is the durable Tier-1 lesson?',
        options: [
          'Takedowns end a malware family permanently, so its watchlist entries can be retired',
          '"Contained" always carries a watch question: which tripwires catch the infrastructure when it returns?',
          'The disruption proves stolen logs were encrypted and therefore unreadable by buyers',
          'Disruptions only ever move delivery from email attachments to SMS messages',
        ],
        answer: 1,
        explain: 'Lumma returned within weeks — hosting moved off Cloudflare to Selectel, delivery shifted to fileless ClickFix pages and AI-generated GitHub repositories, and the MaaS operation continued. Every "contained" verdict now includes a recurrence tripwire: post-takedown watchpoints for panel patterns, hosting pivots and delivery shapes.',
        hint: 'The l1-13 reality check named this: recovery criteria include the answer to which tripwires catch it coming back.',
      },
      {
        q: 'A ClickFix paste was reported Monday. Wednesday, a "valid login, MFA satisfied" alert fires for the same user from a new residential ASN with no device registration. What happened, and what comes first?',
        options: [
          'Session-token replay inside the 48-72 hour window — revoke sessions and refresh tokens before resetting the password',
          'Password spraying against the account — reset the password first and close the ticket',
          'A benign VPN overlap on travel — classify benign true positive and tune the rule',
          'MFA-fatigue push bombing — block the caller\'s phone number and close the ticket',
        ],
        answer: 0,
        explain: 'The Monday paste was delivery-stage evidence; the Wednesday alert is the replay that the 48-72 hour StealC/Amadey window predicts. Containment order matters: sessions and refresh tokens revoked first — the cookie outlives the credential — then password reset, then OAuth grants, inbox rules and MFA registrations reviewed from exposure forward.',
        hint: 'Connect both lessons: the pasted command is delivery, the valid login is the payload, and revocation beats rotation.',
      },
    ],
}
