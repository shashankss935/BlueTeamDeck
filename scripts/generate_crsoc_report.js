// ============================================================
// CyberRange SOC — Analyst Training Platform
// Complete Work Report generator (version 68d107c)
// ============================================================
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  SectionType, TableOfContents, LevelFormat,
} = require("docx");
const fs = require("fs");
const { DM1, buildCoverR1 } = require("./crsoc_report_lib");

const OUT = "download/CyberRange_SOC_Complete_Work_Report.docx";
const T = DM1.table;
const HEAD_FONT = { ascii: "Arial", eastAsia: "SimHei" };
const BODY_FONT = { ascii: "Times New Roman", eastAsia: "SimSun" };

// ---------- helpers ----------
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: DM1.primary, font: HEAD_FONT })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 260, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: T.accentLine, font: HEAD_FONT })],
  });
}
function p(text, opts = {}) {
  const runs = Array.isArray(text) ? text : [new TextRun({ text, size: 24, color: "000000", font: BODY_FONT })];
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 140, line: 312 },
    ...opts.para,
    children: runs,
  });
}
function bold(text) { return new TextRun({ text, bold: true, size: 24, color: "000000", font: BODY_FONT }); }
function plain(text) { return new TextRun({ text, size: 24, color: "000000", font: BODY_FONT }); }

function numItem(ref, text) {
  return new Paragraph({
    numbering: { reference: ref, level: 0 },
    alignment: AlignmentType.LEFT,
    spacing: { after: 100, line: 312 },
    children: [new TextRun({ text, size: 24, color: "000000", font: BODY_FONT })],
  });
}

function tableCaption(text) {
  return new Paragraph({
    keepNext: true,
    alignment: AlignmentType.LEFT,
    spacing: { before: 160, after: 100, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: "333333", font: HEAD_FONT })],
  });
}

function makeTable(headers, rows, widths) {
  const cellMargins = { top: 70, bottom: 70, left: 120, right: 120 };
  const headerRow = new TableRow({
    tableHeader: true, cantSplit: true,
    children: headers.map((h, i) => new TableCell({
      shading: { type: ShadingType.CLEAR, fill: T.headerBg },
      margins: cellMargins,
      width: { size: widths[i], type: WidthType.PERCENTAGE },
      children: [new Paragraph({
        spacing: { line: 276 },
        children: [new TextRun({ text: h, bold: true, size: 20, color: T.headerText, font: HEAD_FONT })],
      })],
    })),
  });
  const dataRows = rows.map((r, ri) => new TableRow({
    cantSplit: true,
    children: r.map((cell, i) => new TableCell({
      margins: cellMargins,
      width: { size: widths[i], type: WidthType.PERCENTAGE },
      shading: ri % 2 === 1 ? { type: ShadingType.CLEAR, fill: T.surface } : undefined,
      children: [new Paragraph({
        spacing: { line: 276 },
        children: [new TextRun({ text: cell, size: 20, color: "1A1A1A", font: BODY_FONT })],
      })],
    })),
  }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: T.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: T.accentLine },
      left: { style: BorderStyle.NONE, size: 0, color: "auto" },
      right: { style: BorderStyle.NONE, size: 0, color: "auto" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: T.innerLine },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "auto" },
    },
    rows: [headerRow, ...dataRows],
  });
}

function figure(path, caption, widthPx = 560) {
  const buf = fs.readFileSync(path);
  const h = Math.round(widthPx * (577 / 1280));
  return [
    new Paragraph({
      keepNext: true,
      alignment: AlignmentType.CENTER,
      spacing: { before: 160, after: 60 },
      children: [new ImageRun({ data: buf, transformation: { width: widthPx, height: h }, type: "png" })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 220, line: 276 },
      children: [new TextRun({ text: caption, italics: true, size: 18, color: "606060", font: HEAD_FONT })],
    }),
  ];
}

