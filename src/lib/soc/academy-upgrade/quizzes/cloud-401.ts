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
            'AiTM reverse-proxy phishing relaying credentials and session cookies inline',
            'Device-code phishing issuing victim-approved tokens to the attacker poller',
            'OAuth consent phishing requesting broad delegated scopes on a refresh token',
            'Password spraying against legacy endpoints paired with rogue MFA enrollment',
          ],
          answer: 1,
          explain: 'In device-code phishing nothing is relayed or spoofed: the attacker initiates a device-code flow, the victim enters the code at the genuine login page and satisfies MFA for real, and the resulting tokens are issued to the attacker polling session — the Storm-2372 pattern Microsoft documented in February 2025.',
          hint: 'The page the victim used was real. Who requested the token?',
        },
        {
          q: 'Microsoft\'s April 2026 reporting on the AI-enabled EvilTokens device-code campaign correlates which sign-in error code with the abuse pattern?',
          options: ['50053', '50126', '50199', '53003'],
          answer: 2,
          explain: 'ErrorCode 50199 bursts correlate with the April 6, 2026 campaign reporting. Cluster 50199 by source and day the way you cluster 50126 sprays — as campaign telemetry, not isolated noise. The other codes are lockout (50053), bad password (50126), and CA block (53003).',
          hint: 'It is new to the 2026 vocabulary and sits in the 50xxx range.',
        },
        {
          q: 'During containment, the audit log shows the attacker registered a device via Microsoft Authentication Broker after the phished sign-in. Why is deleting that device object mandatory?',
          options: [
            'Enrolled Entra device objects cache plaintext BitLocker recovery escrow keys',
            'The device-bound PRT survives password resets and re-mints fresh access tokens',
            'Conditional Access MFA checks evaluate exclusively against registered objects',
            'Any newly registered Broker device promotes itself to directory sync operator',
          ],
          answer: 1,
          explain: 'The Authentication Broker shift Microsoft documented with Storm-2372 exists to earn device registration and PRT access. The PRT re-mints access and survives credential rotation, so the device object must be disabled and removed during containment.',
          hint: 'Which credential does a registered device hold that outlives a password change?',
        },
        {
          q: 'Where does MITRE ATT&CK map device-code phishing in Enterprise v18–v20?',
          options: [
            'T1528.004 — Steal Device Code Token, a dedicated cloud sub-technique ID',
            'T1566.002 — Spearphishing Link; no dedicated T1528 sub-technique exists',
            'T1078.004 — Valid Accounts: Cloud Accounts as the primary delivery ID',
            'T1557 — Adversary-in-the-Middle capturing codes over TLS interception',
          ],
          answer: 1,
          explain: 'T1528.004 does not exist — device-code phishing is captured under T1566.002 Spearphishing Link. Coverage matrices showing a dedicated device-code technique are wrong; author detections against ATT&CK Detection Strategies and Analytics (introduced in v18) for the behavior instead.',
          hint: 'One of these technique IDs was verified as nonexistent.',
        },
        {
          q: 'The EvilTokens kit defeats the 15-minute device-code expiry with dynamic code generation and patient polling. What is the correct operational conclusion for scoping and hunting?',
          options: [
            'Restrict scoping to sign-ins inside 15 minutes of the initial lure click',
            'Discard phishing alerts older than 15 minutes because static codes expire',
            'Extend scoping far past 15 minutes; patient polling keeps flows open days',
            'Assume stolen bearer access tokens no longer honor configured token TTLs',
          ],
          answer: 2,
          explain: 'April 2026 reporting documents dynamic code generation and patient polling from Railway.com nodes, so the 15-minute window no longer bounds a campaign. Scope by client app, source ASN and device registrations across days — the worked case 90-day sweep found an earlier cluster.',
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
            'Password spraying against a privileged Salesforce system admin account',
            'Stolen Drift OAuth integration tokens used for bulk SOQL record exports',
            'Unauthenticated RCE targeting an exposed Salesforce SOAP API endpoint',
            'Rogue multi-tenant app consented directly by a tricked sales end user',
          ],
          answer: 1,
          explain: 'UNC6395 abused stolen Drift OAuth tokens — the legitimate third-party integration — for bulk Salesforce SOQL export. No sign-in anomaly existed because the access was the integration doing what it is designed to do, with stolen trust.',
          hint: 'No authentication anomaly existed anywhere. Whose token was doing the exporting?',
        },
        {
          q: 'After the Salesforce export, what did the Drift actors do with the exported data?',
          options: [
            'Published raw CRM tables immediately on a public extortion leak portal',
            'Searched exports for AWS AKIA keys and Snowflake creds to pivot onward',
            'Uploaded exports to fine-tune models generating targeted phishing lures',
            'Encrypted active Salesforce sandboxes and demanded a Monero ransom',
          ],
          answer: 1,
          explain: 'The second stage happened outside Salesforce: actors hunted exported records for AKIA access keys and Snowflake credentials — which is why credential-pattern hunting in DLP and audit streams is a core detection.',
          hint: 'The second stage happened outside Salesforce.',
        },
        {
          q: 'The FBI IC3 advisory of September 1, 2026 makes which containment point explicit?',
          options: [
            'Rotating a user password automatically revokes all delegated OAuth grants',
            'Password changes never revoke OAuth grants; revoke consents explicitly',
            'Delegated OAuth grants expire 30 days after consent without user renewal',
            'Tenant administrators alone may revoke app consents, barring self-service',
          ],
          answer: 1,
          explain: 'IC3 states plainly that changing a password does not revoke OAuth grants — the grants must be revoked explicitly. Containment runs grant and principal revocation first, token revocation second, credential work last.',
          hint: 'Why did the "reset and move on" runbook leave tenants still exposed?',
        },
        {
          q: 'MDDR 2026 puts enterprise AI-agent experimentation at 88%. Which posture control addresses agent consent risk most directly?',
          options: [
            'Prohibit every AI assistant tenant-wide until vendor standards stabilize',
            'Govern scopes like admin roles: verify publisher, approve, audit drift',
            'Restrict AI-agent OAuth grants to Intune-compliant corporate notebooks',
            'Disable OAuth 2.0 federation tenant-wide to eliminate consent attacks',
          ],
          answer: 1,
          explain: 'Agents act at machine speed through the consent machinery, so scope governance matches the risk: publisher verification, admin approval, least privilege and recurring drift reviews. Device compliance does not constrain what an agent reads.',
          hint: 'Which control matches "consent at machine speed"?',
        },
        {
          q: 'Which telemetry combination best identifies a Drift-style integration compromise in your estate?',
          options: [
            'Bursts of failed SaaS console logins originating from cloud hosting ASNs',
            'Bulk SOQL exports by integration IDs plus secret-pattern content hunts',
            'Impossible-travel sign-in alerts correlating on human executive accounts',
            'Hidden Exchange inbox forwarding rules created on sales user mailboxes',
          ],
          answer: 1,
          explain: 'The shape is SOQL-shaped bulk reads from an integration identity plus downstream credential hunting in exported content — the exact UNC6395 sequence. The other three are human-identity signals; integration abuse never produced them.',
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
            'Reset the user password immediately and verify the 15-min code timed out',
            'Revoke sessions, delete added device, reset creds, block flow via CA',
            'Strip suspicious mailbox forwarding rules, then rotate user credentials',
            'Wait 15 minutes for code expiry, then monitor Entra risk logs for abuse',
          ],
          answer: 1,
          explain: 'Microsoft mitigation pair after Storm-2372 is revokeSignInSessions plus a Conditional Access block on the device code flow — and the device object must be removed because its PRT survives credential resets. Waiting fails against EvilTokens dynamic generation.',
          hint: 'Two artifacts hold the access: the tokens and the registered device.',
        },
        {
          q: 'What did the 2026 Microsoft Digital Defense Report show about the identity threat model\'s direction of travel?',
          options: [
            'Password attacks fell 26% while AiTM/token-theft share doubled in H1 2026',
            'Password spray volume doubled while phishing lure traffic fell steadily',
            'AiTM proxy phishing collapsed once Authenticator number matching rolled out',
            'Session-token theft plateaued while OAuth consent phishing vanished globally',
          ],
          answer: 0,
          explain: 'MDDR 2026 reports password attacks down 26% and AiTM/token-theft share more than doubled in H1 2026 — the session, not the credential, is the loot. Detection moved to session continuity and token telemetry.',
          hint: 'The credential is losing; the session is winning.',
        },
        {
          q: 'Why is the Salesloft Drift breach classified as a supply-chain compromise rather than an ordinary account takeover?',
          options: [
            'Attackers implanted a persistent kernel rootkit onto Salesforce servers',
            'Trusted third-party OAuth tokens enabled exports with zero login anomalies',
            'Actors poisoned code reviews inside the public AppExchange marketplace',
            'Operators purchased employee passwords from an infostealer log broker',
          ],
          answer: 1,
          explain: 'UNC6395 used stolen Drift OAuth tokens — legitimate integration trust turned against the tenant — for bulk SOQL export and downstream AKIA/Snowflake credential hunting. Supply-chain trust, not a user password, was the breached asset.',
          hint: 'Whose credentials were abused, and what did they already have legitimate access to?',
        },
        {
          q: 'Which MITRE ATT&CK statement about device-code phishing is accurate?',
          options: [
            'Device-code phishing carries dedicated sub-technique ID T1528.004 today',
            'It maps to T1566.002 Spearphishing Link; T1528.004 does not exist in ATT&CK',
            'Device-code abuse appears exclusively in Cloud matrix, omitting Enterprise',
            'ATT&CK v20 retired device-code phishing entirely from Enterprise coverage',
          ],
          answer: 1,
          explain: 'Device-code phishing maps to T1566.002 Spearphishing Link; T1528.004 does not exist. ATT&CK v18 (October 28, 2025) replaced technique prose detections with Detection Strategies (DETxxxx) and Analytics (ANxxxx) — author coverage against those objects and document the mapping decision.',
          hint: 'One claimed technique ID was 404-verified as nonexistent.',
        },
        {
          q: 'An unverified multi-tenant app has been consented by a finance user with Mail.ReadWrite and Files.ReadWrite.All. Per 2026 guidance, what is the correct first containment action?',
          options: [
            'Reset the consenting user password and monitor Entra risk detections closely',
            'Contact the listed publisher email to verify app legitimacy before blocking',
            'Disable service principal, revoke grant/tokens, then audit actions by appId',
            'Delete the suspicious consent audit log record to stop ongoing API polling',
          ],
          answer: 2,
          explain: 'The FBI IC3 advisory (September 1, 2026) makes the order explicit: a password change revokes no grant. Containment is principal and grant revocation first, token revocation second, then activity audit for scoping.',
          hint: 'Password changes revoke nothing. What does?',
        },
      ],
    }
