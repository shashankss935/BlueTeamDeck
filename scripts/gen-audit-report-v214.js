#!/usr/bin/env node
// BTD v214 audit report generator — English tech report, R1 cover, DM-1 palette.
// Per docx skill: R1 recipe, calcTitleLayout/calcCoverSpacing, Profile A fonts,
// 3-section page numbering (cover / TOC roman / body arabic), postcheck after.
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, PageNumber, NumberFormat, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, TableLayoutType, TableOfContents,
  PageBreak, ExternalHyperlink,
} = require("docx");
const fs = require("fs");

// ---------- palette (DM-1 Deep Cyan — AI/tech) ----------
const P = {
  bg: "162235", accent: "37DCF2",
  cover: { titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F", footerColor: "687078" },
  table: { headerBg: "1B6B7A", headerText: "FFFFFF", accentLine: "1B6B7A", innerLine: "C8DDE2", surface: "EDF3F5" },
  primary: "0B1220",
};

// ---------- design-system helpers (verbatim behavior) ----------
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const breakAfter = new Set([..."，。、；：！？", ..."的与和及之在于为", ..."-_—–·/", ..." \t"]);
  const lines = [];
  let remaining = title;
  while (remaining.length > charsPerLine) {
    let breakAt = -1;
    for (let i = charsPerLine; i >= Math.floor(charsPerLine * 0.6); i--) {
      if (i < remaining.length && breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
    }
    if (breakAt === -1) {
      const limit = Math.min(remaining.length, Math.ceil(charsPerLine * 1.3));
      for (let i = charsPerLine + 1; i < limit; i++) {
        if (breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
      }
    }
    if (breakAt === -1) {
      breakAt = charsPerLine;
      const prevChar = remaining[breakAt - 1], nextChar = remaining[breakAt];
      if (prevChar && nextChar && !breakAfter.has(prevChar) && !breakAfter.has(nextChar)
        && /[\u4e00-\u9fff]/.test(prevChar) && /[\u4e00-\u9fff]/.test(nextChar)) breakAt = breakAt - 1;
    }
    lines.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  if (remaining) lines.push(remaining);
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += last;
  }
  return lines;
}
function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  // English title: char width ~ pt*11 twips (narrower than CJK pt*20)
  const charWidth = (pt) => pt * 11;
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / charWidth(pt));
  let titlePt = preferredPt, lines;
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt);
    if (cpl < 2) { titlePt -= 2; continue; }
    lines = splitTitleLines(title, cpl);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) { lines = splitTitleLines(title, charsPerLine(minPt)); titlePt = minPt; }
  return { titlePt, titleLines: lines };
}
function calcCoverSpacing(params) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
    metaLineCount = 0, fixedHeight = 800, pageHeight = 16838 } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const safeRemaining = Math.max(usableHeight - contentHeight, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  return { topSpacing, midSpacing: Math.max(safeRemaining - topSpacing - bottomSpacing, 0), bottomSpacing };
}

// ---------- R1 cover ----------
function buildCoverR1(config) {
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
      children: [new TextRun({
        text: config.englishLabel.split("").join("  "),
        size: 18, color: P.accent, font: { ascii: "Calibri", eastAsia: "SimHei" }, characterSpacing: 40,
      })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({
        text: titleLines[i], size: titleSize, bold: true,
        color: P.cover.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" },
      })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: P.cover.subtitleColor, font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: P.cover.metaColor, font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: P.cover.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: P.cover.footerColor, font: { ascii: "Arial" } }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg },
        borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
        children,
      })],
    })],
  })];
}

// ---------- shared builders ----------
const F = { ascii: "Calibri", eastAsia: "Times New Roman" };
const FH = { ascii: "Calibri", eastAsia: "SimHei" };
function body(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120 },
    indent: { firstLine: opts.noIndent ? 0 : 480 },
    children: [new TextRun({ text, size: 24, color: "000000", bold: !!opts.bold, font: F })],
  });
}
function bullet(text, opts = {}) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { line: 312, after: 60 },
    children: [new TextRun({ text, size: 22, color: "000000", font: F, bold: !!opts.bold })],
  });
}
function h1(text) { return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text, bold: true, size: 32, color: P.primary, font: FH })] }); }
function h2(text) { return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text, bold: true, size: 28, color: P.primary, font: FH })] }); }
function h3(text) { return new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text, bold: true, size: 24, color: P.primary, font: FH })] }); }