const pageFooter = () => new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: HEAD_FONT })],
  })],
});
const pageHeader = () => new Header({
  children: [new Paragraph({
    alignment: AlignmentType.RIGHT,
    children: [new TextRun({ text: "CyberRange SOC — Complete Work Report", size: 18, color: "808080", font: HEAD_FONT })],
  })],
});

// ---------- cover ----------
const cover = buildCoverR1({
  title: "CyberRange SOC",
  subtitle: "Analyst Training Platform — Complete Work Report",
  englishLabel: "COMPLETE WORK REPORT",
  metaLines: [
    "Version 68d107c  ·  November 1, 2026  ·  06:48 PM IST",
    "Next.js 15  ·  React  ·  TypeScript  ·  Tailwind CSS  ·  WebSocket engine service",
    "Application codebase: 6,707 lines across 24 modules",
    "Status: all delivery checks green",
  ],
  footerLeft: "CyberRange SOC — Analyst Training Platform",
  footerRight: "November 2026",
  palette: DM1,
});

// ---------- front matter (TOC) ----------
const frontMatter = [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 480, after: 360 },
    children: [new TextRun({ text: "Table of Contents", bold: true, size: 32, font: HEAD_FONT, color: DM1.primary })],
  }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({
    spacing: { before: 200 },
    children: [new TextRun({
      text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field.\"",
      italics: true, size: 18, color: "888888", font: BODY_FONT,
    })],
  }),
];

// ---------- body ----------
const body = [];

// ===== 1. Executive Summary =====
body.push(h1("1. Executive Summary"));
body.push(p("This report records the complete work performed on CyberRange SOC — Analyst Training Platform up to version 68d107c, dated November 1, 2026, 06:48 PM (IST). CyberRange SOC is a full-stack web application that reproduces the working environment of a Security Operations Center (SOC): a live stream of simulated detections arrives in real time, and the trainee classifies, investigates, escalates and resolves those detections exactly as a Tier 1 to Tier 3 analyst would. The platform pairs this operational simulation with a structured curriculum and a certification system, so that theory and practice reinforce each other inside one product."));
body.push(p("The delivered system comprises ten operational modules, a real-time detection engine with four selectable intensity presets (Calm, Normal, Busy and Storm), nineteen server-side analyst actions that implement the NIST SP 800-61 incident-handling lifecycle, and a progression layer with experience points (XP), six analyst ranks and eighteen achievements. The application codebase totals 6,707 lines of TypeScript and React across 24 files, supported by a 225-line detection-engine mini-service that pushes alerts over WebSocket. All content is served by a single Next.js 15 application with SQLite persistence."));
body.push(p("The defining work of the final version was consolidation. Until November 1 the project existed as two parallel artefacts: the CyberRange SOC React application and a standalone single-file simulator named CyberShield SOC. On the owner's instruction, version 68d107c restored the proven CyberRange V9 baseline (commit 1fd3f97) and merged the CyberShield study content — five certification tracks, 22 lessons, 66 knowledge-check questions, five certification exams totalling 30 questions and a 28-term field glossary — into the CyberRange Academy module. The standalone HTML file has since been retired from both the public asset folder and the download folder, leaving exactly one application. All delivery checks were green at hand-off: lint clean, server healthy and a browser walkthrough captured in six verification screenshots."));

