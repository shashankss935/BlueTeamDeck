#!/usr/bin/env python3
"""Chapters 1-8: overview, architecture, and the Operations/Intelligence views."""
from doc_lib import (S, para, bullets, h1_block, h2_block, make_table, stat_row,
                     shot, code_cut, code_file, code_at, callout, read_file,
                     Spacer, PageBreak, KeepTogether)


def build(story):
    # ============================================================ CH 1
    story += h1_block('1.  The Platform at a Glance', para(
        'CyberRange SOC is a single-tenant, browser-based <b>SOC analyst training '
        'simulator</b>: a production-styled Security Operations Center workspace '
        'where a live detection engine streams simulated telemetry, realistic '
        'alerts arrive continuously, and the user triages, investigates and '
        'closes them against server-side ground truth. On top of the operational '
        'floor sit three learning layers — a <b>Training Lab</b> that assembles '
        'graded scenario investigations at request time, an <b>Investigation '
        'School</b> that teaches the method step by step, and an <b>Academy</b> '
        'with tier tracks and certification exams. A fourth layer, the '
        '<b>Interview Room</b>, runs spoken L1/L2/L3 technical interviews with '
        'an AI interviewer. This document walks through every screen of the '
        'product with working screenshots, explains how each part functions, '
        'and prints the code that powers it.', 'lead'))
    story += stat_row([
        ('18', 'workspace views'),
        ('97', 'scenario archetypes'),
        ('15', 'graded decision kinds'),
        ('12', 'database models'),
        ('185', 'automated tests'),
    ])
    story.append(para(
        'The product deliberately behaves like a real SOC floor rather than a '
        'quiz app. A separate Bun micro-service (<b>soc-engine</b>, port 3004) '
        'generates alerts from 90 detection templates and 7 multi-stage attack '
        'chains, pushes them to the Next.js server over HTTP and Socket.IO, and '
        'keeps a live telemetry feed (network flows, SIEM log lines, engine '
        'status) running at four adjustable intensities. Every training '
        'scenario is assembled at request time from one shared entity context, '
        'so raw logs, process trees, timelines, network flows and identity '
        'events all tell the same story. Grading, hints and ground truth never '
        'leave the server before classification — the client physically cannot '
        'read the answers.'))
    story += shot('25-boot.png',
                  'Figure 1.1 — The workspace seconds after a cold boot: the v17 '
                  'shift snapshot has already restored the queue while the shell '
                  'reconnects to the detection engine (badge: Engine Retrying).',
                  max_height=200)
    story += h2_block('1.1  Where things live', para(
        'The whole UI is one Next.js App Router page that renders a single '
        'client component tree; there is no page routing inside the product — '
        'the sidebar switches views in client state. Server logic starts at '
        'the 25 API route handlers under <font face="DejaVuSans" size="8.5">'
        'src/app/api/soc/</font>, and the domain heart is '
        '<font face="DejaVuSans" size="8.5">src/lib/soc/store.ts</font> '
        '(1,735 lines of in-memory state, mutations and Prisma persistence). '
        'The table below maps the major areas of the repository to their role.'))
    story += make_table(
        ['Area', 'Path', 'Role'],
        [['App shell + 18 views', 'src/components/soc/', 'Client UI: sidebar, top bar, every workspace view'],
         ['Domain logic', 'src/lib/soc/', 'store.ts, training engine, templates, evidence, intel, VM, interview banks'],
         ['API surface', 'src/app/api/soc/', '25 route handlers — the only write paths'],
         ['Engine proxy', 'src/app/engine/', 'Same-origin streaming proxy to the Bun engine on :3004'],
         ['Detection engine', 'mini-services/soc-engine/', 'Standalone Bun + Socket.IO alert generator (225 lines)'],
         ['Database', 'prisma/schema.prisma + db/custom.db', '12-model SQLite schema via Prisma 6'],
         ['Client store', 'src/store/soc-client.ts', 'zustand state, Socket.IO client, polling fallback'],
         ['Tests', 'tests/*.test.ts', '185 bun tests: engine, API contracts, evidence consistency, VM, SIEM']],
        [0.20, 0.30, 0.50], mono_cols=(1,))
    story += h2_block('1.2  The 18 workspace views', para(
        'The sidebar groups the workspace into four working areas that mirror '
        'a real SOC shift: <b>Operations</b> (the live queue and its cases), '
        '<b>Intelligence</b> (enrichment, hunting and exposure), <b>Process</b> '
        '(response tooling and documentation) and <b>Learn</b> (the training '
        'layers). Every view is documented with a working screenshot in '
        'chapters 3 to 14.'))
    story += make_table(
        ['Group', 'Views', 'Chapter'],
        [['Operations', 'Command Center · Alert Triage · Incidents · Cold Cases · Network Monitor', '3 – 6'],
         ['Intelligence', 'Threat Intel · Threat Hunt · Mail & Malware · IOA Detections · Vulnerabilities', '7 – 9'],
         ['Process', 'Playbooks · SIEM Terminal · After-Action Report', '6, 10'],
         ['Learn', 'Frameworks · Training Lab · Academy · Interview Room · Career Progress', '11 – 14']],
        [0.16, 0.66, 0.18])
    story += callout(
        '<b>Companion artifacts.</b> The complete verbatim source listing '
        '(128 first-party files, line-numbered and syntax-coloured) ships as '
        '<i>CyberRange-SOC-Complete-Code.pdf</i>, and the full tree as '
        '<i>CyberRange-SOC-Complete-Source.zip</i>. This document quotes the '
        'code that matters per feature and explains how it works; use the two '
        'companions when you need every line.')

    # ============================================================ CH 2
    story += h1_block('2.  Architecture and Data Flow', para(
        'Two server processes and one browser make up the whole system. The '
        'Next.js server (port 3000) owns the truth: alerts, incidents, '
        'metrics, progress and grading live in its memory and SQLite database. '
        'The Bun engine (port 3004) owns generation: it fabricates alerts and '
        'telemetry, is stateless across restarts by design, and never touches '
        'the database. The browser talks to both — HTTP fetches for state and '
        'actions, a Socket.IO connection (proxied same-origin under '
        '<font face="DejaVuSans" size="8.5">/engine/</font>) for the live '
        'firehose.'))
    from doc_lib import embed_image, AVAIL_W
    import os
    diag = embed_image(os.path.join('/home/z/my-project/scripts/docpdf', 'architecture.png'),
                       max_width=AVAIL_W * 0.98, max_height=300)
    diag.hAlign = 'CENTER'
    story += [Spacer(1, 10), diag, Spacer(1, 5),
              para('Figure 2.1 — Process topology: browser, Next.js server and '
                   'the stateless detection engine.', 'caption'), Spacer(1, 10)]
    story += h2_block('2.1  Technology stack')
    story += make_table(
        ['Layer', 'Technology', 'Notes'],
        [['Framework', 'Next.js 16.1 (App Router)', 'output: "standalone"; single client page'],
         ['UI', 'React 19 + TypeScript 5', 'shadcn/radix primitives, lucide icons, recharts'],
         ['State', 'zustand 5 (client) / globalThis singletons (server)', 'one store, delta-merged action results'],
         ['Styling', 'Tailwind CSS v4 + @theme tokens', 'Graphite & Electric Cyan design system (ch. 14)'],
         ['Database', 'Prisma 6 + SQLite', 'file db/custom.db, 12 models, no FKs'],
         ['Realtime', 'Socket.IO 4.8 (polling transport)', 'client → /engine/ proxy → engine'],
         ['Engine', 'Bun micro-service, port 3004', 'alert generation, telemetry, intensity'],
         ['AI', 'z-ai-web-dev-sdk (GLM)', 'AI mentor, interview grading, TTS + ASR'],
         ['Tests', 'bun test', '185 tests across 9 files']],
        [0.16, 0.40, 0.44])
    story += h2_block('2.2  Boot sequence', para(
        'When <font face="DejaVuSans" size="8.5">SocApp</font> mounts it calls '
        '<font face="DejaVuSans" size="8.5">init()</font> in the zustand '
        'store, which fetches <font face="DejaVuSans" size="8.5">'
        'GET /api/soc/state</font>. The first state request triggers '
        '<font face="DejaVuSans" size="8.5">loadPersisted()</font> — six '
        'Prisma models read in parallel — and returns the newest 100 alerts '
        'with their evidence blobs stripped and grading truth redacted, plus '
        'incidents, metrics, progress, shift, VM and playbook state, '
        'hand-gzipped. Simultaneously the client opens the Socket.IO '
        'connection through the same-origin proxy; the engine answers '
        '<font face="DejaVuSans" size="8.5">engine:status</font> and replays '
        'the last 40 log lines. Until the socket is healthy, a 3-to-10-second '
        'HTTP polling fallback keeps the UI alive.'))
    story += code_file('src/app/page.tsx',
                       caption='Listing 2.1 — src/app/page.tsx: the entire page tree. '
                               'One client component renders everything.')
    story += code_file('src/lib/db.ts',
                       caption='Listing 2.2 — src/lib/db.ts: the Prisma client singleton.')
    story += h2_block('2.3  Alert lifecycle', para(
        'The engine loop schedules the next alert between 14–26 seconds in '
        'calm intensity and 1.6–3.6 seconds in storm, with an 8–30 percent '
        'chance of starting a chain. Each alert is emitted on the socket as '
        '<font face="DejaVuSans" size="8.5">alert:new</font> and pushed to '
        'the platform via <font face="DejaVuSans" size="8.5">POST '
        '/api/soc/ingest</font>, which deduplicates by id and caps the queue '
        'at 300. The browser optimistically prepends the alert and rings the '
        'notification bell. Opening an alert lazily fetches its full evidence '
        'blob; every analyst decision flows through the single dispatcher '
        '<font face="DejaVuSans" size="8.5">POST /api/soc/action</font>, '
        'which mutates memory, updates metrics, persists what is persistable '
        'and returns an <font face="DejaVuSans" size="8.5">ActionOutcome</font> '
        'the client delta-merges. Escalations at tier 2 or higher '
        'automatically open an Incident that follows the NIST phases.'))
    story += h2_block('2.4  What survives a restart', para(
        'The persistence boundary is deliberate and must be understood before '
        'changing it: the live operational floor is memory-only so every '
        'training session starts clean, while anything representing durable '
        'analyst progress is written through Prisma. The v17 shift snapshot '
        'additionally saves the whole live state (alerts, incidents, shift, '
        'playbook runs) as one gzipped JSON row, so an in-progress shift '
        'survives dev reloads.'))
    story += make_table(
        ['State', 'Lives in', 'Survives restart'],
        [['Alerts (cap 300), incidents, shift, notifications, metrics', 'store.ts memory', 'No — snapshot only'],
         ['Active training instance + decisions', 'globalThis.__socTraining', 'No'],
         ['Engine telemetry, log buffer, intensity', 'engine memory', 'No (by design)'],
         ['Live shift snapshot (alerts + incidents)', 'ShiftSnapshot row (gzip+base64)', 'Yes'],
         ['Analyst profile (XP, counters, goal, calibration, ATT&CK log)', 'AnalystProfile singleton', 'Yes'],
         ['Achievements, lessons, quiz scores', 'Achievement / LessonProgress', 'Yes'],
         ['VM finding lifecycle + scan runs', 'VulnAssignment / ScanRun', 'Yes'],
         ['Training attempts (score/skills/decisions JSON)', 'TrainingAttempt', 'Yes'],
         ['Daily challenge runs, cold-case archive, interview runs', 'DailyRun / ColdCase / InterviewRun', 'Yes'],
         ['Investigation School progress', 'localStorage (per browser)', 'Client-side only'],
         ['Threat-intel API keys', 'data/intel-keys.json (mode 0600)', 'Yes']],
        [0.46, 0.32, 0.22])

    # ============================================================ CH 3
    story += h1_block('3.  Command Center (Dashboard)', para(
        'The Command Center is the analyst\u2019s first screen after boot and '
        'the operational home page of the product. A KPI row leads with the '
        'numbers a shift lead cares about — critical open, high open, total '
        'open alerts, active incidents, MTTD and classification accuracy — '
        'each rendered as a flat card with a sparkline, a movement pill '
        'comparing the last five minutes and a target line. Below it, the '
        '<b>Priority investigation queue</b> lists the alerts that most need '
        'attention with a severity rail, asset, owner and a live SLA '
        'countdown (Critical 30 min, High 4 h, Medium 24 h). An alert-stream '
        'area chart and a severity-mix donut visualise the last five minutes '
        'and the overall distribution, and a shift-briefing card summarises '
        'the floor state in one paragraph.'))
    story += shot('01-dashboard.png',
                  'Figure 3.1 — Command Center, dark theme: KPI cards with '
                  'sparklines and movement pills, priority investigation queue '
                  'with SLA countdowns, alert stream and severity mix.')
    story += h2_block('3.1  How the dashboard works', para(
        'Everything on this screen derives from the metrics object the server '
        'computes on every mutation and ships with '
        '<font face="DejaVuSans" size="8.5">GET /api/soc/state</font>, plus '
        'the alert list itself. The KPI row is a pure projection — there is '
        'no dashboard-specific backend — so the numbers always agree with the '
        'triage queue. The v32/v33 UI pass moved engine telemetry '
        '(generated-alert count, uptime, client count and the alert-volume '
        'intensity selector) out of the top bar into the sidebar\u2019s '
        'Detection Engine box, and gave the charts a restrained arctic-cyan '
        'ink (<font face="DejaVuSans" size="8.5">#45c4d1</font>) so the data '
        'reads as operational rather than decorative. The MTTD card shows an '
        'explicit awaiting-first-detection empty state instead of a fake zero.'))
    story += code_at('src/components/soc/dashboard-view.tsx',
                     r'export function DashboardView', before=0, after=42,
                     caption='Listing 3.1 — dashboard-view.tsx: the view selects live '
                             'metrics and queue slices straight from the shared store.')

    # ============================================================ CH 4
    story += h1_block('4.  Alert Triage', para(
        'Alert Triage is the heart of the operational floor: an '
        'evidence-driven investigation workspace built around the loop '
        '<i>read → enrich → correlate → classify → contain → resolve</i>. The '
        'left column is the live queue with search, status and severity '
        'filters, source and category selectors and priority sorting; the '
        'centre is the alert workspace; the right rail carries coaching and '
        'the graded checklist. The queue can be filtered to a chosen analyst '
        'level (L1/L2/L3) which also reshapes the coaching, the practice '
        'scripts and the tools offered — timeline reconstruction unlocks at '
        'L2, hunt queries and the detection bench at L3.'))
    story += shot('02-triage.png',
                  'Figure 4.1 — Alert Triage: live queue with filters, level '
                  'selector and the triage loop tagline.')
    story += h2_block('4.1  The alert workspace', para(
        'Selecting an alert opens the full workspace: an identification block '
        '(detection product, rule, risk score 0–99 computed Splunk-style from '
        'severity, threat-intel verdict and asset criticality), typed '
        'entities, and up to ten evidence tabs — Overview, Entities, Logs, '
        'Timeline, Threat Intel, Hunt (SPL/KQL), MITRE, Identity, Endpoint '
        'and Network. The evidence is generated per alert by '
        '<font face="DejaVuSans" size="8.5">buildEvidence()</font> from one '
        'shared entity context, so the hash in a log line is the same hash '
        'the process tree shows and the timeline sequences. Classification '
        '(True Positive / False Positive / Benign True Positive) is graded '
        'server-side against hidden ground truth, with an optional '
        'confidence slider that feeds the calibration trainer (ch. 14). The '
        'AI Analyst tab answers free-text questions about the alert — its '
        'prompt is built without the ground-truth fields, and its output '
        'never affects scoring.'))
    story += shot('03-triage-detail.png',
                  'Figure 4.2 — An open alert: identification block, evidence '
                  'tabs, practice-this-alert panel, graded checklist and the '
                  'confidence slider.')
    story += code_at('src/components/soc/triage-view.tsx',
                     r'^function QueueItem', before=0, after=42,
                     caption='Listing 4.1 — triage-view.tsx: a queue row renders severity, '
                             'risk, source product and level fit badges from the alert alone.')
    story += h2_block('4.2  Answer-leak redaction', para(
        'The non-negotiable rule of the platform is that grading truth never '
        'reaches the client before the analyst commits. '
        '<font face="DejaVuSans" size="8.5">redactAlert()</font> strips the '
        '<font face="DejaVuSans" size="8.5">groundTruth</font> and '
        '<font face="DejaVuSans" size="8.5">why</font> fields from every '
        'alert payload until a classification is recorded; after that the '
        'fields are revealed as teaching feedback. Regression tests drive '
        'the real route handlers and deep-scan responses for these keys.'))
    story += code_at('src/lib/soc/store.ts',
                     r'export function redactAlert', before=4, after=16,
                     caption='Listing 4.2 — store.ts: the redaction gate every alert '
                             'payload passes through.')
    story += h2_block('4.3  Practice this alert', para(
        'The right rail offers the same alert as a graded exercise at three '
        'levels: L1 runs the triage script (evidence → disposition → '
        'escalation), L2 adds correlation and scoping decisions, L3 runs '
        'advanced hunting hypotheses. Clicking a level calls '
        '<font face="DejaVuSans" size="8.5">POST /api/soc/training '
        '{type:\u2019start-alert\u2019}</font>, which reuses the exact Training '
        'Lab engine — not a second grader — and the attempt lands in the '
        'same history and skill profile.'))
    story += code_at('src/components/soc/triage-tabs.tsx',
                     r'function AiAnalystTab|function AiAnalyst|AI Analyst', before=2, after=34,
                     caption='Listing 4.3 — triage-tabs.tsx: the AI mentor tab posts the '
                             'alert context (never the ground truth) to /api/soc/ai-assist.')

    # ============================================================ CH 5
    story += h1_block('5.  Incidents and Cold Cases', para(
        'Two views manage case lifecycle beyond the single-alert loop. '
        '<b>Incidents</b> open automatically when an alert is escalated to '
        'tier 2 or higher, or when a multi-stage chain is promoted through '
        '<font face="DejaVuSans" size="8.5">campaign-incident</font>; each '
        'incident walks the NIST phases — Detect, Analyse, Contain, Eradicate, '
        'Recover, Post-Incident — with per-step completion, comments, lessons '
        'learned and a formal close-out. <b>Cold Cases</b> is the archive of '
        'unresolved true-positive alerts that aged out of the live pool: the '
        'platform seals them server-side (the snapshot stays on the server '
        'because it contains grading truth), ranks them for reopening, and '
        'can push one back to the top of the queue with retro-active '
        'intelligence attached. Classifying the reopened alert resolves the '
        'case.'))
    story += shot('03-incidents.png',
                  'Figure 5.1 — Incidents: NIST phase tracker, severity and '
                  'escalation tier, linked alerts and close-out controls.')
    story += h2_block('5.1  Escalation judgement', para(
        'Escalation is graded, not just recorded. The tier the analyst '
        'chooses (0 stay at tier 1, 1 escalate to senior, 2 call the IR '
        'team) is compared with what the severity and ground truth imply; '
        'adjacent tiers earn partial credit and a wrong-tier escalation '
        'based on a misclassification costs XP with an explanation. If the '
        'alert is still unclassified the platform coaches instead of '
        'scoring — it never discloses the hidden verdict in the message.'))
    story += code_at('src/lib/soc/store.ts',
                     r'export async function escalateAlert', before=0, after=36,
                     caption='Listing 5.1 — store.ts: escalation writes the timeline, '
                             'scores judgement and opens an incident at tier 2+.')
    story += shot('04-coldcase.png',
                  'Figure 5.2 — Cold Cases: sealed true positives with reason, '
                  'age and one-click reopen with retro intel.')
    story += code_at('src/lib/soc/coldcase.ts',
                     r'export function reopenTransform', before=0, after=28,
                     caption='Listing 5.2 — coldcase.ts: reopening re-ages the snapshot '
                             'into a fresh queue alert without leaking its sealed truth.')

    # ============================================================ CH 6
    story += h1_block('6.  Network Monitor and SIEM Terminal', para(
        'Two views keep the floor feeling live. The <b>Network Monitor</b> '
        'renders the engine\u2019s one-per-second <font face="DejaVuSans" '
        'size="8.5">net:tick</font> telemetry as traffic charts, a '
        'top-talkers table and a protocol breakdown, capped client-side at '
        '90 samples. The <b>SIEM Terminal</b> is a working console: it '
        'streams the engine\u2019s fake log lines (client cap 120), ships '
        'with command shortcuts (<font face="DejaVuSans" size="8.5">intel, '
        'vulns --kev, net, playbooks, shift start, export</font>) and — since '
        'v22 — executes a bounded, dependency-free SPL-style query language '
        'over the generated events.'))
    story += shot('05-network.png',
                  'Figure 6.1 — Network Monitor: live traffic telemetry from '
                  'the engine\u2019s net:tick stream.')
    story += h2_block('6.1  The bounded query engine', para(
        'A query such as <font face="DejaVuSans" size="8.5">query index=* | '
        'stats count by severity</font> is parsed into at most six stages '
        'over at most 200 rows with 50 groups and a 500-character limit: '
        '<font face="DejaVuSans" size="8.5">index=</font> selection, '
        '<font face="DejaVuSans" size="8.5">where</font>, '
        '<font face="DejaVuSans" size="8.5">stats</font>, '
        '<font face="DejaVuSans" size="8.5">sort</font>, '
        '<font face="DejaVuSans" size="8.5">head/tail</font>, '
        '<font face="DejaVuSans" size="8.5">dedup</font>, '
        '<font face="DejaVuSans" size="8.5">table/fields</font>. The engine '
        'is pure and deterministic — twenty unit tests pin its semantics — '
        'and the same hunt queries the platform suggests per alert '
        '(Splunk SPL and Microsoft KQL side by side) run here unchanged.'))
    story += shot('13-terminal-query.png',
                  'Figure 6.2 — SIEM Terminal executing a live stats-by-severity '
                  'query over the generated event stream.')
    story += code_at('src/lib/soc/shared/siem-query.ts',
                     r'export function runSiemQuery', before=0, after=52,
                     caption='Listing 6.1 — siem-query.ts: parse and execute a bounded '
                             'SPL-style pipeline over the in-memory event set.')

    # ============================================================ CH 7
    story += h1_block('7.  Threat Intelligence and Threat Hunt', para(
        'The <b>Threat Intel</b> view enriches any indicator — IP, domain, '
        'hash, URL — through three layers: a curated static knowledge base '
        'of attacker infrastructure, a deterministic offline enricher that '
        'produces consistent verdicts and context without network access, '
        'and a live fan-out to 20+ internet sources (VirusTotal, AbuseIPDB, '
        'OTX, GreyNoise and more) for analysts who provide their own keys. '
        'Keys are managed at runtime through '
        '<font face="DejaVuSans" size="8.5">/api/soc/intel/keys</font>, stored '
        'mode-0600 in a gitignored file, and only ever displayed as masked '
        'hints. <b>Threat Hunt</b> turns the same intelligence into '
        'proactive work: a library of hunt hypotheses mapped to MITRE '
        'techniques, each with ready-to-run SPL/KQL queries and a candidate '
        'generator that mines the live alert pool for matches.'))
    story += shot('06-intel.png',
                  'Figure 7.1 — Threat Intel lookup: verdict, confidence, '
                  'source hits and relationships for an indicator.')
    story += code_at('src/lib/soc/intel-live.ts',
                     r'export async function lookupIntel', before=0, after=40,
                     caption='Listing 7.1 — intel-live.ts: the live lookup fans an '
                             'indicator out to every configured provider with TTL caches '
                             'and token buckets.')
    story += shot('07-hunt.png',
                  'Figure 7.2 — Threat Hunt: hypothesis cards with MITRE '
                  'mapping, candidate counts and one-click query hand-off.')
    story += code_at('src/lib/soc/hunt.ts',
                     r'export function huntCandidates', before=0, after=36,
                     caption='Listing 7.2 — hunt.ts: candidates are mined from the live '
                             'pool by entity kind, so every hunt starts from real data.')

    # ============================================================ CH 8
    story += h1_block('8.  Mail & Malware and IOA Detections', para(
        'The <b>Mail & Malware</b> view is the phishing workbench: a '
        'mail-gateway queue of suspicious messages with full headers, '
        'authentication results (SPF/DKIM/DMARC), attachment and URL '
        'inspectors, one-click phish reporting and gateway actions — '
        'quarantine, release, purge — that are scored like everything else. '
        'The <b>IOA Detections</b> view demonstrates detection engineering: '
        'a catalogue of Indicators-of-Attack rules (behavioural correlations '
        'such as brute-force-then-success, beaconing volumes,Impossible '
        'travel) is continuously evaluated over the alert stream, producing '
        'matches with confidence, contributing events and the MITRE '
        'technique they evidence. Each rule can be inspected with its '
        'window and threshold, and matching hunts are suggested.'))
    story += shot('08-mail.png',
                  'Figure 8.1 — Mail & Malware: gateway queue with message '
                  'inspector and quarantine / release / purge actions.')
    story += h2_block('8.1  Behavioural correlation', para(
        'The IOA engine is deliberately transparent — it is a teaching '
        'model of how detection rules work. Each rule declares the event '
        'kinds it correlates, a time window and a minimum event count; the '
        'evaluator slides that window over the platform\u2019s alerts, '
        'scores matches and remembers state so repeat runs do not re-raise '
        'the same finding. The same rules feed the Threat Hunt mapping and '
        'the detection-engineering training mode.'))
    story += shot('09-detections.png',
                  'Figure 8.2 — IOA Detections: behavioural matches with '
                  'confidence, contributing events and MITRE mapping.')
    story += code_at('src/lib/soc/ioa.ts',
                     r'export function evaluateIoa', before=0, after=44,
                     caption='Listing 8.1 — ioa.ts: sliding-window correlation of '
                             'behavioural rules over the alert stream.')
    story += code_at('src/lib/soc/ioa.ts',
                     r'export const IOA_RULES', before=0, after=26,
                     caption='Listing 8.2 — ioa.ts: the head of the rule catalogue.')