const cellMargins = { top: 60, bottom: 60, left: 120, right: 120 };
function th(text, w) {
  return new TableCell({
    children: [new Paragraph({ spacing: { line: 312 }, children: [new TextRun({ text, bold: true, size: 20, color: P.table.headerText, font: FH })] })],
    shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
    margins: cellMargins,
    width: w ? { size: w, type: WidthType.PERCENTAGE } : undefined,
  });
}
function td(text, w, opts = {}) {
  return new TableCell({
    children: [new Paragraph({ spacing: { line: 312 }, children: [new TextRun({ text: String(text), size: 20, color: "000000", font: F, bold: !!opts.bold })] })],
    shading: opts.fill ? { type: ShadingType.CLEAR, fill: opts.fill } : undefined,
    margins: cellMargins,
    width: w ? { size: w, type: WidthType.PERCENTAGE } : undefined,
  });
}
function tbl(header, rows, widths) {
  const borders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: P.table.accentLine },
    left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: P.table.innerLine },
    insideVertical: { style: BorderStyle.NONE },
  };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: header.map((t, i) => th(t, widths ? widths[i] : undefined)) }),
      ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((t, i) => (t && t.__cell ? t.cell : td(t, widths ? widths[i] : undefined))) })),
    ],
  });
}
function tableTitle(text) {
  return new Paragraph({
    keepNext: true, spacing: { before: 160, after: 80, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: "333333", font: F })],
  });
}
const V = {
  COMPLETE: "Complete",
  MG: "Minor gaps",
  PARTIAL: "Partial",
};
function verdictCell(v) {
  const fill = v === V.COMPLETE ? "E3F2EC" : v === V.MG ? "FFF6E0" : "FDE8E8";
  return { __cell: true, cell: td(v, undefined, { bold: true, fill }) };
}

// ================= content =================
const children = [];

// ---- 1. Executive summary ----
children.push(h1("1. Executive Summary"));
children.push(body("This report is a full audit of the BlueTeamDeck SOC training platform at version v214, covering every module in the site: the 21 modules in the navigation sidebar (Home, Command Center, Alert Triage, Incidents, Cold Cases, Network Monitor, Threat Intel, Threat Hunt, Mail & Malware, IOA Detections, Sigma Console, Vulnerabilities, Playbooks, SIEM Terminal, After-Action Report, Administration, Frameworks, Training Lab, Academy, Interview Room, and Career Progress), the supporting modules mounted inside those views (case room, link analysis, wire gate, notification bell, boot splash, onboarding tour, deep links, theme toggle, shortcuts overlay), the cross-cutting platform layers (detection engine, data layer, authentication and multiuser, AI layer, delivery pipeline), and the workspace health checks. The audit answers two questions: what is the current working state of each module, and which modules genuinely need upgrading."));
children.push(body("The headline verdict is that the platform is in strong shape. On the restored v214 tree, all quality gates pass: ESLint reports zero errors, the TypeScript compiler reports zero errors, the full test suite passes 1858 of 1858 tests across 163 files, and the production build completes cleanly. Eighteen of the 21 navigation modules are Complete or Complete with minor gaps. The three items that need real attention are the Administration module (only two real functions plus static documentation), the shortcuts overlay (it advertises a guarantee about shared shortcut tables that is not actually enforced in code), and a small set of silent-failure paths in the Command Center and Alert Triage views where a failed POST leaves the button un-busied with no error surfaced."));
children.push(body("Version v214 itself shipped successfully before this audit: GitHub main HEAD is 12a7eb6 with the Academy G-series and the Training Lab cold-start fix included, and the pinned v214 payload parts on the transport site verify byte-exact against their SHA-256 pins, with the v213 rollback generation still served. The live production site is protected by Vercel SSO by the owner's explicit decision, so runtime health was not probed anonymously in this audit; that limitation is recorded honestly rather than papered over."));