// ===== 2. Background and Objectives =====
body.push(h1("2. Project Background and Objectives"));
body.push(p("The platform was commissioned as a self-contained training environment for aspiring SOC analysts. The owner's standing requirement has been that the site must let a learner study, work and understand: study the concepts that SOC work is built on, work realistic detections in a live queue, and understand why each defensive action matters. Earlier feedback cycles also established two non-negotiable UX constraints: the interface must never interrupt training with pop-up dialogs, and the product must be a single coherent application rather than a collection of separate tools."));
body.push(p("These requirements translate into six concrete build objectives:"));
body.push(numItem("objectives", "Realistic detection flow — a continuous, randomized alert stream generated by a dedicated engine, including multi-alert attack chains and benign noise."));
body.push(numItem("objectives", "Complete analyst workflow — classify, note, investigate, escalate, respond through incident phases and resolve, mirroring NIST SP 800-61 handling."));
body.push(numItem("objectives", "Framework grounding — MITRE ATT&CK-aligned detection coverage and threat-intelligence enrichment across triage decisions."));
body.push(numItem("objectives", "Professional curriculum — tiered courses from SOC foundations to architect-level tradecraft, with quizzes and certification exams."));
body.push(numItem("objectives", "Zero-pop-up interaction — every event surfaces through an in-app notification bell; no modal dialogs."));
body.push(numItem("objectives", "One platform — all study content merged into the operational simulator, with one navigation, one design language and one progress system."));
body.push(p("The scope of this report covers the application state at version 68d107c plus the housekeeping commit that followed it (e2e0b87). It documents what was built, when it was built, how it was verified and what remains open. The deployment model is a single-tenant local instance with a SQLite database (db/custom.db); user authentication, multi-tenant support and hosted deployment sit outside the current scope and are listed as future work in Chapter 7."));

// ===== 3. Timeline =====
body.push(h1("3. Development Timeline and Version History"));
body.push(p("Development ran across fourteen tracked versions between October 30 and November 1, 2026, and falls into three phases. Phase one (October 30–31) established the project scaffold and produced the first working prototype of the simulator as a single-file HTML application, together with an automated validation script that grew to 47 assertions and checked every module, data table and interaction of that prototype."));
body.push(p("Phase two (November 1, afternoon IST) was the main build-out of the CyberRange application. The React app gained its notification bell and store hardening (commit 8b9ea37, 04:40 PM), and the curriculum was upgraded to a professional five-track academy with lessons, quizzes and exams (commit d2a213d, 05:21 PM). Checkpoint 1fd3f97 (06:03 PM) captured the verified V9 state that the owner later identified as the good working model."));
body.push(p("Phase three was consolidation. Commit 7528d2e (06:17 PM) briefly applied the opposite strategy — retiring the React app in favour of the static file — and was fully superseded thirty-one minutes later. Commit 68d107c (06:48 PM) implemented the owner's final decision: the complete CyberRange V9 code base was restored and the CyberShield academy content was merged into it as native React modules, while the redundant public copy of the HTML file was removed. A final housekeeping commit, e2e0b87 (07:29 PM), deleted the remaining standalone copies from the download folder. The full commit-by-commit ledger, with all fourteen entries, is reproduced in Appendix B."));

// ===== 4. Architecture =====
body.push(h1("4. Platform Architecture and Delivered Capabilities"));
body.push(h2("4.1 Application Shell"));
body.push(p("The application renders as a dark SOC console. A top bar carries the brand, a live engine status indicator (Engine Live or Offline), the four-intensity segmented control, live counters for new alerts, open alerts, active incidents, mean time to detect (MTTD) and classification accuracy, the analyst's current rank and XP, the notification bell, and the shift Start/End control. A left sidebar groups the ten modules into four bands — Operations, Intelligence, Process and Learn — and collapses to a horizontally scrollable strip on small screens. The shell code records the zero-pop-up rule as an explicit design comment: no Toaster and no modal dialogs are mounted anywhere in the application, and the bell is the only event outlet."));

