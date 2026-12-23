// ============================================================
// U3 (v211.2) — SERVER-ONLY quiz data for the SOC-201 Investigation & Response v56 upgrade.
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

export const SOC201_NEW_QUIZ: QuizBankEntry[] = [
    {
      id: 'l2u-01',
      questions: [
        {
          q: 'Entra flags a sign-in for a finance VP. Which field combination classifies it as session-token replay rather than MFA fatigue?',
          options: [
            'A burst of push denials followed by one approval, then a new-country session',
            'Session-cookie authentication with no fresh credential challenge, from a hosting ASN with an unknown device fingerprint',
            'A device-code client app completing from the user\'s own laptop at a normal hour',
            'Impossible travel where both sessions show the same managed device ID',
          ],
          answer: 1,
          explain:
            'Replay never presents a fresh challenge — session-cookie authentication is the giveaway — and the hosting ASN plus unknown fingerprint confirm attacker infrastructure. The push-burst pattern is MFA fatigue (T1621), the user\'s own laptop completing device code would be their legitimate session, and a single consistent device ID argues against any takeover.',
          hint: 'Replay means MFA was never re-evaluated — which authentication requirement value shows that?',
        },
        {
          q: 'A user says: "I got a Teams invite asking me to authenticate to join. I typed the code into a Microsoft page I recognized, and I never entered my password." What is the correct read?',
          options: [
            'No compromise — no password was phished and the page was genuine',
            'MFA fatigue — the user should have denied the prompt',
            'Device-code phishing — the user\'s code approval let the attacker redeem the same code for tokens, and the SOC must check for new device registrations and PRT issuance',
            'AiTM proxy phishing — a reverse proxy captured the session cookie',
          ],
          answer: 2,
          explain:
            'That is the Storm-2372 pattern exactly: the code typed into the real page redeemed tokens on the attacker\'s machine, with Authentication Broker device registration and PRT access as the persistence payoff (Microsoft, Feb 13 2025). The genuine page and absent password are the point, not the defense; AiTM replay would show session-cookie authentication instead.',
          hint: 'The user authenticated the attacker, not themselves — what did the kit do with the approval?',
        },
        {
          q: 'You confirm token theft. Which eviction sequence actually removes the access?',
          options: [
            'Reset the password, then delete inbox rules, then unlock the account',
            'Revoke sessions and refresh tokens, reset credentials, re-enroll MFA, delete the Entra-registered device, purge grants and rules, then verify no post-revocation access',
            'Reimage the workstation, reset the password, and wait 24 hours for tokens to expire',
            'Delete the device first, then reset the password, then revoke sessions',
          ],
          answer: 1,
          explain:
            'Revocation before reset is the order that matters: tokens survive password resets. The registered Authentication Broker device and its PRT are persistence that outlives both reset and revocation, so the device object goes too — and the final verification step catches whatever the sequence missed. Reimaging addresses malware that does not exist in a token-theft case.',
          hint: 'Every step with a failure mode — which two steps die if you do them out of order?',
        },
        {
          q: 'Microsoft\'s April 2026 reporting on the EvilTokens device-code phishing kit highlights which investigation-relevant behaviors?',
          options: [
            'Kit-generated codes defeating the 15-minute expiry, clipboard hijacking, Railway.com polling nodes, and errorCode 50199 as a correlation anchor',
            'Kerberoasting at scale with RC4 tickets and golden-ticket forgery',
            'SMB-based worm propagation between SharePoint servers',
            'Browser extension injection that steals cookies only from managed devices',
          ],
          answer: 0,
          explain:
            'The April 2026 follow-up documents dynamic code generation defeating the 15-minute expiry, clipboard hijacking, polling from Railway.com nodes, and errorCode 50199 correlation — which means investigators hunt completion patterns in Entra logs rather than trusting code lifetime. Kerberoasting, SMB worms and extension-only cookie theft are different technique families entirely.',
          hint: 'The kit beats a time boundary — which log field lets you still find its completions?',
        },
        {
          q: 'During scoping of a token-abuse case, which deliverable defines the breach scope?',
          options: [
            'The single sign-in alert with its risk score and ASN',
            'The list of OAuth grants, sessions and every object read or sent during token validity, each with its revocation action',
            'The password reset timestamp and the MFA re-enrollment record',
            'The phishing email\'s headers and the URL reputation verdict',
          ],
          answer: 1,
          explain:
            'The token is the authority, so scope is everything it touched: grants (with scopes), sessions, mailbox reads, sends, rules, files — each mapped to a revocation action. The sign-in alert is only the hint that opened the case, the reset records are response metadata, and email headers matter for the delivery story, not the scope.',
          hint: 'Scope is what the token did, not what alerted you.',
        },
      ],
    },
    {
      id: 'l2u-02',
      questions: [
        {
          q: 'A payment fraud is reported and you must decide the first investigation fork. What separates pure synthetic deepfake fraud from mailbox-assisted BEC?',
          options: [
            'The amount moved — large transfers are always mailbox-assisted',
            'Whether a compromised mailbox carried the request — UAL evidence decides, and pure synthetic fraud has a clean mailbox with the evidence in meeting metadata, bank records and the verification trail',
            'Whether the finance clerk is a new employee — new employees cause most fraud',
            'The time of day the payment was released — fraud only happens after hours',
          ],
          answer: 1,
          explain:
            'The variant fork is evidentiary: mailbox-assisted fraud shows UAL takeover signals (impossible travel, Bind bursts, rules), while pure synthetic fraud — the Arup pattern — leaves the mailbox clean and the case must be built from conferencing metadata, bank records and the verification trail. Amount, tenure and hour are noise, not classification criteria.',
          hint: 'One variant has UAL signals; the other never touched a mailbox.',
        },
        {
          q: 'In a suspected deepfake video-call fraud, which artifact best indicates the call\'s authority was synthetic?',
          options: [
            'The conference call lasted longer than 30 minutes',
            'Conferencing join metadata showing participant emails and accounts that do not match the directory',
            'The meeting was scheduled outside working hours',
            'The AP clerk\'s mailbox contains the supplier thread',
          ],
          answer: 1,
          explain:
            'Deepfake calls are joined with guest accounts, consumer mail addresses or web joiners with no directory identity — the Arup pattern relied on multiple fake participants reinforcing each other. Duration and scheduling are normal business variation, and the supplier thread existing in a mailbox is expected in any fraud case.',
          hint: 'Names are typed, faces are swappable — what actually authenticates a participant?',
        },
        {
          q: 'Fraud is confirmed at 14:00 and the wire cleared this morning. What is the correct response order?',
          options: [
            'Complete the full audit-log analysis, then contact the bank with precise findings',
            'Notify the impersonated CFO by replying to the fraud thread, then escalate',
            'Freeze pending payments and launch the bank recall immediately, in parallel with evidence preservation, IC3 and insurer filing, and counterparty contact',
            'Reimage the clerk\'s workstation first to preserve evidence, then call the bank',
          ],
          answer: 2,
          explain:
            'The recall window is hours: finance and the bank move at confirmation, in parallel with — not after — analysis, alongside preservation before retention rolls off and the law-enforcement and insurer clocks. Replying to the fraud thread reaches the attacker, and reimaging a machine with no malware destroys trust and time without touching the funds.',
          hint: 'Which clock closes first — the recall window or your analysis queue?',
        },
        {
          q: 'Which verification control would have broken the Arup deepfake fraud chain, and why?',
          options: [
            'External-sender banners — the call came from outside the network',
            'Callback verification to a number already on file — the deepfake can fake the CFO on the call but not the switchboard, and the record becomes timeline evidence',
            'Stronger MFA on the AP clerk\'s mailbox — the fraud needed mailbox access',
            'Anti-malware scanning on the finance workstation — deepfake tools leave droppers',
          ],
          answer: 1,
          explain:
            'Arup fell to a video call with a deepfaked CFO and fake colleagues; the fake cannot survive an out-of-band callback to a number already on file, and the callback record is exactly the verification evidence your investigation documents. External banners do not cover calls, MFA addresses a mailbox that was never compromised, and there is no dropper to scan for.',
          hint: 'Verify the channel, not the face — which channel cannot be synthesized?',
        },
        {
          q: 'Your report on a deepfake payment fraud is due. Which conclusion line follows the discipline?',
          options: [
            '"The AP clerk approved a fraudulent payment without proper diligence, causing the loss"',
            '"The attacker used malware to initiate the payment from the clerk\'s workstation"',
            '"Proven: EUR 310,000 wired after a video call with zero directory-authenticated participants and no out-of-band verification. Unknown: whether other pending payments were targeted"',
            '"Assessment: the supplier is probably compromised, based on the urgency of their invoice"',
          ],
          answer: 2,
          explain:
            'Proven and unknown are separated, evidence backs every claim, and the process failure — not the paying clerk — is named: the fraud was engineered against the verification process, and blaming the person guarantees the next attempt is hidden. The malware claim is unsupported in pure synthetic cases, and "probably compromised" is exactly the unsupported conclusion the discipline forbids.',
          hint: 'Proven versus unknown, and no victims in the blame column.',
        },
      ],
    },
]


  // --------------------------------------------------------
  // Module assessment for soc201-m17
  // --------------------------------------------------------