// ---- 2. Scope & method ----
children.push(h1("2. Scope, Sources and Method"));
children.push(body("The audit was performed against the v214 source tree restored into the sandbox from the SHA-256-pinned payload on the project transport site, which is the same byte stream that builds on Vercel. Three independent read-only code audits covered the module groups: Overview and Operations with the cross-cutting chrome; Intelligence and Process including Administration; and the Learn group with the five platform layers. Every module was checked for its view files, the API routes it depends on, its test coverage, and gaps visible in the code such as dead paths, unguarded fetches, or half-finished surfaces. Quality gates were then run on the whole tree, and live probes verified the delivery state of GitHub and the transport site."));
children.push(tableTitle("Table 1. Audit inputs and their verification state"));
children.push(tbl(
  ["Input", "State", "Verification"],
  [
    ["Source tree", "Restored from pinned v214 payload", "fetch-overlay verified all 4 parts + tar SHA-256; full tree in place"],
    ["GitHub main", "HEAD 12a7eb6 (v214)", "Anonymous git fetch; REST API rate-limited from sandbox IP"],
    ["Transport site", "v214 live, v213 rollback intact", "All parts downloaded; byte-exact against pins"],
    ["Quality gates", "All green", "lint 0, tsc 0, 1858/1858 tests, production build ok"],
    ["Live app runtime", "SSO-gated (owner decision)", "Not probed anonymously; recorded as limitation"],
  ],
  [24, 34, 42],
));

// ---- 3. Nav modules: Operations ----
children.push(h1("3. Navigation Modules: Overview and Operations"));
children.push(body("The six modules in this group form the operational floor of the SOC. They are the most heavily used surfaces and are fed by the shared alert store, the detection engine, and the AI gateway. Each module below carries its verdict with the specific evidence."));
children.push(h2("3.1 Home"));
children.push(body("The home view is the landing screen with a five-state engine-status chip, an AI range instructor, a getting-started rail, a quick-launch grid covering the other 20 workspaces, and an XP progress panel. It consumes the store and the AI gateway task home-guide, which has tests in the AI test file. The view logic itself is untested, which is the only gap. Verdict: Complete with minor gaps."));
children.push(h2("3.2 Command Center (dashboard)"));
children.push(body("The 904-line dashboard delivers six KPI tiles with sparklines, an SLA priority queue, eight trend series, severity and source breakdowns, a live timeline, a network mini-chart, the Intel Drop, AI briefing and handover writers, and the Daily Challenge card. It is deep and polished, with the SLA math and metrics source-of-truth pinned by tests. One real defect exists: when starting the Daily Challenge scenario, a non-OK response is silently ignored, so the button un-busies and nothing happens. This is the same class of bug as the Alert Triage practice button below and should be fixed together. Verdict: Complete with minor gaps."));
children.push(h2("3.3 Alert Triage"));
children.push(body("The triage workspace is a 1431-line three-pane room with a 1245-line evidence-tab component rendering more than fifteen context-sensitive tabs, plus the L1/L2/L3 tier workbench. The keyboard workflow (J/K/Enter and digit shortcuts) is fully wired, filters and campaign chips work, and server-side grading is enforced. The defects are the practice start button dropping failed POSTs silently, and the keyboard binding table being duplicated between the view and the shortcuts overlay rather than shared. Verdict: Complete with minor gaps."));
children.push(h2("3.4 Incidents"));
children.push(body("The incident room implements the full NIST 800-61 lifecycle with a phase stepper, entity aggregation across member alerts, a merged attack story, link-analysis embedding, comments and lessons, manual incident creation, markdown report export, an AI narrative, and SLA/MTTA/MTTR chips. Eleven incident-SLA tests plus the incident-carry and report-export tests cover it. The only note is a positional assumption when selecting a freshly created incident from the list. Verdict: Complete."));
children.push(h2("3.5 Cold Cases"));
children.push(body("The cold-case archive seals unclassified true positives that aged out, with search, filter, sort, reopen into the live queue, retro intel hits, deep-links, and an AI case consultant per card. Both fetches are wrapped with failures surfaced through the notification bell, and the seal ranking and reopen transform are pinned by tests. Verdict: Complete."));
children.push(h2("3.6 Network Monitor"));
children.push(body("The passive monitor renders a throughput chart with anomaly band, flow table, top talkers, DNS queries, IDS signature hits, port distribution with risk coloring, live IOC sightings, and CSV export, fed by the net heartbeat poll that is skipped whenever the engine socket or SSE stream is already connected. The deterministic net-feed model is tested. The two notes are that the client-side regex parsers have no direct tests and the IOC corpus is the fixed teaching set. Verdict: Complete with minor gaps."));