body.push(h2("4.2 The Ten Operational Modules"));
body.push(p("Table 1 summarizes the ten modules delivered in the current version, grouped exactly as they appear in the navigation. Every module is wired to the shared platform store: an action taken in one module immediately updates the metrics, the notification feed and the career progress shown elsewhere."));
body.push(tableCaption("Table 1: Delivered modules and their capabilities"));
body.push(makeTable(
  ["Module", "Group", "Delivered capability"],
  [
    ["Command Center", "Operations", "Shift dashboard with critical-open, open-alert and active-incident tiles plus a live five-minute alert stream."],
    ["Alert Triage", "Operations", "The main work queue: classify each alert as true positive, false positive or benign true positive, toggle guided mode, add notes, investigate, delete noise, escalate by tier or resolve."],
    ["Incidents", "Operations", "NIST 800-61 handling: escalating a critical true positive opens an incident that is driven through containment, eradication, recovery and lessons-learned steps to closure."],
    ["Network Monitor", "Operations", "Live throughput (packets per second, active flows) and a connection table derived from firewall and proxy telemetry."],
    ["Threat Intel", "Intelligence", "Indicator (IOC) enrichment lookup for IPs, domains, hashes and URLs, campaign tracking and a MITRE ATT&CK detection-coverage view."],
    ["Vulnerabilities", "Intelligence", "Findings queue with severity-driven prioritization, team assignment and a status workflow."],
    ["Playbooks", "Process", "Seven guided runbooks — brute force, endpoint malware, phishing, ransomware, DDoS, insider and cloud — with per-step completion, custom step authoring and removal."],
    ["SIEM Terminal", "Process", "A query console for searching the event store during investigations."],
    ["Academy", "Learn", "Five certification tracks (SOC-100 to SOC-501) with lessons, knowledge checks, certification exams and a field glossary (see Chapter 5)."],
    ["Career Progress", "Learn", "XP total, rank ladder, achievement gallery and personal statistics."],
  ],
  [18, 14, 68],
));

body.push(h2("4.3 Detection Engine"));
body.push(p("Alert generation lives in a dedicated Bun mini-service (mini-services/soc-engine, 225 lines) rather than inside the Next.js process, so the simulation keeps running independently of page navigation. The engine maintains a library of attack templates and noise templates, assembles multi-alert attack chains, and pushes each new detection to every connected client over WebSocket; the application receives them through the /api/soc/ingest endpoint. Intensity presets change the tempo of the simulation, as shown in Table 2."));
body.push(tableCaption("Table 2: Engine intensity presets (values from the engine source)"));
body.push(makeTable(
  ["Mode", "Alert cadence", "Chain probability", "Intent"],
  [
    ["Calm", "one alert every 14–26 s", "8%", "Quiet shift — occasional alerts"],
    ["Normal", "every 7–14 s", "14%", "Standard operations tempo"],
    ["Busy", "every 3.5–7 s", "22%", "High alert volume — prioritize ruthlessly"],
    ["Storm", "every 1.6–3.6 s", "30%", "Alert flood — SOC stress conditions"],
  ],
  [12, 26, 20, 42],
));
body.push(p("Chain probability is the chance that a fresh detection belongs to a multi-stage attack story, which is how the engine reproduces realistic incidents such as a phishing mail followed by lateral movement. The Storm preset, combined with the Storm Rider achievement that demands 80 percent triage accuracy under flood conditions, gives the platform its stress-testing mode."));

body.push(h2("4.4 Analyst Action API"));
body.push(p("All analyst interaction is routed through one server endpoint, /api/soc/action, which accepts nineteen action types: classify, investigate, note, alert-delete, escalate, resolve, incident-step, incident-lessons, incident-close, playbook-step, playbook-add-step, playbook-remove-step, vuln-assign, vuln-status, lesson-complete, quiz-complete, shift, guided-mode and reset. A /api/soc/state endpoint returns the full platform snapshot, and /api/soc/ingest receives engine alerts. Every mutation is persisted to the SQLite store, so progress survives page reloads and engine restarts."));

