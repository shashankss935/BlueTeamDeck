// ============================================================
// BlueTeamDeck — Signal Desk v6.1 Design & Upgrade Record (.docx)
// Route: Create · Scene: Report (tech/design record)
// Cover: R7 Swiss Tech (trend/research) · Palette: ST-1
// ============================================================
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  HeadingLevel, AlignmentType, BorderStyle, WidthType, ShadingType,
  TableLayoutType, VerticalAlign, SectionType, TableOfContents, PageBreak,
  Header, Footer, PageNumber, NumberFormat, LineRuleType,
} = require("docx");
const fs = require("fs");

// ---- palette ST-1 (Swiss Tech) ----
const P = {
  bg: "E2E8F0", primary: "0F172A", accent: "0042E6",
  cover: { titleColor: "0F172A", subtitleColor: "475569", metaColor: "475569", footerColor: "475569" },
  table: { headerBg: "475569", headerText: "FFFFFF", accentLine: "0042E6", innerLine: "CBD5E1", surface: "F1F5F9" },
};
const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

// ---- helpers ----
function splitTitleLines(title, cpl) {
  if (title.length <= cpl) return [title];
  const words = title.split(" ");
  const lines = []; let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > cpl && cur) { lines.push(cur); cur = w; }
    else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > 1 && lines[lines.length - 1].length < 4) {
    lines[lines.length - 2] += " " + lines.pop();
  }
  return lines;
}
function calcTitleLayout(title, maxWidthTwips, preferredPt = 36, minPt = 24) {
  // English chars ~ pt * 11 twips average
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / (pt * 11));
  let titlePt = preferredPt, lines;
  while (titlePt >= minPt) {
    lines = splitTitleLines(title, charsPerLine(titlePt));
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) { lines = splitTitleLines(title, charsPerLine(minPt)); titlePt = minPt; }
  return { titlePt, titleLines: lines };
}

// ---- R7 cover (Swiss Tech, from design-system decorations) ----
function buildCoverR7(config) {
  const C = P.cover;
  const padL = 600;
  const availW = 11906 - padL - 600;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availW, 36, 24);
  const titleSize = titlePt * 2;
  const lineH = Math.ceil(titlePt * 23);
  const topSpacer = titleLines.length <= 2 ? 1200 : 800;
  const subtitleSpacer = titleLines.length <= 2 ? 1400 : 800;
  const infoSpacer = titleLines.length <= 2 ? 2200 : 1200;
  const children = [];

  children.push(new Paragraph({
    spacing: { before: 600 }, indent: { left: padL },
    children: [new TextRun({ text: "\uFF0B", size: 40, bold: true, color: C.titleColor, font: { ascii: "Arial", eastAsia: "SimHei" } })],
  }));
  children.push(new Paragraph({ spacing: { before: topSpacer } }));
  titleLines.forEach((line, i) => {
    const isLast = i === titleLines.length - 1;
    const runs = [new TextRun({ text: line, size: titleSize, color: C.titleColor, font: { ascii: "Arial", eastAsia: "Noto Sans SC" } })];
    if (isLast) runs.push(new TextRun({ text: " \u25A0", size: 24, color: P.accent, font: { ascii: "Arial" } }));
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: isLast ? 200 : 80, line: lineH, lineRule: LineRuleType.AT_LEAST },
      children: runs,
    }));
  });
  children.push(new Paragraph({ spacing: { before: subtitleSpacer } }));
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: 3800, right: 600 },
      border: { top: { style: BorderStyle.SINGLE, size: 2, color: C.titleColor, space: 14 } },
      spacing: { after: 200 },
      children: [new TextRun({ text: config.subtitle, size: 26, color: C.subtitleColor, font: { ascii: "Arial", eastAsia: "Noto Sans SC" }, characterSpacing: 40 })],
    }));
  }
  children.push(new Paragraph({
    spacing: { before: 600 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 1, color: "C8D0DC", space: 0 } },
  }));
  children.push(new Paragraph({ spacing: { before: infoSpacer } }));
  const metaEntries = config.metaEntries || [];
  for (const entry of metaEntries) {
    children.push(new Paragraph({
      alignment: AlignmentType.RIGHT, indent: { right: 800 },
      border: { right: { style: BorderStyle.SINGLE, size: 12, color: P.accent, space: 16 } },
      spacing: { after: 20 },
      children: [new TextRun({ text: entry.label, size: 14, color: C.metaColor, font: { ascii: "Arial" }, characterSpacing: 20 })],
    }));
    children.push(new Paragraph({
      alignment: AlignmentType.RIGHT, indent: { right: 800 },
      border: { right: { style: BorderStyle.SINGLE, size: 12, color: P.accent, space: 16 } },
      spacing: { after: 280 },
      children: [new TextRun({ text: entry.value, size: 22, bold: true, color: C.titleColor, font: { ascii: "Arial", eastAsia: "Noto Sans SC" } })],
    }));
  }
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg },
        borders: noBorders, verticalAlign: VerticalAlign.TOP, children,
      })],
    })],
  })];
}

