// ============================================================
// BlueTeamDeck SOC Simulator — Academy quiz bank: det-bridge-01 (v134)
// The DET-401 bridging lesson's knowledge check — 5 questions,
// server-side only, first bank to carry per-optionNotes (why
// each wrong option is wrong) for the v134 quiz upgrade.
// ============================================================
import type { QuizBankEntry } from './academy-quiz-types'

export const DET_BRIDGE_QUIZZES: QuizBankEntry[] = [
  {
    id: 'det-bridge-01',
    questions: [
      {
        q: 'What is the four-line detection hypothesis every rule starts from?',
        options: [
          'A working SIEM query, its target index, its cron schedule, and its alert action',
          'Target behaviour, required telemetry, known benign twins, and the logic family',
          'The ATT&CK technique ID, suspected actor, malware family, and kill-chain phase',
          'The SIEM vendor name, field parser schema, SOC dashboard, and triage playbook',
        ],
        answer: 1,
        explain: 'The bridge\'s core discipline: behaviour (what the attacker does), telemetry (which log/field set carries it), benign twins (the lookalikes named in advance) and the logic family (threshold/rarity/sequence/correlation) — before any query exists.',
        hint: 'Behaviour, telemetry, benign twins, logic family — the four lines.',
        // optionNotes are index-aligned with options; the correct slot is left undefined.
        optionNotes: [
          'That is the deployment configuration — it presumes a detection already exists instead of specifying one.',
          undefined,
          'That is an intelligence or hunt framing; a detection hypothesis must be phrased in telemetry terms, not actor romance.',
          'The platform choice constrains implementation but never defines what you are trying to detect.',
        ],
      },
      {
        q: 'Why does query order act as the budget lever in detection authoring?',
        options: [
          'SIEM engines automatically cache late-stage pipes, so early filter ordering changes nothing',
          'Index/time filters prune via metadata first, keeping expensive later pipes on far fewer rows',
          'Regex operators are strictly disallowed before the first pipe in both SPL and KQL engines',
          'Aggregation outputs persist permanently inside hot tiers once calculated by scheduled rules',
        ],
        answer: 1,
        explain: 'Restricting to index/sourcetype/time first is a metadata read, not an event scan — the first two pipes can remove 99.9% of the data, so expensive logic pushed after the aggregation runs on grouped rows instead of millions of raw events.',
        hint: 'What does the first pipe read — events, metadata?',
        optionNotes: [
          'No SIEM caches arbitrary later pipeline stages; order genuinely changes cost and behaviour.',
          undefined,
          'Neither language forbids regex early — it is permitted and exactly what makes early regex expensive.',
          'Aggregations are computed per run; nothing is permanently stored by the pipeline itself.',
        ],
      },
      {
        q: 'A first-seen process-hash rule on a managed fleet fires constantly on new installer hashes. Which logic-family mistake does this represent?',
        options: [
          'Deploying rarity logic without pre-enumerating expected benign twins (installers, updaters)',
          'Choosing simple threshold counting where multi-step sequential correlation was required instead',
          'Applying streaming SIEM correlation where static YARA file-content matching should have run',
          'Implementing the detection in Sentinel KQL instead of using Splunk SPL search-time commands',
        ],
        answer: 0,
        explain: 'Rarity (first-seen) is powerful against tradecraft that buys age, but the benign twins — installer staging, dev builds, agent self-updates — must be enumerated and planned for tuning, or the rule fires on every new legitimate hash. The logic family itself was right; the preparation was incomplete.',
        hint: 'Was the family wrong, or the preparation?',
        optionNotes: [
          undefined,
          'Threshold vs sequence is a different mismatch — sequence is for staged tradecraft (A then B), not this case.',
          'YARA is file-content matching, unrelated to process execution telemetry.',
          'The dialect is irrelevant to the design mistake — both languages express first-seen logic.',
        ],
      },
      {
        q: 'What does the bridge lesson say a rule\'s silence on a host without Sysmon Event 1 proves?',
        options: [
          'That the host remained clean throughout the window because the detection logic saw no attacks',
          'Nothing either way — silence without required telemetry marks a coverage gap, not a clearance',
          'That the detection rule logic contains a syntax defect and should be retired from production',
          'That the endpoint resides outside the SIEM collector\'s authorized internal network segments',
        ],
        answer: 1,
        explain: '"Absence of evidence is not evidence of absence" carried from SOC-201 into coverage thinking: a telemetry gap means no claim can be made either way — it is a telemetry ticket to open, not a clean estate to report.',
        hint: 'What did the rule have to work with on that host?',
        optionNotes: [
          'This is precisely the false conclusion — without the underlying telemetry the rule cannot see anything, malicious or not.',
          undefined,
          'The rule may be perfectly healthy on covered hosts; the gap is in the sensor fleet, not the logic.',
          'Network segmentation is unrelated to endpoint telemetry coverage.',
        ],
      },
      {
        q: 'For any inherited rule, which pair of questions is the start of every coverage conversation?',
        options: [
          'Who currently owns maintenance of the rule, and on what date was it last tuned in production?',
          'Which concrete behaviors it reliably catches, and which variants or blind spots it cannot see?',
          'Which SIEM query dialect compiles the rule, and how many milliseconds does each scheduled run take?',
          'How many total alerts fired last calendar month, and what was the team\'s mean acknowledgement time?',
        ],
        answer: 1,
        explain: 'Reading detections critically: what the behaviours in scope are, what variations fall outside the filter (encoded variants, different parents, uncovered hosts) — plus the guaranteed false positives. Owner and volume matter operationally, but coverage conversations start with scope and limits.',
        hint: 'Scope and limits — not ownership or volume.',
        optionNotes: [
          'Ownership and tuning history are registry hygiene — they do not establish what the rule actually covers.',
          undefined,
          'The dialect and runtime performance are implementation details; they say nothing about detection scope.',
          'Operational metrics describe noise load, not what the logic can and cannot see.',
        ],
      },
    ],
  },
]

