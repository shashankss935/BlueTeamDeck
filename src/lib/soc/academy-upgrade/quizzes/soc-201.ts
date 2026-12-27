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
            'Repeated push denials ending in one approval, followed by an interactive sign-in from a new country',
            'Session-cookie auth with no fresh prompt, coming from a hosting ASN and an unknown device fingerprint',
            'A device-code flow completing cleanly from the user managed laptop during routine business hours',
            'Impossible travel alert pairing two sign-ins that share the exact same compliant managed device ID',
          ],
          answer: 1,
          explain:
            'Replay never presents a fresh challenge — session-cookie authentication is the giveaway — and the hosting ASN plus unknown fingerprint confirm attacker infrastructure. The push-burst pattern is MFA fatigue (T1621), the user laptop completing device code would be legitimate, and a consistent managed device ID argues against takeover.',
          hint: 'Replay means MFA was never re-evaluated — which authentication requirement value shows that?',
        },
        {
          q: 'A user says: "I got a Teams invite asking me to authenticate to join. I typed the code into a Microsoft page I recognized, and I never entered my password." What is the correct read?',
          options: [
            'Low-risk event: no password was captured and the Microsoft domain TLS certificate validated cleanly',
            'MFA fatigue attack: coach the user to reject unexpected authenticator push notifications going forward',
            'Device-code phishing: approval issued tokens to the attacker; hunt device registrations and PRT grants',
            'AiTM proxy phishing: a reverse-proxy kit stood inline and harvested the authenticated session cookie',
          ],
          answer: 2,
          explain:
            'That is the Storm-2372 pattern: the code typed into the real page redeemed tokens on the attacker machine, with Authentication Broker device registration and PRT access as the persistence payoff (Microsoft, Feb 13 2025). The genuine page and absent password are the point, not the defense; AiTM replay shows session-cookie auth instead.',
          hint: 'The user authenticated the attacker, not themselves — what did the kit do with the approval?',
        },
        {
          q: 'You confirm token theft. Which eviction sequence actually removes the access?',
          options: [
            'Reset the password first, strip suspicious mailbox rules, then re-enable the locked user account',
            'Revoke sessions/tokens, reset password, re-enroll MFA, delete added device, purge grants and rules',
            'Reimage the endpoint, rotate the directory password, then wait 24 hours for cloud tokens to age out',
            'Delete the Entra device object first, rotate the password second, and revoke live sessions last',
          ],
          answer: 1,
          explain:
            'Revocation before reset is the order that matters: tokens survive password resets. The registered Authentication Broker device and its PRT are persistence that outlives both reset and revocation, so the device object must be deleted too — and final verification catches anything missed. Reimaging addresses malware that may not exist in pure cloud token theft.',
          hint: 'Every step with a failure mode — which two steps die if you do them out of order?',
        },
        {
          q: 'Microsoft\'s April 2026 reporting on the EvilTokens device-code phishing kit highlights which investigation-relevant behaviors?',
          options: [
            'Dynamic codes beating 15-min expiry, clipboard hijacking, Railway.com polling, errorCode 50199',
            'Large-scale Kerberoasting requesting RC4 service tickets paired with forged krbtgt Golden Tickets',
            'Automated SMB worm movement targeting unpatched SharePoint farms across internal network segments',
            'Malicious browser extension injection harvesting session cookies strictly from Intune-managed hosts',
          ],
          answer: 0,
          explain:
            'The April 2026 follow-up documents dynamic code generation defeating the 15-minute expiry, clipboard hijacking, polling from Railway.com nodes, and errorCode 50199 correlation — so investigators hunt completion patterns in Entra logs rather than trusting code lifetime. Kerberoasting, SMB worms and extension-only theft are unrelated technique families.',
          hint: 'The kit beats a time boundary — which log field lets you still find its completions?',
        },
        {
          q: 'During scoping of a token-abuse case, which deliverable defines the breach scope?',
          options: [
            'The initial Entra sign-in alert listing the risk score, user agent, IP address, and hosting ASN',
            'All OAuth grants, sessions, and objects read or sent while valid, each tied to a revocation step',
            'The password-reset completion timestamp paired with the new MFA enrollment audit record ID',
            'The original phishing email header chain alongside the URL detonation sandbox reputation score',
          ],
          answer: 1,
          explain:
            'The token is the authority, so scope is everything it touched: grants (with scopes), sessions, mailbox reads, sends, rules, files — each mapped to a revocation action. The sign-in alert only opened the case, reset records are response metadata, and email headers document delivery rather than scope.',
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
            'The total wire value transferred, because high-dollar approvals indicate mailbox-assisted takeover',
            'Mailbox UAL evidence: synthetic fraud leaves mailboxes clean and lives in meeting and bank records',
            'Tenure of the finance approver, because newly hired clerks account for most synthetic wire losses',
            'Local business hour of payment release, because automated BEC wires execute strictly after hours',
          ],
          answer: 1,
          explain:
            'The variant fork is evidentiary: mailbox-assisted fraud shows UAL takeover signals (impossible travel, Bind bursts, rules), while pure synthetic fraud — the Arup pattern — leaves the mailbox clean and lives in conferencing metadata, bank records and verification trails. Amount, tenure and hour are noise.',
          hint: 'One variant has UAL signals; the other never touched a mailbox.',
        },
        {
          q: 'In a suspected deepfake video-call fraud, which artifact best indicates the call\'s authority was synthetic?',
          options: [
            'Conferencing telemetry indicating the approval call ran for longer than thirty minutes total',
            'Meeting join metadata showing participant accounts and emails absent from the corporate directory',
            'Calendar audit records confirming the urgent finance meeting was booked outside business hours',
            'Exchange mailbox records showing the AP clerk retained the active vendor payment thread locally',
          ],
          answer: 1,
          explain:
            'Deepfake calls are joined with guest accounts, consumer mail addresses or web joiners with no directory identity — the Arup pattern relied on multiple fake participants reinforcing each other. Duration and scheduling vary normally, and supplier threads exist in AP mailboxes in both fraud and benign cases.',
          hint: 'Names are typed, faces are swappable — what actually authenticates a participant?',
        },
        {
          q: 'Fraud is confirmed at 14:00 and the wire cleared this morning. What is the correct response order?',
          options: [
            'Finish the full audit-log reconstruction first, then notify the bank with a finalized case packet',
            'Alert the impersonated executive by replying directly to the fraud thread before opening tickets',
            'Freeze wires and start bank recall now while preserving logs and filing IC3/insurer notices',
            'Wipe and reimage the clerk workstation to secure forensic artifacts prior to contacting the bank',
          ],
          answer: 2,
          explain:
            'The recall window is hours: finance and the bank move at confirmation, in parallel with — not after — analysis, alongside preservation before retention rolls off and law-enforcement/insurer clocks. Replying to the fraud thread reaches the attacker, and reimaging a clean workstation wastes time without touching funds.',
          hint: 'Which clock closes first — the recall window or your analysis queue?',
        },
        {
          q: 'Which verification control would have broken the Arup deepfake fraud chain, and why?',
          options: [
            'External-sender email banners flagging every outbound message routed past the mail gateway edge',
            'Out-of-band callback to a number on file — defeats cloned video/audio and leaves audit evidence',
            'Phishing-resistant FIDO2 MFA enforced across AP mailboxes to block unauthorized email sessions',
            'Real-time EDR anti-malware scanning on finance laptops to block hidden deepfake dropper files',
          ],
          answer: 1,
          explain:
            'Arup fell to a video call with a deepfaked CFO and fake colleagues; the fake cannot survive an out-of-band callback to a number already on file, and the callback record becomes timeline evidence. External banners do not cover calls, MFA protects a mailbox that was never breached, and there is no dropper.',
          hint: 'Verify the channel, not the face — which channel cannot be synthesized?',
        },
        {
          q: 'Your report on a deepfake payment fraud is due. Which conclusion line follows the discipline?',
          options: [
            'AP clerk approved a fraudulent transfer without due diligence, directly causing the wire loss',
            'Threat actor deployed endpoint malware onto the finance host to authorize the fraudulent wire',
            'Proven: EUR 310k wired after non-directory call lacking callback. Unknown: other queued wires',
            'Assessment: supplier tenant is likely compromised given urgent wording inside the invoice body',
          ],
          answer: 2,
          explain:
            'Proven and unknown are separated, evidence backs every claim, and the process gap — not the paying clerk — is named: the fraud targeted the verification process, and blaming individuals hides future attempts. Malware claims lack evidence in pure synthetic cases, and "likely compromised" violates evidentiary restraint.',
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
          'Both indicate mailbox-assisted BEC; pivot immediately into Exchange UAL search across both users',
          'Token replay (session-cookie auth) and pure synthetic fraud (non-directory joins, clean mailbox)',
          'Both reflect device-code phishing; cluster Entra sign-in errorCode 50199 across both user logs',
          'First alert reflects routine VPN travel; second incident represents an internal employee fraud case',
        ],
        answer: 1,
        explain:
          'Authentication method classifies the identity case — session-cookie authentication with no fresh challenge is token replay, pivoting to endpoint and revocation. The join mismatch with a clean mailbox is the pure synthetic fraud fork, where evidence lives in meeting metadata, bank records and verification trails. VPN and insider claims lack support.',
        hint: 'One case is decided by an authentication field, the other by join metadata.',
      },
      {
        q: 'In the device-code phishing case, why must the Entra-registered Authentication Broker device be deleted during eviction?',
        options: [
          'Orphaned Entra device objects consume paid per-seat licenses and inflate monthly tenant billing',
          'The registered device holds a PRT that survives revocation and resets, letting attackers mint access',
          'Registered device hostnames embed attacker workstation names and prevent clean attribution closure',
          'Entra ID blocks every subsequent interactive user sign-in until rogue device objects are purged',
        ],
        answer: 1,
        explain:
          'The kit converted stolen Authentication Broker tokens into a registered device with PRT access — Microsoft Storm-2372 reporting documents this exact shift. A PRT on an attacker-controlled device is cloud persistence: session revocation and password resets do not touch it, so device deletion is eradication.',
        hint: 'Which artifact outlives every credential you rotate?',
      },
      {
        q: 'A EUR 400,000 fraudulent wire is confirmed at 15:00. Which action set is sequenced correctly for the recall clock?',
        options: [
          'Compile the complete audit timeline overnight, brief legal, then submit bank recall the next day',
          'Freeze wires and launch bank recall now while preserving call/mail logs and filing IC3/insurer',
          'Dial the callback number quoted inside the urgent email thread to verify executive instructions',
          'Reimage the clerk laptop first to clear malware, closing the case once the endpoint reports clean',
        ],
        answer: 1,
        explain:
          'Money actions run at confirmation, in parallel with preservation and official filings — the recall window is hours, and every hour spent polishing analysis risks unrecoverable funds. Calling a number inside the fraudulent email reaches the fraudster, and reimaging ignores a synthetic-fraud case with no malware.',
        hint: 'Parallelism, documented — which clock is measured in hours?',
      },
      {
        q: 'Which ATT&CK mapping set is correct for the 2025-2026 identity wave?',
        options: [
          'MFA fatigue T1621, cookie replay T1550.004, cookie theft T1539, device-code lure via T1566.002',
          'MFA fatigue T1539, cookie replay T1621, device-code phishing under a dedicated T1656 technique',
          'All four behaviors collapse directly beneath T1566.002 Spearphishing Link as sub-techniques',
          'MFA fatigue T1550.004, replay T1566.002, with browser cookie theft lacking any ATT&CK mapping',
        ],
        answer: 0,
        explain:
          'The verified mapping: T1621 MFA Request Generation, T1550.004 Web Session Cookie use for replay, T1539 Steal Web Session Cookie, and device-code phishing riding T1566.002 Spearphishing Link — there is no dedicated device-code technique and no T1656 citation.',
        hint: 'Three identity techniques plus one delivery technique — match each to its behavior.',
      },
      {
        q: 'The m17 module closes with controls. Which pairing actually prevents the two attack classes it teaches?',
        options: [
          'Endpoint AV exclusions for finance tooling paired with forced monthly executive password resets',
          'CA block on device-code flow + passkeys/number matching; known-number callback + dual approval',
          'Strict foreign-ASN geo-blocking combined with mandatory corporate VPN for every video meeting',
          'Endpoint DLP policies on finance laptops paired with a tenant-wide ban on video payment calls',
        ],
        answer: 1,
        explain:
          'Microsoft names the Conditional Access device-code block and session revocation as Storm-2372 mitigations, and number matching or phishing-resistant MFA ends prompt storms and proxy kits. On the fraud side, callback to a number on file defeats synthetic voices, backed by dual approval.',
        hint: 'One control per attack route — which pair did the primary reporting name?',
      },
    ],
}