// ---- 4. Nav modules: Intelligence ----
children.push(h1("4. Navigation Modules: Intelligence"));
children.push(h2("4.1 Threat Intel"));
children.push(body("The 1558-line intel workbench provides live multi-provider IOC lookup, campaigns feed, a clickable ATT&CK coverage matrix, an IOC watchlist with pin/annotate/CSV export, and the World-Watch radar panel. The live 20-source lookup degrades to a deterministic simulator when no API keys are configured, and the UI honestly labels the limited coverage rather than hiding it. This is a deliberate degraded mode. Verdict: Complete with minor gaps."));
children.push(h2("4.2 Threat Hunt"));
children.push(body("The hunt view implements the TaHiTI workflow (Target, Hypothesis, Investigate, Triage) with an executable query workbench, entity pivots, a hunt journal, and a closure-readiness checklist, using the shared wire-gate for error and retry handling. Server-side enforcement of the full-plan completion before a true-positive close is pinned by tests, as is the escalate-to-incident path and the double-escalate rejection. No gaps were found. Verdict: Complete."));
children.push(h2("4.3 Mail & Malware"));
children.push(body("The 954-mail view is an SEG-style mailbox queue with SPF/DKIM/DMARC authentication, raw RFC 5322 headers, detonation verdicts, URL reputation, and campaign peers, plus the malware bench with process tree, dropped files, persistence, and C2 IOCs. It is the heaviest route on the platform and carries an explicit maxDuration and honest wire-failure UI. Thirty-four tests cover the mail evidence and message layers. Verdict: Complete."));
children.push(h2("4.4 IOA Detections"));
children.push(body("The detections view derives behavioral IOA correlations client-side from the live store at zero payload cost, with rule modes, per-rule telemetry, analyst verdicts, and persistence. The gap is that evaluateIoa, the 1088-line matching engine, has no direct unit tests; only the telemetry bookkeeping and coverage lookups are tested. This is the single most valuable test-coverage addition available in the Intelligence group. Verdict: Complete with minor gaps."));
children.push(h2("4.5 Sigma Console"));
children.push(body("The Sigma bench runs authored YAML against the live stream and shows fired or silent rows with per-selection why-traces, saved rules, and the ATT&CK coverage join that surfaces zero-coverage gaps first. The teaching sibling shares one parser. One harmless dead-code line exists in the teaching lab. Verdict: Complete."));
children.push(h2("4.6 Vulnerabilities"));
children.push(body("The vulnerability manager implements the full lifecycle: asset inventory, zone scans with progress, CVSS 3.1 with EPSS and KEV context, SLA tracking, assign/remediate/verify/regress workflow, risk acceptance with expiry and reopen, the false-positive path, CSV export, and an AI brief. Fifty-one tests cover the CVSS math, priority scoring, state-machine legality, and statistics, making it the deepest-tested module of the group. Verdict: Complete."));

// ---- 5. Nav modules: Process ----
children.push(h1("5. Navigation Modules: Process"));
children.push(h2("5.1 Playbooks"));
children.push(body("The SOAR-style playbook library matches live alerts per playbook, checks steps with server confirmation, keeps run history, allows amendments by adding custom steps, and shows usage stats with an AI advisor. The authoring surface is add-step only: there is no create-new-playbook flow and no delete or reorder of steps, and run history is localStorage-scoped. Ten tests pin the track shapes, template keys, step resume, and stable keys. Verdict: Complete with minor gaps."));
children.push(h2("5.2 SIEM Terminal"));
children.push(body("The terminal is a Splunk/Sentinel-style console with roughly twenty commands covering alerts, search, intel, vulns, net, incidents, playbooks, shift, export, stats, geoip, whois, vt, ioc, ioa, mitre, academy, glossary, and the SPL query language, plus tab completion, persisted scrollback and history, an NL-query AI, and transcript export. Grading meta is unreachable per test. Forty-three tests cover the query engine, syntax variants, and the drill integration. Verdict: Complete."));
children.push(h2("5.3 After-Action Report"));
children.push(body("The AAR view renders the server-built NIST SP 800-61 post-shift review as fixed paper, print-identical in light and dark themes, with an AI narrative, refresh, markdown and JSON export, and print-to-PDF. The v211 wire gate handles cold-start failures with an explicit empty state. The test count is the lightest of the group at roughly six, though the builder is straightforward and covered. Verdict: Complete with minor gaps."));
children.push(h2("5.4 Administration"));
children.push(body("The Administration module is the weakest of the 21. What exists today is exactly three panels: a scenario-authoring validator that validates YAML or JSON docs but does not persist or deploy them; a live intel key vault with masked status and rotation keeping a ledger of the last five replaced tails; and a static documentation panel about the admin token. There is no user or session management, no engine controls, no world-watch management UI, and the read-only roles API has no UI consumer anywhere in the client. Two structural risks accompany this: the rotation call sends the admin token from a NEXT_PUBLIC environment variable, which embeds the token in the client bundle if it is ever set, defeating the gate it documents; and scenario authoring is validate-only, so half of the promised scenario-management surface does not exist. Verdict: Partial."));