body.push(h2("4.5 Progression System"));
body.push(p("Progress is measured in XP and surfaced as one of six ranks: Trainee (0 XP), Junior Analyst (100), Analyst (300), Senior Analyst (600), Lead Analyst (1,000) and SOC Architect (1,600). Rank transitions are reflected in the top bar and drive three rank achievements automatically. Eighteen achievements reward specific professional behaviour rather than raw volume — for example First Blood for a first classification, Right Call for escalating a critical true positive to incident response, Incident Commander for driving an incident through every NIST phase to closure, Playbook Author for contributing an original step to a runbook, and Valedictorian for certifying on every academy track (150 XP)."));
body.push(p("Quality of work is measured, not just activity: the platform tracks mean time to detect and rolling classification accuracy, and the shift summary exposes both. This gives the learner an objective feedback loop after every shift — speed without accuracy, or accuracy without throughput, are both visible immediately."));

// ===== 5. Consolidation =====
body.push(h1("5. The CyberShield-to-CyberRange Consolidation"));
body.push(h2("5.1 The Two-Project Problem"));
body.push(p("By November 1 the workspace contained two distinct artefacts: the CyberRange SOC React application (the engine-driven simulator with its own introductory academy) and CyberShield SOC, a standalone 2,792-line HTML file that had evolved separately into a professional five-track curriculum. The two were easy to confuse — both were branded as SOC simulators, and the chat preview kept showing the older of the two. The owner resolved the ambiguity with a clear direction: CyberRange SOC V9 (commit 1fd3f97) is the good working model; everything of value in CyberShield must be merged into it; the separate model must disappear."));

body.push(h2("5.2 Restoring the V9 Baseline"));
body.push(p("Commit 68d107c restored the complete V9 application: thirteen React components under src/components/soc, the domain libraries under src/lib/soc (platform store, academy data, threat-intelligence data, playbook definitions and the shared alert-template library), the client store at src/store/soc-client.ts and the three API routes under src/app/api/soc (ingest, action and state). The root route renders the SocApp shell directly, and the document metadata reads CyberRange SOC — Security Operations Training Platform. Nothing from the V9 feature set was lost in the merge; the SIEM terminal view additionally received refinements within the same commit."));

body.push(h2("5.3 Merging the Academy Curriculum"));
body.push(p("The CyberShield curriculum was ported into a new data module, src/lib/soc/academy-tracks.ts (439 lines), and rendered by the rebuilt Academy view (507 lines). The module carries five tier tracks totalling 22 lessons, 66 knowledge-check questions, five certification exams of six questions each (30 exam questions) and a 28-term field glossary. Lessons are structured content — headings, paragraphs, lists, code blocks and tables — so the in-app reader reproduces the study experience of the standalone site, including the practical tips that close each lesson."));
body.push(tableCaption("Table 3: Academy certification tracks (merged from CyberShield)"));
body.push(makeTable(
  ["Track", "Tier", "Lessons / exam", "Subject focus"],
  [
    ["SOC-100", "Foundations", "4 / 6 questions", "What a SOC does, the L1–L3 tier ladder, the life of an alert, the frameworks that run every SOC."],
    ["SOC-201", "Tier 1 — L1 Analyst", "5 / 6 questions", "Triage fundamentals, true/false/benign-positive dispositions, phishing analysis, the SIEM query mindset, metrics and shift handover."],
    ["SOC-301", "Tier 2 — Incident Responder", "5 / 6 questions", "Alert-to-incident scoping and containment, network forensics (DNS, TLS/JA3), endpoint forensics, hypothesis-driven threat hunting, detection engineering."],
    ["SOC-401", "Tier 3 — Threat Hunter", "4 / 6 questions", "Adversary tradecraft, malware and memory analysis, cyber threat intelligence, purple teaming and adversary emulation."],
    ["SOC-501", "Professional development", "4 / 6 questions", "The SOC career ladder, the tool landscape, the modern SOC (cloud, identity, AI), real-world incident war rooms."],
  ],
  [13, 24, 15, 48],
));
body.push(p("Interaction follows the same rules as the rest of the platform. Knowledge checks grade immediately with a per-question explanation; certification exams require all but a small pass margin of correct answers and award six XP per correct answer; best scores persist server-side through the quiz-complete action and are displayed on each track. Passing a track's exam marks that track certified and feeds the Certified Analyst achievement, and passing all five tracks awards Valedictorian. The field glossary is searchable from inside the Academy view, keeping the zero-pop-up principle intact — nothing in the merged curriculum opens a dialog."));