// ---- body helpers ----
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 360, after: 160 }, children: [new TextRun({ text: t, bold: true })] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 120 }, children: [new TextRun({ text: t, bold: true })] });
const Body = (t, opts = {}) => new Paragraph({
  alignment: AlignmentType.LEFT,
  spacing: { line: 312, after: 120 },
  children: [new TextRun({ text: t, size: 22, ...opts })],
});
const Bullet = (t) => new Paragraph({
  alignment: AlignmentType.LEFT, indent: { left: 360 },
  spacing: { line: 312, after: 80 },
  children: [new TextRun({ text: "\u2022  " + t, size: 22 })],
});
const Mono = (t) => new Paragraph({
  indent: { left: 360 }, spacing: { line: 280, after: 80 },
  shading: { type: ShadingType.CLEAR, fill: P.table.surface },
  children: [new TextRun({ text: t, size: 19, font: { ascii: "Consolas", eastAsia: "Noto Sans SC" } })],
});

function makeTable(header, rows) {
  const cellMargins = { top: 80, bottom: 80, left: 120, right: 120 };
  const headerRow = new TableRow({
    tableHeader: true, cantSplit: true,
    children: header.map((h) => new TableCell({
      shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
      margins: cellMargins, verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 20, color: P.table.headerText })] })],
    })),
  });
  const bodyRows = rows.map((r, i) => new TableRow({
    cantSplit: true,
    children: r.map((c) => new TableCell({
      shading: { type: ShadingType.CLEAR, fill: i % 2 ? P.table.surface : "FFFFFF" },
      margins: cellMargins,
      children: [new Paragraph({ spacing: { line: 280 }, children: [new TextRun({ text: c, size: 20 })] })],
    })),
  }));
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 8, color: P.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 8, color: P.table.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: P.table.innerLine },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: P.table.innerLine },
    },
    rows: [headerRow, ...bodyRows],
  });
}
const tableTitle = (t) => new Paragraph({
  keepNext: true, spacing: { before: 200, after: 80 },
  children: [new TextRun({ text: t, bold: true, size: 21 })],
});

