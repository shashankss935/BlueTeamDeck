// ============================================================
// U3 (v211.2) — SERVER-ONLY quiz data for the CLOUD-401 Cloud & Identity v56 upgrade.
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

export const CLOUD401_NEW_QUIZ: QuizBankEntry[] = [
    {
      id: 'cloudu-01',
      questions: [
        {
          q: 'A user\'s sign-in shows a successful interactive authentication with password and MFA genuinely satisfied — yet the session tokens landed in an attacker\'s hands. Which technique makes that possible?',
          options: [
            'AiTM session relay proxying the login page',
            'Device-code phishing: the victim authenticates to the real page, and the tokens are issued to the attacker\'s polling session',
            'OAuth consent phishing that captures a refresh token',
            'Password spraying followed by attacker self-enrollment of MFA',
          ],
          answer: 1,
          explain: 'In device-code phishing nothing is relayed or spoofed: the attacker initiates a device-code flow, the victim enters the code at the genuine login page and satisfies MFA for real, and the resulting tokens are issued to the attacker\'s polling session — the Storm-2372 pattern Microsoft documented in February 2025.',
          hint: 'The page the victim used was real. Who requested the token?',
        },
        {
          q: 'Microsoft\'s April 2026 reporting on the AI-enabled EvilTokens device-code campaign correlates which sign-in error code with the abuse pattern?',
          options: ['50053', '50126', '50199', '53003'],
          answer: 2,
          explain: 'ErrorCode 50199 bursts correlate with the April 6, 2026 campaign reporting. The lesson: cluster 50199 by source and day the way you cluster 50126 sprays — as campaign telemetry, not isolated noise. The other codes are the older vocabulary: lockout, bad password, CA block.',
          hint: 'It is new to the 2026 vocabulary and sits in the 50xxx range.',
        },
        {
          q: 'During containment, the audit log shows the attacker registered a device via Microsoft Authentication Broker after the phished sign-in. Why is deleting that device object mandatory?',
          options: [
            'The device object stores the user\'s BitLocker recovery keys',
            'The Primary Refresh Token issued to that device survives password resets — token revocation alone does not kill device-bound access',
            'Conditional Access evaluates MFA only against device objects',
            'The registered device automatically becomes a directory sync account',
          ],
          answer: 1,
          explain: 'The Authentication Broker shift Microsoft documented with Storm-2372 exists to earn device registration and PRT access. The PRT re-mints access and survives credential rotation, so the device object must be removed and disabled as part of the holding containment order.',
          hint: 'Which credential does a registered device hold that outlives a password change?',
        },
        {
          q: 'Where does ATT&CK map device-code phishing?',
          options: [
            'T1528.004 — Steal Device Code Token (a dedicated sub-technique)',
            'T1566.002 Spearphishing Link — no dedicated T1528 sub-technique exists',
            'T1078.004 — Valid Accounts: Cloud Accounts',
            'T1557 Adversary-in-the-Middle',
          ],
          answer: 1,
          explain: 'T1528.004 does not exist — device-code phishing is captured under T1566.002 Spearphishing Link. Coverage matrices showing a dedicated device-code technique are wrong; author detections against ATT&CK v18 Detection Strategies and Analytics for the behavior instead.',
          hint: 'One of these technique IDs was verified as nonexistent.',
        },
        {
          q: 'The EvilTokens kit defeats the 15-minute device-code expiry with dynamic code generation and patient polling. What is the correct operational conclusion for scoping and hunting?',
          options: [
            'Only sign-ins within 15 minutes of the lure click are in scope',
            'Codes expire, so any attack attempt older than 15 minutes failed',
            'The polling session stays alive across dynamically generated codes, so scoping and hunting windows must extend far beyond 15 minutes',
            'The expiry defeat means issued access tokens never expire',
          ],
          answer: 2,
          explain: 'April 2026 reporting documents dynamic code generation and patient polling from Railway.com nodes, so the 15-minute window no longer bounds a campaign. Scope by client app, source ASN and device registrations across days — the worked case\'s 90-day sweep found an earlier cluster.',
          hint: 'What did the kit change about the code, and what does polling do to the timeline?',
        },
      ],
    },
    {
      id: 'cloudu-02',
      questions: [
        {
          q: 'In the Salesloft Drift breach (Google/Mandiant, August 27, 2025), what was the initial access vector into the Salesforce data?',
          options: [
            'A compromised Salesforce user password',
            'Stolen Drift OAuth integration tokens used to bulk-export records via SOQL',
            'An exploitable Salesforce API endpoint',
            'A rogue app consented by an individual sales user',
          ],
          answer: 1,
          explain: 'UNC6395 abused stolen Drift OAuth tokens — the legitimate third-party integration — for bulk Salesforce SOQL export. No sign-in anomaly existed because the access was the integration doing what it is designed to do, with stolen trust.',
          hint: 'No authentication anomaly existed anywhere. Whose token was doing the exporting?',
        },
        {
          q: 'After the Salesforce export, what did the Drift actors do with the exported data?',
          options: [
            'Published it on an extortion leak site',
            'Combed it for AWS (AKIA) and Snowflake credentials to reach downstream systems',
            'Fed it to a training pipeline to build targeted AI phishing',
            'Encrypted the Salesforce org for ransom',
          ],
          answer: 1,
          explain: 'The second stage happened outside Salesforce: the actors hunted the exported records for AKIA access keys and Snowflake credentials — which is why credential-pattern hunting in your own content (DLP, audit streams) is a detection the lesson ships.',
          hint: 'The second stage happened outside Salesforce.',
        },
        {
          q: 'The FBI IC3 advisory of September 1, 2026 makes which containment point explicit?',
          options: [
            'Changing a password automatically revokes all OAuth grants',
            'Changing a password does NOT revoke OAuth grants — users must revoke app consents explicitly',
            'OAuth grants expire 30 days after consent regardless of use',
            'Only tenant administrators may revoke grants; users must escalate',
          ],
          answer: 1,
          explain: 'IC3 states plainly that changing a password does not revoke OAuth grants — the grants must be revoked explicitly. That is why the containment order in this lesson runs grant and principal revocation first, token revocation second, credential work last.',
          hint: 'Why did the "reset and move on" runbook leave tenants still exposed?',
        },
        {
          q: 'MDDR 2026 puts enterprise AI-agent experimentation at 88%. Which posture control addresses agent consent risk most directly?',
          options: [
            'Blocking all AI assistants until the tooling matures',
            'Treating agent scopes as privileged access: publisher verification, admin approval, least privilege and quarterly scope-drift review',
            'Requiring agents to run only on compliant, registered laptops',
            'Disabling OAuth across the tenant to eliminate consent risk',
          ],
          answer: 1,
          explain: 'Agents act at machine speed through the consent machinery, so the control that matches the risk is scope governance: verification, admin approval, least privilege and a recurring drift review. Blocking OAuth outright is not viable, and device compliance does not constrain what an agent may read.',
          hint: 'Which control matches "consent at machine speed"?',
        },
        {
          q: 'Which telemetry combination best identifies a Drift-style integration compromise in your estate?',
          options: [
            'Failed sign-ins to the SaaS console from a hosting ASN',
            'Bulk, filter-rich query exports from an integration identity followed by credential-pattern searches in content (AKIA, connection strings)',
            'Impossible-travel alerts on human user accounts',
            'New inbox rules created in the sales team\'s mailboxes',
          ],
          answer: 1,
          explain: 'The shape is SOQL-shaped bulk reads from an integration identity plus a downstream credential hunt in exported content — exactly the UNC6395 sequence. The other three options are human-identity signals; the integration compromise never produced one.',
          hint: 'The export was SOQL-shaped, and the hunt was for embedded secrets.',
        },
      ],
    },
]


  // --------------------------------------------------------
  // Module assessment (rewind) — spans both new lessons
  // --------------------------------------------------------