// ---- 6. Nav modules: Learn ----
children.push(h1("6. Navigation Modules: Learn"));
children.push(h2("6.1 Frameworks"));
children.push(body("The frameworks library ships fifteen frameworks (Diamond Model, Pyramid of Pain, UKC, NIST CSF and IR, SANS PICERL, D3FEND, the intelligence cycle with F3EAD, TLP and Admiralty, STRIDE, CVSS, PEAK, plus the toolkit) with template cross-linking from the client-safe catalogue and train-this deep links into the Training Lab. The console and scored drills are implemented. The only gap is that the drills and exercises logic has no dedicated unit tests. Verdict: Complete with minor gaps."));
children.push(h2("6.2 Training Lab"));
children.push(body("The Training Lab carries the 626-scenario bank over a 21-file engine library of roughly 12,400 lines, with thirteen sub-components including the scenario workspace, module lessons, cert drills, hunting labs, level tracks, and the practice walker. This audit verified in code that every one of the five v214 cold-start fixes is present: the object contract where view=state returns an object and never bare null; the ping view that imports nothing heavy; the cached catalogue summary at 73,531 bytes raw and 20,424 bytes gzipped, down from 608 kilobytes, served with CDN caching headers; the lazy engine import that only pays the import inside views and actions that need it; and the nav prefetch on hover and focus. The client carries a 30-second timeout with one automatic retry and 600 millisecond backoff, and per-request instrumentation logs view, status, milliseconds, and bytes. The known seam is that the active scenario is a server singleton per isolate rather than per-learner, which is acceptable for a lab. Verdict: Complete."));
children.push(h2("6.3 Academy"));
children.push(body("The Academy is the largest module: 175 lessons in 92 modules across seven career-path courses, seven certification exams with 780 questions, and a 305-term glossary, rendered by four pillars and fifteen sub-components including the lesson studio, exam runner with PBQ renderers, taskroom, course map, and glossary inline. This audit verified all six G-series items in code: level-relative pass marks with the PBQ gate at every level; the distractor band within plus or minus five points of 25 percent per letter; certificates with credential IDs, the public verify page, and the per-user wallet; the weak-topic study plan wired into the exam runner; the glossary taught-in cross-links; and the server-side prerequisite gates on the quiz, taskroom, and lesson-complete earning routes with the honest lock UI in the lesson studio. Multiuser isolation is pinned by a 21-case suite. What remains queued (not started) is the A2 through A6 academy items, C5, and the audit sync; and the legacy printable certificate route still reads the shared singleton store rather than per-user rows. Verdict: Complete with minor gaps."));
children.push(h2("6.4 Interview Room"));
children.push(body("The interview room implements the three-round voice panels for L1, L2, and L3 plus the written record grill, over banks of 119-plus questions with server-side rubrics, resume parsing with PDF support and AI re-read, semantic LLM grading with a re-grade cap, throttling, and an eight-megabyte cap. AI grading needs z-ai keys; without them it degrades to the deterministic rubric with an honest flag, forced off under test. Roughly 120 tests cover the room, speech, resume, and ASR-repair layers. Verdict: Complete."));
children.push(h2("6.5 Career Progress"));
children.push(body("The career view renders the skill radar with recharts, the certification showcase, the achievement wall, the goal-role roadmap with next actions and stage meta, calibration and ATT&CK insight panels from the insights API, a downloadable report, and the AI roadmap task. It has the lightest test coverage of the five Learn modules, and per-user hydration of the client store for signed-in learners is not as clearly pinned as the Academy's, which is the one structural note. Verdict: Complete with minor gaps."));

