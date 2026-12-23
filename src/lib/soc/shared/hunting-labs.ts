// v194 — free hunting labs: the three community-standard free datasets a
// trainee hunts in WITHOUT building anything (no VMs, no hardware — the
// complement of the homelab bridge). Sourced from the user's "FREE HUNTING
// LAB" card series (BOTS / Kusto Detective Agency / The DFIR Report) and
// verified live before shipping:
//   · BOTS v1/v3 repos + S3 datasets — checked 200 (incl. the 135 MB
//     "attack-only" needle set, the recommended entry point)
//   · detective.kusto.io — STOPPED (Azure 403 "web app is stopped";
//     Microsoft Q&A 6087079, 2026-11-30, 10+ duplicates, no reply). The
//     teaching path routes around it: Azure/KDAHackathon case assets +
//     the free Kusto Playground cluster keep the SAME skills alive.
//   · thedfirreport.com — live, newest case 2026-02-23 verified 200.
// All wording original; facts (sizes, indexes, add-ons) from the repos' own
// READMEs. Ethics note is part of the contract, as with the homelab bridge.

export interface HuntingLab {
  id: string;
  title: string;
  url: string; // canonical entry point (lives in lab mode)
  status: "live" | "workaround" | "verified-remote"; // workaround = original site down, official replacement documented; verified-remote = blocked from our sandbox, verified live via 2026 reviews
  statusNote: string; // one line saying why
  skill: string; // the one skill this lab teaches
  domain: HuntingDomain; // which SOC domain this trains
  tier: "L1" | "L2" | "L3"; // platform tier it best follows
  estHours: number; // realistic first-run estimate
  freeForm: string; // what "100% free" actually means here
  practice: string[]; // "YOU'LL PRACTISE" checklist
  needs: string[]; // accounts / software you must gather
  steps: string[]; // HOW TO COMPLETE IT — build order, 5-6 concrete steps
  doneWhen: string; // observable finish criterion
  resumeLine: string; // how to phrase it on a CV
  firstCase: string; // "Start with:" — the concrete first hunt
}

/** The SOC domains the level paths cover. Mirrors the platform's module
 *  families so a trainee can go from a graded run straight to the real
 *  thing in the same skill. */
export const HUNTING_DOMAINS = [
  "alert-ops",
  "dfir",
  "hunt",
  "malware",
  "detection",
  "cloud",
  "adversary",
] as const;
export type HuntingDomain = (typeof HUNTING_DOMAINS)[number];

export const DOMAIN_LABEL: Record<HuntingDomain, string> = {
  "alert-ops": "Alert & SIEM operations",
  dfir: "Forensics & incident response",
  hunt: "Threat hunting & intel",
  malware: "Malware & traffic analysis",
  detection: "Detection engineering",
  cloud: "Cloud security",
  adversary: "Adversary emulation",
};