export const CLOUD401_NEW_REWIND: QuizBankEntry = {
    id: 'cloud401-m10',
    questions: [
      {
        q: 'Your tenant is hit by device-code phishing. Which containment sequence actually holds?',
        options: [
          'Reset the user\'s password and confirm the code expired',
          'Revoke sessions (revokeSignInSessions), delete attacker-registered device objects, reset credentials, and block the device code flow via Conditional Access',
          'Remove mailbox rules and forwarding, then reset the password',
          'Wait 15 minutes for the device code to expire, then monitor',
        ],
        answer: 1,
        explain: 'Microsoft\'s mitigation pair after Storm-2372 is revokeSignInSessions plus a Conditional Access block on the device code flow — and the device object must be removed because the PRT survives credential resets. Waiting for code expiry fails against EvilTokens-style dynamic generation.',
        hint: 'Two artifacts hold the access: the tokens and the registered device.',
      },
      {
        q: 'What did the 2026 Microsoft Digital Defense Report show about the identity threat model\'s direction of travel?',
        options: [
          'Password attacks fell 26% while the AiTM and token-theft share more than doubled through H1 2026',
          'Password attacks doubled while phishing declined',
          'AiTM declined as number matching reached full coverage',
          'Token theft remained flat while consent phishing disappeared',
        ],
        answer: 0,
        explain: 'MDDR 2026 reports password attacks down 26% and the AiTM/token-theft share more than doubled in H1 2026 — the session, not the credential, is the loot. That is why detection moved to session continuity and token telemetry rather than authentication failure.',
        hint: 'The credential is losing; the session is winning.',
      },
      {
        q: 'Why is the Salesloft Drift breach classified as a supply-chain compromise rather than an ordinary account takeover?',
        options: [
          'Because it deployed malware to Salesforce servers',
          'Because a trusted third-party integration\'s OAuth token was the intrusion path, with no exploit or authentication anomaly',
          'Because it spread through the Salesforce app marketplace reviews',
          'Because the attackers bought credentials from an infostealer market',
        ],
        answer: 1,
        explain: 'UNC6395 used stolen Drift OAuth tokens — legitimate integration trust turned against the tenant — for bulk SOQL export and downstream AKIA/Snowflake credential hunting. The trust in the supply chain, not a user\'s password, was the breached asset.',
        hint: 'Whose credentials were abused, and what did they already have legitimate access to?',
      },
      {
        q: 'Which ATT&CK statement about device-code phishing is accurate?',
        options: [
          'It has a dedicated sub-technique, T1528.004',
          'It is captured under T1566.002 Spearphishing Link, and no T1528.004 sub-technique exists',
          'It is only mapped in ATT&CK for Cloud, not Enterprise',
          'ATT&CK v18 removed it from coverage entirely',
        ],
        answer: 1,
        explain: 'Device-code phishing maps to T1566.002 Spearphishing Link; T1528.004 does not exist. ATT&CK v18 (October 28, 2025) replaced technique detections with Detection Strategies (DETxxxx) and Analytics (ANxxxx) — author your coverage against those objects and document the mapping decision.',
        hint: 'One claimed technique ID was 404-verified as nonexistent.',
      },
      {
        q: 'An unverified multi-tenant app has been consented by a finance user with Mail.ReadWrite and Files.ReadWrite.All. Per 2026 guidance, what is the correct first containment action?',
        options: [
          'Reset the finance user\'s password and monitor',
          'Email the vendor to confirm the app is legitimate before acting',
          'Disable the service principal and revoke the grant, then revoke the user\'s tokens and audit the app\'s activity by app id',
          'Delete the consent event from the audit log to stop the access',
        ],
        answer: 2,
        explain: 'The FBI IC3 advisory (September 1, 2026) makes the order explicit: a password change revokes no grant. Containment is principal and grant revocation first, token revocation second, then activity audit for scoping — credential work is defense-in-depth, not the fix.',
        hint: 'Password changes revoke nothing. What does?',
      },
    ],
}