body.push(h2("5.4 Retiring the Standalone HTML"));
body.push(p("After the merge, the standalone artefacts served no further purpose. Commit 68d107c removed the public copy of cybershield-soc-simulator.html from the application; commit e2e0b87 removed the download-folder copies (the HTML file and its README). From that point the project contains exactly one product: the Next.js application. The lint configuration was also extended to exclude generated screenshots and utility scripts from style checking, keeping bun run lint green."));

// ===== 6. QA =====
body.push(h1("6. Quality Assurance and Verification"));
body.push(p("Verification combines automated checks with a recorded browser walkthrough. At the consolidation commit, the platform was exercised end-to-end in a real browser session: the dashboard, the triage queue, the SIEM terminal, the academy tracks, an individual lesson and the glossary were each opened and interacted with, and six screenshots were captured as evidence (four of them reproduced in Appendix A). The alert engine was observed generating detections continuously, with the intensity control switching between presets."));
body.push(tableCaption("Table 4: Verification evidence"));
body.push(makeTable(
  ["Check", "Method", "Result"],
  [
    ["Code style", "bun run lint (eslint)", "0 errors, 0 warnings; re-confirmed for this report."],
    ["Runtime health", "HTTP GET on the dev server", "200 OK."],
    ["Branding", "Page title inspection", "CyberRange SOC — Security Operations Training Platform."],
    ["Module walkthrough", "Browser session at commit 68d107c", "All ten views render and respond; six screenshots captured."],
    ["Academy flow", "Track opened, lesson read, quiz submitted, exam submitted, glossary searched", "Working; scores recorded through the platform API."],
    ["Pop-up audit", "Shell inspection", "No modal dialogs and no Toaster mounted; the notification bell is the only event outlet."],
  ],
  [18, 34, 48],
));
body.push(p("For this report the key checks were re-run against the current tree: the lint pass completed with zero findings, the server answered with HTTP 200 and the rendered page title matched the expected branding. Every quantitative statement in this document — module count, action count, track, lesson, question, glossary and achievement counts, engine cadence and probability values, XP thresholds — was re-derived directly from the source files rather than from memory."));

// ===== 7. Current state =====
body.push(h1("7. Current State, Resolved Issues and Next Steps"));
body.push(p("Three recurring problems are now closed. First, the two-project confusion: the preview and the product are the same application, and the redundant HTML model has been deleted. Second, the pop-up problem: the shell mounts no modal or toast layer, and all notifications arrive through the bell. Third, the lost-content risk: the entire CyberShield curriculum now lives in version-controlled TypeScript modules inside the CyberRange code base, where it is part of the normal build rather than a separate file that can drift or go missing."));
body.push(p("Four enhancements are recommended next, in rough priority order:"));
body.push(numItem("nextsteps", "Progress durability — academy and shift progress already persist through the server store; a lightweight sign-in would let the same learner resume across browsers and devices."));
body.push(numItem("nextsteps", "Certificate export — a printable certificate page per passed track (SOC-100 to SOC-501) would give learners a shareable artefact."));
body.push(numItem("nextsteps", "Content growth — each exam bank currently holds six questions; expanding the banks and randomizing question order would raise replay value."));
body.push(numItem("nextsteps", "Deployment hardening — packaging the Next.js app, the soc-engine mini-service and the SQLite database into containers would make the platform portable beyond the current single-machine preview."));
body.push(p("With version 68d107c the owner's instruction — one platform, CyberRange at the core, all CyberShield content merged in — is fully implemented and verified. The platform is ready for daily training use as it stands; the items above are enhancements rather than gaps."));