// ---- 7. Embedded modules ----
children.push(h1("7. Embedded Modules (Not in Nav)"));
children.push(body("Six substantial work surfaces mount inside other views rather than appearing in the nav. They were audited because the owner asked for everything in the site, including modules not in the pasted list."));
children.push(tableTitle("Table 2. Embedded modules verdicts"));
children.push(tbl(
  ["Module", "Mounted in", "Verdict", "Note"],
  [
    ["Case room (Investigations)", "Training Lab", verdictCell(V.COMPLETE), "Full L2/L3 case loop; about 61 server-side tests"],
    ["Link analysis", "Incidents, case room, intel", verdictCell(V.COMPLETE), "SVG canvas workbench over a tested pure model; 27 tests"],
    ["Wire gate (useWire)", "AAR, hunt, mail views", verdictCell(V.MG), "Honest-error hook; zero direct tests; under-adopted"],
    ["Notification bell", "App shell", verdictCell(V.MG), "The only event outlet; no tests"],
    ["Onboarding tour + deep links", "App shell", verdictCell(V.COMPLETE), "Pinned by v185 tour tests; deep-link logic in v33 tests"],
    ["Boot splash, theme toggle", "App shell", verdictCell(V.COMPLETE), "Decorative by design; theme token policy tested"],
    ["Shortcuts overlay", "App shell", verdictCell(V.PARTIAL), "Claims shared shortcut tables; tables are hardcoded; drift possible"],
  ],
  [26, 22, 16, 36],
));

// ---- 8. Platform layers ----
children.push(h1("8. Platform Layers"));
children.push(h2("8.1 Detection engine"));
children.push(body("The engine is dual-mode by design. Local and self-hosted production runs the Bun microservice on the socket port with secure-boot refusal without the ingest token, an origin allow-list, role-gated tickets, adversary memory, campaign plans, and a retrying outbox, importing the same pure shared library the platform uses. Serverless production uses the SSE stream on a 2.5-second tick with the deterministic v209 feed (fixed session seed, position-derived alert ids, idempotent ingest dedupe) plus the net heartbeat. The known trade-offs are that SSE pins a warm isolate per connection and the anonymous queue is a shared deterministic world. Verdict: Complete."));
children.push(h2("8.2 Data layer"));
children.push(body("Prisma runs PostgreSQL in production with the model-identical SQLite mirror pinned by a 31-case dual-provider test. Migrations 0_init and 1_multiuser_identity exist; the runtime schema guard self-heals with an advisory lock and true checksums. The v214 change that removes the SQLite seed from Vercel builds is verified: on Vercel, ensure-seed skips creating the seed entirely so only the migrations directory is traced into the API bundles. Watch item: dual-schema drift is test-enforced but the mirror is maintained manually. Verdict: Complete."));
children.push(h2("8.3 Authentication and multiuser"));
children.push(body("Authentication uses scrypt password hashing with httpOnly 30-day session cookies, register/login/logout/me routes under a per-IP guard, and per-user academy isolation for quiz scores, exam attempts, and certificates, pinned by a 21-case two-learner isolation suite. No account recovery flow exists; usernames and passwords only. The live SOC floor remains a shared simulation by design. Verdict: Complete."));
children.push(h2("8.4 AI layer"));
children.push(body("One gateway dispatches validated tasks; every task has a deterministic offline fallback with an honest source flag, and the config layer degrades gracefully without keys. The SSE mentor implements the full spoken, display, and tool-call protocol with tier-two human confirmation. The voice hub is dynamically imported so its roughly three-megabyte curriculum graph is code-split out of the initial bundle. Cloud LLM, ASR, TTS, and web search need keys; offline modes work with rule-based answers, browser TTS, and local ASR. Roughly 190 tests cover the AI and voice layers. Verdict: Complete."));
children.push(h2("8.5 Delivery pipeline"));
children.push(body("The overlay mechanism is verified end to end: the fetch script pins four parts plus the concatenated tar by SHA-256, merges with no-clobber so the repo checkout always wins, and self-disables once the tree is complete. The transport site currently serves v214 with the v213 rollback generation intact, and all parts verify byte-exact from the public URL. The Docker and compose parity repairs shipped in v214 are in place. The single dependency to watch is that builds require the transport site to be reachable; a failure is loud, not silent. Verdict: Complete."));