// ---- document ----
const doc = new Document({
  styles: {
    default: {
      document: { run: { font: { ascii: "Calibri", eastAsia: "Noto Sans SC" }, size: 22 } },
      heading1: { run: { font: { ascii: "Arial", eastAsia: "Noto Sans SC" }, size: 32, bold: true, color: P.primary } },
      heading2: { run: { font: { ascii: "Arial", eastAsia: "Noto Sans SC" }, size: 26, bold: true, color: P.primary } },
    },
  },
  sections: [
    // ---------- Cover ----------
    {
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR7({
        title: "Signal Desk v6.1 — Complete Design & Upgrade Record",
        subtitle: "BlueTeamDeck v220 · Full-website redesign of the SOC learning platform",
        metaEntries: [
          { label: "PRODUCT", value: "BlueTeamDeck — Blue Team SOC training platform" },
          { label: "RELEASE", value: "v220 (BATCH 12 finish + ship)" },
          { label: "SCOPE", value: "Design / interface layer only — core untouched" },
          { label: "DATE & EDITION", value: "2026-12-23 · First edition" },
        ],
      }),
    },
    // ---------- Body ----------
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "BlueTeamDeck · Signal Desk v6.1 — Design Record", size: 16, color: "888888" })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "666666" })] })] }) },
      children: [
        // TOC
        new Paragraph({ spacing: { before: 200, after: 120 }, children: [new TextRun({ text: "Contents", bold: true, size: 30, color: P.primary })] }),
        new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({ text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \u201CUpdate Field.\u201D", italics: true, size: 18, color: "888888" })],
        }),
        new Paragraph({ children: [new PageBreak()] }),

        // 1. The design in one paragraph
        H1("1. The design in one paragraph"),
        Body("Every module is a learning workspace on the same editorial desk. Warm paper in light, stepped ink surfaces in dark. Cobalt is reserved for evidence, identity and live data; signal orange marks the one action that matters; mint appears only when something is verified. Severity is ink, never neon: critical uses rose-red, high uses amber, medium uses cobalt, low uses slate. The geometry is 4px radii, hairline borders and 2px structural rules — borders are the depth, shadows carry no meaning. Typography is Inter for text and JetBrains Mono for eyebrows (0.14em tracking, uppercase) and every numeric surface (tabular numerals). Motion is a single 0.28s cubic-bezier curve for view sweeps, queue staggers and draw-once charts, with reduced-motion honoured both via a data attribute and the media query. The desk never delays boot: the shell renders immediately and the connect state is a quiet, honest loader."),

        // 2. Token architecture
        H1("2. The token architecture — what v220 changed"),
        Body("Up to v219 the theme re-skinned 11,085 legacy Tailwind palette classes (bg-zinc-900, text-cyan-300 and friends) through a single @theme palette-remap hack: one invisible indirection layer, untypeable and impossible to audit. v220 deletes the hack and migrates all 11,085 classes across 90 files by codemod to 44 semantic sd-* role tokens, registered three ways in globals.css so Tailwind v4 emits ordinary utilities:"),
        Mono("@theme inline { --color-sd-ink: var(--color-sd-ink); }"),
        Mono(":root      { --color-sd-ink: #16130E; }   /* light pair */"),
        Mono("html.dark  { --color-sd-ink: #F5EFE3; }   /* dark pair  */"),
        tableTitle("Table 1 — The 44 sd-* role tokens"),
        makeTable(["Family", "Tokens", "Meaning"], [
          ["Neutrals", "ink, ink-2, sec-strong, sec, sec-mid, sec-dim, line-soft, line, surface, base", "Text hierarchy, hairlines, cards, canvas"],
          ["Cobalt", "cobalt, -btn, -btn-deep, -text, -deep, -mid, -pale, -wash, -wash-2, -fixed, -fixed-text, -dim, -dim-2, -dim-3, -ink", "Evidence, identity, live data, links"],
          ["Mint", "mint, -btn, -text, -wash, -deep", "Verified-only. Never decorative"],
          ["Severity", "sevcrit, sevcrit-btn, sevcrit-btn-soft, sevcrit-soft, sevhigh, sevhigh-btn, sevhigh-btn-yellow, sevhigh-text, sevhigh-ink, sevlow, sevlow-deep", "Critical / high / low inks (medium = cobalt)"],
          ["Signal", "orange, -btn, -text, -ink", "The ONE action, focus rings, current step"],
        ]),
        Body("Zero-drift guarantee: every token's light/dark pair is byte-identical to the pair the old remap produced for the classes it replaced — proven by scripts/v220-pair-proof.py with 67/67 exact mappings. The migration was value-preserving, not a re-skin. Separately, 126 long-tail shades the old remap never covered (amber-600+, red-600+, teal-600+, emerald-600+, rose-600+, fuchsia-700/800, violet-700, sky-800, yellow-200 and more) previously rendered raw Tailwind neon; they are now mapped to the nearest role token, which fixes live colour violations in Playbooks, Hunt, Sigma Lab, Detections, Mail, Training and Cold Cases."),

        // 3. Shell
        H1("3. The shell — global chrome"),
        Bullet("52px topbar, one row: brand chip, global search (Ctrl+K), engine pill, XP ring, density and focus buttons, bell, guide pin, theme, settings, clock."),
        Bullet("Context bar — the desk's address bar: 01-21 crumb, seat/estate selects (server-authoritative lane chips), hash-route chip, engine and shift honesty chips."),
        Bullet("01-21 numbered rail, grouped (Overview / Operations / Intelligence / Process / Learn), orange active marker, auto-collapse with labels hidden when collapsed."),
        Bullet("Focus mode (data-shell) folds rail, context bar and mobile strip; Esc exits; persisted. Density comfort/compact persists too."),
        Bullet("Motion On / Reduced / Off from the settings drawer writes data-motion on the root; CSS honours it plus prefers-reduced-motion."),
        Bullet("Text size S/M/L via data-textsize scales the root font (14 / 16 / 17.5px); px-locked data glyphs keep their geometry."),
        Bullet("Theme Light / Dark / System — dark default, persisted, enableSystem wired."),
        Bullet("Settings drawer: text size, density, motion, theme, session timer, Academy account link, desk-prefs reset. Focus-trapped, Esc-closable, role=dialog."),
        Bullet("Skip-to-content: one keystroke past the shell to #main-content (a11y contract)."),
        Bullet("No boot theater — no radar sweep, no staged boot log, no typewriter. The desk renders immediately; BootSplash is a quiet connect state with a Retry affordance that appears only when the serverless platform is genuinely slow."),
        Bullet("No ticker marquee — retired. The latest-10 alerts live in the bell and Command Center; the Critical pill links into Triage."),
        Body("New UI-only localStorage keys (the 11 core keys are untouched): btd-shell-motion, btd-shell-textsize, btd-shell-timer; plus the gated-tree shell keys btd-shell-focus and btd-shell-density."),

        // 4. Modules
        H1("4. The 21 modules"),
        Body("Each module runs the same learning loop — orient, investigate, decide, get graded, read the debrief — while staying true to its craft:"),
        tableTitle("Table 2 — The 21 modules and their signature surfaces"),
        makeTable(["No.", "Module", "Signature surfaces"], [
          ["01", "Home", "Rhythm blocks, Next Best Action (grounded in your last 3 mistakes), Daily Challenge, streak"],
          ["02", "Command Center", "SLA bar, KPI row, sparklines, Intel Drop"],
          ["03", "Alert Triage", "8-stage loop, Packet/Enrichment/Hunt/MITRE evidence tabs, sticky verdict bar"],
          ["04", "Incidents", "INC-IDs, SLA/MTTA/MTTR, members, comments"],
          ["05", "Cold Cases", "Reopen-with-verdict, AI consultant, retro intel"],
          ["06", "Network Monitor", "Throughput, DNS/IDS/IOC rings, top talkers"],
          ["07", "Threat Intel", "Watchlist, campaigns, lookup, Radar / World Watch"],
          ["08", "Threat Hunt", "Hypotheses, TaHiTI discipline, journal, graded closure"],
          ["09", "Mail & Malware", "SPF/DKIM/DMARC, SEG actions, raw MIME"],
          ["10", "IOA Detections", "Quiet/Balanced/Aggressive ladders, promote-to-Sigma"],
          ["11", "Sigma Console", "YAML editor, why-trace, coverage, saved rules"],
          ["12", "Vulnerabilities", "CVSS, KEV, assets, scans"],
          ["13", "Playbooks", "Steps, live matches, amend, history"],
          ["14", "SIEM Terminal", "SPL/KQL transcript, history, help"],
          ["15", "After-Action Report", "Score anatomy, accuracy, AI narrative, export/print"],
          ["16", "Administration", "Vault, rotate, roles, users"],
          ["17", "Frameworks", "Kill Chain, ATT&CK, Diamond, Pyramid, CRIMSON TOLL drills"],
          ["18", "Training Lab", "School / Case Room / Scenario Lab, catalogue, chains"],
          ["19", "Academy", "Paths, Exams, PBQ, TaskRoom, Lesson Studio, Glossary, cert wallet"],
          ["20", "Interview Room", "Voice Panel, Record Grill, personas, scorecards, resume desk"],
          ["21", "Career Progress", "Radar, readiness, achievements, roadmap, calibration"],
        ]),

        // 5. Embedded
        H1("5. Embedded surfaces"),
        Body("Link Analysis workbench (520px+ canvas, 12 entity types with distinct shape and colour, zoom/fit/path/inspector, pivot to any module) · Copilot drawer (Ctrl+J, 21 AI-assist kinds) · Voice Mentor (docked, personas, stage tracker) · Certificate wallet plus a public verify page · Notifications bell with severity filters · Command palette (Ctrl+K) · Settings drawer · Shortcuts overlay (?) · Onboarding tour (6 steps, dismissible, remembered, restartable) · Guide modes (Learn / Guided / Solo / Review) with Socratic hint ladders priced in XP · Exports everywhere (MD, JSON, TXT, CSV, print)."),
        Body("Spoiler-safety invariant: AI tasks never receive groundTruth, why or verdict fields — the assist teaches how to decide, never the graded answer. This is locked by tests and by the parity gate."),

        // 6. Honest states
        H1("6. Honest states"),
        Bullet("Loading: skeleton shimmer, never fake content."),
        Bullet("Failure: wire-gate panels with explicit error and retry — never spun success."),
        Bullet("Offline: typed AI fallback, no fake streaming."),
        Bullet("Empty: explains why it is empty and names the next action."),
        Bullet("Planned: features that are not built carry their owner (Batch 5-13 chips); the 16 deferred items are asserted ABSENT in the parity gate and nowhere claimed as present."),

        // 7. Parity gate
        H1("7. The parity gate — the redesign audits itself"),
        Body("tests/v220-parity-gate.test.ts generates its inventory from the current tree and signs off 249 rows: 40 shell rows, all 21 modules with seven verified keys each plus the Academy and Interview wings, 29 embedded rows, 16 planned-with-owner rows (asserted absent, never faked) and 6 excluded-dead rows with reasons. Zero rows are dropped; every row explains itself. Coverage is complete against the 245-row v218 baseline plus the v220 additions."),

        // 8. Gates
        H1("8. Gates — this run, raw"),
        tableTitle("Table 3 — Gate evidence"),
        makeTable(["Gate", "Result"], [
          ["bun test tests/", "2248 pass / 0 fail (174 files, 575,876 expects, 26-table gated seed)"],
          ["tsc --noEmit", "0 errors"],
          ["eslint .", "0 errors"],
          ["npm run build", "exit 0 — 60 routes, standalone bundle"],
          ["grep bans (marquee, boot-radar, top:65px, 460px trap, raw palette, remap vars, LiveTicker/typewriter)", "all 0"],
          ["pair-proof (light/dark value pairs)", "67 / 67 exact"],
          ["core-untouched", "56 route files, 26 tables, 11 core keys + 3 new UI-only"],
          ["fetch-overlay round-trip", "7/7 parts hash-verified, full tree extracted"],
        ]),

        // 9. Upgrade directions
        H1("9. Advanced upgrade directions (designed-for, next batches)"),
        Bullet("Command palette to operations console: natural-language actions (promote this rule, open INC-118) backed by the existing action API, with recent and suggested rows."),
        Bullet("Graph everywhere: promote Link Analysis from a view into a pivot primitive — any alert, incident or vulnerability opens the workbench pre-seeded with its entities."),
        Bullet("Adaptive Next Best Action: wire Home's recommendation to the persisted calibration log for a per-technique weakness model instead of the last-3-mistakes heuristic."),
        Bullet("Live collaboration surfaces: presence chips and shared-queue locks on top of the seat/estate lane that already rides every request."),
        Bullet("Sigma round-trip: the reverse direction — deploy a saved rule into the live engine tier — completes the detection-engineering loop (PLANNED, owner Batch 7)."),
        Bullet("Mastery heatmap to curriculum: compose Career's ATT&CK grid, the 305-term glossary and the streak calendar into a per-learner curriculum map (PLANNED, owner Batch 9)."),

        // 10. Ship
        H1("10. Ship coordinates"),
        Body("Payload: btd-v220-part-00..06 (tar 116,117,425 B, sha256 a754ae56…). Pins live in scripts/fetch-overlay.mjs (commit 1e15653) and in the ship package (PINS.md, SHA256SUMS.txt). Transport base: https://btd-src-overlay-poth.zai-ai.site with the v219 parts retained as the rollback generation. The two-step runbook — site deploy, then one git push — is in download/v220-ship/FINISH-SHIP.md; every artifact in it is gated green and byte-verified."),
      ],
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.mkdirSync("/home/z/my-project/download", { recursive: true });
  fs.writeFileSync("/home/z/my-project/download/BlueTeamDeck-Signal-Desk-v6.1-Design-Record.docx", buf);
  console.log("DOCX written:", buf.length, "bytes");
});