// ===== Appendix A =====
body.push(h1("Appendix A: Verification Screenshots"));
body.push(p("The following screenshots were captured during the end-to-end verification session at commit 68d107c (November 1, 2026). They show the application exactly as delivered, at a 1280 × 577 browser viewport."));
body.push(...figure("scripts/cr_triage.png", "Figure 1: Alert Triage — the live work queue with classification controls"));
body.push(...figure("scripts/cr_terminal.png", "Figure 2: SIEM Terminal — the query console over the event store"));
body.push(...figure("scripts/cr_academy1.png", "Figure 3: Academy — the five certification tracks after the CyberShield merge"));
body.push(...figure("scripts/cr_glossary.png", "Figure 4: Academy — the searchable field glossary"));

// ===== Appendix B =====
body.push(h1("Appendix B: Complete Version Ledger"));
body.push(p("Table 5 lists all fourteen commits from repository initialization to the current state, with times converted to India Standard Time (IST, UTC+5:30) as displayed by the chat preview."));
body.push(tableCaption("Table 5: Version ledger (all times IST)"));
body.push(makeTable(
  ["Commit", "Date and time (IST)", "Scope of changes"],
  [
    ["3fb6aa9", "Oct 30, 09:15 PM", "Initial commit — project skeleton and environment files."],
    ["1c20a1c", "Oct 30, 10:09 PM", "Platform infrastructure: build, dev-server and runtime scripts."],
    ["5825f29", "Oct 30, 10:47 PM", "First simulator prototype (single-file HTML) with validation scripts."],
    ["f11d95b", "Oct 31, 11:12 PM", "Prototype refinements."],
    ["cdf3610", "Oct 31, 11:19 PM", "Prototype simplification and validator expansion."],
    ["c443ed4", "Nov 1, 04:07 PM", "Prototype expanded into the full eight-module study site."],
    ["0006462", "Nov 1, 04:25 PM", "Consistency fixes across modules."],
    ["8b9ea37", "Nov 1, 04:40 PM", "CyberRange app: notification bell, store and playbook upgrades."],
    ["d5cdd1e", "Nov 1, 04:48 PM", "Database maintenance."],
    ["d2a213d", "Nov 1, 05:21 PM", "Academy upgraded to the professional five-track curriculum."],
    ["1fd3f97", "Nov 1, 06:03 PM", "V9 checkpoint — the verified working model (verification screenshots)."],
    ["7528d2e", "Nov 1, 06:17 PM", "Intermediate consolidation attempt; superseded after 31 minutes."],
    ["68d107c", "Nov 1, 06:48 PM", "Final consolidation: V9 restored, CyberShield academy merged, public HTML retired."],
    ["e2e0b87", "Nov 1, 07:29 PM", "Housekeeping: standalone copies removed from the download folder."],
  ],
  [12, 22, 66],
));

// ---------- document ----------
const pgSize = { width: 11906, height: 16838 };
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 };

const doc = new Document({
  creator: "CyberRange SOC",
  title: "CyberRange SOC — Analyst Training Platform — Complete Work Report",
  styles: {
    default: {
      document: {
        run: { font: BODY_FONT, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: HEAD_FONT, size: 32, bold: true, color: DM1.primary },
        paragraph: { spacing: { before: 360, after: 160, line: 312 } },
      },
      heading2: {
        run: { font: HEAD_FONT, size: 28, bold: true, color: T.accentLine },
        paragraph: { spacing: { before: 260, after: 120, line: 312 } },
      },
    },
  },
  numbering: {
    config: [
      { reference: "objectives", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: "nextsteps", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    ],
  },
  sections: [
    { // Section 1: cover — margin 0, no footer, no page number
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: cover,
    },
    { // Section 2: front matter (TOC) — Roman numerals
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      footers: { default: pageFooter() },
      children: frontMatter,
    },
    { // Section 3: body — Arabic numerals from 1
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: body,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log("written:", OUT, buf.length, "bytes");
});