/** Module assessment for the v134 bridging module det401-m0. */
export const DET_BRIDGE_REWIND: QuizBankEntry = {
  id: 'det401-m0',
  questions: [
    {
      q: 'The bridging module replaces which DET-401 prerequisite?',
      options: [
        'The SOC-101 Foundations entry-level prerequisite course',
        'The SOC-201 Core Investigation prerequisite requirement',
        'The SOC-301 full-course prerequisite (condensed background)',
        'The DET-401 hands-on capstone project and final assessment',
      ],
      answer: 2,
      explain: 'v134: SOC-201 + this bridge admits you to DET-401; the full SOC-301 course is now optional for the specialisation.',
      hint: 'Which course used to be "recommended" and is now optional?',
      optionNotes: ['SOC-101 is the L1 foundations entry — still required earlier in the pathway, but not what the bridge replaces.', 'SOC-201 remains the required base; the bridge is what you take WITH it.', undefined, 'The capstone is the course\'s final assessment, unrelated to prerequisites.'],
    },
    {
      q: 'In the four-line spec, what does "benign twins" capture?',
      options: [
        'Duplicate production detection rules scheduled for consolidation',
        'Legitimate activities resembling the targeted attack behaviour',
        'The two SIEM query dialects that receive compiled rule outputs',
        'The primary and backup engineers accountable for rule ownership',
      ],
      answer: 1,
      explain: 'Naming the lookalikes in advance — installers, dev builds, agent self-updates — is the FP column; unenumerated twins become queue noise later.',
      hint: 'Twins = lookalikes.',
      optionNotes: ['Rule duplication is a registry-governance issue, not part of the hypothesis spec.', undefined, 'Dialects are implementation targets, not spec lines.', 'A rule has one owner in the registry; the spec does not define two.'],
    },
    {
      q: 'Why is the first pipe in a shaped query the budget lever?',
      options: [
        'Metadata filters (index/time) drop most data before costly scans',
        'Downstream query stages cache full historical outputs between runs',
        'Only the opening pipe inside SPL/KQL engines accesses hot indexes',
        'The opening pipe handles column formatting and schema presentation',
      ],
      answer: 0,
      explain: 'index/sourcetype/time restrictions are metadata reads — the first two pipes can remove 99.9% of the events, so later expensive logic runs on grouped rows.',
      hint: 'Metadata read vs event scan.',
      optionNotes: [undefined, 'No automatic cross-query caching makes order irrelevant.', 'The SIEM index is consulted by the first pipe but is not itself "the pipe".', 'Formatting is the projection step, last and cheap.'],
    },
    {
      q: 'A rule never fired on a host where Sysmon Event 1 is absent. The correct interpretation is…',
      options: [
        'The endpoint remained clean throughout the entire monitoring window',
        'A telemetry coverage gap requiring logging remediation, not clearance',
        'The detection rule logic itself is broken and must be removed swiftly',
        'The endpoint must be isolated and re-imaged from golden disk images',
      ],
      answer: 1,
      explain: 'Absence of evidence is not evidence of absence: without the telemetry the rule cannot see anything — a coverage gap to remediate, not a verdict.',
      hint: 'What could the rule even see there?',
      optionNotes: ['Exactly the false conclusion — the rule was blind, not the host clean.', undefined, 'The rule may be healthy on covered hosts; the fleet is the problem.', 'Re-imaging is an extreme response to a logging gap.'],
    },
    {
      q: 'Which logic family fits "signed Office app spawning a script interpreter" best, per the lesson?',
      options: [
        'Threshold counting (alerting after N spawns inside M minutes)',
        'Rarity matching (first-seen parent-child pair on that endpoint)',
        'Multi-source correlation spanning three distinct logging planes',
        'Static YARA file-content scanning over saved disk attachments',
      ],
      answer: 1,
      explain: 'Execution volume is constant, so threshold drowns; rarity (first-seen pair) targets the tradecraft\'s novelty while naming installer twins as the FP set.',
      hint: 'Constant volume vs novel pairs.',
      optionNotes: ['Threshold on constant-volume activity is the noise-budget death the lesson names.', undefined, 'Three-source correlation is stronger evidence but the single-source hypothesis fits first.', 'YARA is file content, not process telemetry.'],
    },
  ],
}
