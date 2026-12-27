// ============================================================
// v213 (A1) — PBQ bank · DET / Detection Engineering (DET-401)
//
// 12 performance-based questions at the DET-401 tier: detection
// lifecycle, telemetry + coverage, Sigma authoring, rule review,
// FP tuning, detection-as-code pipeline, efficacy testing and
// lifecycle governance. SERVER-ONLY. All evidence is synthetic.
// ============================================================
import type { PbqBank } from '../types'

export const DET_PBQ: PbqBank = [
  // 1 — triage-matrix (rule backlog triage)
  {
    id: 'det-pbq-01',
    type: 'triage-matrix',
    topic: 'Detection Lifecycle',
    points: 15,
    stem: 'Triage the detection backlog: for each item decide ship-worthy signal (tp), stale/duplicate content (fp), or already-covered-but-valid (benign) — and whether it makes this sprint.',
    exhibit: {
      scenario: 'Backlog intake review. Items from last week\'s collection:',
      artifacts: [
        {
          label: 'Backlog (synthetic training data)',
          kind: 'other',
          content: [
            'BL-1  Detection for attacker tool "seatbelt.exe" — no existing rule covers it; intel shows active campaigns.',
            'BL-2  Sixth duplicate of "suspicious PowerShell command line" (five live rules overlap >90%).',
            'BL-3  Sigma rule for a technique we already cover via EDR native alert + SIEM rule (defense in depth, different telemetry).',
            'BL-4  Rule idea from a red-team finding: Kerberoasting via 4769 encryption type downgrade — no coverage exists.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'r1', label: 'BL-1 seatbelt.exe — uncovered, active threat' },
      { id: 'r2', label: 'BL-2 sixth overlapping PowerShell rule' },
      { id: 'r3', label: 'BL-3 second telemetry source for a covered technique' },
      { id: 'r4', label: 'BL-4 Kerberoasting downgrade — red-team proved, uncovered' },
    ],
    explain: 'BL-1 and BL-4 ship this sprint (uncovered + proven). BL-3 is valid-but-lower-priority (defense in depth — benign, can wait for the next cycle). BL-2 is duplicate debt (fp — merge or reject; it adds alert volume, not coverage).',
    rubric: {
      triage: {
        r1: { cls: 'tp', escalate: true },
        r2: { cls: 'fp', escalate: false },
        r3: { cls: 'benign', escalate: false },
        r4: { cls: 'tp', escalate: true },
      },
    },
  },

  // 2 — order-steps (detection-as-code pipeline)
  {
    id: 'det-pbq-02',
    type: 'order-steps',
    topic: 'Detection-as-Code',
    points: 15,
    stem: 'Order the detection-as-code pipeline: from idea to enforced production rule.',
    steps: [
      { id: 's1', text: 'Author the rule in Sigma with ATT&CK mapping + tests in the same commit' },
      { id: 's2', text: 'Lint + unit-test in CI: field validity, syntax, data-source compatibility' },
      { id: 's3', text: 'Backtest against historical telemetry: does it fire on known incidents? any FP burst?' },
      { id: 's4', text: 'Peer review: logic quality, tunability, naming, coverage-map update' },
      { id: 's5', text: 'Stage deployment: shadow mode for one cycle measuring alert volume' },
      { id: 's6', text: 'Promote to enforced + register in the catalog with owner + version' },
    ],
    explain: 'Author-with-tests → CI lint → backtest → peer review → shadow mode → enforce. Shadow before enforce is what prevents the FP floods that burn analyst trust; the catalog registration makes ownership explicit.',
    rubric: { order: ['s1', 's2', 's3', 's4', 's5', 's6'] },
  },

  // 3 — ioc-extract (from a Sigma rule needing repair)
  {
    id: 'det-pbq-03',
    type: 'ioc-extract',
    topic: 'Sigma Authoring',
    points: 15,
    stem: 'Extract the repair-relevant facts from this buggy Sigma draft.',
    exhibit: {
      scenario: 'A community rule submitted to the pipeline. CI flagged issues; you extract the facts for the fix ticket.',
      artifacts: [
        {
          label: 'Sigma draft (synthetic)',
          kind: 'rule',
          content: [
            'title: Suspicious PowerShell Encoded Command',
            'status: experimental',
            'logsource: product=windows, category=process_creation',
            'detection:',
            '    selection:',
            '        CommandLine|contains: \'-enc\'',
            '    filter_legit_admin:',
            '        CommandLine|contains: \'UpdateChecker\'',
            '    condition: selection and not filter_legit_admin',
            'falsepositives: [admin scripts, software updaters]',
            'level: medium',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'title', label: 'The rule title' },
      { key: 'match_key', label: 'The CommandLine modifier key that matters (contains/startswith…)' },
      { key: 'filter_name', label: 'The exclusion filter identifier' },
      { key: 'level', label: 'The rule level' },
    ],
    explain: 'Title "Suspicious PowerShell Encoded Command", the CommandLine|contains match on -enc, filter_legit_admin excludes UpdateChecker, level medium. The repair: -enc alone is too broad (real UTF-16LE base64 blobs like JABFA… need a length/content floor) and the "admin scripts" exclusion is unscoped — classic FP factory.',
    rubric: {
      fields: {
        title: ['suspicious powershell encoded command'],
        match_key: ['contains'],
        filter_name: ['filter_legit_admin'],
        level: ['medium'],
      },
    },
  },

  // 4 — email-headers → reuse for "rule header metadata read"
  {
    id: 'det-pbq-04',
    type: 'email-headers',
    topic: 'Telemetry & Coverage',
    points: 15,
    stem: 'Read the coverage-map entry and answer the four fields.',
    exhibit: {
      scenario: 'A coverage-map row for the Kerberoasting technique, from the gap analysis.',
      artifacts: [
        {
          label: 'Coverage map entry (synthetic training data)',
          kind: 'rule',
          content: [
            'technique: T1558.003 (Kerberoasting — Kerberos Ticket Request)',
            'coverage: partial',
            'sources_live: [winevent_security_4769, edr_process]',
            'gaps: "4769 without encryption-type field enrichment; no RC4-downgrade alert; etw coverage absent"',
            'detection_owners: [team-identity]',
            'last_validated: 2026-09-14',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'technique', label: 'The ATT&CK technique ID' },
      { key: 'coverage', label: 'Coverage state (one word)' },
      { key: 'gap_field', label: 'The 4769 field missing enrichment (two words: encryption type)' },
      { key: 'validated', label: 'Year of last validation' },
    ],
    explain: 'T1558.003 is only PARTIALLY covered: the 4769 encryption-type downgrade alert is missing (RC4 requests, TicketEncryptionType 0x17, are the Kerberoasting tell), ETW is dark, and the rule hasn\'t been validated since September — a partial with a concrete repair path.',
    rubric: {
      fields: {
        technique: ['t1558.003', 't1558'],
        coverage: ['partial'],
        gap_field: ['encryption type', 'encryption-type', 'encryption_type', 'encryption downgrade'],
        validated: ['2026', 'september 2026'],
      },
    },
  },

  // 5 — siem-query (rule logic tuning in the query language)
  {
    id: 'det-pbq-05',
    type: 'siem-query',
    topic: 'Tuning & Exclusions',
    points: 15,
    stem: 'Fix the FP-flood query for encoded PowerShell: keep the signal, cut the noise.',
    exhibit: {
      scenario: 'The current rule fires 4,000/day; 95% are a software updater. Repair it.',
      artifacts: [
        {
          label: 'Query skeleton',
          kind: 'query',
          content: [
            'DeviceProcessEvents',
            '| where ProcessCommandLine contains "-enc"',
            '| where not(ProcessCommandLine contains "{{r1}}")',
            '| where {{r2}}(ProcessCommandLine) > 200',
            '| where InitiatingProcessFolderPath {{r3}} ("C:\\\\Program Files\\\\UpdateChecker\\\\", "C:\\\\Program Files (x86)\\\\UpdateChecker\\\\")',
            '| summarize count() by {{r4}}, bin(Timestamp, 1h)',
          ].join('\n'),
        },
      ],
    },
    picks: [
      { key: 'r1', options: [{ id: 'a', label: 'powershell' }, { id: 'b', label: 'UpdateChecker' }, { id: 'c', label: '-encodedcommand' }] },
      { key: 'r2', options: [{ id: 'a', label: 'strlen' }, { id: 'b', label: 'toupper' }, { id: 'c', label: 'tolower' }] },
      { key: 'r3', options: [{ id: 'a', label: 'has_any' }, { id: 'b', label: '==' }, { id: 'c', label: '!has_any' }] },
      { key: 'r4', options: [{ id: 'a', label: 'ReportId' }, { id: 'b', label: 'DeviceId' }, { id: 'c', label: 'Timestamp' }] },
    ],
    explain: 'Exclude the named updater, enforce a length floor with strlen(ProcessCommandLine) > 200 (real -enc payloads are long), negate only the specific UpdateChecker folders using !has_any (never exclude all of C:\\Windows or C:\\Program Files, which would blind you to LOLBins and winword.exe), and summarize per DeviceId per hour.',
    rubric: {
      picks: { r1: 'b', r2: 'a', r3: 'c', r4: 'b' },
    },
  },

  // 6 — packet-read → detection performance read
  {
    id: 'det-pbq-06',
    type: 'packet-read',
    topic: 'Performance & Cost',
    points: 15,
    stem: 'Read the rule performance profile and answer the four fields.',
    exhibit: {
      scenario: 'Two candidate implementations of the same detection. Pick apart the profiles.',
      artifacts: [
        {
          label: 'Performance profiles (synthetic training data)',
          kind: 'other',
          content: [
            'RULE-A: 1 heavy regex per event, unbounded time window search, scans ALL DNS events',
            '  → avg search cost 320ms/event, daily license GB share 18%, avg latency 4.1h behind real-time',
            'RULE-B: indexed-field pre-filter (dest_port + response_code), stats aggregation, 5-min window',
            '  → avg search cost 3ms/event, daily license GB share 1.2%, latency 6 min behind real-time',
          ].join('\n'),
        },
      ],
    },
    fields: [
      { key: 'cheaper_rule', label: 'Which rule is cheaper? (A / B)' },
      { key: 'cost_ratio', label: 'Roughly how many times more events/second does B process per the ms figures? (one number: ~100)' },
      { key: 'rule_b_edge', label: 'The indexable pre-filter fields are port + response code — one keyword: indexed / regex / window' },
      { key: 'latency_b', label: 'RULE-B latency (one number, minutes)' },
    ],
    explain: 'B is ~107× cheaper (3ms vs 320ms per event), 1.2% vs 18% license share, 6 minutes vs 4.1 HOURS behind real-time. The difference: pre-filtering on indexed fields before any regex work. Detection cost engineering is part of the job.',
    rubric: {
      fields: {
        cheaper_rule: ['b'],
        cost_ratio: ['100', '~100', '106', '107', '~106', '~107', '100x', '106x', '107x'],
        rule_b_edge: ['indexed', 'index'],
        latency_b: ['6', '6 min', '6 minutes'],
      },
    },
  },

  // 7 — timeline-build (rule lifecycle failure + recovery)
  {
    id: 'det-pbq-07',
    type: 'timeline-build',
    topic: 'Detection Lifecycle',
    points: 15,
    stem: 'Order the FP-flood incident: from promotion to the governance fix.',
    steps: [
      { id: 't1', text: 'Rule promoted straight to enforced (no shadow cycle — sprint pressure)' },
      { id: 't2', text: '4,000 alerts/day flood the queue; real alerts drown' },
      { id: 't3', text: 'Analysts bulk-close; the rule\'s reputation dies' },
      { id: 't4', text: 'Tuning ticket: updater exclusion + length floor + trusted-path filter' },
      { id: 't5', text: 'Re-run in shadow: 12 alerts/day, all validated TPs' },
      { id: 't6', text: 'Governance: shadow-mode cycle becomes mandatory in the pipeline' },
    ],
    explain: 'Promotion → flood → analyst burn → tuning → validated shadow re-run → governance change. The lifecycle lesson: the shadow stage exists precisely to burn FPs before they burn analyst trust.',
    rubric: { order: ['t1', 't2', 't3', 't4', 't5', 't6'] },
  },

  // 8 — severity-assign (tuning decisions)
  {
    id: 'det-pbq-08',
    type: 'severity-assign',
    topic: 'Investigation — Tuning Decisions',
    points: 15,
    stem: 'Rule-review decisions: severity of each issue + the right handling.',
    exhibit: {
      scenario: 'This week\'s detection review findings:',
      artifacts: [
        {
          label: 'Review findings (synthetic training data)',
          kind: 'other',
          content: [
            'RV-1  Tier-1 rule with a KNOWN bypass (documented evasion from a public tool).',
            'RV-2  Rule firing 4k/day on a software updater (the FP flood case).',
            'RV-3  Twelve rules with no owner registered in the catalog.',
            'RV-4  Two rules duplicated across teams with slightly different thresholds.',
          ].join('\n'),
        },
      ],
    },
    rows: [
      { id: 'rv1', label: 'RV-1 known public bypass' },
      { id: 'rv2', label: 'RV-2 4k/day FP flood' },
      { id: 'rv3', label: 'RV-3 twelve unowned rules' },
      { id: 'rv4', label: 'RV-4 cross-team duplicates' },
    ],
    explain: 'RV-1 critical + escalate (attackers read the same tooling docs). RV-2 high + escalate (it starves the queue and analyst trust). RV-3 medium + monitor (ownership debt — assign owners this cycle). RV-4 low + close (merge in the next batch).',
    rubric: {
      severity: {
        rv1: { sev: 'critical', act: 'escalate' },
        rv2: { sev: 'high', act: 'escalate' },
        rv3: { sev: 'medium', act: 'monitor' },
        rv4: { sev: 'low', act: 'close' },
      },
    },
  },

  // 9 — contain-decide (hotfix scope — the C-series discipline)
  {
    id: 'det-pbq-09',
    type: 'contain-decide',
    topic: 'Detection Lifecycle',
    points: 15,
    stem: 'The bypass-fix release: select EVERY change that belongs — no scope creep.',
    exhibit: {
      scenario: 'RV-1 bypass fix + the FP-flood tuning land together. What ships in the release?',
      artifacts: [
        {
          label: 'Proposed changes',
          kind: 'other',
          content: [
            'C1  Close the bypass: add the evasion pattern + the missing event source to the rule',
            'C2  Add the updater exclusion + length floor + trusted-path filter',
            'C3  Efficacy tests: bypass cases alert, FP cases stay silent (both in CI)',
            'C4  Update version history + coverage map + owners in the catalog',
            'C5  Rename the rule family to the new naming convention (30 rules)',
            'C6  Rewrite the rule in a new query language the team wants to evaluate',
          ].join('\n'),
        },
      ],
    },
    rows: [{ id: 'changes', label: 'The release set' }],
    choices: [
      { id: 'C1', text: "Close the bypass: add the evasion pattern + the missing event source to the rule" },
      { id: 'C2', text: "Add the updater exclusion + length floor + trusted-path filter" },
      { id: 'C3', text: "Efficacy tests: bypass cases alert, FP cases stay silent (both in CI)" },
      { id: 'C4', text: "Update version history + coverage map + owners in the catalog" },
      { id: 'C5', text: "Rename the rule family to the new naming convention (30 rules)" },
      { id: 'C6', text: "Rewrite the rule in a new query language the team wants to evaluate" },
    ],
    explain: 'Bypass fix + FP tuning + the CI tests proving both + catalog hygiene ship. The naming rename and the language rewrite are scope creep — they delay the security fix and make the diff unreviewable.',
    rubric: {
      contain: { changes: ['C1', 'C2', 'C3', 'C4'] },
    },
  },

  // 10 — rule-match (efficacy test matrix)
  {
    id: 'det-pbq-10',
    type: 'rule-match',
    topic: 'Purple Teaming',
    points: 15,
    stem: 'The tuned encoded-PowerShell rule must fire on these test cases. Pick the cases that SHOULD alert.',
    exhibit: {
      scenario: 'Post-tuning efficacy matrix (after the length floor + exclusions).',
      artifacts: [
        {
          label: 'Test cases (synthetic training data)',
          kind: 'other',
          content: [
            'T-1  powershell -enc JAB… 1,800-char blob — dropped to disk by a phishing doc',
            'T-2  updater.exe -enc UpdateChecker (the excluded updater string)',
            'T-3  powershell -enc SQBFAF… 2,300-char blob from an untrusted parent',
            'T-4  powershell -enc aGVsbG8= (an 8-char "encoded" blob)',
            'T-5  powershell -nop -w hidden -enc JAB… 3,100-char blob, parent = winword.exe',
          ].join('\n'),
        },
      ],
    },
    events: [
      { id: 't1', text: 'T-1 1,800-char blob from phishing doc' },
      { id: 't2', text: 'T-2 the excluded updater string' },
      { id: 't3', text: 'T-3 2,300-char blob from untrusted parent' },
      { id: 't4', text: 'T-4 8-char trivial blob' },
      { id: 't5', text: 'T-5 3,100-char blob, parent winword.exe' },
    ],
    explain: 'T-1, T-3, T-5 alert: long encoded blobs (>200 chars) from untrusted origins (T-5 is the classic Office-macro delivery — winword.exe is NOT excluded by the scoped UpdateChecker path filter). T-2 is the excluded updater. T-4 fails the length floor — short blobs are trivial strings, not typical payloads.',
    rubric: { matching: ['t1', 't3', 't5'] },
  },

  // 11 — config-hardening (pipeline governance)
  {
    id: 'det-pbq-11',
    type: 'config-hardening',
    topic: 'Detection-as-Code',
    points: 15,
    stem: 'Enforce the pipeline governance that would have prevented the flood. Pick the correct setting for each.',
    picks: [
      {
        key: 's1',
        label: 'Promotion to enforced',
        options: [
          { id: 'a', label: 'Promote merged rules straight to enforced paging when CI syntax checks pass' },
          { id: 'b', label: 'Require a completed shadow cycle with measured FP rate before enforcing' },
          { id: 'c', label: 'Enforce rules immediately and tune noisy detections during monthly reviews' },
        ],
      },
      {
        key: 's2',
        label: 'Rule ownership',
        options: [
          { id: 'a', label: 'Assign a shared team alias only after a rule generates repeated escalations' },
          { id: 'b', label: 'Track ownership in a separate spreadsheet updated after quarterly audits' },
          { id: 'c', label: 'Require a catalog entry with named owner and review SLA before CI merge' },
        ],
      },
      {
        key: 's3',
        label: 'ATT&CK mapping',
        options: [
          { id: 'a', label: 'Require valid ATT&CK technique tags at authoring; block unmapped rule merges' },
          { id: 'b', label: 'Tag techniques optionally during annual coverage reviews for Tier-1 rules' },
          { id: 'c', label: 'Infer ATT&CK tags automatically from rule titles without CI validation checks' },
        ],
      },
      {
        key: 's4',
        label: 'Efficacy tests',
        options: [
          { id: 'a', label: 'Run unit tests manually only when modifying critical ransomware detections' },
          { id: 'b', label: 'Require both TP and FP efficacy test cases to pass in CI on every rule change' },
          { id: 'c', label: 'Validate rules solely via ad-hoc purple-team exercises once per calendar year' },
        ],
      },
    ],
    explain: 'Shadow-before-enforce, owned-or-no-merge, mandatory ATT&CK mapping, tests on every change — the four governance gates that keep detection content alive instead of flooding queues and dying of distrust.',
    rubric: {
      picks: { s1: 'b', s2: 'c', s3: 'a', s4: 'b' },
    },
  },

  // 12 — report-fields (the tuning case writeup)
  {
    id: 'det-pbq-12',
    type: 'report-fields',
    topic: 'Tuning & Exclusions',
    points: 15,
    stem: 'Write the FP-flood tuning case. One line per field.',
    exhibit: {
      scenario: 'Known: 4k/day on an updater keyword; fixed by exclusion + length floor + trusted-path filter; shadow re-run green.',
      artifacts: [
        {
          label: 'Case template',
          kind: 'other',
          content: [
            'SYMPTOM   — what the queue looked like',
            'ROOT      — the engineering cause',
            'FIX       — the three-part tuning applied',
            'EVIDENCE  — the shadow-cycle numbers after the fix',
            'REACH     — blast radius before tuning (what analysts lost)',
            'GUARD     — the CI/pipeline guard added so it cannot recur',
          ].join('\n'),
        },
      ],
    },
    report: [
      { key: 'symptom', label: 'SYMPTOM' },
      { key: 'root', label: 'ROOT' },
      { key: 'fix', label: 'FIX' },
      { key: 'evidence', label: 'EVIDENCE' },
      { key: 'reach', label: 'REACH' },
      { key: 'guard', label: 'GUARD' },
    ],
    explain: 'Symptom: 4,000 alerts/day burying real work. Root: keyword-only logic with an unscoped exclusion. Fix: named updater exclusion + 200-char length floor + trusted-path filter. Evidence: shadow run at 12/day, all TPs. Reach: 95% analyst attention wasted. Guard: CI FP cases + mandatory shadow cycles.',
    rubric: {
      report: {
        symptom: [['4,000', '4000', '4k'], ['alert', 'day', 'flood', 'daily']],
        root: [['keyword', '-enc', 'broad', 'substring'], ['exclusion', 'unscoped', 'logic', 'length', 'floor']],
        fix: [['exclusion', 'updatechecker', 'updater'], ['length', 'floor', '200'], ['trusted', 'path', 'folder']],
        evidence: [['12', 'shadow'], ['tp', 'alert', 'valid', 'true positive']],
        reach: [['95'], ['analyst', 'queue', 'trust', 'attention', 'fp', 'false positive']],
        guard: [['ci', 'test', 'shadow', 'pipeline'], ['mandatory', 'cycle', 'gate', 'requir']],
      },
    },
  },
]