// ---- 9. Consolidated verdict table ----
children.push(h1("9. Consolidated Verdicts"));
children.push(tableTitle("Table 3. All 21 navigation modules"));
children.push(tbl(
  ["Module", "Verdict", "Reason in one line"],
  [
    ["Home", verdictCell(V.MG), "Built; only its AI task is tested"],
    ["Command Center", verdictCell(V.MG), "Silent failure on daily-scenario start"],
    ["Alert Triage", verdictCell(V.MG), "Practice POST fails silently; shortcut tables duplicated"],
    ["Incidents", verdictCell(V.COMPLETE), "Full NIST lifecycle; well tested"],
    ["Cold Cases", verdictCell(V.COMPLETE), "Sealed-archive loop; guarded fetches"],
    ["Network Monitor", verdictCell(V.MG), "Client regex parsers untested; static IOC corpus"],
    ["Threat Intel", verdictCell(V.MG), "Live lookup degrades without keys (labeled)"],
    ["Threat Hunt", verdictCell(V.COMPLETE), "TaHiTI loop server-enforced; no gaps found"],
    ["Mail & Malware", verdictCell(V.COMPLETE), "SEG + malware bench; hardened route"],
    ["IOA Detections", verdictCell(V.MG), "Matcher engine itself untested"],
    ["Sigma Console", verdictCell(V.COMPLETE), "Live bench + coverage join; 34 tests"],
    ["Vulnerabilities", verdictCell(V.COMPLETE), "Full VM lifecycle; 51 tests, deepest of group"],
    ["Playbooks", verdictCell(V.MG), "Authoring surface is add-step only"],
    ["SIEM Terminal", verdictCell(V.COMPLETE), "~20 commands; 43 tests"],
    ["After-Action Report", verdictCell(V.MG), "Functional; lightest test count"],
    ["Administration", verdictCell(V.PARTIAL), "Two real functions + docs; no user/engine/role mgmt"],
    ["Frameworks", verdictCell(V.MG), "15 frameworks; drills logic untested"],
    ["Training Lab", verdictCell(V.COMPLETE), "All five v214 cold-start fixes verified in code"],
    ["Academy", verdictCell(V.MG), "G1-G6 verified; A2-A6/C5 queued; legacy cert route not per-user"],
    ["Interview Room", verdictCell(V.COMPLETE), "3-round voice + record grill; ~120 tests"],
    ["Career Progress", verdictCell(V.MG), "Lightest coverage; per-user hydration unpinned"],
  ],
  [24, 18, 58],
));
children.push(tableTitle("Table 4. Platform layers"));
children.push(tbl(
  ["Layer", "Verdict", "Reason in one line"],
  [
    ["Detection engine", verdictCell(V.COMPLETE), "Dual-mode design solid; shared world is a known trade-off"],
    ["Data layer", verdictCell(V.COMPLETE), "Postgres primary + pinned mirror; drift manually maintained"],
    ["Auth / multiuser", verdictCell(V.COMPLETE), "scrypt + httpOnly; 21-case isolation suite; no recovery flow"],
    ["AI layer", verdictCell(V.COMPLETE), "Every task has deterministic offline fallback"],
    ["Delivery pipeline", verdictCell(V.COMPLETE), "Pinned overlay + rollback verified byte-exact"],
  ],
  [24, 18, 58],
));

// ---- 10. Answer: what needs upgrading ----
children.push(h1("10. What Actually Needs Upgrading"));
children.push(body("No, you do not need to upgrade all the models. Eighteen of the 21 modules are complete or complete with minor gaps, and all five platform layers are complete. The honest upgrade list is short and specific. This section ranks it by value."));
children.push(h2("Priority 1 (fix now, small effort)"));
children.push(bullet("Silent-failure trio: the Daily Challenge start in Command Center and the practice start button in Alert Triage ignore failed POSTs. Surface the real error via the notification bell; this is the same fix pattern in two places."));
children.push(bullet("Administration expansion: it is the only genuinely partial module. At minimum add user/session management (list users, revoke sessions), surface the read-only roles API that currently has no UI consumer, and move the admin token out of the NEXT_PUBLIC pattern to a server-side check."));
children.push(bullet("Shortcuts overlay honesty: either extract the shortcut tables into one shared source consumed by both the views and the overlay, or fix the header comment. The current text claims a guarantee the code does not enforce."));
children.push(h2("Priority 2 (quality investments)"));
children.push(bullet("Direct tests for evaluateIoa, the 1088-line behavioral matching engine: highest test-value single addition in the codebase."));
children.push(bullet("Direct tests for the network view parsers and the frameworks drills; both are pure logic that is cheap to pin."));
children.push(bullet("Adopt the wire gate in the operations views that still hand-roll try/catch; the hook already exists and is tested in production usage by hunt, mail, and AAR."));
children.push(h2("Priority 3 (queued work, already planned)"));
children.push(bullet("Academy A2 through A6, C5, and the audit sync: explicitly queued for the next run after v214 verifies, not started."));
children.push(bullet("Playbook authoring beyond add-step, and per-user hydration pinning for Career Progress."));
children.push(bullet("Legacy printable certificate route still reads the shared singleton store; migrate it to the per-user rows like the wallet and verify page."));
children.push(h2("No action needed"));
children.push(body("The Training Lab cold-start fix and the Academy G-series do not need upgrading: this audit verified in code that every promised item shipped in v214, the catalogue is 73 kilobytes with CDN caching, and all 14 G-series gate tests pass. The detection engine, data layer, auth, AI layer, and delivery pipeline are complete with strong coverage. The live site's SSO protection is the owner's decision and was left untouched."));