export const SOC201_NEW_REWIND: QuizBankEntry = {
    id: 'soc201-m17',
    questions: [
      {
        q: 'Two cases open the same morning: a sign-in from a hosting ASN with session-cookie authentication, and a payment fraud after a video call with unknown joiners. Which classification fits each?',
        options: [
          'Both are mailbox-assisted BEC — query UAL first in both',
          'Token replay (l2u-01 territory: session-cookie auth means a stolen token) and pure synthetic fraud (l2u-02 territory: directory-mismatched joins with a clean mailbox)',
          'Both are device-code phishing — look for errorCode 50199 in both',
          'The sign-in is a VPN false positive and the fraud is an insider case',
        ],
        answer: 1,
        explain:
          'Authentication method classifies the identity case — session-cookie authentication with no fresh challenge is token replay, and the investigation pivots to the endpoint and revocation. The join mismatch with a clean mailbox is the pure synthetic fraud fork, where the evidence is meeting metadata, bank records and the verification trail. VPN and insider framings are unsupported by what is given.',
        hint: 'One case is decided by an authentication field, the other by join metadata.',
      },
      {
        q: 'In the device-code phishing case, why must the Entra-registered Authentication Broker device be deleted during eviction?',
        options: [
          'Device objects consume Entra licenses and inflate billing',
          'The registered device and its PRT are persistence that survives session revocation and password resets — leaving it lets the attacker mint new access',
          'The device name always contains the attacker\'s hostname and leaks attribution',
          'Entra automatically blocks all sign-ins until the device is removed',
        ],
        answer: 1,
        explain:
          'The kit converted stolen Authentication Broker tokens into a registered device with PRT access — Microsoft\'s Storm-2372 reporting documents exactly this shift. A PRT on an attacker-controlled device is the 2026 equivalent of a Run key for the cloud: revocation and resets do not touch it, so the device object deletion is part of eradication, not hygiene.',
        hint: 'Which artifact outlives every credential you rotate?',
      },
      {
        q: 'A EUR 400,000 fraudulent wire is confirmed at 15:00. Which action set is sequenced correctly for the recall clock?',
        options: [
          'Assemble the complete audit timeline overnight, brief legal, then bank recall tomorrow with full documentation',
          'Freeze pending payments and launch the bank recall now, preserving the mail thread, meeting metadata and conferencing logs in parallel, then file IC3 and insurer notifications',
          'Call the number printed in the fraudulent email to reach the "CFO" and confirm the recall details',
          'Reimage the AP clerk\'s machine, then treat the case as closed once the workstation is clean',
        ],
        answer: 1,
        explain:
          'Money actions run at confirmation, in parallel with preservation and the official filings — the recall window is hours and every hour of tidy analysis is unrecoverable funds. Calling a number from the fraudster\'s own email reaches the fraudster, and reimaging is irrelevant to a synthetic-fraud case with no malware.',
        hint: 'Parallelism, documented — which clock is measured in hours?',
      },
      {
        q: 'Which ATT&CK mapping set is correct for the 2025-2026 identity wave?',
        options: [
          'MFA fatigue T1621, session-cookie replay T1550.004, cookie theft T1539, device-code phishing delivered via T1566.002',
          'MFA fatigue T1539, replay T1621, device-code phishing under a dedicated T1656 id',
          'All four map to T1566.002 Spearphishing Link as sub-techniques',
          'MFA fatigue T1550.004, replay T1566.002, cookie theft has no ATT&CK id',
        ],
        answer: 0,
        explain:
          'The verified mapping: T1621 MFA Request Generation, T1550.004 Web Session Cookie use for replay, T1539 Steal Web Session Cookie, and device-code phishing riding T1566.002 Spearphishing Link — there is no dedicated device-code technique and no T1656 citation. Mapping the behavior correctly is what keeps every downstream hunt aimed at reality.',
        hint: 'Three identity techniques plus one delivery technique — match each to its behavior.',
      },
      {
        q: 'The m17 module closes with controls. Which pairing actually prevents the two attack classes it teaches?',
        options: [
          'Antivirus exclusions for finance tools and monthly password changes for executives',
          'A Conditional Access block on the device code flow plus number matching or passkeys for identity cases, and callback verification to numbers on file plus dual approval for payment cases',
          'Geo-blocking all foreign sign-ins and requiring VPN for every conference call',
          'DLP on finance workstations and a ban on video conferencing for payments',
        ],
        answer: 1,
        explain:
          'Microsoft names the Conditional Access device-code block and session revocation as the Storm-2372 mitigations, and number matching or phishing-resistant MFA ends both prompt storms and proxy kits. On the fraud side, the callback to a number on file is the control that defeats synthetic voices, with dual approval backing it. Geo-blocking and conferencing bans are false-comfort theater that breaks the business without touching the attack.',
        hint: 'One control per attack route — which pair did the primary reporting name?',
      },
    ],
}
