// ============================================================
// CyberRange SOC — Academy 4.0 course expansion · SOC-101
// 11 new L1 lessons: security foundations, identity/AD basics,
// practical SIEM craft, email authentication, web attacks,
// malware & ransomware, vulnerabilities, social engineering,
// OSINT enrichment and safe triage tooling.
// ============================================================
import type { TrackLesson } from './academy-types'
import type { LessonInsertion } from './academy-lesson-insert'

export const L1X_EXPANSION: LessonInsertion[] = [
  {
    after: 'l1-02',
    lessons: [
      {
        id: 'l1-16',
        title: 'Security fundamentals: the CIA triad, AAA and defense in depth',
        mins: 12,
        objectives: [
          'Explain the CIA triad and match each property to a concrete SOC alert',
          'Map authentication, authorization and accounting onto real log events',
          'Classify controls as preventive, detective or corrective with examples',
          'Estimate risk from threat, vulnerability and impact on a likelihood and impact matrix',
          'Write the one-sentence CIA impact statement every ticket deserves',
        ],
        sections: [
          { h: 'The CIA triad: three questions for every alert', md: `Security has exactly three outcomes an attacker can steal from you, and every alert you will ever triage attacks one of them. **Confidentiality** means only authorized people can read data. The classic SOC case is business email compromise: the attacker quietly reads a finance mailbox for weeks, learns invoice rhythms and vendor names, and nothing visibly breaks — the crime is the reading. **Integrity** means data is trustworthy and unmodified. Picture a pending invoice PDF edited on a shared drive: the amount changes from 4,200 to 42,000 euro and the IBAN is swapped; the file still opens, the preview looks normal, and the payment leaves on schedule. **Availability** means data is usable when the business needs it. Ransomware is the headline case: the files still exist, encrypted, but the company cannot function.

- Confidentiality is attacked by **reading**: mailbox access, database dumps, screen scraping.
- Integrity is attacked by **changing**: invoice tampering, log wiping, config edits.
- Availability is attacked by **denying**: encryption, deletion, DDoS, wipers.
- One incident can violate all three at once; ransomware with exfiltration does exactly that.

Before you touch a tool, ask which property the alert is about. It disciplines your thinking, and it is the sentence your ticket will be judged by.` },
          { h: 'AAA: the identity backbone behind your logs', md: `Almost every log line you will read is one of three identity verbs. **Authentication** proves who (or what) is at the door: password, smartcard, MFA push. In Windows logs, event **4624** is a successful logon and **4625** is a failure — the pair you will read more than any other. **Authorization** decides what an authenticated identity may do: file permissions, app roles, group membership. You see its edges in access-denied events, and you see its changes when group membership is modified (events **4728** global, **4732** local, **4756** universal). **Accounting** records what the identity actually did — the trail of 462x-style events: logons, logoffs (**4634**), explicit-credential use (**4648**), special privileges assigned at logon (**4672**).

Why care? Because when an alert fires, AAA tells the story: who authenticated (4624), what they were allowed to do (their groups), and what they did (the accounting trail). If any leg is missing — no logon event for the user who supposedly acted — you have either a logging gap or something worth escalating. Say which one in the ticket.` },
          { h: 'Defense in depth and the three control types', md: `No single control survives contact with a real attacker, so mature environments layer them — **defense in depth**. An email gateway blocks most phishing; the one message that slips through meets EDR on the endpoint; if the payload steals a password, MFA blocks its replay; and if everything fails, offline backups are the layer that saves the company from ransomware. Each layer assumes the previous one failed. When you triage, you are usually looking at a layer that **did** fail — asking which layers this activity got past, and which layer caught it, is how you judge severity.

Controls also have types, and the distinction matters in every ticket:

| Control type | Job | Example |
| --- | --- | --- |
| **Preventive** | Stop the act from happening | MFA on the VPN, a firewall block, disabling macros |
| **Detective** | Reveal what happened | A SIEM correlation rule, an EDR behavioral alert, an IDS signature |
| **Corrective** | Restore the desired state | Restoring from backup, resetting passwords, emergency patching |

The SOC is a detective control that triggers corrective ones. That is your role in the architecture, and it is why your documentation quality decides how fast correction happens.` },
          { h: 'Risk: threat, vulnerability and impact', md: `Risk is not a feeling; it is a product. **Risk = threat × vulnerability × impact**: an attacker who wants in (threat), a weakness they can use (vulnerability), and something of value that gets hurt (impact). Remove any factor and the risk collapses — no attacker, no weakness, or nothing to lose. In tickets you will reason with the simplified **likelihood × impact matrix**: likelihood on one axis, impact on the other, and the cells drive priority. A wormable VPN flaw with a public exploit is high likelihood and high impact — the top-right cell that jumps every queue it enters.

Two design principles shrink risk continuously, and you will see their absence in alerts. **Least privilege** says an identity gets only the access its job needs — the help-desk intern does not need Domain Admins to reset passwords. **Separation of duties** splits risky powers across people: whoever creates a vendor in the payment system should never also be the one who approves the payment. When one account can do both, you are looking at the exact fraud path an attacker or a dishonest insider will walk.` },
          { h: 'The sentence every ticket should contain', md: `Every alert maps to a CIA violation, and the mapping is the first line of impact your reader sees. Learn to write it mechanically, then let judgment refine it: "This alert suggests a potential **availability** violation on FILE-01: mass file modification consistent with ransomware could deny the finance team access to their shares." One sentence, three parts — the property violated, the asset, and the business consequence.

Why it matters on shift: severity and priority are argued from impact, not from technique. "PowerShell encoded command" is a technique; "possible confidentiality violation via credential dumping on a domain controller" is an impact. Managers, L2 and IR leads decide with the second sentence. If you cannot write the sentence, you do not yet understand the alert — which is itself a signal to dig deeper or to ask.

- Template: "This alert suggests a potential **[property]** violation on **[asset]**: **[behavior]** could **[business consequence]**."
- If two properties apply, name both: ransomware is availability first, confidentiality second when exfiltration is suspected.` },
        ],
        tips: [
          'Before opening a tool on any alert, say aloud which CIA property is being violated — if you cannot, you have not understood the alert yet.',
          'Severity is argued from impact, not technique. Translate every technique into a CIA sentence before you assign priority.',
          'Ask which defensive layer caught the alert and which layers the activity already defeated — that one question is your severity argument.',
        ],
        worked: {
          scenario: 'At 02:14 UTC the SIEM raises a High alert: mass file modification on FILE-01, the file server hosting the finance and payroll shares. The EDR reports 312 files renamed across two shares in under three minutes, a vssadmin delete shadows command executed at 02:11, and a file named RESTORE-FILES.txt has appeared in three directories. Payroll runs at 06:00 and depends on those shares.',
          steps: [
            { action: 'Read the alert card, confirm the behavior in raw EDR telemetry rather than trusting the alert title, and name the CIA properties in play before you touch any containment tool or write a single word of ticket narrative.', detail: 'The raw process tree shows a powershell.exe child spawning from an unknown parent at 02:09, the vssadmin shadow-copy deletion at 02:11, then the rename wave from 02:12. Availability is clearly violated: payroll loses its shares at 06:00. Integrity is in question for every renamed file. Confidentiality is unknown — nothing yet proves files left the environment, and that distinction shapes everything downstream, including whether lawyers eventually care.' },
            { action: 'Judge which defensive layers failed and which layer finally caught the activity, because that short list is both your severity argument and the feedback the control owners will need once the incident is contained.', detail: 'The email gateway question — how the actor got initial access — cannot be answered yet. EDR caught the behavior at the mass-modification stage, which means minutes of earlier activity (recon, credential use, backup tampering) may sit unexamined in the SIEM. No MFA or identity alert fired, suggesting either a stolen valid session or a service context. Each failed layer is a scoping question, not a footnote.' },
            { action: 'Take the L1 containment actions the runbook gives you: isolate FILE-01 through the EDR network-containment action and open the incident channel immediately, and resist any urge from bystanders to power the server off.', detail: 'EDR isolation cuts the encryption process off from any operator and from other hosts while keeping memory alive for forensics. Powering off destroys volatile evidence — the process list, injected code, and sometimes the encryption keys themselves. Notify the SOC lead and the infrastructure owner in the incident channel with the one-line impact sentence already drafted; payroll at 06:00 is the business clock you are racing.' },
            { action: 'Write the ticket impact sentence using the CIA template before you enumerate any evidence, so that every downstream reader — L2, the IR lead, the payroll manager — receives impact first and technique second, in that order.', detail: 'Draft: "Availability violation on FILE-01: ransomware-pattern mass modification threatens payroll processing at 06:00; integrity of 312 renamed files is in question; confidentiality impact unknown pending exfiltration review." That single sentence tells the IR lead what to protect, tells payroll whom to call, and frames the forensic questions — and no technique name appears in it, because none is needed yet.' },
            { action: 'Escalate with the unknowns stated explicitly and clearly, because an honest list of what you could not verify in twenty minutes is far more useful to L2 than a tidy narrative that quietly overclaims certainty.', detail: 'State plainly: initial access unknown, actor identity unknown, exfiltration unproven — no large outbound transfer has been confirmed, only that the proxy shows an 8 GB upload window needing review. Sibling hosts unverified: the fleet-wide sweep for the same rename pattern and process hash is L2 work with your queries attached. The escalation closes with containment status and the payroll deadline.' },
          ],
          verdict: 'This is a true positive ransomware case in progress: availability is actively violated on FILE-01, integrity of the renamed files is in question, and confidentiality impact is unknown. Containment succeeded via EDR isolation with memory preserved, the escalation carries a CIA-mapped impact sentence, and payroll was warned before 06:00. What remains unknown: whether data was copied out before encryption (the 8 GB proxy upload window is unreviewed), how the actor gained initial access, whether sibling file servers are affected, and whether backups are intact and untampered — each unknown is listed as a next action for L2 rather than guessed at.',
        },
        mistakes: [
          'Writing tickets in technique language only. "PowerShell encoded command" tells L2 nothing about impact; the CIA sentence is what severity and priority decisions are made from.',
          'Treating a single preventive control as a security posture. "We have antivirus" answers nothing about detection, recovery or the layers behind it — the alert queue proves the gaps daily.',
          'Confusing authentication with authorization in tickets. A 4624 proves a logon, not permission; group membership and access checks are separate evidence you must actually pull.',
        ],
        practice: {
          guided: 'Re-walk the FILE-01 investigation and, at each of the five steps, write down which CIA property was being established, violated or left unknown at that moment. Then rewrite the verdict paragraph using the three parts of the impact template — property, asset, consequence — and check that your version still names every unknown the original verdict names.',
          challenge: 'A Medium alert reports a service account querying the HR database at 50 rows per second at 22:40, something it has never done in 14 months of history. Without touching a tool, draft: the CIA properties in play with your reasoning, the two defensive layers whose behavior you would want to check, the risk factors as threat, vulnerability and impact, and the one-sentence impact statement you would open the ticket with.',
        },
        takeaway: 'On shift, the CIA triad is the fastest quality check you own: every alert you touch gets named as a confidentiality, integrity or availability event before it gets a severity. The AAA mapping tells you where the identity story lives in logs, and defense in depth tells you how to argue severity by counting failed layers. Write the impact sentence in every ticket — the property, the asset, the consequence — because that one line is what L2, the IR lead and the business read first, and it is the habit that separates a triage analyst from an alert clicker.',
      },
      {
        id: 'l1-17',
        title: 'Thinking like a defender: threat actors, attack surface and the defender\'s dilemma',
        mins: 11,
        objectives: [
          'Profile the five threat actor categories and rank their triage urgency',
          'Distinguish attack surface from attack vector with modern examples',
          'Explain the defender\'s dilemma and why asymmetry shapes SOC work',
          'Apply a baseline mindset to separate normal from suspicious activity',
          'Argue why a single control such as antivirus is not a security posture',
        ],
        sections: [
          { h: 'Who is on the other end: threat actor categories', md: `Every alert was caused by someone, and who it was changes your urgency, your scoping and your language. **Script kiddies and opportunistic scanners** run mass internet scans for anything open — RDP with a weak password, an unpatched VPN. Loud, sloppy, common; your blocked-attack alerts are mostly them. **Hacktivists** want attention or disruption, usually defacement or DDoS, and target you for who you are. **Organized cybercrime** is a business: ransomware crews, initial-access brokers, BEC gangs — patient, tooling-heavy, and the source of most incidents a SOC escalates. **Insiders** are negligent (click, oops) or malicious (the departing engineer, the USB full of secrets); their advantage is legitimate access, so the alert looks like normal work until you check intent. **Nation-state APTs** are quiet, funded and persistent; you usually see only their debris — a strange service on one host, unusual Kerberos traffic, a certificate nobody remembers issuing.

- Urgency by actor: opportunistic noise you tune out fast; targeted crime you hunt; insiders you investigate quietly; APT debris you treat as a full incident.
- Clues to actor class: tooling sophistication, target selection, timing, and how loud the activity is.` },
          { h: 'Attack surface versus attack vector', md: `**Attack surface** is everything an attacker could touch: every internet-facing IP and port, every VPN appliance, every exposed storage bucket, every mailbox that can receive phishing, every employee who can answer a phone. It is a property of **you**. **Attack vector** is the specific route an attacker actually used: the phish that landed in the payroll mailbox, the CVE exploited on the VPN appliance, the leaked access key on the exposed bucket. It is a property of **the incident**.

The distinction drives real triage work. When an alert lands you are seeing one vector; your job includes asking what surface it entered through, because the surface implies siblings: a phished mailbox means every mailbox was reachable; an exploited VPN appliance means every user tunneling through it is in scope; an exposed bucket means the audit question is who else found it first. Map the surface early or you will scope the incident one host at a time for a week.

- Modern surface staples: VPN and remote-access appliances, cloud storage, email, exposed management consoles, third-party SaaS.
- The vector names the door; the surface names the building.` },
          { h: 'The asymmetry problem: one gap is enough', md: `Security is unfair by construction. The attacker needs **one** unpatched host, one reused password, one distracted user. You must defend **every** host, every credential, every user, every day — and a single miss can lose the game. This asymmetry, the defender's dilemma, explains most of your job's shape: why the SOC exists (prevention eventually fails), why detection matters (collapsing the time after the inevitable failure), and why "we have antivirus" is not a posture. Antivirus is one lock on one door of a building with thousands of doors, several of which are being knocked on right now.

The practical consequences for L1 work:

- You will never see every attack. Work coverage, not perfection: which log sources exist, which are missing, which assets are blind.
- Assume any single control can fail. When you read a detection rule, ask what would catch the same activity if this rule never fired.
- Prioritize by exposure: internet-facing and high-privilege assets first, because that is where asymmetric attackers go first.` },
          { h: 'Prevention versus detection: what the SOC owns', md: `Prevention tries to stop the act: patching, firewalls, MFA, email gateways, disabling macros. Detection watches for the act or its traces: SIEM rules, EDR behavior analytics, honeypots, canary files. They are different jobs with different teams and different metrics, and the SOC — your SOC — **owns detection and response**. Prevention belongs to IT operations, identity teams and engineering; you are the layer that notices when prevention failed, scopes the damage, and triggers recovery.

The mindset shift matters for triage quality. A prevention mindset asks "was it blocked?" — and if the firewall says yes, the ticket closes. A detection mindset asks "what happened around the block?" — because a blocked exploit attempt proves someone was probing that surface, and the real question is whether they succeeded **before** the block existed, from another address, or on a sibling host. Closed-as-blocked without that question is how real intrusions get missed for months.` },
          { h: 'Baseline: your actual superpower', md: `The strongest triage question is not "is this malicious?" but "**is this normal here?**" A developer compiling code at 02:00 is baseline for a dev workstation and alarming on a reception kiosk. An outbound 2 GB upload to a cloud vendor can be a nightly backup or staged exfiltration — the baseline decides which. Build your sense of the environment's normal deliberately: business hours per region, which hosts talk to which, what the EDR agent's legitimate beacon looks like, which accounts log in at night, what quiet looks like on your file servers.

Baselines come from three places: documentation (the asset inventory, architecture diagrams), history (search the same host or user across 30 days — you are looking for the first time this behavior appeared), and fleet comparison (do the other 200 hosts do this?). Every true positive you will ever catch is, at heart, a baseline violation you can articulate — which is why the strongest line in any ticket is "first occurrence in 30 days for this host".` },
        ],
        tips: [
          'When you inherit a quiet queue, spend the dead time learning baseline: pick one host and read its last 24 hours of logons and processes until boring becomes recognizable.',
          'Triage urgency tracks actor class more than alert severity. Tune out scanner noise fast; treat anything that smells targeted or quiet as urgent regardless of the label.',
          'Every blocked attack is a question, not an answer: who was probing, what surface were they after, and did anything succeed before the block existed?',
        ],
        worked: {
          scenario: 'At 02:07 UTC the SIEM raises a Medium alert on DEV-ENG-07, a developer workstation: sustained outbound connections to a mining-pool domain over Stratum-style traffic on port 3333, CPU pinned at 94 percent for three hours, and the connecting process is a binary named updhost.exe in the user temp folder. The host belongs to an engineer hired two months ago who has a reputation for working late.',
          steps: [
            { action: 'Establish what the behavior is and what it is not before guessing at motive, because the whole game in this alert is actor attribution and every claim you make about who is behind it must rest on evidence you can paste.', detail: 'Crypto-mining is confirmed by the evidence shape: Stratum-style traffic on port 3333, sustained max CPU, a temp-folder binary. What it is not, so far: data theft (no unusual outbound volumes), ransomware (no file modification), credential theft (no LSASS access from unusual processes). The class of incident is resource abuse; the actor behind it is the open question that decides urgency.' },
            { action: 'Ask the baseline questions that separate opportunistic compromise from insider action: when exactly did this start, is any of it normal for this engineer, and does any other host in the fleet show the same binary or the same pool domain?', detail: 'History search shows the binary first appeared on DEV-ENG-07 nine days ago — the night after a firewall change briefly opened outbound 3333 fleet-wide by mistake and was reverted the next morning. The engineer has no prior crypto-related tickets, and a fleet-wide hash sweep returns zero other hosts. Baseline says: new behavior on one host, with no pattern of personal mining in his history.' },
            { action: 'Attribute the actor class from the entry evidence you can find, because mining installed by an outsider means a compromised host and mining installed by the user means a policy violation — two escalations with completely different urgency.', detail: 'EDR process history shows the binary arriving via a browser download at 01:52, inside a session authenticated as the engineer with his own SSO cookie — no remote logons, no exploited service, no stolen-credential shape. Software inventory shows dev tools but no mining software ever installed before. The evidence leans toward the engineer installing a miner himself, possibly assuming nobody watches a dev box at night.' },
            { action: 'Adjust urgency and scoping to match the actor class you settled on, because the response to a compromised host and the response to an insider policy violation share almost nothing except the containment button you press first.', detail: 'Had this been opportunistic exploitation of the firewall window, the scope would be the entire fleet and the urgency Critical — every host that could reach port 3333 that night would need a sweep. As an insider case the scope is one host, the urgency stays Medium, the runbook switches to isolate, preserve evidence, and involve the manager and HR — and the ticket language changes from attacker to employee.' },
            { action: 'Document the attribution together with its evidence and its confidence level, explicitly naming what finding would change your mind, because actor attribution written without caveats is how SOCs get embarrassed later.', detail: 'The ticket states: attributed to the local user with medium-high confidence, based on the authenticated session at download time, the absence of remote logons or exploitation, and zero fleet spread; confidence would drop if forensics finds the browser session was hijacked or the SSO cookie replayed. The binary hash, the pool domain and the download URL go into the ticket as indicators for watchlist coverage.' },
          ],
          verdict: 'Medium true positive: unauthorized crypto-mining on DEV-ENG-07, attributed with medium-high confidence to the local engineer rather than an external actor, based on the authenticated download session, the absence of any exploitation or remote-access evidence, and zero fleet spread. Containment is EDR isolation pending a rebuild; the manager-and-HR path replaces the IR path. What remains unknown: whether the engineer acted alone or was socially prompted to install it, whether the same download link was sent to other employees, and whether any production credentials from the dev environment were accessible to the mining process — each is listed as a follow-up, not assumed away.',
        },
        mistakes: [
          'Escalating every scanner blip as an attack. Mass internet scanning is background radiation; learn which of your assets are exposed and treat blocked scans as tuning input, not incidents.',
          'Scoping an incident by the vector alone. The vector names one door; the surface — every mailbox, every VPN user, every sibling host — is the honest scope until evidence shrinks it.',
          'Answering "we have antivirus" when asked about defenses. A posture is layered controls plus detection plus recovery; one tool answers nothing, and the queue proves it daily.',
        ],
        practice: {
          guided: 'Re-walk the DEV-ENG-07 mining case and write, for each of the five steps, which single piece of evidence did the most work toward attribution. Then flip the case: list the three findings that would have pointed to opportunistic exploitation instead of insider action, and state how the urgency and the scope statement would change under each finding.',
          challenge: 'You receive a Medium alert: a reception-area kiosk is making DNS queries for a random-looking domain every 40 seconds at 03:30, something no other kiosk does. Draft your actor-class hypotheses ranked by likelihood, the baseline checks that would discriminate between them, the attack surfaces you would scope for each hypothesis, and the one sentence you would write in the ticket about what remains unknown.',
        },
        takeaway: 'On shift, every alert has an author, and guessing the author class — opportunist, criminal crew, insider, nobody — is what turns alert triage into defense. The asymmetry means you will never cover everything, so coverage, exposure and baseline become your working tools: know what is exposed, know what normal looks like, and treat every blocked attack as a question about the surface behind it. And never let "we have antivirus" pass as a security answer in a ticket, a meeting or an interview — layered controls with detection and recovery is the only honest sentence.',
      },
    ],
  },
  {
    after: 'l1-04',
    lessons: [
      {
        id: 'l1-18',
        title: 'Identity and Active Directory basics for analysts',
        mins: 13,
        objectives: [
          'Explain why identity is the modern perimeter and what that means for alerts',
          'Distinguish user, service and machine accounts in Windows logs on sight',
          'Describe domains, OUs, domain controllers and the Global Catalog in analyst terms',
          'Differentiate Kerberos from NTLM logons and name the golden ticket risk',
          'Recall the key AD event IDs including 4624, 4768, 4769, 4720 and 4728',
        ],
        sections: [
          { h: 'Identity is the modern perimeter', md: `The old perimeter — one firewall around one office — died when work moved to laptops, clouds and home networks. What survived as the real control plane is **identity**: who can authenticate, what they can reach, from which device. Attackers noticed the same shift and largely stopped breaking operating systems; they **log in** instead, with phished passwords, stolen session tokens and abused service accounts.

Look at a realistic L1 queue: impossible travel, MFA fatigue, suspicious sign-in, new device, password spray, service account anomalies — almost every alert is an identity alert wearing a different hat. The practical consequence for you: the **user field is your primary pivot**. When any alert lands, the questions that classify it fastest are identity questions — who is this account, is this normal for it, what groups does it hold, and where else has it authenticated today. Get comfortable reading identity telemetry and most of the queue becomes legible.` },
          { h: 'Accounts, groups and the shape of AD', md: `Active Directory calls every authenticating thing an **account**, and the three shapes behave differently in logs. **User accounts** belong to people (j.moreau). **Service accounts** belong to software (svc_backup, svc_sql): non-interactive by design, often configured with passwords that never expire, and frequently more privileged than they need to be. **Machine accounts** are created when a host joins the domain: WS-FIN-04$ — the trailing **dollar sign** is the giveaway, one per domain-joined computer, and a machine account in a weird place (an interactive logon, a remote share access from a host that should be idle) is always worth a second look.

**Groups** bundle accounts for authorization, and **nesting** means a group can contain groups — so "who is really in Domain Admins" requires the **expanded** membership, not the direct list. The directory itself: a **domain** (corp-finance.com) holds all objects; **OUs** are containers used to apply policy; **domain controllers** are the servers that answer authentication; the **Global Catalog** is the forest-wide index (ports 3268/3269) that answers "does this exist anywhere" queries.

| Object | Looks like | Analyst note |
| --- | --- | --- |
| User | j.moreau | Your primary pivot field |
| Service | svc_backup | Non-interactive; often overprivileged |
| Machine | WS-FIN-04$ | Trailing dollar; one per joined host |
| Group | Domain Admins | Membership changes are alert-worthy |` },
          { h: 'Kerberos versus NTLM: what L1 needs', md: `Windows domains authenticate two ways, and you need both at triage depth. **Kerberos** is the default: the client asks a domain controller for a ticket-granting ticket (**event 4768**), then exchanges it for service tickets (**4769**) to reach file shares, SQL and mail. The concept that matters: **logon once, carry tickets** — reusable proof that stops at the domain controller knowing who you are. A fleet-wide storm of 4768 events at 08:30 on Monday is everyone logging in; that is baseline, not an attack.

The named worst case is the **golden ticket**: an attacker who steals the KRBTGT account hash can forge ticket-granting tickets at will — arbitrary users, arbitrary lifetimes — and nothing short of resetting the KRBTGT password (twice, historically) closes the door. You will not catch one at L1, but you must know the name and why the response is so drastic.

**NTLM** is the older challenge-response protocol: event **4776** on the domain controller, logons that work everywhere including places Kerberos does not reach. Why NTLM matters at triage: its exchanges can be replayed, it is the natural shape of pass-the-hash, and a service account suddenly authenticating via NTLM from a host it has never used is a pivot point you should never ignore.` },
          { h: 'The event IDs you will live in', md: `A short list of Windows event IDs carries most AD triage. Learn them as pairs and patterns, not as a table to memorize once:

| Event ID | Meaning | Triage note |
| --- | --- | --- |
| **4624** | Successful logon | Check logon type: 2 interactive, 3 network, 10 RDP |
| **4625** | Failed logon | Patterns (sprays) matter more than singles |
| **4634** | Logoff | Pairs with 4624 for session length |
| **4648** | Explicit credentials | Run-as; common in lateral movement |
| **4672** | Special privileges | Admin-capable logon; context for the session |
| **4768 / 4769** | Kerberos TGT / service ticket | Morning storms are normal; odd hosts are not |
| **4776** | NTLM authentication | Watch for service accounts via NTLM |
| **4720** | Account created | Who created it, when, from where |
| **4728 / 4732** | Added to global / local group | The privilege-change pair |

Two patterns deserve reflex status. **4720 followed by 4732** — a new account immediately added to Administrators — is the classic persistence shape: attackers love an account they created with full rights. **4769 for a service account from an unexpected host** is the classic kerberoasting-adjacent shape: service tickets being requested where the service never runs.` },
          { h: 'Privileged groups and service account hygiene', md: `Some group names should stop your reading on sight. **Domain Admins** — god rights over the domain, membership should be tiny and known. **Enterprise Admins** — god rights over the forest, membership should be near-empty. **Schema Admins** — rarely needed, should be empty in practice. **Account Operators** — the sleeper: members can reset passwords for most users, which is a quiet path toward Domain Admin. And local **Administrators** on servers matter too, because plenty of attacks never need the domain.

Service account hygiene is where design debt becomes attack paths. A service account with a password that never expires, an SPN set (which makes it kerberoastable — its ticket can be requested and its password cracked offline), local admin rights on five servers and interactive logon enabled is not an account; it is a pre-positioned foothold waiting for an attacker with a hash and patience. The alerts that catch this class of problem look small: a service account logging on interactively (it never should), a service account added to a privileged group, a 4769 burst for one SPN. Treat every one of those as a door someone is testing.` },
        ],
        tips: [
          'The trailing dollar sign is your fastest account classifier: WS-FIN-04$ is a machine, svc_backup is a service, j.moreau is a person — each fails differently.',
          'Pull expanded group membership, never the direct list. Nesting hides members, and hidden members hold real privileges.',
          '4720 followed minutes later by 4732 is the persistence reflex-pair: new account, admin group, escalate unless a change ticket explains it.',
        ],
        worked: {
          scenario: 'At 21:40 on a Saturday the SIEM raises a Medium alert from APP-01, an application server: event 4720 shows a new local account svc_backup2 created, and two minutes later event 4732 shows it added to the local Administrators group. The creator is a.rivera, a junior sysadmin on the on-call rota this weekend. A change ticket for a backup agent installation on APP-01 exists, dated last Tuesday and scheduled for Saturday evening.',
          steps: [
            { action: 'Read the raw 4720 and 4732 events in full before judging anything, because the alert summary hides the fields that decide provisioning versus persistence: the creator, the logon type, and the minute-level timestamps.', detail: 'The 4720 shows the account created from compmgmt.msc launched inside an RDP session (logon type 10) that started at 21:33, authenticated by a.rivera. The 4732 at 21:42 comes from the same session. Consistent single-session manual work — a pattern common to both a tired admin and a careful attacker using stolen credentials, so this alone decides nothing and the paper trail becomes the discriminating evidence.' },
            { action: 'Check the change record and the person behind it, because legitimate provisioning leaves a paper trail whose times, names and scope match the events you are reading, and mismatches are the finding you are hunting.', detail: 'Change ticket CHG-1182 requests a backup agent install on APP-01 Saturday 20:00 to 23:00, requested by the vendor, approved by the infra lead — but assigned to m.kovacs, not a.rivera. Contact with a.rivera confirms he is on call, connected via VPN, and took the task after m.kovacs called in sick; the reassignment is visible in the ticket comment thread at 19:50 and in the rota tool. The mismatch has an explanation, and the explanation is documented.' },
            { action: 'Verify the account itself against naming convention, group scope and policy, because attackers creating persistence rarely match the environment naming scheme or the documented least-privilege design.', detail: 'The environment documents per-server backup accounts following the pattern svc_backup_XX; svc_backup2 does not match — but the ticket text itself names svc_backup2 as the account the vendor installer will create, and vendor scripts routinely ignore conventions. The account is local to APP-01 (blast radius: one server), sits in local Administrators as the vendor document requires, and follows normal password expiry. Nothing about the account itself screams attacker.' },
            { action: 'Look for the follow-on behaviors that distinguish persistence from provisioning: did the new account log on yet, from where, and did anything else unusual happen inside that RDP session?', detail: 'svc_backup2 has no logon events yet — provisioned accounts typically stay quiet until the backup job first runs at 04:00 Sunday. The RDP session shows only compmgmt.msc and the vendor installer; no other accounts touched, no shares enumerated, no security tooling tampered with. The one open wound: the account sits in Administrators permanently, which the vendor calls required and least privilege calls a debt to revisit.' },
            { action: 'Close the loop with classification, a tuning note and a follow-up, because the alert was right to fire on a Saturday night and the environment should learn something from every page it sends.', detail: 'Classified benign true positive: authorized change executed by the covering on-call engineer, evidenced by CHG-1182, the 19:50 reassignment comment, the rota tool and the vendor script log uploaded to the ticket. Tuning note: the rule could auto-resolve 4720-plus-4732 pairs when a matching open change ticket exists for the host. Follow-up ticket: ask the vendor to justify the Administrators requirement and schedule its removal.' },
          ],
          verdict: 'Benign true positive: svc_backup2 is legitimate provisioning under change CHG-1182, executed by the covering on-call engineer with the reassignment documented in the ticket thread at 19:50. The account-name mismatch is explained by the vendor script, and no logon or follow-on activity contradicts provisioning. What remains unknown: whether the vendor agent truly requires local Administrators (follow-up raised), whether the 04:00 Sunday backup job runs cleanly under the new account, and whether similar vendor-created admin accounts already exist on other servers — a fleet sweep for 4720-plus-4732 pairs without matching change tickets is the recommended audit.',
        },
        mistakes: [
          'Reading only the alert summary. The 4720 creator field, the logon type and the minute-level timestamps decide provisioning versus persistence, and none appear in the summary.',
          'Treating group membership as simple. Nested groups mean the effective membership of Domain Admins can be far larger than the direct list — always pull the expanded view.',
          'Ignoring service accounts because they are not people. They authenticate, they hold access, and their hygiene — password age, privilege, interactive logons — is a top-tier attack path.',
        ],
        practice: {
          guided: 'Take the svc_backup2 case and build the two competing narratives side by side: five facts supporting provisioning and five facts that would have supported persistence. Mark which checks you would still run if a.rivera had not answered the phone, and write the escalation you would send at that point instead of the closure note.',
          challenge: 'You see 4769 events at 03:12 for the service account svc_sql, reporting from a workstation in the marketing OU — an account that has only ever run on the SQL cluster. Draft your hypothesis list ranked by likelihood, the identity checks that discriminate between the hypotheses, and the exact additional event IDs you would search for to confirm or kill each one.',
        },
        takeaway: 'Identity is the perimeter now, which makes the user field the most valuable column in every log you will read. Learn the account shapes — people, services, machines with their trailing dollar — and keep the short event list in your head: 4624 and 4625 for logons, 4768 and 4769 for Kerberos, 4720 and 4732 for the new-admin persistence pattern. On shift, the highest-value questions are identity questions: who created this, who is this account, is this normal for it, and which group did it just join. Answer those four and most AD alerts classify themselves.',
      },
    ],
  },
  {
    after: 'l1-08',
    lessons: [
      {
        id: 'l1-19',
        title: 'Practical SIEM craft: filters, time ranges and your first investigations',
        mins: 12,
        objectives: [
          'Build SIEM searches using indexes, field filters, wildcards and NOT',
          'Apply time-range discipline around UTC, ingestion lag and clock skew',
          'Run the four L1 query patterns by host, user, indicator and behavior',
          'Chain pivots from a single alert into a defensible scope statement',
          'Document searches so any teammate can reproduce your findings',
        ],
        sections: [
          { h: 'Anatomy of a search', md: `Every SIEM — Splunk, Sentinel, Elastic — organizes data the same way at the level you will use it. Events land in **indexes** (or tables) by source type: **index=edr** for endpoint telemetry, **index=win** for Windows security logs, **index=proxy** for web traffic. You narrow with **field=value** filters: **host=WS-SALES-12**, **user=m.torres**, **EventCode=4624**. Wildcards widen: **host=WS-SALES-*** catches the whole sales floor. **NOT** removes: **NOT user=SYSTEM** strips the machine noise out of a logon search. Chained with pipes, you get the working shape of almost every query you will write:

- **index=edr host=WS-SALES-12** — everything the endpoint platform saw on one machine
- **index=win EventCode=4625 NOT user=*$** — failed logons that are not machine accounts
- **index=proxy url=*cdn-update-svc*** — web traffic touching one domain

Learn your platform's field names once (EventCode versus event_id, DestinationHostname versus url) and the searching itself never changes. Filters are free; reading a thousand raw events you could have filtered to ten is the tax you pay for skipping them.` },
          { h: 'Time ranges: why the last 15 minutes lies', md: `Three facts make time ranges the number one source of self-inflicted errors. **One: UTC everywhere.** Logs store UTC; your console displays your local zone; users report in their local zone. Convert before you search, and write UTC into every ticket timestamp. **Two: ingestion lag.** Events arrive in the SIEM minutes after they happened — batching, forwarding queues, retry logic. A search over the last 15 minutes run at 16:05 silently misses events from 15:55 still sitting in the pipeline. **Three: clock skew.** A host with a drifting clock writes events stamped in its own private future or past, which drop outside your beautifully correct time range.

The habits that fix all three: search **wider than the alert window** (a full hour before and after, 24 hours for context searches), anchor on the **event timestamp**, not the moment it was ingested, and when a host seems to produce nothing, widen the range before concluding anything. If a search returns zero events, the honest hypotheses are: wrong time range, wrong field value, missing source — in that order of likelihood.` },
          { h: 'The four L1 query patterns', md: `Nearly every investigation you run in your first months is one of four shapes. Learn them as shapes and you will recognize which one an alert needs before you finish reading it.

- **By host**: **index=* host=WS-SALES-12 earliest=-24h** — what else did this machine do? The context search you open almost every ticket with.
- **By user**: **user=m.torres** across all indexes — where else did this identity go? Finds the blast radius when the account, not the machine, is the story.
- **By indicator**: the file hash, the domain, the IP — searched fleet-wide. **index=edr hash=a1b2c3...** answers who else touched this, which is how one alert becomes a campaign.
- **By behavior**: no alert, a question — rare process names, first-seen domains, frequency counts. **index=proxy | stats count by url | sort -count | head 20** is the gateway drug to hunting.

The four compose: an EDR alert gives you a host (pattern one), the host events give you a user (pattern two), the process gives you a hash (pattern three), and the hash across unusual hosts becomes a behavior question (pattern four). That composition is the pivot chain — the next section's whole topic.` },
          { h: 'From alert to pivot chain', md: `A pivot chain is a sequence of searches where each result feeds the next, and it is the difference between investigating an alert and investigating an incident. The canonical chain from a single endpoint alert:

1. **Host search** over a wide window — the context and the parent process.
2. **User search** across sources — where else the identity went, any other hosts.
3. **Indicator extraction** — the hash of the dropped file, the domain contacted, the command line.
4. **Fleet sweep** on those indicators — which other hosts and users are implicated.
5. **Correlation** — joining event types on shared fields: the same user, the same hash, the same minute. Windows 4624 logons joined with EDR process events on host and time is how you prove a session did something.

**Correlation** deserves its own sentence: two event types that mean little separately become evidence when joined on a shared field. The stop condition matters as much as the chain: you stop pivoting when a new search returns nothing you have not already seen — and then you write the scope statement the chain supports, with the word "at least" if coverage is imperfect.

- The chain discipline: each search starts from a field value the previous search produced.
- A scope statement says what you found, on what evidence, and where coverage ends.` },
          { h: 'Dashboards, lying SIEMs and documentation', md: `**Dashboards** answer questions the SOC already knows it asks: queue health, top talkers, alert volume by rule. **Raw search** answers new questions, which is what investigations are. Use dashboards for orientation and shift-start reviews; the moment an alert needs judgment, drop into search — a dashboard cannot follow a pivot chain.

Know the three ways a SIEM lies. **Missing source**: the host stopped shipping logs two days ago; zero results mean zero telemetry, not zero activity. **Parsing gaps**: the raw event contains the hostname, but the parsed field is empty because an update broke the parser — always sanity-check one raw event before trusting field filters. **Duplicated events**: double ingestion inflates counts and can fake a burst — dedupe before you build statistics on counts.

And document every search you run: index, time range, query, result count. A ticket with **index=edr host=WS-SALES-12 earliest=-24h — 3 results** lets the next analyst reproduce your work in thirty seconds; a paragraph of prose about what you saw makes them start over. Reproducibility is the difference between an investigation and an anecdote.` },
        ],
        tips: [
          'Widen the time range before believing a zero-result search: wrong range, wrong field value and missing source fail identically, and range is the cheapest to fix.',
          'Record the query, the index, the time range and the result count in every ticket — reproducibility is the cheapest quality upgrade you will ever ship.',
          'Sanity-check one raw event before trusting parsed fields. Parsing gaps make real data invisible to field filters while the raw text sits right there.',
        ],
        worked: {
          scenario: 'At 14:03 UTC an EDR Medium alert fires on WS-SALES-12: powershell.exe started with an encoded command line, parent process outlook.exe, user m.torres, an account executive who closed two deals that morning. You have EDR, Windows security, DNS and proxy telemetry available, and your lead wants a defensible scope statement within the hour.',
          steps: [
            { action: 'Start from the alert entity and search wide around it in time, because your first job is context — what happened on this host in the hour before the alert — not just the alert moment itself.', detail: 'Search **index=edr host=WS-SALES-12** over 13:00 to 15:00 UTC. Before the PowerShell event at 14:03, outlook.exe wrote an attachment to disk at 13:58 (invoice-themed), and then the encoded PowerShell launched at 14:03. No other process anomalies appear in the window, which makes the email the likely delivery vehicle and hands you the next pivot: the attachment hash.' },
            { action: 'Pivot to the user across every log source you have, because the host tells you where it happened but the identity tells you how far the activity could have reached.', detail: 'Search **user=m.torres** across EDR, Windows and proxy for the last 24 hours. Windows shows a normal pattern — a 4624 interactive logon at 08:11, no failures, no 4648 explicit credentials. The proxy shows her usual SaaS traffic plus, at 14:04, one POST to a domain with no prior appearance in the environment — sixty seconds after the encoded command ran. No other hosts show her identity, so the blast radius so far is one workstation and one account.' },
            { action: 'Pivot to the indicators: take the attachment hash and the new domain and sweep the whole fleet, because one host tells you about this incident but the fleet tells you about the campaign.', detail: 'Search **index=edr** for the attachment hash: WS-SALES-12 only. Search **index=proxy** for the POST domain: one more host appears — WS-SALES-07 made the same POST at 11:47, two hours and sixteen minutes before your alert fired. A hash search on WS-SALES-07 confirms the same attachment written at 11:41. The campaign reached at least two mailboxes, and only one of them generated an alert.' },
            { action: 'Correlate the two event streams on their shared fields to build one chain, because a defensible scope statement is a joined story, not a pile of separate searches that happen to look similar.', detail: 'On both hosts the sequence joins cleanly on user, hash and time: attachment write (EDR), then encoded powershell.exe with parent outlook.exe (EDR), then outbound POST (proxy). Same hash, same domain, same parent process, same command shape. Those shared fields are what let you claim one campaign hitting at least two users rather than two coincidences — and they are exactly what you paste into the ticket as evidence.' },
            { action: 'Write the scope statement and document every search behind it, because your lead asked for defensible, and defensible means reproducible by someone who was not sitting in your chair.', detail: 'Scope statement: phishing campaign delivering a known hash via invoice-themed attachments reached at least m.torres on WS-SALES-12 and one more user on WS-SALES-07 between 11:41 and 14:04 UTC; encoded PowerShell executed on both; outbound POST to a first-seen domain observed from both. The ticket lists each of the five searches as index, time range, query and result count, plus the honest caveat that proxy coverage for the branch office is partial — which is why the statement says at least.' },
          ],
          verdict: 'True positive, escalated: a phishing campaign executed encoded PowerShell on at least two workstations (WS-SALES-12 and WS-SALES-07) with outbound POSTs to a first-seen domain; both users were added to the reset list and both hosts isolated pending rebuild. The pivot chain — host, user, hash, domain, fleet — is documented in the ticket with reproducible searches. What remains unknown: how many mailboxes received the lure but did not execute it (gateway search pending), whether the POST exfiltrated credentials or only beaconed, and whether hosts without proxy telemetry were also hit — the scope statement says at least because that is exactly what the evidence supports.',
        },
        mistakes: [
          'Trusting the default time range. Alerts arrive late; a last-15-minutes search at 16:05 silently misses events still in the ingestion pipeline and can close a live incident as nothing.',
          'Running searches only on the alert host. The user, the hash and the domain are the pivots that find the rest of the campaign — the host is just where the campaign was noticed.',
          'Pasting screenshots instead of queries into tickets. If the next analyst cannot reproduce your search — index, range, query, count — the investigation restarts from zero.',
        ],
        practice: {
          guided: 'Rebuild the WS-SALES-12 pivot chain on paper: write the five searches in order, each with its index, time range and expected result, and mark the exact field value each search handed to the next one. Then delete one link — the fleet hash sweep — and write down what the scope statement would lose without it.',
          challenge: 'A High alert shows a single 4625 failed logon for svc_monitor on a domain controller at 03:55 UTC, source IP internal. Using the four query patterns, design your search sequence: what you would run first, which pattern each search belongs to, what result would widen the scope, and what your stop condition is. Finish with the scope statement template, blanks included.',
        },
        takeaway: 'The SIEM is your workbench, and craft is the difference between an analyst who clicks alerts and one who finds campaigns. Anchor every search to a wide UTC time range, pivot by host, user, indicator and behavior until new searches stop returning anything new, and write every query into the ticket so your work is reproducible. On shift, the four patterns will carry most of your investigations — and knowing the three ways a SIEM lies (missing sources, parsing gaps, duplicates) is what keeps you from treating an absence of evidence as evidence of absence.',
      },
    ],
  },
  {
    after: 'l1-12',
    lessons: [
      {
        id: 'l1-20',
        title: 'Email authentication: SPF, DKIM and DMARC as evidence',
        mins: 12,
        objectives: [
          'Explain the difference between envelope MAIL FROM and the From header',
          'Interpret SPF results and state exactly what each result proves',
          'Explain DKIM signatures, DMARC alignment and the three DMARC policies',
          'Read an Authentication-Results header from end to end',
          'Classify lookalike-domain and display-name attacks that pass all checks',
        ],
        sections: [
          { h: 'Two From addresses: envelope versus header', md: `An email has two identities, and spoofing lives in the gap between them. The **envelope** — the SMTP conversation between mail servers — carries **MAIL FROM** (also visible as **Return-Path** in the delivered message), which is where bounces go and what SPF checks. The **headers** — what the mail client renders — carry **From:** and **Reply-To:**, which is what the user trusts. The two can differ for legitimate reasons: a marketing platform sends your newsletter with its own envelope domain while displaying From: marketing@yourcompany.com. They can also differ for hostile ones, which is why you always read both.

When you dissect a reported email, pull four lines first: **Return-Path** (envelope sender), **From:** (displayed sender), **Reply-To** (where answers secretly go) and **Authentication-Results** (the verdicts, next sections). A From: that matches your CEO, a Return-Path from a bulk sender, and a Reply-To pointing at freemail is not a header puzzle — it is a confession.` },
          { h: 'SPF: what each result proves', md: `**SPF** is a DNS TXT record where a domain lists the IP addresses allowed to send mail for it. The receiving server compares the connecting IP against that list — for the **envelope** domain, not the From: the user sees — and records a verdict:

| Result | Meaning | What it proves |
| --- | --- | --- |
| **pass** | Connecting IP is on the list | The envelope domain (or an authorized platform) really sent it |
| **fail** | Connecting IP is not authorized | Strong spoofing evidence for that domain |
| **softfail** | Not authorized, but tolerated | A weak signal; often a legitimate platform misconfigured |
| **none** | No SPF record exists for the domain | Nothing was checked; common on fresh lookalike domains |

Read the table as proofs, not verdicts. An SPF **pass** proves the sender was authorized by the envelope domain — it says nothing about whether that domain is your company, a vendor, or a criminal who registered a lookalike last week and published a perfectly valid SPF record for it. SPF also breaks under forwarding, because the forwarder's IP is not on the original list. One mechanism, narrow proof: that is the honest way to read it.` },
          { h: 'DKIM and DMARC: signatures and alignment', md: `**DKIM** adds a cryptographic signature to the message, placed by the sending server. The **d=** tag in the signature names the signing domain, and the public key to verify it lives in that domain's DNS. If anything signed — subject, body, key headers — is modified in transit, the signature breaks. So a DKIM pass proves two narrow things: the message was not tampered with after signing, and it genuinely originated from whoever holds the private key for that d= domain.

**DMARC** is the policy layer that ties both mechanisms to the address the user actually sees. A message passes DMARC only if SPF **or** DKIM passes **and aligns** — the passing domain is the same organizational domain as the **From:** header. That alignment rule is what kills basic spoofing of your domain: a random server cannot send From: ceo@corp-finance.com and pass, because neither mechanism can produce an aligned pass for a domain it does not control. DMARC policies tell receivers what to do on failure: **p=none** (monitor and report only), **p=quarantine** (send to junk), **p=reject** (refuse delivery). The **rua** address in the DMARC record collects aggregate reports — a free, ongoing inventory of everyone trying to send as your domain.` },
          { h: 'Reading Authentication-Results end to end', md: `Your gateway prepends one verdict header to every message. Learn to read a realistic line slowly, because every word earns its place:

**Authentication-Results: mx.corp-finance.com; spf=pass smtp.mailfrom=corp-finances.com; dkim=pass (2048-bit) header.d=corp-finances.com; dmarc=pass (p=none) header.from=corp-finances.com**

Walk it: the receiving server (mx.corp-finance.com) reports **spf=pass** for the envelope domain (smtp.mailfrom=corp-finances.com), **dkim=pass** for the signing domain (header.d=corp-finances.com), and **dmarc=pass** because the From: domain (header.from=corp-finances.com) aligns with the passing mechanisms. Every verdict is genuine. And every verdict is about **corp-finances.com** — a domain that is not yours. The header never says "this email is safe"; it says "this email really is from the domain it claims". Whether that domain deserves trust is the question you answer next, with WHOIS and your eyes: is the claimed domain actually your company, letter by letter?` },
          { h: 'What authentication stops — and the BEC pattern it does not', md: `Be precise about the boundary. With **p=reject** published, SPF, DKIM and DMARC between them stop **exact-domain spoofing** — mail claiming to be From: yourcompany.com sent from servers you never authorized. That class of attack is largely dead against domains with enforced DMARC.

What survives, and fills your queue instead: **lookalike domains** — the attacker registers corp-finances.com, publishes valid SPF, DKIM and DMARC for it, and every check passes because the sender genuinely is that domain; only the similarity to yours is the trick. **Display-name attacks** — From: "Elena Varga" with an unrelated freemail address, where only the quoted display name lies. **Compromised real mailboxes** — a genuine vendor account sends a genuine message with genuine authentication; the account is the attack. And the pure **BEC pattern**: no payload, no link, nothing for a sandbox to judge — an urgent wire request, a thread hijack, a tone studied from real mail. Authentication is silent on all of these because none of them forge anything technical. Your verdict language should say exactly that: what the headers prove, what they cannot, and what the decisive evidence was — usually WHOIS age, the one-letter difference, or the Reply-To redirect.` },
        ],
        tips: [
          'Read Authentication-Results first but always ask the next question: every verdict names a domain — is that domain actually ours, letter by letter?',
          'Reply-To is the lie that pays. From: can look perfect; a Reply-To pointing at freemail tells you where the conversation is really meant to go.',
          'A DMARC pass on a lookalike domain is not a contradiction — it is the attack working exactly as designed. Register, authenticate, deceive.',
        ],
        worked: {
          scenario: 'At 16:20 UTC the payables clerk forwards an urgent email for a second opinion: display name "Elena Varga", address elena.varga@corp-finances.com, subject asking her to process a 48,000 euro wire to a new IBAN before the board call. SPF, DKIM and DMARC all show pass. WHOIS says corp-finances.com was registered six days ago. Your company domain is corp-finance.com.',
          steps: [
            { action: 'Read the full Authentication-Results header and note which domain each verdict belongs to, because three passes are meaningless until you know who the passes are about.', detail: 'The header reads: spf=pass smtp.mailfrom=corp-finances.com; dkim=pass header.d=corp-finances.com; dmarc=pass header.from=corp-finances.com. Every verdict is genuine and every verdict describes the attacker-owned lookalike domain, not your corp-finance.com. Authentication proves the sender is really corp-finances.com — it says nothing about whether that domain is yours or deserves trust.' },
            { action: 'Compare the From domain against the real one character by character and check WHOIS age, because lookalike attacks live in one letter and in registration age.', detail: 'corp-finances.com differs from corp-finance.com by a trailing s — trivially easy to miss in a crowded mail client line. WHOIS shows creation six days ago, a registrar known for cheap bulk registrations, and a privacy-protected registrant. Passive DNS shows the domain resolving since yesterday. A CFO writing from a domain registered last week is not your CFO; the age alone breaks the impersonation.' },
            { action: 'Check the reply path and the message construction, because BEC lures usually route answers somewhere the display name does not suggest and avoid anything a sandbox could judge.', detail: 'Reply-To points to a freemail address matching no corporate pattern — where the clerk answers would actually go. The message is not part of an existing thread (no In-Reply-To), but the subject line mimics the naming style of real finance mails, so the sender studied the target vocabulary. No attachments, no links: nothing for a gateway sandbox to evaluate, which is exactly why it sailed through.' },
            { action: 'Classify and act beyond the ticket closure, because this is a targeted BEC attempt on a named payables target and the response that matters is user-side protection plus threat removal.', detail: 'Verdict: BEC attempt using a lookalike domain with valid authentication. Actions: warn the clerk and the whole payables team with the one-letter difference highlighted; search the gateway for every mail from corp-finances.com and for the freemail address in Reply-To positions to find other recipients; block the domain; check outbound mail for any reply already sent; and confirm the dual-approval rule for new IBANs — the process control that actually stops the loss.' },
            { action: 'Write the verdict from the headers so the ticket stands alone: what the authentication proves, what it does not, and which evidence was decisive.', detail: 'Ticket text: "SPF, DKIM and DMARC all pass for corp-finances.com — a domain registered six days ago and visually near-identical to our corp-finance.com. Authentication confirms the sender is genuinely that domain; it cannot confirm the domain is ours or legitimate. Decisive evidence: WHOIS age plus the freemail Reply-To redirect. Classification: targeted BEC attempt against payables, no payload. Actions: domain blocked, team briefed, dual-approval confirmed."' },
          ],
          verdict: 'Targeted BEC attempt, true positive, no financial loss: the mail exploited the exact gap email authentication cannot close — a lookalike domain the attacker legitimately controls, so every check passes. The clerk reported it before replying; the domain is blocked gateway-wide and the payables team was briefed on the one-letter difference. What remains unknown: how many employees received mail from the lookalike domain before the block (gateway search ongoing), whether any employee already replied (outbound search clean so far for the freemail address), and who registered the domain — attribution behind registrar privacy is not an L1 question, and the ticket says so plainly.',
        },
        mistakes: [
          'Reading "DMARC pass" as "email safe". DMARC proves the visible From domain really sent the mail; it says nothing about whether that domain belongs to your company or to a criminal who registered it last week.',
          'Judging by display name. The From display name is free text the attacker sets to anything; the address, the Reply-To and the registration data are the evidence fields.',
          'Closing lookalike-mail tickets as blocked-and-done without the gateway sweep. The block stops the future; the search answers who already received, and who already replied.',
        ],
        practice: {
          guided: 'Take the corp-finances.com case and write the Authentication-Results line you would expect if the attacker had instead spoofed your real corp-finance.com domain from an unlisted server. Mark which verdicts change, which stay, and what the user would have seen differently — if anything at all.',
          challenge: 'A reported email shows spf=softfail, dkim=none, dmarc=fail, From: your real domain, sent through a marketing platform your company genuinely uses. Draft the verdict: what each result means here, whether this is spoofing or platform misconfiguration, what you would check to decide, and the two actions you would take either way.',
        },
        takeaway: 'Email authentication is evidence, not a verdict: SPF, DKIM and DMARC tell you who really sent a message, and the BEC cases you will actually see are the ones where the answer is a lookalike domain that passes everything. On shift, read Authentication-Results first, then ask the only question that matters — is this domain actually ours — and let WHOIS age and the Reply-To answer it. Write tickets that state what authentication proves and what it cannot, because the finance clerk reading your one-line summary is the true last line of defense.',
      },
      {
        id: 'l1-21',
        title: 'Web attacks an L1 sees: OWASP essentials for triage',
        mins: 13,
        objectives: [
          'Read URLs, query parameters and encoded payloads as evidence',
          'Recognize SQL injection patterns in WAF and application logs',
          'Distinguish XSS, IDOR and open redirects at triage depth',
          'Explain CSRF and SSRF in one triage-sized paragraph each',
          'Decide when a WAF block deserves escalation beyond a closed ticket',
        ],
        sections: [
          { h: 'How web traffic becomes alerts', md: `Web telemetry reaches you from three places: the **WAF** (signature and behavioral blocks, the source of most web alerts), the **proxy** (who browsed where, with full URLs), and the **load balancer / web server logs** (every request with status codes and sizes). One request can appear in all three, and each view answers a different question — the WAF says what was attempted, the proxy says who from inside, the server log says what the application actually answered.

The **URL is your primary evidence**. Learn to read one slowly: path, then **query parameters** (**?q=**, **?id=**, **?next=**) — the fields attackers manipulate. Encoding hides payloads from eyes and naive filters alike: **%27** is a single quote, **%3D** is an equals sign, **%20** or **+** is a space, and **--** is the SQL comment that truncates the rest of a query. Double encoding (**%2527**) exists purely to slip past filters that decode once. When a URL parameter contains %27, a comparison operator and a comment marker together, you are not looking at a weird link — you are looking at injection syntax wearing a disguise.` },
          { h: 'SQL injection in the logs', md: `SQL injection (SQLi) is attacker-supplied text executed as part of a database query, and it leaves recognizable shapes in logs. The classics: **' OR 1=1--** (a tautology that bypasses login logic), **UNION SELECT** (gluing a second query to the first to pull other tables), **SLEEP(5)** or **BENCHMARK** (forcing a delay to prove execution), and error-based probing like **' AND 1=CONVERT(int, @@version)--** (making the database print its version in an error). A sequence that escalates from a single quote through tautologies to UNION attempts is an automated tool working its template list — scanner behavior, not a human typing.

Response codes tell you how far the probing got. **403 or a WAF block page**: the request died at the gate — attempt logged, nothing reached the application. **500 with a SQL error string in the response**: the payload reached the database and broke the query — that is exploitation-shaped and needs escalation, not closure. **200 with an anomalous content length**: the application answered normally but differently — worth comparing against a benign request of the same endpoint. And a **scanner pattern** (no images, no CSS, one request per second, tool user-agents) tells you who you are dealing with even before the payloads do.` },
          { h: 'XSS, IDOR and open redirects', md: `**Cross-site scripting (XSS)** is attacker JavaScript running in a victim browser. **Reflected** XSS rides a URL: the payload sits in a parameter (**?search=alert** plus a script payload) and the server echoes it back to whoever clicks the crafted link — the victim is the person who receives the link. **Stored** XSS is nastier: the payload is saved by the application (a profile field, a comment, a ticket) and fires for every user who views that page — one stored payload in an internal tool can become session theft across a whole department. At triage depth: script tags or **onerror=** handlers in parameters mean reflected testing; the same strings appearing in stored fields your app renders mean someone weaponized a page.

**IDOR** — insecure direct object references — is when changing an identifier in a URL returns someone else data: **invoice_id=9021** becomes **invoice_id=9022** and a foreign invoice renders. The log signature is sequential or foreign IDs requested from a session that never owned them, with 200 responses of varying sizes. No payload, no signature — an **authorization gap**, which is why WAFs do not catch it and why your verification is comparing what the user should see with what they did.

**Open redirects** are legitimate redirect parameters pointed at attacker hosts: **?next=https://secure-login-verify[.]top**. The trusted domain does the vouching; the parameter does the kidnapping. Mostly they are **phishing infrastructure** — the reason a lookalike login page can wear a real company URL as its first hop.` },
          { h: 'CSRF and SSRF in one paragraph each', md: `**CSRF** (cross-site request forgery) attacks the trust between a browser and a logged-in session: while a user is authenticated to your app, a page they visit elsewhere silently instructs their browser to send a request — a transfer, a password change, an admin action — riding their cookies. Defenses are anti-forgery tokens and same-site cookie policies. The SOC shape: authenticated requests a user swears they never made, from their own device and IP, with no preceding page load in your web logs — the request exists but the user journey to it does not.

**SSRF** (server-side request forgery) flips the direction: the attacker tricks **your server** into making requests on their behalf, usually through a URL-fetching feature — a webhook field, a profile-picture importer, a PDF generator. The high-value targets are internal: administration interfaces on 10.x addresses, and the **cloud metadata endpoint at 169.254.169.254**, which answers with the credentials of the server itself. The alert shape that should stop your reading: a web server initiating outbound connections to internal addresses or link-local space it has no business touching. A payload like **http://169.254.169.254/latest/meta-data/** in a request parameter plus an outbound connection from the app server is not a probe — it is a credential theft attempt in progress.` },
          { h: 'The OWASP Top 10 as a checklist — and what WAFs miss', md: `The OWASP Top 10 is a catalog of web risk categories — injection, broken authentication, sensitive data exposure, broken access control, misconfiguration, and so on. Treat it as a **triage checklist**, not a course to complete: when a web alert lands, run down the categories mentally and ask which one this evidence fits. Broken access control (IDOR lives here) tops the modern list for a reason: it is logic, not payload, and nothing signature-shaped catches it.

What WAFs block by default: obvious injection and XSS signatures, known scanner fingerprints, clearly malformed requests. What slips through: **encoded and double-encoded payloads**, **slow and low** probing (one payload an hour from rotating addresses), **logic abuse** — IDOR, forced browsing, business-rule manipulation, because there is no payload to sign. Your value as the analyst is exactly the gap: the WAF answers "did a signature match"; you answer "did the application behave as designed". That second question is the escalation criterion for every web alert you will ever close.` },
        ],
        tips: [
          'Decode before judging: %27, %3D and a trailing comment marker together are injection syntax, and a parameter full of them has earned a careful read.',
          'Response codes are testimony: 403 means the gate held, 500 with a SQL error means the database heard the payload, 200 with a wrong-sized body means someone got an answer to a question they should not have asked.',
          'The scariest web attacks carry no payload at all — IDOR and logic abuse are authorization failures, and only comparing responses across users catches them.',
        ],
        worked: {
          scenario: 'At 09:41 UTC the WAF raises a Medium alert on the public careers portal: twelve requests in ninety seconds from 45.152.180.9, several containing SQLi-shaped payloads (union select, sleep) against the search parameter. The WAF blocked all twelve with 403 responses. The portal runs an internet-facing applicant tracking system.',
          steps: [
            { action: 'Read the payloads and the request sequence in the raw WAF log, because blocked does not mean harmless and the shape of the probing tells you whether this is a scanner or a human aiming at something specific.', detail: 'The payloads escalate in the classic template order: a single encoded quote (testing error handling), a tautology, UNION SELECT attempts, then SLEEP(5). Twelve requests in ninety seconds from one IP, no images or CSS fetched, no browsing behavior around them — automated tooling working a list, almost certainly scanner-class, not a person typing.' },
            { action: 'Check the response codes and sizes across the whole sequence, because what the server answered separates a fully blocked scan from a probing session that learned something on the way through.', detail: 'All twelve requests returned 403 with identical tiny bodies — the WAF answered before the application ever saw the traffic. No 500s (which would suggest payloads reaching the database and breaking queries), no 200s with anomalous content lengths, and no timing anomalies that would hint an injected SLEEP(5) actually executed. From WAF evidence alone, nothing reached the application layer.' },
            { action: 'Widen the lens to the same source IP and the same target parameter across the other web telemetry, because the WAF only sees what traverses it — and the question that matters is whether anything reached the portal from anywhere else.', detail: 'Proxy and load-balancer logs for 45.152.180.9 show the same IP touched the careers portal once two weeks ago — a single request to the applicant login page, also answered 403 under the current rule set — and nothing else in your environment. A search for the same union-select and sleep payload shapes from any other source address across all web telemetry returns zero hits. The campaign is single-source and previously unproductive.' },
            { action: 'Answer the escalation question with evidence: was there any successful follow-up — data-shaped responses, new admin activity, anomalous database behavior — that would turn a blocked scan into a suspected incident?', detail: 'Application-side checks: no 200 responses carrying SQL error text in the app logs during the window, no new accounts or permission changes in the applicant system, no slow-query log entries matching an executed SLEEP. Nothing suggests the probing succeeded. The honest gap: WAF log retention is five weeks, so claims about older probing are bounded — and the ticket says so instead of implying forever.' },
            { action: 'Close with classification, hardening notes and a watch, because a blocked scan is still intelligence: someone finds this portal interesting enough to probe twice.', detail: 'Classified benign true positive — blocked automated scanning with no evidence of success. Notes to the application team: parameterized queries would make this payload class structurally meaningless, and per-source rate limiting would blunt the tooling. Watch rule: alert if the same payload shapes return from different source addresses — distributed retry is the signature of an operator who noticed the blocks and adapted.' },
          ],
          verdict: 'Benign true positive: automated SQL injection scanning against the careers portal, fully blocked by the WAF (twelve 403s), with no application-layer or database evidence of success and no follow-on activity. The single-source IP, the template-shaped payload escalation and the absent browsing behavior fit opportunistic scanning of an internet-facing system. What remains unknown: whether the scanner operator will return with rotated addresses (watch rule added), whether similar probes succeeded during the pre-retention era (five-week lookback limit stated in the ticket), and whether the applicant system holds other weaknesses — an authorized scan recommendation was handed to the application team.',
        },
        mistakes: [
          'Reading a 200 response as proof of successful SQL injection. A 200 means the application answered; only error text, content-length anomalies or timing changes suggest the payload did anything.',
          'Closing IDOR-looking alerts as user error. Sequential or foreign IDs returning other people data is an authorization failure to verify, not a navigation mistake to excuse.',
          'Treating WAF blocks as the end of the story. Blocks prove interest; the escalation question is always whether anything succeeded from another address, another path, or before the rule existed.',
        ],
        practice: {
          guided: 'Decode the careers-portal sequence: write out what the single quote, the tautology and the SLEEP(5) each test for, and what response each would have to produce before you escalated from blocked-scan to suspected-success. Then mark which single log source you would trust most to answer it, and why.',
          challenge: 'The proxy logs show your internal invoice portal receiving requests from one employee browser session with invoice_id=9021, then 9022, then 9023 across five minutes, all 200 with different body sizes. Draft: which attack class fits, which benign explanations you must rule out, exactly what you would compare to decide, and the escalation threshold you would set.',
        },
        takeaway: 'Web alerts are mostly noise until you read the payload, the sequence and the response codes together: encoded quotes and union select tell you what was tested, the escalation order tells you scanner versus human, and 403 versus 500-with-error versus 200-with-anomaly tells you whether anything worked. On shift, your web triage pattern is the careers-portal flow — decode, check responses, widen the sources, ask what succeeded, then close with hardening notes. And remember that the biggest web risks, broken access control and logic abuse, carry no signature at all — which is why they are hunted, not blocked.',
      },
    ],
  },
  {
    after: 'l1-14',
    lessons: [
      {
        id: 'l1-22',
        title: 'Malware families and ransomware: what L1 must recognize',
        mins: 13,
        objectives: [
          'Define the malware categories from virus to wiper in one line each',
          'Explain the dropper-loader-payload chain behind antivirus names',
          'Recognize ransomware behavior visible to the SOC including vssadmin',
          'Describe the pre-encryption window where SOC detection still matters',
          'Execute the first-five-minutes containment sequence for suspected ransomware',
        ],
        sections: [
          { h: 'The malware zoo, one line each', md: `You will meet these categories in alerts, vendor reports and interview questions, so own them at one-line depth:

| Category | One line |
| --- | --- |
| **Virus** | Attaches to files and needs a host program to spread |
| **Worm** | Spreads itself across the network with no host needed |
| **Trojan** | Malicious code pretending to be something benign |
| **Stealer** | Harvests passwords, cookies and session tokens, then ships them out |
| **RAT** | Remote access trojan — attacker hands-on-keyboard through a backdoor |
| **Rootkit** | Hides itself and other malware below or inside the operating system |
| **Ransomware** | Encrypts files or systems and demands payment |
| **Wiper** | Destroys data with no ransom ever intended |
| **Downloader / dropper** | Small first-stage code whose whole job is fetching or staging the real payload |

Two notes that matter for triage. Modern malware is a **supply chain**, not a single file — which is the next section. And the categories blur: most incident-starting malware you will see is a downloader that fetches a stealer that ships credentials to a ransomware crew's initial-access broker. Your EDR alert names one stage; the incident is the whole chain.` },
          { h: 'The infection chain and what AV names mean', md: `A modern infection arrives in stages: the **dropper** (the email attachment, the malicious document) whose only job is gaining the first foothold; the **loader** (a script or small binary, very often PowerShell) that decodes, injects or fetches; and the **payload** (the stealer, the RAT, the ransomware encryptor) that does the actual harm. Staging exists for flexibility — each stage can be swapped, and the precious payload only deploys once the coast looks clear.

This is why detection names read like **Trojan.Downloader.Generic** or **Script/WScript.Agent**: the engine caught the courier, not the cargo, and the label is a **heuristic family guess** — Generic and Script names mean "this looks like a known shape", not "we identified this exact family". **Signature detection** matches known bytes and patterns — fast, precise, blind to anything new. **Behavioral detection** watches what the process does — mass file writes, credential access, unusual parent-child chains — and catches novel samples at the cost of more false positives. When you read a detection name, your question is never "is this name true"; it is "what did this file do, and what did it fetch next".` },
          { h: 'Ransomware behavior the SOC can see', md: `Ransomware is loud by design — encryption must touch everything to be persuasive — and every loud behavior is a detection you might receive. Know this list on sight:

- **Shadow copy deletion**: **vssadmin.exe delete shadows /all /quiet** or **wbadmin delete catalog** — killing the restore points first.
- **Mass file modification**: hundreds of renames per minute with new extensions, visible in EDR and file audit telemetry.
- **Canary and decoy files**: files planted specifically so that nobody legitimate ever touches them — any access is high-signal.
- **Ransom note creation**: HOW-TO-RESTORE.txt, RESTORE-FILES.txt dropped into share roots and desktops.
- **Encryption speed and volume**: thousands of file writes in minutes, disk activity pegged.
- **Security tool tampering**: attempts to stop or uninstall the EDR agent, disable real-time protection, or delete backup agents.

One of these alone is suspicious; two or three together in minutes is a ransomware pattern, and you should already be acting, not deliberating. The single most telling is the combination: **vssadmin, then renames, then a note file** — that sequence has no benign explanation.` },
          { h: 'What happens before encryption', md: `The encryption is the finale, not the story. In most ransomware incidents the attacker has been inside for **days or weeks** before the loud part: initial access (phish, VPN exploit, purchased access), quiet recon, **credential theft** (LSASS dumps, kerberoasting), **lateral movement** to reach file servers and backups, and then **backup tampering** — because an operator who can delete your backups negotiates from a much stronger position. Double-extortion crews also **exfiltrate** the data before encrypting, so paying the ransom no longer buys silence.

Why this matters to you specifically: that quiet middle — recon, credential theft, staging — is **the SOC's real chance**. A 300 MB upload to a first-seen domain at 03:00, an LSASS access by an unusual tool, an account logging on to servers it never touches: each is a soft alert that, in hindsight, was ransomware rehearsing. When you triage ransomware, part of your job is looking **backwards** in time for that trail, because the encryption timestamp is where the incident ended, not where it began.` },
          { h: 'First five minutes: what L1 actually does', md: `You will not defuse ransomware; you will make sure the people who can, can. The first-five-minutes sequence for a suspected ransomware alert:

1. **Isolate via EDR** — the network-containment action, not the power button. Isolation cuts the process off from shares, C2 and siblings while **keeping memory alive**: the process list, injected code, and sometimes the encryption keys live in volatile memory, and power-off destroys all of it.
2. **Notify** — SOC lead, infrastructure owner, incident channel, immediately. Include the impact sentence (which shares, which teams, what deadline).
3. **Preserve** — screenshot the process tree, paste the exact command lines, note the ransom note filename and location. Do not open, move, rename or "clean up" anything.
4. **Check siblings** — sweep the fleet for the same signatures: the vssadmin command, the note filename, mass-modification alerts. Ransomware almost never visits exactly one host.
5. **Hand over cleanly** — IR owns the host from here. Your deliverable is the timeline, the containment status and the honest unknowns.

And two prohibitions: never communicate with the threat actor as L1 (that is an executive-and-legal decision), and never let anyone power-cycle the host because waiting feels uncomfortable. The five minutes you spend calm is the difference between evidence and wreckage.` },
        ],
        tips: [
          'vssadmin delete shadows followed by mass renames and a note file is the ransomware trifecta — act on the pattern, do not wait for an antivirus confirmation.',
          'Isolate, never power off: memory holds the process list, injected code and sometimes the keys, and power-off is irreversible.',
          'The encryption timestamp is where the incident ended, not where it began — always look backwards for the quiet staging trail.',
        ],
        worked: {
          scenario: 'At 03:12 UTC the EDR raises a Critical on FILE-02, a secondary file server: mass file modification detected, 400-plus files modified in two minutes, and a cmd.exe chain ran vssadmin.exe delete shadows /all /quiet at 03:09. A file named HOW-TO-RESTORE.txt has appeared in two share roots. The night-shift runbook for suspected ransomware is four lines long and starts with the word isolate.',
          steps: [
            { action: 'Isolate FILE-02 immediately through the EDR network-containment action — not by powering the server off — and confirm the console reports the host as contained before you move to anything else.', detail: 'Containment cuts the encryption process off from shares, C2 and sibling hosts while keeping the system alive: memory stays available for forensics, and in some incidents live memory has held the encryption keys that later unlocked files. Powering off destroys that evidence and helps nobody. A button pressed is not a host contained — the console state is the truth, so verify it.' },
            { action: 'Notify in parallel — SOC lead, infrastructure owner and the incident channel — carrying the impact sentence you already drafted, because ransomware is never a one-analyst event.', detail: 'Message: mass encryption on FILE-02 threatens the shared finance and project drives for the morning shift; behavior observed is vssadmin shadow deletion at 03:09, a rename wave from 03:12, and a HOW-TO-RESTORE.txt note in two share roots; containment confirmed at 03:16; unknowns so far are initial access, spread and exfiltration. The lead decides the IR level; the infrastructure owner knows which teams page first; the channel starts the forensic clock.' },
            { action: 'Preserve before anything else touches the host: screenshot the EDR process tree, record the exact vssadmin command line, note the ransom note filename and locations, and freeze your own notes with UTC timestamps.', detail: 'The minutes after containment decide how much evidence survives. Do not open, move or rename the note; do not reboot; do not start deleting suspicious files to tidy up — every change after 03:12 weakens the forensic timeline. Your ticket becomes the incident record: what you saw, in what order, at what time, with raw fields pasted rather than paraphrased, because paraphrase is where evidence goes to die.' },
            { action: 'Run the sibling check: sweep the fleet for the same behavioral signatures — vssadmin commands, mass-modification alerts, the note filename — because ransomware almost never arrives at exactly one host.', detail: 'EDR fleet search for the vssadmin command line returns one more hit: FILE-01 ran the identical command at 02:44, but no mass-modification alert has fired there — either encryption there is slower, staged, or paused. Isolate FILE-01 the same way and flag it to the lead immediately. The sweep also reshapes the timeline: the actor was in the environment at 02:44, twenty-eight minutes before the alert you were handed.' },
            { action: 'Escalate to IR with the timeline, containment status and open questions, then stop working the host — from here it belongs to forensics, and your job is the record you hand over.', detail: 'Escalation contents: both hosts with times, containment states, the vssadmin evidence, the note filename, the 02:44-to-03:12 window, and the unknowns — initial access, backup integrity, exfiltration before encryption. Explicitly note that no power-off occurred and no artifacts were modified after containment. Then update the ticket as IR actions land, and write the handover note for the morning shift before you breathe out.' },
          ],
          verdict: 'Critical true positive: ransomware in progress on FILE-02 with earlier staging activity on FILE-01 (the identical vssadmin command at 02:44). Both hosts isolated via EDR with memory preserved; IR engaged; the infrastructure owner and affected teams notified before business hours. What remains unknown: the initial access vector, whether FILE-01 encryption has begun or will resume, whether backups are intact or were tampered with during the staging window, and whether data was exfiltrated before encryption — all four are IR-owned questions fed by the preserved timeline you handed over.',
        },
        mistakes: [
          'Powering off a ransomware host to make it stop. Isolation stops the network damage; power-off destroys the memory evidence that forensics — and sometimes decryption — depend on.',
          'Cleaning up before documenting. Deleting the note, rebooting or tidying suspicious files feels helpful and quietly destroys the only record of what actually happened.',
          'Reading the detection name as ground truth. Generic and Script names are heuristic family guesses; the chain — what fetched what, what ran what — is the real story the ticket must tell.',
        ],
        practice: {
          guided: 'Walk the FILE-02 timeline backwards from the 03:12 alert: list the pre-encryption behaviors that must have occurred before vssadmin ran, and for each one name the log source where it would have appeared and the earliest detection opportunity the SOC missed.',
          challenge: 'An EDR Critical reports a single canary file renamed on a print server at 23:50, with nothing else firing yet. Draft your first five minutes in order, the fleet checks you would run, your three hypotheses ranked by likelihood, and the exact sentence your escalation will contain about what is not yet known.',
        },
        takeaway: 'Ransomware is the alert you hope never to see and must be ready to see: know the behaviors — vssadmin shadow deletion, mass renames, canary trips, the note file — and treat every one as the loud end of a quiet chain that started days earlier. On shift your first five minutes are narrow and critical: isolate through EDR without powering off, notify with an impact sentence, preserve everything, check the siblings, hand over a clean timeline. What you do in those minutes decides whether IR receives evidence or wreckage, and no runbook forgives the power button.',
      },
      {
        id: 'l1-23',
        title: 'Vulnerabilities, CVEs and patching: reading risk like an analyst',
        mins: 10,
        objectives: [
          'Separate vulnerability, exploit and exploit-in-the-wild as evidence states',
          'Read a CVSS base score including vector, privileges and scope flags',
          'Prioritize patching using KEV and EPSS ahead of raw CVSS',
          'Trace exploitation timelines in IDS and proxy history around patch dates',
          'State the honest limits of a patch date when investigating an alert',
        ],
        sections: [
          { h: 'Vulnerability, exploit, exploit-in-the-wild', md: `Three words that sound alike and mean different evidence states. A **vulnerability** is a flaw that exists — the weak lock on the door. An **exploit** is working attack code for that flaw — someone has now built and, usually, published a key. **Exploit-in-the-wild** means that key is actively being used on real victims right now. The three questions that matter, in order: does the flaw exist in our version, does working attack code exist, is anyone actually using it?

The progression drives urgency more than any score does. A CVE with no public exploit is a risk you schedule. The day a proof-of-concept lands on a code-sharing site, every unpatched internet-facing instance becomes a standing target. The day it shows up in real attack telemetry, it is an emergency — and if it lands on the CISA **Known Exploited Vulnerabilities** list, it is an emergency with a compliance deadline attached. As the L1 reading the alert queue, you are often the first person who connects a new advisory to an asset you actually own — that connection is the job.` },
          { h: 'CVE and CVSS: reading the score', md: `A **CVE** is an identifier: one flaw, one number, one public description — the shared vocabulary that lets your scanner, your vendor and your threat intel refer to the same bug. **CVSS** is the severity score attached to it, 0 to 10, and the number means little until you read the **vector** behind it. A realistic **8.8** decomposes into flags, and three flags carry most of the meaning: **attack vector** — network (reachable remotely by anyone, the worst), adjacent (same network only), local (already on the machine); **privileges required** — none (a stranger can do it) versus low or high; and **scope** — whether the damage stays in the vulnerable component or bleeds beyond it into other privileges and systems.

So a 9.8 that reads "network, no privileges, scope changed" on an internet-facing VPN is the apocalypse profile; the same 9.8 on a component that requires local privileges behind your management network is a very different week. Two honest caveats: CVSS measures **severity** — what happens if it fires — not **likelihood**, and vendors publish plenty of scores that the reality of the product quietly contradicts. The score opens the conversation; the vector and your exposure finish it.` },
          { h: 'KEV and EPSS: urgency that beats raw CVSS', md: `Two lists exist precisely because severity is not urgency. The **KEV list** — CISA Known Exploited Vulnerabilities — is the catalogue of flaws with confirmed real-world exploitation. In most organizations a KEV entry carries a patch deadline (US federal agencies get two weeks) regardless of its CVSS number, and a modest 7.4 on KEV against your internet-facing edge outranks a theoretical 9.8 buried in an internal library. **Rule of thumb: KEV beats CVSS every time you have to choose.**

**EPSS** — the Exploit Prediction Scoring System — answers a different question: given everything observable right now, what is the **probability** this vulnerability gets exploited in the next 30 days, expressed as a percentage? A fresh CVE at EPSS 80 percent with a public PoC is a tonight problem; the same CVSS score at EPSS 2 percent can ride the normal patch train. Used together: KEV tells you what is already happening; EPSS ranks the queue of what probably happens next; CVSS tells you how bad the moment of happening would be. Patch order falls out of the three almost mechanically — and "internet-facing" multiplies everything.` },
          { h: 'How vulnerabilities surface in SOC work', md: `Vulns reach your queue in three shapes. **Exploit attempts against internet-facing services** — IDS signatures named for a specific CVE firing against your VPN, your mail gateway, your portal. Each firing is a question: did it succeed, from where else, and before the signature existed? **The scanner-plus-200 pattern** — a vulnerability scanner request that your web server answered with 200: scanning itself is routine, but the follow-up requests are what separate inventory from exploitation, so read the sequence, not the single hit. **The "we patched it" conversation** — an escalated alert meets a closed patch ticket, and the timeline becomes the whole story: what matters is not the patch date but the window between the first exploit availability and that date.

That last shape is where L1 judgment earns its keep. "We patched it last night" is true and useless on its own: the SOC question is always **was it exploited before the patch existed** — and the answer lives in IDS history, VPN session logs, authentication anomalies and proxy records across the exposure window. Pull the window first: disclosure date, PoC date, patch date. Everything you search is bounded by those three timestamps.` },
          { h: 'Patch windows, emergencies and honest limits', md: `Normal **patch windows** exist because changes need testing, scheduling and rollback plans — most vulnerabilities should ride them. **Emergency patching** is the exception that proves the process: KEV-listed or actively exploited, public exploit code, internet-facing exposure, and ideally a CVSS vector saying network-plus-no-privileges. When three of those four line up, the change-control meeting becomes a phone call.

And the honest limits, which are your limits when you write the ticket: **patched today does not mean not exploited yesterday.** A patch closes the front door; it does not evict whoever already walked through it. Persistence mechanisms survive patches. Stolen credentials survive patches. The actor who exploited the VPN two weeks before the patch shipped still has whatever they took. So the rule you will use on shift: whenever an exploit-attempt alert meets a recently patched asset, investigate the **exposure window** — before the patch — with the same energy you would give a live intrusion, because that is what it may turn out to be.` },
        ],
        tips: [
          'Read the CVSS vector, not the number: attack vector, privileges required and scope tell you whether this is a tonight problem or a next-quarter problem.',
          'KEV beats CVSS when prioritizing: a 7.4 with confirmed exploitation against your edge outranks a theoretical 9.8 nobody has weaponized yet.',
          'Every exploit-attempt alert against a recently patched asset deserves one question: what happened during the exposure window before the patch existed?',
        ],
        worked: {
          scenario: 'Tuesday 10:15 UTC: the vulnerability management weekly report flags VPN-EDGE-01, the internet-facing VPN appliance, with a critical remote-code-execution CVE — CVSS 9.1, network attack vector, no privileges required — for which a public proof-of-concept appeared nine days ago. The vendor patch shipped yesterday; the infrastructure team applied it last night and closed the ticket as done. Your lead asks the SOC one question: were we hit?',
          steps: [
            { action: 'Establish the exposure window in UTC — disclosure date, PoC publication, patch application — because every search you run next is bounded by those three timestamps and nothing else.', detail: 'Timeline: the vendor advisory and CVE were published 16 days ago; a working public PoC appeared 9 days ago; the patch was applied last night at 23:40. That is a 16-day vulnerable window, of which the final 9 days had public attack code in circulation. All searches run from disclosure to patch-plus-margin, and the target surface is the SSL VPN portal on TCP 443 — the one service the whole company reaches through.' },
            { action: 'Pull IDS and IPS history for the appliance across the whole window, looking for signatures matching this CVE class plus the generic exploitation shapes around it.', detail: 'IDS events for VPN-EDGE-01: a burst of six alerts at 03:27 UTC fourteen days ago — a signature matching this CVE class fired six times from one external IP against the portal. The IPS blocked four; two passed with a low confidence score. The date is five days before the public PoC existed. Either the operator held a private exploit, or early probing happened to match the signature class — and both readings are bad enough to keep going.' },
            { action: 'Pull VPN authentication and session logs for the window, because exploitation that succeeded leaves sessions and accounts that do not fit the baseline of normal remote access.', detail: 'Session logs show the normal population of remote users with one exception: a session from the same external IP as the two passed IDS alerts at 03:41 UTC fourteen days ago, authenticated through the SSL portal as svc_helpdesk — an account with no prior remote-login history — lasting 47 minutes and tunneling to two internal subnets no other remote session touched that month. The portal that was patched last night is no longer the story; the session is.' },
            { action: 'Correlate what that session did inside — internal authentication, EDR on touched hosts, proxy — because the question has changed from were we vulnerable to were we compromised and how far did they reach.', detail: 'During the 47-minute window: internal authentication events show svc_helpdesk logging on to two jump hosts (network logons, event 4624 type 3); EDR on one jump host shows credential-access-shaped activity — LSASS access by a signed but never-before-seen tool; and the proxy records a 300 MB upload from that jump host to a file-sharing domain with no prior history in the environment. The infrastructure team closed a patch ticket; the SOC is now looking at an intrusion with an eleven-day head start.' },
            { action: 'Escalate as a suspected compromise carrying the full timeline and evidence chain, and state plainly what the patch fixed and what it cannot have fixed.', detail: 'Escalation: suspected successful exploitation of the VPN CVE fourteen days ago — five days before public exploit code existed, implying a private exploit or signature-adjacent probing that still got through. Evidence chain: two passed IDS alerts from the external IP, the 03:41 svc_helpdesk session, lateral movement to two jump hosts, LSASS access, and a 300 MB exfiltration-shaped upload. The patch closed the vulnerability; it did not remove the actor, whatever persistence sits on the jump hosts, or the credentials that were taken. IR owns it from here.' },
          ],
          verdict: 'The vulnerability ticket was true but incomplete: the appliance was patched last night, and the history shows suspected successful exploitation fourteen days ago — before the public PoC, implying a private exploit or an early probe that slipped a low-confidence signature. The incident is escalated with a complete chain from external IP through VPN session to lateral movement and an exfiltration-shaped upload. What remains unknown: whether the two passed IDS alerts were truly this CVE or signature-adjacent noise, what persistence the actor left on the jump hosts, whether svc_helpdesk credentials were reused after the 47-minute session, and whether the 300 MB upload was staged data or cover traffic — each is scoped as an IR task with the supporting searches documented in the ticket.',
        },
        mistakes: [
          'Treating a patch date as the end of the story. Patching closes the vulnerability; it evicts nobody — persistence and stolen credentials survive the patch and keep working.',
          'Prioritizing by CVSS alone. A 9.8 with no exploit and no exposure can wait; a 7.4 on the KEV list against an internet-facing box is tonight. KEV and EPSS exist because severity is not urgency.',
          'Ignoring scanner-plus-200 patterns as inventory noise. The request answered 200 is a question about what the application handed back, and the follow-up requests are what decide probe versus exploitation.',
        ],
        practice: {
          guided: 'Rebuild the VPN-EDGE-01 timeline as a five-row table — disclosure, first IDS alert, suspicious session, public PoC, patch — and mark on each row which SOC data source would have caught it same-day. Then write the one sentence you would send the infrastructure team explaining why their closed ticket is not a closed incident.',
          challenge: 'A vendor advisory lands for your internal HR platform: CVSS 8.2, adjacent network vector, privileges required, no public exploit, not on KEV, EPSS at 2 percent. Draft your patch-priority recommendation with reasoning, the two things you would verify before accepting the vendor severity at face value, and the monitoring you would add for the next 30 days.',
        },
        takeaway: 'Vulnerability work at L1 is timeline work: disclosure, exploit, patch — and the question that matters is always what happened in the window between the first two and the last one. Read CVSS as severity, KEV and EPSS as urgency, and never accept a closed patch ticket as a closed incident without pulling the exposure-window history. On shift, every exploit-attempt alert against an internet-facing service deserves the same five-minute question: did anything succeed before the fix existed — because a patch closes a door, and it evicts no one.',
      },
      {
        id: 'l1-24',
        title: 'Social engineering beyond email: vishing, smishing and pretexting',
        mins: 9,
        objectives: [
          'Describe vishing, smishing and pretexting patterns users will encounter',
          'Break a pretext into authority, urgency, secrecy and channel switching',
          'Spot MFA fatigue and SIM swap signals in sign-in logs',
          'Receive a user report without blame and trigger the right immediate actions',
          'Check an account for compromise after any social engineering report',
        ],
        sections: [
          { h: 'The cheapest exploit is a person', md: `Every technical control you will ever read about in this course shares one weakness: they all assume the legitimate credential holder is cooperating willingly. Social engineering removes that assumption by asking the holder to cooperate with the attacker instead. It scales like phishing, it patches like nothing (there is no update for a helpful personality), and it beats firewalls by never touching them.

**Vishing** — voice phishing — is the phone version, and three patterns cover most of what you will see reported. **Help-desk impersonation**: "this is IT, we are migrating your mailbox tonight, stay on the line while we verify". **MFA-reset social engineering**: the goal is never the password anymore — it is the six-digit code, the push approval, the one-time link, read aloud or approved under pressure. **Exec-pressure framing**: "the CEO needs this in ten minutes, do not route me through the service desk". The common shape: a plausible authority, a reason you cannot verify them through normal channels, and a reason the verification would be rude.` },
          { h: 'Smishing and the anatomy of a pretext', md: `**Smishing** arrives by SMS and rides the formats people trust reflexively: **delivery and parcel lures** ("your package is waiting, reschedule here"), **payment lures** ("your account will be charged 79 euro unless you verify"), and **verification-code requests** ("reply with the code we just sent so we can confirm your identity"). SMS feels more personal than email, shows fewer URLs, and gets checked faster — which is exactly why it is growing.

Every pretext, on any channel, decomposes into four levers. **Authority**: a uniform, a title, a confident tone. **Urgency**: today, now, in ten minutes — because thought is the enemy of every scam. **Secrecy**: "do not discuss this with anyone, it is confidential" — because a colleague would recognize the con in one sentence. **Channel switching**: the conversation moves from email to phone to SMS, away from anything logged and anything normal, "to speed things up". When you debrief a user, name the levers they were hit with — it turns an embarrassing story into training material, and it teaches the pattern faster than any awareness video.` },
          { h: 'MFA fatigue and SIM swap: the account-takeover twins', md: `**MFA fatigue** — push bombing — is brute force applied to human patience: the attacker, holding a valid password, sends MFA push after push at 02:00 until the user approves one just to make the buzzing stop. In sign-in logs it reads as a distinctive stutter: a string of failed MFA attempts (user denied) in a tight window, then one success from an unfamiliar device or ASN, often at an odd hour. The mitigations are number-matching prompts and rate limiting, but the detection is yours: many denials then one approval is a pattern, not noise.

**SIM swap** attacks the phone number itself: the attacker convinces the mobile carrier to port the victim number to a new SIM, then receives every SMS code and call. The signals are a matched pair: a **phone-number change** on the account (or the user reporting dead service) followed by **sign-ins from impossible locations** — because the number now lives somewhere else. The user often notices the attack before any log does, when their phone drops off the network. Any report of "my number stopped working" plus SMS-based MFA in your environment should light up the same corner of your brain as a credential dump.` },
          { h: 'Receiving the report: no blame, thank, reset, document', md: `The user walking up to the SOC door saying "I think I made a mistake" is the single most valuable event in your day. Treat the moment accordingly, because it is fragile: one sharp word — "how could you click that?" — and not only does this user never report again, they tell their team the SOC bites. Reporting is your best sensor, and blame is how you blind it.

The receiving protocol: **thank them first**, explicitly, before anything else. **Capture the story verbatim** while it is fresh — times, exact words used by the caller, what was shared, what was clicked, any numbers or extensions displayed. **Reset** according to exposure — password, sessions, MFA, depending on what the story implies. **Document** the pretext script in the ticket, because pretexts are reused: the same mailbox-migration story will be told to other employees, and your verbatim record is what lets the service desk correlate. Then close the loop with the user: tell them what you found and that they did the right thing reporting. That last sentence is not politeness — it is sensor maintenance.` },
          { h: 'What the SOC checks after any social engineering report', md: `Whatever the channel — vishing, smishing, a too-good job offer — the account-side checks are the same five, in this order:

1. **Sign-in history** for the targeted account: successful sign-ins, failures, unfamiliar locations, anything in the minutes around the reported contact time.
2. **MFA method changes**: a new authenticator registered, a phone number changed, a backup method added — attacker takeover hygiene.
3. **New devices**: anything enrolled or remembered that the user does not recognize.
4. **Mailbox rules**: the classic persistence move — a rule that moves or hides incoming mail so the victim never sees the replies it would take to notice the fraud.
5. **Password-reset mail to other services**: attackers pivot from the compromised mailbox outward through every "forgot password" flow it can reach.

Then set a watch: enhanced alerting on that account for 48 hours — new rules, new devices, sign-ins from the hostile indicators — because a pretext that half-worked gets recycled the same evening, usually against the next person on the same team.` },
        ],
        tips: [
          'One sharp word at the report and you lose your best sensor: thank first, capture verbatim, reset, then document — in that order, every time.',
          'Many MFA denials in a tight window followed by one approval is push bombing wearing its log signature — treat it as account takeover, not user clumsiness.',
          'After any takeover suspicion, check inbox rules before declaring victory; the hidden rule is how attackers keep the mailbox after you reset the password.',
        ],
        worked: {
          scenario: 'At 16:52 UTC s.okafor from accounting arrives at the SOC door: someone calling themselves IT called at about 16:35 claiming a mailbox migration, and asked her to read out the six-digit code from her phone. She read the first code aloud, then got a bad feeling, hung up and came straight over. The caller ID showed an internal extension that turns out to belong to an unused meeting room.',
          steps: [
            { action: 'Thank the user and capture the details verbatim while they are fresh — the time of the call, what was asked, what was actually shared, and any numbers or extensions displayed — because the report is the reason this attempt has a chance of failing.', detail: 'No blame, ever. Facts captured: call at approximately 16:35, caller claimed a mailbox migration, requested the six-digit MFA code, user read one code aloud before doubting, then ended the call and walked over. One live code shared means the attacker may have held a working second factor during the minutes that code was valid — so every check that follows assumes live risk, not a near miss.' },
            { action: 'Check the account sign-in history for the last 24 hours with focus on the minutes around the call, because a successfully used code appears as a completed MFA authentication from somewhere new.', detail: 'Sign-in logs for s.okafor: one failed attempt at 16:36 from an unfamiliar ASN, then a successful sign-in at 16:37 with MFA satisfied by an authenticator code — ninety seconds after the user read the number out. The geolocation is far from her office, the device is not her registered laptop. The code was used. This is a confirmed compromise, not an attempt, and the classification changes now.' },
            { action: 'Take immediate containment in the right order: force a password reset, revoke all sessions and refresh tokens, re-register MFA from a verified-clean device, and block the unfamiliar device.', detail: 'Order matters: password first (kills the primary factor), then session and token revocation (kills the stolen cookies that survive password changes), then MFA re-registration on a clean device, then the device block. The attacker held one valid code; the assumption that they hold nothing else is only safe after all four steps complete — and not one step earlier.' },
            { action: 'Sweep for what the account touched while compromised: mailbox access, new inbox rules, downloads, and any password-reset mail from other services.', detail: 'Mailbox audit: three invoices opened and one vendor thread read. No mail forwarded and nothing sent — but a new inbox rule appeared at 16:39, named with a single dot, moving all incoming mail into an obscure folder: the classic hidden rule that would have hidden vendor replies from the real user while the attacker watched. The rule is deleted, the vendor thread is checked for tampering, and the reset-mail sweep to other services comes back clean.' },
            { action: 'Document, brief and set the watch: the ticket records the pretext script verbatim, the compromise timeline, the containment actions and the deleted rule, and the account stays on enhanced monitoring for 48 hours.', detail: 'The verbatim script goes in the ticket because pretexts repeat: the mailbox-migration story with the meeting-room extension will be searched against other user reports, and the service desk gets the awareness note — if IT calls you, IT never needs your code, and legitimate support can reset without reading anything aloud. Watch plan: alerts on any new inbox rule, any sign-in from the hostile ASN, and any MFA method change for this user for 48 hours.' },
          ],
          verdict: 'Confirmed compromise, contained: a vishing attack extracted one live MFA code from s.okafor and used it within ninety seconds to sign in from an unregistered device; the attacker read a vendor thread and installed a hidden inbox rule before containment completed. Password, sessions, MFA and the rule are all reset or removed, finance was warned about the vendor thread, and the account is on a 48-hour enhanced watch. What remains unknown: whether other users received the same call script (service-desk correlation pending), whether the meeting-room extension was abused for other internal-number spoofing (physical security engaged with timestamps), and whether the vendor thread feeds a later invoice-fraud attempt — each is documented as a tracked follow-up rather than assumed away.',
        },
        mistakes: [
          'Blaming the user who reports. One sharp word and you lose your best sensor for good — the next target stays silent, and the attacker gets the whole weekend.',
          'Stopping at the password reset. Sessions, tokens and MFA methods survive a password change; without revoking all of them the attacker keeps working from stolen cookies and a registered device.',
          'Skipping the inbox-rule check. The hidden rule is the standard takeover persistence move; missing it hands the mailbox straight back to the attacker after your reset.',
        ],
        practice: {
          guided: 'Replay the s.okafor timeline in three beats — 16:35 the call, 16:37 the code used, 16:39 the rule created. For each beat name the log you would check, what you expect to see there, and the earliest point the SOC could have detected this without the user walking over.',
          challenge: 'A user reports receiving 14 MFA prompts between 02:00 and 02:20 UTC and approving none of them, and asks what is happening. Draft your hypothesis, the exact log checks for both the push-bombing pattern and the credential status behind it, your containment decision in order, and what you would tell the user to do with future prompt floods.',
        },
        takeaway: 'Social engineering is the attack class your firewalls cannot see, which makes users your sensors and their reports your best telemetry. On shift, receive every report the same way — thank, capture verbatim, reset everything, then check the three quiet takeover signs: successful sign-ins, new inbox rules, changed MFA methods. And keep the 48-hour watch: the pretext that half-worked gets recycled the same evening, usually against the next person on the same team, and the verbatim script in your ticket is what lets the service desk catch it.',
      },
    ],
  },
  {
    after: 'l1-15',
    lessons: [
      {
        id: 'l1-25',
        title: 'OSINT enrichment and indicator pivoting',
        mins: 11,
        objectives: [
          'Define OSINT for L1 work as indicator enrichment, not people research',
          'Use WHOIS, passive DNS, certificate transparency and GeoIP to answer questions',
          'Perform the standard pivot moves between IPs, domains, hashes and siblings',
          'Judge source reliability and cross-check findings in two independent sources',
          'Write enrichment into tickets with source, timestamp, finding and confidence',
        ],
        sections: [
          { h: 'What OSINT means at L1', md: `OSINT — open-source intelligence — sounds like spy work, and in some jobs it is. In a SOC it is something narrower and more useful: **enriching indicators with public data** so your tickets carry evidence instead of adjectives. An indicator is a domain, an IP, a hash, a URL; enrichment is the answers you attach to it — how old is the domain, who hosts the IP, has any engine detonated the hash. That is the craft: narrow questions, public sources, findings written down.

The boundary matters legally and ethically: L1 OSINT is **infrastructure research, not people research**. Building dossiers on users, suspects or colleagues is a different discipline with different rules, and it is not your job. If a ticket ever asks you to background a person, that request goes to your lead and probably to legal — you enrich the domain they registered, not their life. Keep the distinction crisp and you will never be the person who made the SOC a privacy incident.` },
          { h: 'The passive sources and the question each answers', md: `Five source families cover almost all L1 enrichment. Learn them by the question each one answers, not by brand name:

| Source | The question it answers | What to note |
| --- | --- | --- |
| **WHOIS** | Who registered this domain, and when? | **Registration age** is the single most informative field |
| **Passive DNS** | What has this name resolved to, historically? | **First-seen resolution** dates infrastructure |
| **Certificate transparency** | What certificates exist for this name? | Public, timestamped, hard to fake |
| **URL analysis services** | What does this page do — without me visiting it? | Renders, screenshots and resources happen off your network |
| **ASN / GeoIP** | Who hosts this IP, and where? | Hosting history and reputation of the provider |

The pattern that should make you lean forward: a domain that is **young** (WHOIS days old), **freshly resolving** (passive DNS first seen yesterday) and **self-certified** (a single self-signed certificate in CT logs). No single field convicts anything — together they describe infrastructure that was born recently and quietly, which is the shape attack infrastructure takes. Legitimate update services, by contrast, tend to be old, steadily resolving and properly certified.` },
          { h: 'The pivot moves', md: `Enrichment becomes investigation when you pivot: take one indicator and ask what connects to it. The four standard moves:

- **IP → domains hosted**: reverse lookups on one address reveal what else lives there — attack operations often co-locate their staging, phishing and C2 domains on one host.
- **Domain → resolution history**: passive DNS shows every address the name has used and when — sudden infrastructure moves are operator hygiene, not normal business.
- **Hash → sample reports**: multi-engine and sandbox reports for the file — what family, what behavior, what it dropped and contacted.
- **Domain → sibling registrations**: search by registrant email or naming pattern to find the actor other domains — crews register batches (corp-finances.com and corp-finances.net in the same week).

Pivots compose into chains: hash → report → contacted domains → WHOIS on each domain → sibling registrations → a watchlist. That chain is how a single proxy alert about one weird domain becomes a request to block twelve. And it is also your scope argument: when you can show the same actor infrastructure touching three internal hosts, "possible" becomes "pattern" in the language a lead acts on.` },
          { h: 'Reliability and OPSEC: the rules that keep you safe', md: `Not all sources deserve equal weight. Rank them honestly: registrar and CT data are **primary records** (the thing itself); vendor threat blogs are strong but interpretive (someone told you what it means); forums and paste sites are weak until corroborated. And the working rule that survives every debate: **two independent sources before the word "high" appears in your ticket**. Reputation services disagree regularly; when two agree independently, you have a finding; when they conflict, you have a confidence level to write down.

OPSEC rules are shorter and absolute. **Never browse to a suspicious URL or domain from the corporate network** — that is detonation, and lookup services exist so you never have to be the client. **Never probe attacker infrastructure** — port scans and repeated lookups from your egress range tell the operator exactly who noticed them, and they rotate infrastructure in response. And **defang indicators** in every ticket, chat and email: cdn-update-svc[.]net and 91.219.238[.]7 cannot be auto-linked or auto-clicked by anyone downstream of your writing. The analyst who tips off the operator is the analyst who has to catch the same campaign again next week on fresh infrastructure.` },
          { h: 'Writing enrichment into the ticket', md: `Enrichment that lives in your head did not happen. The ticket format that survives review has four parts per finding: **source** (which service), **timestamp** (when you retrieved it), **finding** (what it said, quoted not paraphrased), **confidence** (what it supports and what it does not). A realistic paragraph:

"cdn-update-svc[.]net — WHOIS (retrieved 14:12 UTC): registered five days ago, privacy-protected, bulk-registration registrar. Passive DNS (14:15 UTC): first-ever resolution yesterday 06:03 UTC to 91.219.238[.]7, matching first appearance in our proxy logs. CT logs (14:16 UTC): single self-signed certificate, four days old. Confidence: high that this is freshly created infrastructure with masquerading naming; endpoint impact not yet assessed."

Why the timestamps matter: WHOIS records get redacted, DNS history ages, reputation verdicts flip. A finding with its retrieval time is checkable evidence tomorrow; without it, it is a memory. Confidence is stated as what the evidence supports, not as how you feel — "high that the domain is suspicious infrastructure" is a claim about the domain, deliberately not a claim about what happened on WS-FIN-04.` },
        ],
        tips: [
          'Domain age first: of every field in every source, WHOIS creation date does the most work — fresh plus privacy-shielded plus blandly named is the attack infrastructure trifecta.',
          'Defang everything, everywhere: cdn-update-svc[.]net in tickets, chats and emails, so nobody downstream ever clicks your evidence.',
          'Two independent sources before the word high — reputation data is wrong often enough that single-source confidence is how tickets get retracted.',
        ],
        worked: {
          scenario: 'Reviewing proxy logs during a quiet hour, you notice three workstations contacted cdn-update-svc[.]net six times yesterday — a domain with no appearance in the previous 90 days of history. Nothing else is alerting, and before deciding whether this deserves escalation, you enrich the domain properly.',
          steps: [
            { action: 'Ask WHOIS the registration question and record the answer with its retrieval timestamp, because domain age is the single most informative field in the entire enrichment workflow.', detail: 'WHOIS: cdn-update-svc[.]net registered five days ago, through a registrar with a reputation for cheap bulk registrations, registrant privacy-protected, one-year term. Nothing here is proof of anything — but legitimate CDN update domains are rarely five days old, privacy-shielded and freshly registered at the same time. Retrieval time 14:12 UTC goes into the note, because WHOIS is a snapshot, not a constant.' },
            { action: 'Ask passive DNS what resolved and when, because resolution history tells you whether this domain has any legitimate past or was born specifically for this campaign.', detail: 'Passive DNS: the domain first resolved to 91.219.238[.]7 yesterday at 06:03 UTC — the first resolution ever recorded for the name — and your proxy logs show the three workstations first contacting it within the same hour. Before yesterday the name did not exist in resolution space. A domain registered five days ago, resolving for the first time yesterday and touched by internal hosts the same day is a timeline consistent with fresh attack infrastructure, not with a long-standing update service.' },
            { action: 'Ask certificate transparency what certificates exist for the name, because the CT log is public, timestamped and effectively impossible to fake — and it answers whether the domain presents any validated identity at all.', detail: 'CT logs: exactly one certificate for the domain, **self-signed**, issued four days ago. No certificate authority validated anything — anyone can self-sign a certificate for any name in minutes. Real update services sit behind properly issued certificates with visible chains of trust; a lone self-signed certificate on a five-day-old name moves the assessment further toward hostile, while proving nothing by itself.' },
            { action: 'Ask ASN and GeoIP who hosts the address, and cross-check that finding on a second independent source before committing any confidence level to the ticket.', detail: 'ASN lookup: 91.219.238[.]7 sits on a small hosting provider with a documented history of abuse-tolerant service; GeoIP places it in a region where your vendor list shows no business relationships. A second, independent reputation source returns the same hosting verdict, reached separately from the first. Cross-check complete: two independent sources agree on hosting; WHOIS and CT independently agree on youth; passive DNS independently dates first use to yesterday.' },
            { action: 'Write the enrichment paragraph in ticket format — source, retrieval timestamp, finding, confidence — and let the evidence, not an adjective, drive the escalation decision the paragraph now justifies.', detail: 'Ticket paragraph: "cdn-update-svc[.]net — WHOIS (14:12 UTC): registered five days ago, privacy-protected, bulk registrar. Passive DNS (14:15 UTC): first-ever resolution yesterday 06:03 UTC to 91.219.238[.]7, matching first internal proxy appearance within the hour. CT logs (14:16 UTC): single self-signed certificate, four days old. ASN/GeoIP, cross-checked on two sources: small abuse-tolerant hoster. Confidence: high that this is freshly created infrastructure using deliberately bland naming; what the three workstations actually executed or downloaded is the EDR follow-up this enrichment now justifies."' },
          ],
          verdict: 'The enrichment supports escalation: cdn-update-svc[.]net shows every marker of freshly created, deliberately bland attack infrastructure — a five-day registration, first-ever resolution yesterday matching the first internal appearance, a single self-signed certificate, and abuse-tolerant hosting confirmed by two independent sources. Confidence is high on the domain characterization and explicitly not claimed on the endpoints: what the three workstations executed or downloaded is the EDR investigation this ticket recommends opening. What remains unknown: who registered the domain (privacy-shielded — attribution is out of scope for L1), whether the naming pattern has sibling registrations worth a watchlist entry, and whether the workstations are compromised or merely redirect casualties — all three are written as next actions, not guesses.',
        },
        mistakes: [
          'Browsing to the suspicious domain from your workstation to see what it serves. That is detonation on the corporate network; lookup and rendering services exist so you never have to be the client.',
          'Writing enrichment without retrieval timestamps. WHOIS and DNS answers change; a finding without its timestamp is unfalsifiable tomorrow and worthless in any review.',
          'Resting a verdict on a single source. Reputation data is wrong regularly enough that the rule is simple: two independent sources before the word high appears in your ticket.',
        ],
        practice: {
          guided: 'Take the cdn-update-svc[.]net paragraph and rebuild it as a table: one row per source, with columns for the question asked, the timestamped answer, and the confidence it earns. Then mark which single finding you would drop first if a second source contradicted it, and explain whether the paragraph still stands without it.',
          challenge: 'A proxy alert shows a workstation contacting update-svc-cdn[.]net — the same two words, different order. Draft your full enrichment workflow: which sources you would consult in what order, what result would raise or lower urgency, the OPSEC rules constraining you at each step, and the exact ticket paragraph you would write if every source comes back young and self-signed.',
        },
        takeaway: 'OSINT at L1 is enrichment, not espionage: you are answering narrow questions about domains, IPs and hashes so your tickets carry evidence instead of adjectives. Keep the source set small and honest — WHOIS for age, passive DNS for history, CT for certificates, ASN and GeoIP for hosting, lookup services so you never touch hostile infrastructure yourself. On shift, every enrichment paragraph you write has the same skeleton — source, timestamp, finding, confidence — and the discipline of two independent sources before high is what keeps your name off a retracted ticket and your egress range off an attacker watchlist.',
      },
      {
        id: 'l1-26',
        title: 'Sandboxes, VirusTotal and safe triage tooling',
        mins: 11,
        objectives: [
          'State what a sandbox proves and, more importantly, what it never proves',
          'Separate static indicators from dynamic behavior in a sample report',
          'Apply multi-engine consensus hygiene when reading hash lookups',
          'Explain sandbox evasion and why a clean detonation is not a clean bill',
          'Turn a sandbox report into ticket facts, IOCs and an escalation decision',
        ],
        sections: [
          { h: 'What a sandbox proves — and never proves', md: `A sandbox is a controlled virtual environment where a file or URL is executed and observed: processes, file changes, registry writes, network traffic, all recorded. What a detonation **proves**: this sample, in **that environment** (that OS, that patch level, those applications), at **that time**, produced **those observed behaviors**. That is a genuinely valuable, narrow claim — and the narrowness is the entire skill of reading these reports.

What a sandbox **never** proves is absence. "No activity detected" means no activity **was seen** — under those conditions, in that window. Malware routinely checks for VM artifacts, sleeps through observation windows, waits for user interaction the sandbox never simulates, or simply behaves differently on a real corporate network. So the sentence you must never write is "the sandbox says it is clean"; the honest sentence is "one detonation under default conditions showed no activity". A clean run is one data point. A clean bill of health does not exist in this trade.` },
          { h: 'Static indicators versus dynamic behavior', md: `Reports split into what a sample **is** and what a sample **does**. **Static indicators**: the hashes (the sample's IDs — SHA-256 is the one to quote), embedded **strings** (URLs, registry paths, PDB paths that leak build machine names), and the **imports** — the operating system functions the code can call. Imports are quiet tells: a PDF reader update that imports process-injection and keylogging APIs is not a PDF reader update. Static analysis is fast, safe, and works even when the sample refuses to run.

**Dynamic behavior** is the detonation record: the **process tree** (who spawned whom — the single most readable artifact in the report), **network activity** (every domain and IP contacted — your IOC list), **persistence attempts** (Run keys, scheduled tasks, services, startup folders — how it survives reboots), and **file and registry changes**. The craft is reading them as one story: document spawns script, script fetches binary, binary installs persistence and calls home. That story, not any single verdict line, is what your ticket should carry.` },
          { h: 'Multi-engine lookup hygiene', md: `A multi-engine service — VirusTotal is the household name — searches one hash across 70-plus antivirus engines and reports how many flagged it. Read the result as **votes, not truth**, with three hygiene rules. **Consensus matters**: 55 of 71 is an overwhelming signal; **1 of 71** is usually junk heuristics — packed legitimate software trips single vendors all the time, and generic names like "Script/WScript.Generic" from one engine are noise, not detection. **Freshness matters**: 2 of 71 on a sample first seen three hours ago means nobody has looked yet, not that the file is safe — low counts on young samples are a question mark, and a strong reason to detonate. **Labels matter**: **PUP** (potentially unwanted program) and Adware verdicts describe nuisance software, a different urgency class than Trojan or Backdoor — say which one you mean in the ticket, because "flagged by 12 engines" hides the difference.

One more rule that is pure OPSEC: look up **hashes**, never submit files you already possess to public services without checking your policy — uploading can share client data with the world. If the hash exists in the index, the answers are already there; if it does not, that freshness fact itself is enrichment.` },
          { h: 'Sandbox evasion: why clean is not benign', md: `Malware authors test against the same public sandboxes you use, and they build gates. **Environment awareness**: the sample looks for VM-specific drivers, sandbox process names, small disk sizes, and does nothing when it finds them. **Sleeping**: malware waits out the observation window — sleep for ten minutes in a five-minute sandbox and the report says no activity, technically truthfully. **User-interaction gates**: the payload only fires when a document is scrolled to page three, a button is clicked, or the mouse moves — things default detonations never do.

Your counters, at L1: **repeat detonations with different settings** — macros enabled (matching how the file arrived), Office applications present, longer observation windows, different OS versions. **Match the detonation to the delivery**: a macro document detonated with macros disabled shows you a quiet file and teaches you nothing about what happened to the user who clicked enable. And when a report contradicts strong contextual evidence — a phishing-attached file, fresh from a lookalike domain — trust the context and re-run before you trust the clean. Detonating **URLs** is its own mode: the service fetches and renders the page, following redirects, recording what a visitor's browser would have experienced — use it for links, use file detonation for attachments, and never confuse the two answers.` },
          { h: 'Reading the report into the ticket', md: `A sandbox report becomes ticket facts through three extractions. **The process tree as a chain**: WINWORD.EXE spawning cmd.exe spawning powershell.exe spawning a temp-folder binary is not four lines of trivia — it is the macro-dropper pattern, and it is also your fleet hunt query (search for office applications spawning command interpreters and you hunt this campaign by behavior, immune to hash changes). **The network IOC list, defanged**: every domain and IP contacted, written as cdn-update-svc[.]net style, with detonation timestamps. **The persistence findings**: a Run key pointing at a dropped binary is the line between a one-shot download and an installed backdoor, and it changes severity.

And the handling rules that keep all of this safe: reference the sample **by hash** everywhere — tickets, chats, escalations; **never execute it** on any corporate machine, including your own analysis box; detonate only in the approved environment, on the approved network segment; and if you must transfer it, do it the way your runbook says, not by email attachment. The hash is the safe form of a suspicious file — treat every other form as live ammunition.

- Extract: the chain, the defanged IOCs, the persistence — in that order.
- The verdict line cites the evidence; it never just says malicious or clean.
- Sandbox version and detonation time go in the ticket, because the report describes one environment at one moment.` },
        ],
        tips: [
          'A clean detonation is one data point, not a verdict — evasion via sleeps, environment checks and interaction gates is routine, and context outranks a quiet report.',
          'Read the process tree first: office-app spawning cmd or powershell is the dropper pattern and doubles as your behavior-based fleet hunt query.',
          'Hashes are the only safe way suspicious files travel through tickets and chats — every other form is live ammunition.',
        ],
        worked: {
          scenario: 'The morning queue has a phishing ticket: user d.almeida received invoice-4471.xlsm from a lookalike printing-vendor domain and opened it; the macro prompt appeared and she clicked enable before the gateway recall finished. The EDR shows no alert on her workstation yet. You have the sample hash, multi-engine lookup access and the company sandbox.',
          steps: [
            { action: 'Run the hash through the multi-engine lookup first — never the file itself — and read the result as votes with context, not as a verdict from authority.', detail: 'Hash lookup: 2 of 71 engines flag it, both with generic macro-downloader labels, first submission three hours ago. Two early detections with weak labels is the classic fresh-sample profile: either genuinely new malware that only heuristic engines have seen, or a malicious macro too new for consensus. Either way, a low count on a fresh sample is not evidence of safety — it is evidence that nobody has looked yet.' },
            { action: 'Detonate the file in the company sandbox with settings matched to how it arrived — Office present, macros permitted — because detonation conditions decide what you will see, and a default-disabled run would have shown you a quiet document.', detail: 'Detonation with Office enabled and macros permitted produces activity within seconds: WINWORD.EXE spawns cmd.exe, which spawns powershell.exe carrying a download command. A companion run with macros disabled shows only a document and a prompt — the exact difference between an informative detonation and a false clean, and the reason the conditions belong in the ticket note.' },
            { action: 'Read the process tree as an attack chain rather than a list of verdicts, because the tree tells you what class of attack you are handling and defines the hunt you will hand the endpoints team.', detail: 'Process tree: WINWORD.EXE → cmd.exe → powershell.exe → a dropped binary in the user temp folder. That is the macro-dropper chain in its standard shape: the document is the courier, PowerShell is the loader, the temp binary is the payload. The same chain becomes the EDR hunt query — office applications spawning command interpreters across the fleet — which finds victims by behavior even if the next email carries a different hash.' },
            { action: 'Extract the network IOCs and the persistence mechanism from the report, defang everything, and record what the sandbox observed together with when and under which settings it observed it.', detail: 'Network: two outbound connections — a POST to a first-seen domain and a GET to a second domain hosting the payload binary; both go into the ticket defanged with detonation timestamps. Persistence: a Run key created pointing at the temp binary, meaning the payload survives reboots — the difference between a one-shot download and an installed backdoor, and a severity change the ticket states explicitly.' },
            { action: 'Decide and escalate: the evidence now justifies treating the workstation as compromised and running a fleet hunt, and the ticket must say exactly what supports that and what does not.', detail: 'Verdict in the ticket: malicious macro dropper, high confidence, based on the sandbox chain (document → cmd → powershell → payload), observed persistence and outbound behavior — with the 2-of-71 lookup kept in its place as weak corroborating data, not the basis. Escalation requests: isolation and forensics on the workstation, the EDR fleet hunt on the process-tree pattern, a gateway search for other recipients of the same attachment hash, and both domains blocklisted — with the note that the payload host should be watched through lookups, never probed.' },
          ],
          verdict: 'Malicious true positive, escalated with high confidence: invoice-4471.xlsm is a macro dropper chaining cmd.exe and powershell.exe to download a payload, installing Run-key persistence and contacting two first-seen domains — established by conditions-matched sandbox detonation and weakly corroborated by a 2-of-71 multi-engine result on a three-hour-old sample. The user workstation is treated as compromised, and the fleet hunt is defined by behavior so hash-changing variants are covered. What remains unknown: what the downloaded payload does beyond its first observed actions (second-stage detonation pending in an isolated environment), whether other users enabled the macro before the recall completed, and whether the two domains serve other campaigns — watchlist and gateway sweep are the stated next steps, not assumptions.',
        },
        mistakes: [
          'Treating a clean sandbox run as a clean bill. Evasion is routine: sleeps, environment checks and interaction gates all produce quiet detonations of genuinely malicious files.',
          'Reading detection counts as truth in either direction. Engines are votes: 1 of 71 is usually heuristic noise, 2 of 71 on a fresh sample is a question mark, and only consensus plus behavior makes an answer.',
          'Executing the sample anywhere but the sandbox. Opening it on an analysis workstation — even with the VPN off — is detonation on corporate equipment; the hash is the safe way to reference it everywhere else.',
        ],
        practice: {
          guided: 'Take the invoice-4471.xlsm detonation report and split it three ways: static indicators, dynamic behavior, network IOCs. For each item write which SOC action it justifies — blocklist entry, hunt query, forensic image, user notice — and mark the one item you would still not act on without a second source, with your reasoning.',
          challenge: 'A colleague proposes detonating a URL from a phishing mail by opening it in a browser inside an analysis VM on the corporate network. Write the OPSEC correction: what is wrong with the plan, the safe alternatives for URL analysis, what a URL detonation can and cannot tell you compared with a file detonation, and how you would document the result in the ticket.',
        },
        takeaway: 'Sandbox and multi-engine results are evidence, not verdicts: a detonation tells you what a sample did in one environment at one time, and a clean run tells you only that nothing showed itself there. Read the process tree as a chain, extract and defang the network IOCs, treat persistence findings as the line between download and installation, and keep hash references as the only form in which suspicious files travel. On shift, the combination — consensus lookup, conditions-matched detonation, behavior-based hunt — is what turns a scary attachment into a scoped, escalated and defensible incident.',
      },
    ],
  },
]