export const HUNTING_LABS: HuntingLab[] = [
  {
    id: "bots-splunk",
    title: "Boss of the SOC (BOTS)",
    url: "https://github.com/splunk/botsv1",
    status: "live",
    statusNote: "Repos and S3 datasets verified live (v1, v2, v3).",
    skill: "Hunting in Splunk with SPL",
    domain: "alert-ops",
    tier: "L1",
    estHours: 8,
    freeForm:
      "Dataset + Splunk Enterprise free trial (60-day, unlimited-dev personal license after). Pre-indexed = no ingest license volume.",
    practice: [
      "Hunting in Splunk with SPL",
      "Following an attacker step by step",
      "Spotting malware & data theft in real logs",
    ],
    needs: [
      "Splunk Enterprise trial (free download)",
      "~50 GB free disk for the full v1 set (6.1 GB tgz)",
      "Or just 135 MB for the attack-only set",
      "A web browser",
    ],
    steps: [
      'Do NOT start with the 6.1 GB full v1 set. Install the Splunk Enterprise trial, then download the 135 MB attack-only dataset ("just the needles, no haystack") — it is the same attack, small enough to search on a laptop.',
      "Untar it into $SPLUNK_HOME/etc/apps (the data is pre-indexed — no license volume counts against you), restart Splunk, then confirm the data exists: index=botsv1 earliest=0.",
      "Read the README first: it lists the exact add-on versions that parse each sourcetype (Fortigate, Tenable, Windows, Sysmon, Stream, Suricata). Field extraction depends on them — install what the table says, or searches return raw text.",
      "Get the CTF questions from the SA-ctf_scoreboard app or the community answer lists. Start with round 1 Q1 — it is always about the initial access event.",
      "Hunt each question top-down: the questions are ordered by the attack chain (entry → execution → persistence → theft). Write down the SPL that answered each one — THAT is your portfolio.",
      "Finished the attack-only set? Re-download the full v1 set and re-run your saved SPL: feel how much more noise the haystack adds. Then jump to botsv3 (320 MB, cloud-heavy: AWS CloudTrail, GuardDuty, Cisco ASA) for the modern version.",
    ],
    doneWhen:
      "You can narrate the BOTS v1 intrusion end to end — initial access, what executed, what persisted, where the data went — with the SPL query for each stage saved in your notes.",
    resumeLine:
      "Hunted a full intrusion from the ground-truth BOTS dataset in Splunk with my own SPL queries.",
    firstCase: "BOTS v1, attack-only dataset — round 1, question 1",
  },
  {
    id: "kusto-detective",
    title: "Kusto Detective Agency",
    url: "https://github.com/Azure/KDAHackathon",
    status: "workaround",
    statusNote:
      "The original site detective.kusto.io is currently stopped (Azure 403). The official case assets live on — same puzzles, played in a free Kusto cluster.",
    skill: "KQL / large-log hunting",
    domain: "hunt",
    tier: "L2",
    estHours: 10,
    freeForm:
      "Cases + Azure Data Explorer free cluster (the Playground cluster needs no Azure account or credit card).",
    practice: [
      "KQL queries from zero",
      "Finding needles in huge logs",
      "Skills for Sentinel & Defender",
    ],
    needs: [
      "A browser — zero install",
      "Azure Data Explorer Playground (https://dataexplorer.azure.com) — free cluster",
      "KDA case assets (github.com/Azure/KDAHackathon)",
      "The KQL cheat-sheet from learn.microsoft.com",
    ],
    steps: [
      "Know the status before you go: the gamified site (detective.kusto.io) is currently stopped — a Microsoft Q&A thread from Nov 2026 confirms the 403 with no official reply yet. Do not burn an evening on it; take the workaround path instead.",
      "Open https://dataexplorer.azure.com and attach the free Playground cluster — no Azure account, no credit card. This is your detective desk for every case.",
      "Pull the case files from the official Azure/KDAHackathon repo on GitHub (the same Digitown mysteries the game shipped, incl. Season-2-style five-challenge sets; community hint repos exist if a case stalls you).",
      "Ingest the case data: the KDA tables come as one-line .csv — pipe them into your Playground database with .ingest inline into <table> from the clipboard, or click Data → Ingest in the web UI.",
      "Solve Case 1 before reading ANY hint. The Season-1 opener only needs where, project, order by and a count — if you write those four clauses you can crack it; every later case adds one idea (join, make-series, geospatial binning).",
      "Keep a query notebook: one file per case with the question, your final KQL and the answer. The KQL muscle you build here is the SAME one Microsoft Sentinel and Defender XDR use — that is the whole point of the lab.",
    ],
    doneWhen:
      "A notebook with the KQL that solved at least the first five cases (or the KDAHackathon equivalent), each query still running in the Playground when you paste it back in.",
    resumeLine:
      "Solved Kusto Detective Agency cases in KQL on Azure Data Explorer — the query language behind Sentinel and Defender.",
    firstCase:
      'Season 1, Case 1 — "A rare bird" (only where / project / order by needed)',
  },
  {
    id: "dfir-report",
    title: "The DFIR Report",
    url: "https://thedfirreport.com",
    status: "live",
    statusNote: "Live and publishing — newest case verified Feb 2026.",
    skill: "Case reading → hunt ideas",
    domain: "hunt",
    tier: "L2",
    estHours: 6,
    freeForm:
      "Every case write-up, IOC list and ATT&CK table is free on the site. No account needed.",
    practice: [
      "How real attackers move",
      "Turning reports into hunt ideas",
      "MITRE ATT&CK in real life",
    ],
    needs: [
      "A browser — that is all",
      "The report index: thedfirreport.com/reports",
      "A note template (timeline / IOCs / hunt queries)",
    ],
    steps: [
      "Do not treat it as reading material. Treat each report as a mapped intrusion you must rebuild: the site documents real incidents from first click to ransomware with the evidence a responder actually saw.",
      'Start with a recent case (the reports page lists them newest-first — e.g. the Feb 2026 ActiveMQ → LockBit case). Read the Executive Summary, then the full "Initial Access → Execution → Persistence → … → Impact" chain once, end to end.',
      "Build the timeline yourself on paper: time-of-click, first execution, first persistence, credential access, lateral movement, exfil, ransom note. Only check back against the report when yours disagrees.",
      'Mine the IOC section: every hash, domain and IP is a hunt hypothesis. For each one write ONE query you would run in your SIEM ("would my logs even see this?") — this is the skill the panel grades in the platform\'s scenario runs.',
      "Map the chain to ATT&CK yourself before looking at their table: name the technique ID for what the attacker did at each stage, then compare. The gaps between your map and theirs are exactly what to study next.",
      'Close each case by writing three lines: the control that would have stopped the first click, the one that would have caught the pivot, and the one that would have limited the blast. That is the "so what" hiring managers listen for.',
    ],
    doneWhen:
      "One full case rebuilt: your own timeline, your own ATT&CK map, at least five hunt queries derived from its IOCs — written down, not just read.",
    resumeLine:
      "Converted real DFIR intrusion reports into ATT&CK maps and concrete hunt queries.",
    firstCase: "Any recent ransomware case on the reports page (newest first)",
  },
  {
    id: "letsdefend",
    title: "LetsDefend",
    url: "https://letsdefend.io",
    status: "live",
    statusNote:
      "Live and current; acquired by Hack The Box in Sept 2025, free tier unchanged.",
    skill: "Working a live SOC queue",
    domain: "alert-ops",
    tier: "L1",
    estHours: 6,
    freeForm:
      "Free Basic plan: courses, challenges, quizzes and a limited set of SOC alerts (hands-on labs capped ~1 hour/month). Paid VIP adds more — the free alerts are enough for a first shift.",
    practice: [
      "The full alert-to-verdict workflow",
      "Reading EDR/SIEM/proxy evidence tabs",
      "Closing alerts with written rationale",
    ],
    needs: [
      "A free LetsDefend account",
      "A browser — everything is in-platform",
    ],
    steps: [
      "Create the free account and open the SOC Analyst view — it renders a queue of alerts exactly like a first day on the job: nothing to install, everything in the browser.",
      "Open your first alert and follow the tabs top-to-bottom: EDR telemetry, log data, proxy, VirusTotal. The platform shows you the same evidence panes a real console would.",
      "Decide: malicious / benign / no-verdict. The free tier lets you close a limited number of alerts — spend them one at a time, and write the rationale comment BEFORE you submit, like it was going in a real ticket.",
      "When your verdict comes back wrong, open the community discussion for that alert and diff your reasoning against it — the miss is the lesson, not the score.",
      "Run the free SOC Analyst Learning Path lessons alongside (they unlock in the same account) so each alert you close also ticks a course module.",
    ],
    doneWhen:
      "Your first five alerts closed with written rationales, and for each wrong call a one-line note on the signal you missed.",
    resumeLine:
      "Worked a simulated SOC queue end to end — triaged EDR/SIEM/proxy evidence and closed alerts with documented verdicts.",
    firstCase:
      "The first free alert in the SOC Analyst queue (phishing/web categories first)",
  },
  {
    id: "cyberdefenders",
    title: "CyberDefenders",
    url: "https://cyberdefenders.org/blueteam-ctf-challenges",
    status: "live",
    statusNote:
      "Live; a large share of the blue-team CTF challenges are marked free.",
    skill: "Evidence-first investigations",
    domain: "dfir",
    tier: "L2",
    estHours: 8,
    freeForm:
      "Free challenges are downloadable artifact sets (PCAPs, memory images, logs) with hosted answer-checking — no fee, account required.",
    practice: [
      "Phishing & network forensics from raw artifacts",
      "Answer-first investigation discipline",
      "Timelines from mixed evidence types",
    ],
    needs: [
      "A free CyberDefenders account",
      "Your own tools: Wireshark, Volatility, timeline tools",
      "Disk space for downloads",
    ],
    steps: [
      "Register free and filter the challenges list for the ones marked Free — start with a phishing one (mail artifacts, header + attachment analysis) before any PCAP monster.",
      "Read the scenario card BEFORE downloading: note the questions, because in this format the answers ARE the flags — the questions are your investigation plan.",
      "Download the artifact set and work it locally with your own tools — this is deliberately bring-your-own-tooling so the platform does not hold your hand.",
      "Submit answers one at a time and treat a red mark as 're-check the evidence', not 'try random variants' — the platform grades precision, and guessing teaches nothing.",
      "After finishing (or stalling 30+ minutes on one question), read the community walkthrough — but only the step you were stuck on, then finish the rest yourself.",
    ],
    doneWhen:
      "One full challenge completed with your own tooling, plus a written timeline of the incident the artifacts describe.",
    resumeLine:
      "Solved blue-team CTF challenges (phishing / network forensics) with my own analysis toolchain.",
    firstCase: "A 'Free'-marked phishing challenge in the blue-team list",
  },
  {
    id: "htb-sherlocks",
    title: "HTB Sherlocks",
    url: "https://www.hackthebox.com/hacker/blue-team-labs-for-dfir",
    status: "live",
    statusNote:
      "Live and publishing; ~8 Sherlocks permanently free plus a new free one every two weeks, rest under VIP.",
    skill: "DFIR end-to-end case work",
    domain: "dfir",
    tier: "L2",
    estHours: 9,
    freeForm:
      "Free tier: ~8 rotating/permanent Sherlocks + one new free Sherlock every two weeks. Artifact bundles you download and investigate locally.",
    practice: [
      "Log & memory forensics on realistic cases",
      "Reconstructing intrusions from artifacts",
      "Building defensible conclusions from evidence",
    ],
    needs: [
      "A free Hack The Box account",
      "Wireshark, Volatility, Zimmerman's tools, a SIEM you already run",
      "7-Zip (bundles are password-zipped)",
    ],
    steps: [
      "Create the free HTB account and list the Sherlocks — filter for the free ones (the platform marks them); pick one tagged 'Easy' with a log-analysis flavor for your first.",
      "Download the artifact zip and unpack it with the provided password — the zip contains the raw evidence: logs, memory images, PCAPs, whatever the scenario is.",
      "Read the scenario brief first, then work the question list in order: the questions ARE the flags in this format, and they are sequenced to walk the intrusion chain.",
      "For each answer keep a one-line evidence citation (file + timestamp/field) — the write-up habit that separates a defensible conclusion from a guess.",
      "Retired or VIP Sherlocks you want later: note their names and check back — the free rotation adds a new one every two weeks.",
    ],
    doneWhen:
      "First Sherlock solved with every answer carrying an evidence citation, plus a 5-line incident summary in your notes.",
    resumeLine:
      "Investigated realistic DFIR Sherlock cases (logs/memory/PCAP) with cited evidence for every conclusion.",
    firstCase: "An 'Easy' free Sherlock in the DFIR/blue-team list",
  },
  {
    id: "mta-exercises",
    title: "Malware-Traffic-Analysis",
    url: "https://www.malware-traffic-analysis.net/training-exercises.html",
    status: "live",
    statusNote:
      "Live and still updated monthly (Nov 2026 exercise on the index at check time) — 115+ dated exercises.",
    skill: "PCAP malware analysis",
    domain: "malware",
    tier: "L2",
    estHours: 8,
    freeForm:
      "Every exercise is free: zipped infection PCAPs with password 'infected' — the classic real-malware traffic archive.",
    practice: [
      "Wireshark on real C2 traffic",
      "Extracting IOCs from network flows",
      "Writing the traffic section of an IR report",
    ],
    needs: [
      "Wireshark",
      "An isolated analysis VM (never your host)",
      "7-Zip (password: infected)",
    ],
    steps: [
      "Open the training-exercises index and pick one of the dated exercises — they go back years and every single one is a real captured infection.",
      "Unzip with the password 'infected' (that password is itself an industry convention — remember it). The zip contains the .pcap plus the exercise's questions page.",
      "In Wireshark start with the easy triage: Protocol Hierarchy statistics, then DNS and HTTP filters — the infection's first callback almost always shows in the first minutes of the capture.",
      "Extract the IOC set: C2 domains, IPs, UA strings, payload URLs, JA3 fingerprints. Export objects (HTTP) to grab dropped binaries — in the VM, hash them, do NOT run them.",
      "Answer the exercise's questions in order — they walk the full traffic-IR story — and save the whole thing as a one-page report with the queries you used.",
      "Repeat monthly: the site posts a new exercise nearly every month, so this is the one lab on this list you never actually finish.",
    ],
    doneWhen:
      "One exercise fully answered with an IOC table (domains, IPs, hashes) and the Wireshark display filters that found them.",
    resumeLine:
      "Analyzed real malware network traffic from live infections and produced IOC tables for detection.",
    firstCase: "The newest dated exercise on the index (top of the list)",
  },
  {
    id: "btlo",
    title: "Blue Team Labs Online (BTLO)",
    url: "https://blueteamlabs.online",
    status: "verified-remote",
    statusNote:
      "Unreachable from this sandbox's network but verified live via the Oct 2026 review — free downloadable challenges; scenario labs are paid.",
    skill: "Applied forensics challenges",
    domain: "dfir",
    tier: "L2",
    estHours: 7,
    freeForm:
      "Free challenges are downloadable files (phishing emails, PCAPs, memory dumps) worked with your own tools; scenario-based labs and paths are subscription.",
    practice: [
      "Phishing header & payload analysis",
      "Memory forensics with Volatility",
      "Reverse-engineering answers from evidence",
    ],
    needs: [
      "A free BTLO account (their site)",
      "Volatility 3, Wireshark, and similar local tools",
      "Patience: platform is challenge-style, not guided",
    ],
    steps: [
      "Note upfront: BTLO is challenge-style, NOT a training platform (their own FAQ says so) — come here AFTER LetsDefend, not before.",
      "Register free and pick a free downloadable challenge in a category matching your current platform module: phishing first, memory later.",
      "Download the artifact and work it with your own toolkit — the challenge page holds questions, not lessons; every answer must come from your own analysis.",
      "Verify your tooling against the challenge requirements BEFORE starting (e.g. Volatility 3 for memory images) — mismatched versions are the #1 wasted evening here.",
      "Finish one full challenge per visit rather than skimming five: the depth is the value, and the write-up is what you keep.",
    ],
    doneWhen:
      "One full challenge solved and documented with your own tool outputs as evidence.",
    resumeLine:
      "Solved applied-forensics challenges (phishing/memory) on the BTLO range with my own analysis tools.",
    firstCase:
      "A free phishing-category challenge (the most tooling-light entry)",
  },
  {
    id: "mordor-datasets",
    title: "Mordor (Security Datasets)",
    url: "https://github.com/OTRF/Security-Datasets",
    status: "live",
    statusNote:
      "Repo live; the datasets project re-replays emulated ATT&CK adversarial activity as security events.",
    skill: "ATT&CK-mapped log data",
    domain: "hunt",
    tier: "L3",
    estHours: 6,
    freeForm:
      "Entirely free/open-source: JSON event datasets of emulated adversary techniques (APT29 etc.) for replay in your own SIEM.",
    practice: [
      "Hunting labeled ATT&CK techniques in logs",
      "Replaying adversary activity in your SIEM",
      "Validating detections against known-evil",
    ],
    needs: [
      "Your own SIEM (Splunk/ELK — any homelab build)",
      "The datasets repo",
      "7-Zip for the zipped JSON",
    ],
    steps: [
      "Pick ONE technique you want to hunt (start with something mapped like T1059 command-line execution) and download just that dataset — the repo is large, do not clone blindly.",
      "Replay the JSON events into your SIEM with a timestamp inside your retention window, so they coexist with your normal noise — that coexistence is the whole point of replay.",
      "Write your hunt query for the technique BEFORE looking at the dataset's metadata: first hypothesize what the event would look like, then check.",
      "Confirm your query fires on the replayed events AND on nothing else in your normal traffic — the false-positive side is the half everyone skips.",
      "Record the mapping: technique ID → dataset → your query → hit count. That table is the beginning of a real hunt program, and exactly the L3 habit this platform grades.",
    ],
    doneWhen:
      "A hunt table with at least 3 techniques: dataset replayed, query hits, false-positive count in normal traffic.",
    resumeLine:
      "Replayed ATT&CK adversary event datasets in a SIEM and validated detection coverage against known-evil.",
    firstCase:
      "One small technique dataset (T1059-style command-line) in your existing homelab SIEM",
  },
  {
    id: "atomic-red-team",
    title: "Atomic Red Team",
    url: "https://github.com/redcanaryco/atomic-red-team",
    status: "live",
    statusNote:
      "Repo live and current; the industry-standard ATT&CK execution library.",
    skill: "Purple-teaming your detections",
    domain: "adversary",
    tier: "L3",
    estHours: 5,
    freeForm:
      "100% open-source: an execution library of atomic tests mapped to ATT&CK techniques, run from PowerShell or Python.",
    practice: [
      "Safely executing ATT&CK techniques",
      "Watching detections fire (or not)",
      "Turning gaps into new detection rules",
    ],
    needs: [
      "The homelab Windows/Linux VM (Sysmon already on it)",
      "PowerShell or Python for invoke-atomicredteam",
      "ATT&CK Navigator for the coverage map",
    ],
    steps: [
      "Install the atomics framework in your existing homelab VM — it is a script library, not a product: one module, zero infrastructure.",
      "Run your FIRST test only against a technique you already have a detection for — the point of the first run is proving the loop works, not finding gaps.",
      "Watch the alert fire. If it does not, you just learned more than any course teaches: your detection gap is now a fact, not a guess.",
      "Pick 5 more techniques across different tactics (one per phase of the kill chain) and run one at a time, watching each in your SIEM.",
      "Log the matrix in ATT&CK Navigator: technique → did my SIEM see it → which rule. This is literally the coverage map a detection engineering team maintains.",
      "Close the loop: for every 'not seen', write the missing rule (Sigma is the natural format) and re-run to confirm — that cycle is detection engineering.",
    ],
    doneWhen:
      "A coverage map with 6+ techniques tested, each marked seen/not-seen, and one previously-missing detection now firing.",
    resumeLine:
      "Ran controlled ATT&CK adversary emulations against my lab and closed the detection gaps I found.",
    firstCase:
      "One atomic test you already detect (proving the loop) before hunting gaps",
  },
  {
    id: "flaws-cloud",
    title: "flaws.cloud (AWS)",
    url: "http://flaws.cloud",
    status: "live",
    statusNote:
      "Live (http, not https); an AWS S3/ec2 security challenge — flaws2.cloud extends it to level 6+",
    skill: "Cloud misconfiguration hunting",
    domain: "cloud",
    tier: "L3",
    estHours: 4,
    freeForm:
      "100% free challenge hosted on real AWS resources; uses real (read-only) misconfigurations; only an AWS CLI with a free account is needed.",
    practice: [
      "S3 bucket enumeration & takeover paths",
      "Credentials in public artifacts",
      "Cloud security mindset: metadata, IAM, buckets",
    ],
    needs: [
      "AWS CLI + a free AWS account (no credit card charge)",
      "A browser",
      "Curiosity — the levels escalate",
    ],
    steps: [
      "Point the AWS CLI at the site's S3 URL as your first 'aha': list the bucket contents with anonymous access and read the first level's hints.",
      "Solve each level with ONLY the CLI and the clues found in the buckets you access — each level's solution is the next level's URL.",
      "When you hit the level teaching snapshot-recovery or leaked keys, slow down: those are the exact patterns that make real cloud IR cases (attacker finds exposed key → enumerates → escalates).",
      "Write a one-line takeaway per level as you go — 6 levels, 6 sentences: 'public buckets leak X', 'versioning enables Y', etc. Those ARE the cloud-detection rules of thumb.",
      "Finish and immediately run flaws2.cloud (same authors): it extends the game to IAM roles and escalation chains — the cloud L3 material.",
    ],
    doneWhen:
      "All 6 flaws.cloud levels solved with your own CLI work, plus the 6-sentence takeaway sheet.",
    resumeLine:
      "Solved the flaws.cloud AWS security challenge end-to-end — bucket exposure, leaked credentials, escalation paths.",
    firstCase: "Level 1: list the first S3 bucket anonymously",
  },
];