// ---- 11. Workspace health ----
children.push(h1("11. Workspace Health"));
children.push(tableTitle("Table 5. Delivery and workspace state at audit time"));
children.push(tbl(
  ["Item", "State"],
  [
    ["GitHub main HEAD", "12a7eb6 (v214), fetched anonymously"],
    ["Transport site", "v214 live; v213 rollback intact; parts byte-exact vs pins"],
    ["Gates on v214 tree", "lint 0 errors; tsc 0 errors; 1858/1858 tests; build ok"],
    ["Sandbox workspace", "Restored from pinned payload; zero diff vs origin/main"],
    ["Uncommitted work", "None this turn; overlay tree untracked by design"],
    ["Live app", "SSO-gated per owner decision; runtime not probed anonymously"],
  ],
  [34, 66],
));
children.push(body("The backup rule is satisfied: no session ended with uncommitted sandbox-only work. The v214 payload on the transport site holds the full tree, and the sandbox workspace matches origin/main exactly. The one delivery observation worth recording is that the GitHub REST API is rate-limited from this sandbox IP, so GitHub verification flows through anonymous git fetch, which succeeded."));

// ================= document =================
const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: { ascii: "Calibri", eastAsia: "Times New Roman" }, size: 24, color: "000000" },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: { run: { font: FH, size: 32, bold: true, color: P.primary }, paragraph: { spacing: { before: 360, after: 160, line: 312 } } },
      heading2: { run: { font: FH, size: 28, bold: true, color: P.primary }, paragraph: { spacing: { before: 240, after: 120, line: 312 } } },
      heading3: { run: { font: FH, size: 24, bold: true, color: P.primary }, paragraph: { spacing: { before: 200, after: 100, line: 312 } } },
    },
  },
  sections: [
    // ---- section 1: cover ----
    {
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1({
        title: "BlueTeamDeck SOC Platform Module Audit",
        subtitle: "Full-workspace audit of all 21 modules, embedded surfaces, and platform layers at v214",
        englishLabel: "TECHNICAL AUDIT REPORT",
        metaLines: [
          "Version audited: v214 (GitHub main 12a7eb6)",
          "Scope: 21 nav modules + embedded modules + 5 platform layers",
          "Gates: lint 0 / tsc 0 / 1858 tests pass / build green",
          "Date: 2026-12-22",
        ],
        footerLeft: "BlueTeamDeck SOC",
        footerRight: "v214 audit",
      }),
    },
    // ---- section 2: TOC (roman) ----
    {
      properties: {
        page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 }, pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } },
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "888888" })] })],
        }),
      },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "Table of Contents", bold: true, size: 32, font: FH, color: "000000" })],
        }),
        new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field.\"",
            italics: true, size: 18, color: "888888",
          })],
        }),
        new Paragraph({ children: [new PageBreak()] }),
      ],
    },
    // ---- section 3: body (arabic, restart) ----
    {
      properties: {
        page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 }, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: {
        default: new Header({
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "BlueTeamDeck SOC Platform Module Audit — v214", size: 18, color: "888888" })] })],
        }),
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "888888" })] })],
        }),
      },
      children,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync("/home/z/my-project/download/BlueTeamDeck-v214-Module-Audit.docx", buf);
  console.log("WROTE /home/z/my-project/download/BlueTeamDeck-v214-Module-Audit.docx bytes=" + buf.length);
});
