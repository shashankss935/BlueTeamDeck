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
          'A working query, its index, its schedule and its alert action',
          'Behaviour, telemetry, benign twins and the logic family',
          'The ATT&CK technique, the actor, the malware and the kill-chain phase',
          'The SIEM vendor, the parser, the dashboard and the playbook',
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
          'Because the SIEM caches later stages, so order does not matter',
          'Because index/sourcetype and time restriction read metadata instead of scanning events, and every row surviving the first pipe costs money at each later stage',
          'Because regex is not supported before the first pipe in either SPL or KQL',
          'Because aggregation results are stored permanently once computed',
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
          'Using rarity logic for constant-volume activity instead of enumerating the benign twins that rarity will surface',
          'Using threshold logic where sequence logic was required',
          'Using correlation where a YARA rule was required',
          'Using KQL where SPL was required',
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
          'That the host is clean — the rule would have fired on malicious activity',
          'Nothing — a rule that does not fire where its telemetry is absent is a coverage gap, not a clearance',
          'That the rule is broken and should be retired',
          'That the host is outside the SIEM\'s network segment',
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
          'Who owns it, and when was it last tuned?',
          'What it catches, and what it cannot catch',
          'Which SIEM dialect it uses, and how fast it runs?',
          'Its alert count last month, and its mean time to acknowledge',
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
      options: ['SOC-101', 'SOC-201', 'The SOC-301 dependency (condensed SOC-301 background)', 'The DET-401 capstone'],
      answer: 2,
      explain: 'v134: SOC-201 + this bridge admits you to DET-401; the full SOC-301 course is now optional for the specialisation.',
      hint: 'Which course used to be "recommended" and is now optional?',
      optionNotes: ['SOC-101 is the L1 foundations entry — still required earlier in the pathway, but not what the bridge replaces.', 'SOC-201 remains the required base; the bridge is what you take WITH it.', undefined, 'The capstone is the course\'s final assessment, unrelated to prerequisites.'],
    },
    {
      q: 'In the four-line spec, what does "benign twins" capture?',
      options: ['The duplicate rules that must be merged', 'The benign activities that will look identical to the attack behaviour', 'The two SIEM dialects the rule ships to', 'The rule\'s two owners'],
      answer: 1,
      explain: 'Naming the lookalikes in advance — installers, dev builds, agent self-updates — is the FP column; unenumerated twins become queue noise later.',
      hint: 'Twins = lookalikes.',
      optionNotes: ['Rule duplication is a registry-governance issue, not part of the hypothesis spec.', undefined, 'Dialects are implementation targets, not spec lines.', 'A rule has one owner in the registry; the spec does not define two.'],
    },
    {
      q: 'Why is the first pipe in a shaped query the budget lever?',
      options: ['It reads index/sourcetype metadata instead of scanning events, removing most of the data before any scan', 'It caches results for later queries', 'It is the only pipe the SIEM indexes', 'It formats the output columns'],
      answer: 0,
      explain: 'index/sourcetype/time restrictions are metadata reads — the first two pipes can remove 99.9% of the events, so later expensive logic runs on grouped rows.',
      hint: 'Metadata read vs event scan.',
      optionNotes: [undefined, 'No automatic cross-query caching makes order irrelevant.', 'The SIEM index is consulted by the first pipe but is not itself "the pipe".', 'Formatting is the projection step, last and cheap.'],
    },
    {
      q: 'A rule never fired on a host where Sysmon Event 1 is absent. The correct interpretation is…',
      options: ['The host is clean', 'A coverage gap — no claim either way; raise a telemetry ticket', 'The rule logic is broken', 'The host must be re-imaged'],
      answer: 1,
      explain: 'Absence of evidence is not evidence of absence: without the telemetry the rule cannot see anything — a coverage gap to remediate, not a verdict.',
      hint: 'What could the rule even see there?',
      optionNotes: ['Exactly the false conclusion — the rule was blind, not the host clean.', undefined, 'The rule may be healthy on covered hosts; the fleet is the problem.', 'Re-imaging is an extreme response to a logging gap.'],
    },
    {
      q: 'Which logic family fits "signed Office app spawning a script interpreter" best, per the lesson?',
      options: ['Threshold (N events in M minutes)', 'Rarity (first-seen parent-child pair on the host)', 'Correlation across three sources', 'YARA file scanning'],
      answer: 1,
      explain: 'Execution volume is constant, so threshold drowns; rarity (first-seen pair) targets the tradecraft\'s novelty while naming installer twins as the FP set.',
      hint: 'Constant volume vs novel pairs.',
      optionNotes: ['Threshold on constant-volume activity is the noise-budget death the lesson names.', undefined, 'Three-source correlation is stronger evidence but the single-source hypothesis fits first.', 'YARA is file content, not process telemetry.'],
    },
  ],
}