/** The master path: which labs to walk per platform tier, in order. The
 *  leveling mirrors the platform's own ladder — L1 guided steps, L2
 *  case judgment, L3 program ownership. */
export const MASTER_PATH: Record<
  "L1" | "L2" | "L3",
  { blurb: string; labIds: string[] }
> = {
  L1: {
    blurb:
      "Start here — guided, nothing to install, real queues and real data with the training wheels on.",
    labIds: ["letsdefend", "bots-splunk", "dfir-report"],
  },
  L2: {
    blurb:
      "Case judgment — bring your own tools, real artifacts, questions instead of lessons.",
    labIds: [
      "cyberdefenders",
      "htb-sherlocks",
      "mta-exercises",
      "btlo",
      "kusto-detective",
      "dfir-report",
    ],
  },
  L3: {
    blurb: "Own the program — prove coverage, close gaps, defend the cloud.",
    labIds: [
      "mordor-datasets",
      "atomic-red-team",
      "flaws-cloud",
      "kusto-detective",
    ],
  },
};

export const huntingLabById = (id: string) =>
  HUNTING_LABS.find((l) => l.id === id);

/** Ordered teaching set — the original card series first (01/03 BOTS,
 *  02/03 KDA, 03/03 DFIR), then the level-path additions. */
export function huntingLabs(): HuntingLab[] {
  return HUNTING_LABS;
}

/** The master-SOC path for one tier, resolved to full lab objects in order. */
export function masterPathFor(tier: "L1" | "L2" | "L3"): HuntingLab[] {
  return MASTER_PATH[tier].labIds
    .map((id) => huntingLabById(id))
    .filter((l): l is HuntingLab => Boolean(l));
}
