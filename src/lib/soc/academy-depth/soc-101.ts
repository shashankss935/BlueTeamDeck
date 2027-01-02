// Batch B content-depth lessons for SOC-101 — original synthetic training content.
import type { TrackLesson } from '../academy-types'

export const DEPTH_SOC101_LESSONS: TrackLesson[] = [
 {
  "id": "d101-01",
  "title": "Cryptography and PKI for Analysts",
  "mins": 20,
  "sections": [
   {
    "h": "The four tools, kept separate",
    "md": "A **hash** (SHA-256) fingerprints data one-way: same input, same digest, no key, no secrecy. **Symmetric** encryption (AES-GCM) uses one shared key for speed and bulk data. **Asymmetric** pairs (RSA, ECDSA, Ed25519) solve distribution: encrypt or verify with the public key, decrypt or sign with the private key. **Digital signatures** combine hashing with a private key so anyone can verify integrity and origin. Mixing these up in a ticket \u2014 calling a hash \"encryption\" \u2014 undermines every conclusion built on it."
   },
   {
    "h": "Certificates are claims with a chain",
    "md": "A TLS certificate binds a name to a public key, signed by an intermediate, signed by a root the client trusts. Analyst checks, in order: does the name match the host actually contacted, is it in date, does the chain terminate at an expected root, was it issued by the CA your organisation normally uses, and does the key usage fit the purpose? A self-signed certificate on an internal tool may be normal; the same on a payment hostname is a finding. Certificate Transparency logs let you ask whether a certificate for your domain was issued anywhere, by anyone."
   },
   {
    "h": "PKI failure modes you will actually meet",
    "md": "Expired certificates cause outages that look like attacks. A compromised or careless CA can issue for names it should not. Private keys leak through repositories, backups and container images \u2014 once leaked, every session or signature using that key is suspect until rotation and revocation complete. Revocation itself is imperfect: CRL and OCSP checks fail open in many clients, so \"revoked\" does not mean \"unusable everywhere\". Record serial number, issuer and validity window in the ticket; they are the pivots."
   },
   {
    "h": "Crypto in SOC evidence",
    "md": "Hash values identify files across hosts even when names change. TLS metadata (SNI, issuer, JA3/JA4 fingerprints) classifies encrypted traffic you cannot read. Code-signing status separates \"signed by the vendor\" from \"signed by a stolen or look-alike certificate\" \u2014 check signer name, timestamp countersignature and whether the signing time predates a known key compromise. Password storage evidence matters too: a leaked database of unsalted fast hashes is a credential emergency; Argon2/bcrypt with per-user salts buys time."
   },
   {
    "h": "Worked triage discipline",
    "md": "When crypto looks wrong, capture before you conclude: full chain, serials, first-seen date, the exact hostname and IP, and whether other hosts see the same certificate. Compare against the known-good baseline for that service. Then classify: operational expiry (route to owner), misconfiguration (weak protocol, wrong name), or possible interception/impersonation (escalate with the captured chain). Never tell a user to \"click through\" a certificate warning to make an alert go away."
   }
  ],
  "tips": [
   "Record serial numbers; they pivot across hosts",
   "Baseline issuers per critical hostname",
   "Signed is not the same as safe",
   "Never advise bypassing certificate warnings"
  ],
  "objectives": [
   "Distinguish hashing, symmetric and asymmetric encryption in a ticket",
   "Read a certificate chain and spot expiry, mismatch and weak issuance",
   "Explain why a valid signature does not prove a file is safe",
   "Recognise key-management failures in logs and cloud settings",
   "Decide when crypto evidence supports escalation versus a config fix"
  ],
  "worked": {
   "scenario": "A user reports a browser warning on the payroll site; the proxy log shows a successful TLS session to 203.0.113.44.",
   "steps": [
    {
     "action": "Capture the chain",
     "detail": "Serial, issuer and dates recorded; issuer differs from the 90-day baseline for this hostname."
    },
    {
     "action": "Check scope",
     "detail": "SIEM query shows 3 hosts received the new certificate, all via one egress proxy; no change ticket exists."
    },
    {
     "action": "Falsify migration",
     "detail": "IT confirms no CA migration; DNS answer for the name also changed two hours earlier."
    }
   ],
   "verdict": "Escalate as possible impersonation: preserve the chain and DNS evidence, block the IP at egress pending L2 review, and warn users not to bypass the warning."
  },
  "mistakes": [
   "Calling a hash \"encryption\" and implying secrecy",
   "Treating a valid signature as proof a binary is benign",
   "Closing a certificate alert as expiry without checking issuer change"
  ],
  "practice": {
   "guided": "Given a captured chain and a 90-day baseline, mark each field match/mismatch and write the classification.",
   "challenge": "A signed updater binary has a valid signature but the signing certificate was revoked last month and the timestamp predates revocation \u2014 decide and defend the verdict."
  },
  "takeaway": "On shift, crypto evidence is mostly comparison: expected issuer, name, dates and signer versus what actually appeared.",
  "intro": "Encryption failures rarely announce themselves as broken maths; they appear as a valid-looking TLS session to the wrong party, a signed binary nobody should trust, or data readable by anyone with the bucket link. This lesson gives an L1 analyst the working vocabulary to read certificates, hashes and key misuse as evidence.",
  "prereqs": [],
  "baseline": [
   {
    "context": "Certificate issuer for internal host",
    "normal": "Stable internal CA across hosts",
    "suspicious": "New public CA, first seen today",
    "note": "Compare with change records and other hosts"
   },
   {
    "context": "Code signature",
    "normal": "Vendor signer, countersigned timestamp",
    "suspicious": "Unknown signer or expired signing cert",
    "note": "Check signer history and hash prevalence"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "It does not by itself prove interception; a legitimate migration could explain it."
   }
  ],
  "evidence": [
   {
    "label": "TLS certificate presented for a finance hostname",
    "source": "TLS handshake capture (SIMULATED training data) \u2014 synthetic training data",
    "kind": "other",
    "content": "host=payroll.corp.example ip=203.0.113.44\nsubject=CN=payroll.corp.example\nissuer=CN=FreeCert DV CA O=Unknown\nnotBefore=2026-12-30 notAfter=2027-03-30\nserial=04:9A:71:22  key=ECDSA P-256\nbaseline issuer for this host: Corp Internal CA",
    "proves": "A newly issued public-CA certificate replaced the expected internal-CA certificate for this name.",
    "doesNotProve": "It does not by itself prove interception; a legitimate migration could explain it."
   }
  ],
  "interview": [
   "Why does revocation not instantly kill a compromised certificate everywhere?",
   "Hash versus encryption: what does each prove?",
   "What five fields do you capture from a suspicious certificate?"
  ],
  "refs": [
   {
    "label": "NIST SP 800-57 \u2014 Key Management",
    "note": "Lifecycle duties behind rotation and revocation"
   },
   {
    "label": "RFC 5280 \u2014 X.509 Certificates",
    "note": "Field definitions for chain reading"
   }
  ],
  "summary": {
   "keyPoints": [
    "Hash, symmetric, asymmetric and signature solve different problems",
    "Issuer or name change against baseline is the signal",
    "Leaked private keys poison past and future trust until rotated",
    "Capture serial, issuer, dates, host and IP before classifying"
   ],
   "next": "Next, architecture: where these controls sit in a Zero Trust design."
  }
 },
 {
  "id": "d101-02",
  "title": "Security Architecture and Zero Trust in Practice",
  "mins": 20,
  "sections": [
   {
    "h": "Zero Trust without the slogan",
    "md": "Zero Trust removes implicit trust from network location: every request is authenticated, authorised and encrypted based on identity, device health and context, whether it originates inside or outside. For the SOC this changes evidence: a successful logon from a compliant managed device with phishing-resistant MFA is a different event from the same password used on an unknown device, even from the same office subnet. Policy decisions and their inputs (device posture, risk score, location) become log fields worth reading."
   },
   {
    "h": "Segmentation is blast-radius control",
    "md": "Segments, VLANs, firewall zones and cloud security groups limit which systems can talk. When triaging a compromised workstation, the first architecture question is reachability: can it reach domain controllers, backup servers, OT networks or the internet directly? A flat network turns one phish into an enterprise incident; a segmented one turns it into a contained ticket. Denied-connection logs between zones are evidence the boundary is working \u2014 and a map of what the attacker tried next."
   },
   {
    "h": "Secure design principles as detection logic",
    "md": "Least privilege, separation of duties, defence in depth, fail-secure defaults and complete mediation each predict a log pattern when violated: one account doing everything, a single control between internet and database, a service failing open during an outage. Analysts who know the principle can name the violation precisely instead of writing \"suspicious activity\". Architecture reviews and threat models give you the intended design to compare reality against."
   },
   {
    "h": "Cloud and hybrid architecture evidence",
    "md": "In cloud estates the architecture is code: identity policies, network rules and storage settings are versioned, logged control-plane actions. A public storage bucket, an over-permissive role or a security group opened to the world is an architecture change with an actor and a timestamp \u2014 treat it like a change record and ask who, why, and what data was reachable in the window. Hybrid links (VPN, Direct Connect, federation trusts) are architecture too, and favourite attacker bridges."
   },
   {
    "h": "From alert to architecture finding",
    "md": "Close the loop: when an incident succeeds because a boundary was missing, the ticket should carry an architecture recommendation with owner and risk, not only \"host reimaged\". State the path the attacker used, the control that should have broken it, and the evidence it was absent. That sentence, repeated across incidents, is how SOCs improve architecture instead of only counting alerts."
   }
  ],
  "tips": [
   "Read deny logs as boundary evidence",
   "Name the violated principle in the ticket",
   "Check hybrid bridges in every scope",
   "File the missing control, not only the cleanup"
  ],
  "objectives": [
   "Explain Zero Trust as verify-explicitly, least-privilege, assume-breach",
   "Map network segmentation to blast-radius questions in triage",
   "Distinguish control-plane, data-plane and management-plane evidence",
   "Spot architecture smells: flat networks, shared admin paths, implicit trust",
   "Write architecture findings as risk statements owners can act on"
  ],
  "worked": {
   "scenario": "EDR flags credential-theft tooling on WS-4417; the question is enterprise scope.",
   "steps": [
    {
     "action": "Reachability check",
     "detail": "Firewall denies show SMB to DC-02 and BACKUP-01 blocked; no successful zone crossings in 24h."
    },
    {
     "action": "Identity check",
     "detail": "The logged-on user has no privileged groups; no successful privileged logons from this host."
    },
    {
     "action": "Egress check",
     "detail": "One allowed 443 session to a rare external IP needs content review before closure."
    }
   ],
   "verdict": "Contained workstation incident, not enterprise compromise \u2014 because segmentation and least privilege held. Isolate host, hunt the egress session, credit the controls in the report."
  },
  "mistakes": [
   "Treating \"inside the network\" as trusted in a Zero Trust estate",
   "Scoping an incident without asking what the host could reach",
   "Reimaging the host and never filing the missing-boundary finding"
  ],
  "practice": {
   "guided": "Given a zone diagram and deny/allow logs, list every path from a compromised host to tier-0 assets.",
   "challenge": "A service fails open during an IdP outage and accepts cached tokens for 12 hours \u2014 write the risk statement."
  },
  "takeaway": "Ask reachability first: architecture tells you whether you have a host ticket or an enterprise incident.",
  "intro": "Architecture decides what an attacker can reach after the first mistake. This lesson maps segmentation, identity-centric access and secure design principles to the alerts an analyst sees when those boundaries hold \u2014 or quietly do not.",
  "prereqs": [
   "d101-01"
  ],
  "baseline": [
   {
    "context": "Workstation to DC SMB",
    "normal": "Denied by segmentation rule",
    "suspicious": "Allowed and successful",
    "note": "Check rule changes and exceptions"
   },
   {
    "context": "Admin path",
    "normal": "Jump host with MFA and session recording",
    "suspicious": "Direct RDP from user subnet",
    "note": "Review firewall allows by source zone"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Denies do not prove the host is clean; they prove those paths were closed."
   }
  ],
  "evidence": [
   {
    "label": "Zone-crossing deny log from a workstation segment",
    "source": "Firewall deny log (SIMULATED training data) \u2014 synthetic training data",
    "kind": "firewall",
    "content": "src=10.24.8.51 (WS-4417) dst=10.10.2.10 (DC-02) dport=445 action=DENY rule=SEG-WS-TO-DC\nsrc=10.24.8.51 dst=10.30.4.20 (BACKUP-01) dport=445 action=DENY rule=SEG-WS-TO-BKP\nsrc=10.24.8.51 dst=203.0.113.9 dport=443 action=ALLOW rule=EGRESS-WEB",
    "proves": "Segmentation blocked workstation-to-DC and workstation-to-backup SMB while web egress stayed open.",
    "doesNotProve": "Denies do not prove the host is clean; they prove those paths were closed."
   }
  ],
  "interview": [
   "What three inputs should a Zero Trust policy decision use?",
   "How does segmentation change incident scoping?",
   "Fail-open versus fail-closed: when is each defensible?"
  ],
  "refs": [
   {
    "label": "NIST SP 800-207 \u2014 Zero Trust Architecture",
    "note": "Canonical model and policy components"
   },
   {
    "label": "CIS Controls v8 \u2014 Network segmentation",
    "note": "Implementation expectations"
   }
  ],
  "summary": {
   "keyPoints": [
    "Location is not trust; identity, device and context decide",
    "Reachability defines blast radius before malware does",
    "Architecture changes are logged actions with actors",
    "Every successful path deserves a boundary recommendation"
   ],
   "next": "Next, governance: who owns these decisions and how risk is accepted."
  }
 },
 {
  "id": "d101-03",
  "title": "Governance, Risk and Compliance for the SOC",
  "mins": 18,
  "sections": [
   {
    "h": "Three words, three jobs",
    "md": "**Governance** decides who is accountable and what risk appetite leadership accepts. **Risk management** identifies, scores and treats threats to assets \u2014 accept, mitigate, transfer or avoid, with a named owner. **Compliance** proves required controls operate, against laws, contracts or standards. The SOC feeds all three: incident data updates the risk register, control failures become audit findings, and detection coverage maps to framework functions such as NIST CSF Detect and Respond."
   },
   {
    "h": "Risk language analysts should borrow",
    "md": "A usable risk statement names the asset, the threat scenario, likelihood, business impact and current controls \u2014 not \"high risk\" alone. Qualitative scales (low/medium/high) are common; quantitative models estimate loss expectancy where data allows. When you escalate, translate technical severity into business impact: which service, how many users, what data, what deadline. Executives fund impact statements, not event IDs."
   },
   {
    "h": "Frameworks as checklists, not wallpaper",
    "md": "NIST CSF organises outcomes (Govern, Identify, Protect, Detect, Respond, Recover). ISO 27001 certifies a management system. SOC 2 reports on trust-services controls for customers. PCI DSS, HIPAA, GDPR and sector rules add specific duties: encryption, access logging, breach notification windows. You do not need to memorise clauses; you need to know which regime your organisation answers to and where its evidence lives."
   },
   {
    "h": "Clocks and preservation",
    "md": "Many regimes start a notification clock at discovery or determination \u2014 hours to days, not weeks. That makes your timestamps, scope notes and \"when did we first know\" record legally significant. Preserve evidence before remediation destroys it, keep chain of custody for anything that may leave the building, and route external communication through legal/comms. Analysts state observed facts; determination of a reportable breach is a governed decision."
   },
   {
    "h": "Audit-ready tickets",
    "md": "An auditor samples tickets and asks: was the alert handled per procedure, within SLA, with evidence and approval for actions like account disablement? Write so a stranger can replay your reasoning: alert source, evidence examined, verdict with reasoning, actions with approver, timestamps in UTC, and follow-ups with owners. Vague closures (\"looks fine\") become findings; precise ones become proof the control works."
   }
  ],
  "tips": [
   "Record first-known time in UTC",
   "Name approvers for disruptive actions",
   "Translate severity into service impact",
   "Preserve before you remediate"
  ],
  "objectives": [
   "Distinguish governance, risk management and compliance in plain terms",
   "Read a risk statement: asset, threat, likelihood, impact, owner",
   "Explain how frameworks (NIST CSF, ISO 27001, SOC 2) shape SOC duties",
   "Recognise evidence-preservation and notification-clock obligations",
   "Write tickets that survive audit, legal and insurance review"
  ],
  "worked": {
   "scenario": "A mailbox-rule BEC attempt is contained with no payment loss; leadership asks whether it matters.",
   "steps": [
    {
     "action": "Impact framing",
     "detail": "Target was payroll; callback procedure stopped diversion \u2014 control worked, threat is active."
    },
    {
     "action": "Register update",
     "detail": "Third attempt this quarter raises likelihood evidence for RISK-118; owner notified."
    },
    {
     "action": "Audit trail",
     "detail": "Ticket carries UTC timeline, rule details, session revocation and approver names."
    }
   ],
   "verdict": "No breach determination, but a governed risk update: likelihood evidence strengthened, controls credited, hunting for sibling mailboxes opened."
  },
  "mistakes": [
   "Reporting only technical severity with no business impact",
   "Letting remediation erase evidence before preservation",
   "Declaring \"not a breach\" yourself instead of routing determination"
  ],
  "practice": {
   "guided": "Rewrite a vague ticket closure into an audit-ready record with times, evidence and approver.",
   "challenge": "Map three SOC activities to NIST CSF functions and name the evidence each produces."
  },
  "takeaway": "Your ticket is simultaneously an investigation record, a risk-register input and audit evidence.",
  "intro": "GRC sounds distant from the queue until an auditor, regulator or insurer asks what happened, when you knew, and what you did. This lesson connects policies, risk registers and compliance duties to everyday analyst documentation.",
  "prereqs": [
   "d101-02"
  ],
  "baseline": [
   {
    "context": "Ticket closure",
    "normal": "Evidence, verdict reasoning, UTC times",
    "suspicious": "\"Looks fine\" with no artifacts",
    "note": "Sample closures monthly for audit readiness"
   },
   {
    "context": "Notification clock",
    "normal": "Discovery time recorded at triage",
    "suspicious": "Reconstructed days later from memory",
    "note": "Record first-known time in the ticket"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Register entries do not prove controls work today; fresh evidence does."
   }
  ],
  "evidence": [
   {
    "label": "Risk register extract linked to a SOC finding",
    "source": "GRC register export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "other",
    "content": "RISK-118 asset=Payroll service scenario=Credential phishing leading to payment fraud\nlikelihood=High impact=High owner=Finance Systems Lead\ncontrols=MFA, DMARC reject, payment callback procedure\nsoc_evidence=3 BEC attempts/quarter, 1 mailbox rule created, 0 payments diverted",
    "proves": "SOC incident counts directly update likelihood and control-effectiveness claims.",
    "doesNotProve": "Register entries do not prove controls work today; fresh evidence does."
   }
  ],
  "interview": [
   "Governance versus compliance: who owns each?",
   "Why does the notification clock make triage timestamps legal evidence?",
   "What makes a risk statement actionable?"
  ],
  "refs": [
   {
    "label": "NIST Cybersecurity Framework 2.0",
    "note": "Govern function and outcome categories"
   },
   {
    "label": "ISO/IEC 27001 overview",
    "note": "Management-system approach to controls"
   }
  ],
  "summary": {
   "keyPoints": [
    "Governance owns appetite, risk owns treatment, compliance proves controls",
    "Impact language gets funding; event IDs do not",
    "Discovery timestamps start legal clocks",
    "Tickets are audit evidence, write for a stranger"
   ],
   "next": "Next module turns to artifacts: dissecting real phishing evidence."
  }
 },
 {
  "id": "d101-04",
  "title": "Phishing Artifact Pack: Headers, URLs and Attachments",
  "mins": 22,
  "sections": [
   {
    "h": "Headers tell the journey",
    "md": "Read **Received** headers bottom-up: each hop prepends its stamp, so the lowest is closest to origin \u2014 and the earliest hops can be forged by the sender, while your own gateway stamps are trustworthy. Compare envelope MAIL FROM, header **From**, **Reply-To** and display name; BEC and spoofing live in the gaps between them. **Message-ID** domain, originating IP and HELO name should agree with the claimed sender infrastructure."
   },
   {
    "h": "Authentication results as evidence",
    "md": "SPF checks the envelope domain against authorised senders, DKIM verifies a cryptographic signature over selected headers/body, DMARC requires alignment with the visible From domain and sets policy. Read the gateway **Authentication-Results** stamp, not the sender-supplied one. Pass/pass/pass with alignment lowers spoofing likelihood but says nothing about a compromised legitimate account or a look-alike domain that authenticates perfectly as itself."
   },
   {
    "h": "URL dissection",
    "md": "Defang first (hxxp, [.]) so nobody clicks during analysis. Then split scheme, host, port, path and query: attackers hide the real host after @, in subdomains of their own domain, in punycode look-alikes, or behind open redirects and URL shorteners. Check domain age, registration privacy, hosting ASN and whether the path mimics a login route. A URL that resolves through two redirects to a credential form is a chain \u2014 record every hop."
   },
   {
    "h": "Attachment triage without detonation",
    "md": "Start with metadata: claimed versus actual file type (magic bytes), double extensions, macro presence in Office files, embedded OLE objects, PDF JavaScript/actions, archive contents and password-in-body tricks that defeat gateway scanning. Hash everything for prevalence lookups. Never open the sample on your workstation; detonation belongs in a sandbox, and your verdict can often be reached from metadata plus headers alone."
   },
   {
    "h": "The verdict pack",
    "md": "Close with a pack: defanged indicators (sender addresses, domains, URLs, hashes), authentication summary, recipient scope (who received, who clicked, who replied), mailbox search results for siblings, and actions taken (purge, block, session checks). Scope beats sample analysis: one dissected email plus a tenant-wide search is a response; one dissected email alone is a book report."
   }
  ],
  "tips": [
   "Defang before sharing indicators",
   "Read Received bottom-up",
   "Hash every attachment",
   "Search siblings before closing"
  ],
  "objectives": [
   "Parse Received chain and Authentication-Results without tooling illusions",
   "Separate envelope sender, header From, Reply-To and display-name tricks",
   "Defang and dissect URLs: host, path, parameters, redirect chains",
   "Triage attachment metadata: type mismatch, macros, embedded objects",
   "Produce a verdict pack another analyst can replay"
  ],
  "worked": {
   "scenario": "Three users report a payroll bank-details email with an attachment.",
   "steps": [
    {
     "action": "Header read",
     "detail": "From uses look-alike corp-payroll.example; DMARC fails; Reply-To points elsewhere."
    },
    {
     "action": "Attachment read",
     "detail": "Bank_Update.pdf.html is an HTML credential form, not a PDF; hash is new to the tenant."
    },
    {
     "action": "Scope search",
     "detail": "Gateway search finds 41 recipients, 2 clicks via proxy, 0 replies; purge and session checks launched."
    }
   ],
   "verdict": "Confirmed phishing: purge tenant-wide, block domains and hash, force password reset and session revocation for the two clickers, brief payroll on callback verification."
  },
  "mistakes": [
   "Trusting sender-supplied Authentication-Results stamps",
   "Calling SPF/DKIM pass \"safe\" when DMARC alignment fails",
   "Analysing one message without searching for sibling recipients"
  ],
  "practice": {
   "guided": "Dissect the artifact-pack headers: label envelope, From, Reply-To and each auth result with alignment.",
   "challenge": "Defang and split three URLs, identifying the true host in each."
  },
  "takeaway": "Replayable verdicts come from headers, alignment, URL structure and scope \u2014 in that order.",
  "intro": "A phishing verdict should be reproducible from artifacts, not vibes. This lesson dissects a complete synthetic message pack \u2014 raw headers, authentication results, URL structure and attachment metadata \u2014 the way you will in the artifact lab.",
  "prereqs": [
   "d101-03"
  ],
  "baseline": [
   {
    "context": "DMARC result",
    "normal": "Pass with From alignment",
    "suspicious": "Fail while SPF/DKIM pass for another domain",
    "note": "Alignment is the DMARC question"
   },
   {
    "context": "Attachment type",
    "normal": "Extension matches magic bytes",
    "suspicious": "PDF-named HTML or double extension",
    "note": "Hash and check prevalence"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Headers alone do not prove any recipient clicked or entered credentials."
   }
  ],
  "evidence": [
   {
    "label": "Synthetic phishing message headers (artifact pack A)",
    "source": "Gateway message trace (SIMULATED training data) \u2014 synthetic training data",
    "kind": "email",
    "content": "From: \"Payroll Team\" <payroll@corp-payroll.example>\nReply-To: helpdesk@secure-mail.example\nReturn-Path: <bounce@mailer-7.example>\nAuthentication-Results: spf=pass smtp.mailfrom=mailer-7.example; dkim=pass header.d=mailer-7.example; dmarc=fail header.from=corp-payroll.example\nSubject: Action required: verify bank details\nAttachment: Bank_Update.pdf.html (text/html, 18 KB)",
    "proves": "Look-alike domain authenticates as itself while DMARC alignment with the visible From fails; attachment is HTML, not PDF.",
    "doesNotProve": "Headers alone do not prove any recipient clicked or entered credentials."
   }
  ],
  "interview": [
   "Why can SPF and DKIM pass while DMARC fails?",
   "Which Received hops can a sender forge?",
   "What does a verdict pack contain beyond the sample?"
  ],
  "refs": [
   {
    "label": "RFC 7489 \u2014 DMARC",
    "note": "Alignment and policy mechanics"
   },
   {
    "label": "RFC 5322 \u2014 Internet Message Format",
    "note": "Header semantics"
   }
  ],
  "summary": {
   "keyPoints": [
    "Your gateway stamps are evidence; sender stamps are claims",
    "Alignment, not mere pass, is the DMARC question",
    "Metadata often convicts attachments without detonation",
    "Scope search turns analysis into response"
   ],
   "next": "Next, the same pack at campaign scale: clustering and response."
  }
 },
 {
  "id": "d101-05",
  "title": "Phishing Campaign Clustering and Response",
  "mins": 20,
  "sections": [
   {
    "h": "Clustering signals",
    "md": "Campaigns share fingerprints: sending infrastructure and ASN, look-alike domain patterns, lure themes, attachment hashes or HTML kit structure, URL path templates and send-time bursts. Cluster on several weak signals rather than one strong one \u2014 attackers rotate domains faster than kits. A cluster record lets you purge variants you have not individually read and predict the next wave target list."
   },
   {
    "h": "Exposure funnel",
    "md": "Count the funnel honestly: sent, delivered past gateway, opened (unreliable), clicked (proxy/EDR evidence), replied, and credential-submitted (IdP anomalies, impossible travel, new MFA method). Each stage shrinks and each stage needs a different action. Reporting \"41 targeted, 2 clicked, 0 confirmed submissions, sessions revoked for both\" beats \"phishing blocked\" every time."
   },
   {
    "h": "Response sequence",
    "md": "Order matters: preserve a sample and headers, search scope, purge delivered copies, block domains/URLs/hashes at gateway and proxy, then handle people \u2014 password reset plus session/token revocation for clickers and submitters, MFA method review, mailbox rule audit. Blocking before searching loses visibility into who was targeted; resetting passwords without revoking sessions leaves stolen tokens alive."
   },
   {
    "h": "Follow-on fraud hunting",
    "md": "Credential theft monetises through mailbox rules (auto-forward, hide replies), payment diversion, MFA fatigue and helpdesk social engineering. After any confirmed submission, audit inbox rules, forwarding, delegates, recent payee changes and helpdesk tickets for that identity. BEC often begins weeks after the phish, so link the campaign record to identity monitoring rather than closing at purge."
   },
   {
    "h": "Metrics that improve defence",
    "md": "Track per campaign: time to first report, time to purge, click rate, submission rate, repeat clickers, and which control failed (gateway, DMARC policy, user reporting). Trend them; a falling report time is a culture win worth funding. Feed indicators to detection engineering so the next variant alerts on infrastructure before users report it."
   }
  ],
  "tips": [
   "Preserve a sample before purging",
   "Search by kit, not only sender",
   "Audit mailbox rules after submissions",
   "Report time-to-purge per campaign"
  ],
  "objectives": [
   "Cluster messages by infrastructure, lure, payload and timing",
   "Measure exposure: delivered, clicked, replied, credential-submitted",
   "Sequence purge, block, reset and session revocation correctly",
   "Hunt for mailbox rules and follow-on fraud after credential theft",
   "Report campaign metrics leadership can compare over time"
  ],
  "worked": {
   "scenario": "The payroll lure returns next morning from a fresh domain with the same HTML kit.",
   "steps": [
    {
     "action": "Cluster match",
     "detail": "Kit structure and lure match PH-2027-014; treat as campaign wave two, not a new mystery."
    },
    {
     "action": "Pre-emptive purge",
     "detail": "Search by kit hash and path template finds 17 delivered before user reports arrive."
    },
    {
     "action": "Identity watch",
     "detail": "Previous clickers show no rules, no MFA changes, no anomalous sign-ins in 24h."
    }
   ],
   "verdict": "Campaign contained faster than wave one; detection rule proposed on kit path template and look-alike domain pattern."
  },
  "mistakes": [
   "Closing at purge without identity follow-on checks",
   "Password reset without session revocation",
   "Counting blocked messages while ignoring delivered exposure"
  ],
  "practice": {
   "guided": "Cluster six message summaries into campaigns and justify each grouping signal.",
   "challenge": "Build the exposure funnel for a campaign from gateway, proxy and IdP counts."
  },
  "takeaway": "Campaign thinking converts forty tickets into one response with a funnel, a sequence and a trend.",
  "intro": "One phish is an incident; forty variants are a campaign with infrastructure, timing and a target list. This lesson clusters messages into campaigns and runs the response sequence that actually reduces harm.",
  "prereqs": [
   "d101-04"
  ],
  "baseline": [
   {
    "context": "Click rate",
    "normal": "Low single digits, fast reporting",
    "suspicious": "Rising clicks, slow first report",
    "note": "Compare per campaign, not per message"
   },
   {
    "context": "Mailbox rules post-phish",
    "normal": "None created",
    "suspicious": "Auto-forward or hide-reply rule appears",
    "note": "Audit rules for every submitter"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Zero confirmed submissions is bounded by IdP visibility, not certainty."
   }
  ],
  "evidence": [
   {
    "label": "Campaign cluster summary from gateway search",
    "source": "Email security console export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "email",
    "content": "cluster=PH-2027-014 lure=payroll-bank-update variants=6 domains=corp-payroll.example, payroll-verify.example\nsent=312 delivered=41 clicked=2 submitted=0 (no IdP anomaly)\nkit=html-form-v3 attachment_hash=9f2c\u2026a41b send_window=07:58-08:04 UTC",
    "proves": "One kit and lure across rotating domains; exposure funnel is small but real.",
    "doesNotProve": "Zero confirmed submissions is bounded by IdP visibility, not certainty."
   }
  ],
  "interview": [
   "Why cluster on kit structure instead of domain alone?",
   "What order do purge, block and reset happen in, and why?",
   "Which metric proves user reporting culture is improving?"
  ],
  "refs": [
   {
    "label": "MITRE ATT&CK T1566 \u2014 Phishing",
    "note": "Technique variants and sub-techniques"
   },
   {
    "label": "CISA Phishing Guidance",
    "note": "Defence and response recommendations"
   }
  ],
  "summary": {
   "keyPoints": [
    "Kits persist longer than domains; cluster on both",
    "The funnel, not the block count, measures harm",
    "Revoke sessions with every reset",
    "BEC follow-on hunting outlives the purge"
   ],
   "next": "Next, vulnerability language every analyst needs for prioritisation."
  }
 },
 {
  "id": "d101-06",
  "title": "Vulnerability Language: CVE, CVSS and Exposure",
  "mins": 18,
  "sections": [
   {
    "h": "CVE records without panic",
    "md": "A CVE ID names a specific flaw in specific products and versions. First questions: do we run it, which version, is it reachable, and is a fix or workaround available? Scanner output that matches a banner but not the vulnerable build is a false positive to document, not patch blindly. Keep the CVE, asset, version evidence and reachability in one ticket line."
   },
   {
    "h": "CVSS is a vector, not a verdict",
    "md": "CVSS scores severity from attack vector, complexity, privileges, user interaction and impact to confidentiality, integrity and availability. A 9.8 requiring local access may matter less than a 7.5 remotely exploitable on your VPN gateway. Read the vector string, note temporal factors (exploit maturity, remediation level) and environmental ones (asset criticality). Quoting only the number hides the reasoning an auditor or engineer needs."
   },
   {
    "h": "Exploit status changes urgency",
    "md": "Proof-of-concept code, weaponised exploit kits and confirmed in-the-wild exploitation are different worlds. Catalogues of known exploited vulnerabilities and exploitation-probability scores exist precisely because most CVEs are never exploited. When a flaw is both exploited and exposed on your estate, the conversation shifts from patch window to incident-style urgency with compensating controls until fixed."
   },
   {
    "h": "Exposure and compensating controls",
    "md": "Internet-facing, identity-adjacent and data-rich assets outrank isolated lab systems at equal score. Segmentation, WAF rules, disabled features and EDR coverage can reduce real risk while patching proceeds \u2014 document them as compensating controls with expiry dates, not permanent excuses. Conversely, a \"low\" flaw chained with others (info leak plus auth bypass) can exceed its score."
   },
   {
    "h": "Analyst role in the patch loop",
    "md": "SOC contributes threat context: exploitation attempts in logs, scanning patterns against the flaw, and validation that fixes landed (rescan, version evidence). Feed scanner findings into detection: hunt for exploitation signatures against unpatched assets. Close the loop by confirming exposure actually dropped, not merely that a ticket was marked done."
   }
  ],
  "tips": [
   "Quote the vector, not only the score",
   "Check build, not banner",
   "Hunt probes against unpatched assets",
   "Expire compensating controls"
  ],
  "objectives": [
   "Read a CVE record and identify affected product and versions",
   "Decompose a CVSS vector instead of quoting only the score",
   "Separate severity, exploitability and exposure in prioritisation",
   "Recognise scanner false positives and compensating controls",
   "Escalate internet-facing exploited flaws with evidence"
  ],
  "worked": {
   "scenario": "A 9.8 gateway CVE is published Monday; by Tuesday probes appear in WAF logs.",
   "steps": [
    {
     "action": "Exposure check",
     "detail": "Gateway is internet-facing and on the vulnerable build; fix exists."
    },
    {
     "action": "Exploitation check",
     "detail": "Probes present, no successful admin logons or config changes found."
    },
    {
     "action": "Escalation",
     "detail": "Emergency patch window requested with impact statement; WAF virtual-patch rule deployed meanwhile."
    }
   ],
   "verdict": "Treated as urgent exposure, not routine patching: patched within 24h, hunted for exploitation artefacts, rescan confirmed closure."
  },
  "mistakes": [
   "Prioritising by CVSS number alone",
   "Ignoring reachability and asset criticality",
   "Marking patched without rescan evidence"
  ],
  "practice": {
   "guided": "Rank five findings using score, exploit status and exposure; defend the order.",
   "challenge": "Decompose a CVSS vector into plain-English attack requirements."
  },
  "takeaway": "Severity times exploitability times exposure is the priority equation to argue with. That habit is what separates a defensible verdict from a guess.",
  "intro": "Analysts who can read vulnerability data prioritise better and argue with scanners productively. This lesson builds the vocabulary \u2014 CVE, CVSS, exploit status and exposure \u2014 that the deeper SOC-201 module turns into a programme.",
  "prereqs": [
   "d101-05"
  ],
  "baseline": [
   {
    "context": "Patch priority",
    "normal": "Exploited + exposed first",
    "suspicious": "Score-only ordering",
    "note": "Combine exploit status and reachability"
   },
   {
    "context": "Scanner finding",
    "normal": "Version evidence confirms vulnerable build",
    "suspicious": "Banner match only",
    "note": "Verify build before emergency change"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Probes do not prove successful exploitation; check auth and config-change logs."
   }
  ],
  "evidence": [
   {
    "label": "Scanner finding with exploitation context",
    "source": "Vulnerability scanner export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "other",
    "content": "asset=vpn-gw-02.corp.example cve=CVE-2026-41001 cvss=9.8 vector=CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H\nexploit=known-exploited, public PoC  exposure=internet-facing  fix=vendor patch available\nlog_evidence=214 probe requests to /dana-na/ in 24h from 37 sources",
    "proves": "Remotely exploitable, known-exploited flaw on an internet gateway with active probing.",
    "doesNotProve": "Probes do not prove successful exploitation; check auth and config-change logs."
   }
  ],
  "interview": [
   "Why can a 7.5 outrank a 9.8?",
   "What evidence proves a scanner finding is a false positive?",
   "What is a compensating control and when does it expire?"
  ],
  "refs": [
   {
    "label": "FIRST CVSS v3.1 Specification",
    "note": "Vector definitions and scoring"
   },
   {
    "label": "CISA Known Exploited Vulnerabilities Catalog",
    "note": "Exploitation-confirmed prioritisation"
   }
  ],
  "summary": {
   "keyPoints": [
    "CVE plus version plus reachability equals a real finding",
    "Read the vector; the number hides requirements",
    "Known exploitation plus exposure means urgency",
    "Rescan evidence closes findings, tickets do not"
   ],
   "next": "SOC-201 deepens this into EPSS, SBOM and scanning operations."
  }
 }
]
