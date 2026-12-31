// ============================================================
// BlueTeamDeck SOC Simulator — Academy quiz bank: the v135 scripting
// lessons + their modules' rewind assessments (server-side
// only, optionNotes carried through).
// ============================================================
import type { QuizBankEntry } from './academy-quiz-types'

export const SCRIPTING_QUIZZES: QuizBankEntry[] = [
  {
    id: 'l1x-script',
    questions: [
      {
        q: 'What is the scripting discipline every L1 analyst command follows?',
        options: [
          'Write ad-hoc remediation scripts whenever a senior analyst asks for fast cleanup on a host',
          'Read-only by default, output to files, never mutate the evidence under investigation',
          'Always execute endpoint commands through the SIEM console so actions are centrally indexed',
          'Prefer dense chained one-liners over readable scripts so triage stays compact in tickets',
        ],
        answer: 1,
        explain: 'Get-*/grep before any Set-/Remove-; results go to files; parse from copies so the original evidence hash never changes.',
        hint: 'What do the output rules and evidence rules have in common?',
        optionNotes: [
          'Senior sign-off is an escalation habit, not the scripting discipline itself.',
          undefined,
          'The SIEM logs its own queries but says nothing about endpoint commands you run locally.',
          'Complexity is the opposite of the maintainable analyst tool.',
        ],
      },
      {
        q: 'The Bash pipeline `grep ... | awk ... | sort | uniq -c | sort -rn` is the shell form of which SIEM concept?',
        options: [
          'Automated threat-intel enrichment joining hashes to external feeds',
          'Filter → extract → count → rank (the aggregation pattern)',
          'Stateful correlation search joining two separate telemetry streams',
          'Scheduled executive dashboard summarizing daily alert volume SLA',
        ],
        answer: 1,
        explain: 'The classic top-talker shape is the filter/aggregate/threshold model — learn it in Bash and every stats count by makes sense.',
        hint: 'Think about what the pipeline does to rows, not the tools.',
        optionNotes: [
          'Enrichment joins external data — nothing is being joined here.',
          undefined,
          'Correlation joins two event streams; this is one stream, aggregated.',
          'Dashboards schedule known questions; this is an ad-hoc shape.',
        ],
      },
      {
        q: 'You are handed a 30-line PowerShell script to run against a suspect host. You cannot explain three of the lines. What do you do?',
        options: [
          'Run it immediately because the script author holds a senior tier role',
          'Run it from a jump-box VM so the suspect endpoint cannot hit your laptop',
          'Do not run it: ask the author or an L2 to explain those lines first',
          'Comment out the three unclear lines and execute the remaining commands',
        ],
        answer: 2,
        explain: 'The read-every-line rule: if you cannot say what a line does, it does not run — removing unknown lines is worse (you run a script that is now also incorrect).',
        hint: 'The rule is about the operator understanding, not the author\'s rank.',
        optionNotes: [
          'Senior authorship does not transfer understanding — and mis-typed senior scripts are real.',
          'A VM protects the VM; your evidence and credentials are what matter here.',
          undefined,
          'Deleting unknown lines makes the script different AND still un-understood.',
        ],
      },
      {
        q: 'During triage on a busy Linux server, why parse logs from a copy rather than the live file?',
        options: [
          'Static copies avoid filesystem lock waits and always execute grep significantly faster',
          'Log rotation under your reader can truncate/corrupt the evidence you are parsing',
          'Live daemon log files remain encrypted in memory until explicitly copied to disk',
          'Standard Unix text utilities refuse to open any log file still held by a writer',
        ],
        answer: 1,
        explain: 'The rotation race is the real hazard: a half-read rotated file loses lines silently; the copy freezes a point-in-time view and the original stays untouched.',
        hint: 'What is happening to that file while you read it?',
        optionNotes: [
          'Copy speed is irrelevant.',
          undefined,
          'Live logs are plaintext by default.',
          'grep reads live files fine — that is exactly the risk.',
        ],
      },
      {
        q: 'What does the automation ladder\'s rung growth protect against?',
        options: [
          'Junior analysts picking up scripting syntax too early before mastering manual console clicking',
          'Premature tool-building: shared, reviewed tools growing from real repeated needs instead of speculative libraries',
          'Exceeding the SIEM vendor\'s daily query licensing tier by automating too many scheduled API enrichment pulls',
          'Masking growing alert-queue backlog instead of hiring additional full-time analysts to clear tier-one tickets',
        ],
        answer: 1,
        explain: 'Manual repetition → saved command → parameterised script → reviewed shared tool: each rung is earned by real reuse, and review arrives before sharing.',
        hint: 'When is a tool ready to be shared?',
        optionNotes: [
          'Learning pace is not what the ladder governs.',
          undefined,
          'Licensing is unrelated to the ladder\'s structure.',
          'The backlog neither drives nor blocks the ladder.',
        ],
      },
    ],
  },
  {
    id: 'l3x-script',
    questions: [
      {
        q: 'Why does the hunt script cache its API pulls locally before exploring?',
        options: [
          'To conceal exploratory hunt queries from the platform engineering audit logs',
          'So exploratory re-analysis does not re-query production — quota and rate limits stay intact',
          'Because SIEM and EDR REST endpoints reject repeated identical time-range queries',
          'To persist raw responses locally so future runs can bypass read-only API scopes',
        ],
        answer: 1,
        explain: 'Cache-first: pull once to dated files, then iterate freely — re-querying production for every analysis tweak burns quota and patience.',
        hint: 'What resource does exploratory analysis consume?',
        optionNotes: [
          'Nothing is hidden — the platform team sees the pull regardless.',
          undefined,
          'APIs can be re-queried; the question is cost.',
          'Caching does not change scopes; read-only stays read-only.',
        ],
      },
      {
        q: 'Which beacon pattern survives a count-of-events threshold but not an interval-regularity check?',
        options: [
          'Jittered-but-regular spacing across long windows (e.g. 60±3s for 40+ hours)',
          'A single massive outbound transfer burst lasting under two consecutive minutes',
          'One isolated TLS session initiated outside standard business hours near 02:00',
          'High-volume interactive web browsing distributed unevenly across work hours',
        ],
        answer: 0,
        explain: 'Low-and-regular evades volume thresholds; the interval distribution (first-to-last spacing, stddev of gaps) exposes the machine-timed pattern.',
        hint: 'What distinguishes a machine\'s schedule from a human\'s?',
        optionNotes: [
          undefined,
          'A single burst is exactly what count thresholds catch.',
          'A single connection is triaged on content, not cadence.',
          'Business-hours irregularity is the benign shape the check filters out.',
        ],
      },
      {
        q: 'Why must a statistical hunt output row carry its own denominator and window?',
        options: [
          'To satisfy downstream CSV schema validation rules enforced by spreadsheet tools and SIEM ingestion pipelines',
          'Because "new pairs" is unjudgeable without the baseline window and host count — retention-limited baselines make "never" a lie',
          'Because pandas DataFrame grouping functions raise missing-metadata warnings when baseline size columns are absent',
          'To comply with GDPR auditability obligations requiring full retention-period provenance on every security metric',
        ],
        answer: 1,
        explain: '"new parent-child pairs (90d baseline, 12 hosts)" can be judged; bare "new pairs" cannot — and 5 days of logs makes "never seen" a false claim.',
        hint: 'What makes a number interpretable by a reviewer?',
        optionNotes: [
          'Row size and CSV validation are not the point.',
          undefined,
          'pandas needs nothing of the sort — it is an honesty convention.',
          'GDPR governs personal data, not hunt statistics.',
        ],
      },
      {
        q: 'A hunt script column appears headed "verdict". What is wrong?',
        options: [
          'Nothing is wrong — automated statistical hunts should assign final closure verdicts at scale',
          'The column label is simply too terse and should be expanded to "final analyst verdict"',
          'Scripts should emit probabilistic labels headed "AI verdict" instead of deterministic conclusions',
          'Scripts surface candidates with evidence; conclusions are human — the column must be triage/status, never verdict',
        ],
        answer: 3,
        explain: 'The script cannot know the monitoring agent\'s heartbeat or the approved change — the hunter reads the evidence and concludes; verdict columns invite automation of judgment.',
        hint: 'What can a script never know about a hit?',
        optionNotes: [
          'Automation concluding is exactly the failure the boundary exists to prevent.',
          'Naming is trivia; the semantics are the problem.',
          'Same failure with a trendier name.',
          undefined,
        ],
      },
      {
        q: 'What signals it is time to hand a stabilised hunt shape to detection engineering?',
        options: [
          'The ad-hoc Python script has remained in an analyst\'s personal folder for three full calendar months without edits',
          'The same question keeps recurring and the method has stabilised — with tests and staging, as a rule proposal, not a cron entry',
          'The hunt codebase has crossed 200 lines of logic, making it too large for manual execution during weekly sprints',
          'A commercial threat-intelligence vendor published a loosely related signature covering the same high-level tactic',
        ],
        answer: 1,
        explain: 'Recurring question + stable method = production candidate — but the path is DET-401\'s lifecycle (tests, review, staging), never a quiet cron on the hunt box.',
        hint: 'Which combination of frequency and maturity is the trigger?',
        optionNotes: [
          'Age alone says nothing about recurrence or stability.',
          undefined,
          'Length is not maturity.',
          'Vendor coincidence is not a trigger for YOUR method\'s lifecycle.',
        ],
      },
    ],
  },
]

export const SCRIPTING_REWINDS: QuizBankEntry[] = [
  {
    id: 'soc101-m16',
    questions: [
      {
        q: 'Which command family is ALWAYS safe on a system under investigation?',
        options: [
          'Set-* / Remove-* piped to quiet mode',
          'Get-* (read) with output to files',
          'Format-* targeting unused partitions',
          'Invoke-Expression of verified scripts',
        ],
        answer: 1,
        explain: 'Read verbs with file outputs preserve evidence; the before/after hash must match — anything mutating the system needs IR sign-off.',
        hint: 'Read verbs first.',
        optionNotes: [
          'Those mutate state — never without sign-off.',
          undefined,
          'Formatting a disk under investigation destroys evidence outright.',
          'Invoke-Expression of remote code is executing attacker-controlled text.',
        ],
      },
      {
        q: 'What is the one subtle bug almost every first-time timestamp parser hits during log triage?',
        options: [
          'Timezone comparison before checking what timezone the data is in',
          'Truncating sub-second millisecond precision during CSV import steps',
          'Sorting ISO-8601 date strings lexicographically from oldest to newest',
          'Converting every incoming host event stream consistently into UTC',
        ],
        answer: 0,
        explain: 'The classic first bug: comparing timestamps without knowing their timezones — normalise to UTC at load, and state it.',
        hint: 'What two clocks are you comparing?',
        optionNotes: [
          undefined,
          'Precision is cosmetic.',
          'Alphabetical sorting of timestamps only fails for non-ISO formats — the timezone bug is the classic.',
          'UTC done consistently is the fix, not the bug.',
        ],
      },
      {
        q: 'What is the best L1 choice for parsing a JSON sign-in export cross-platform?',
        options: [
          'PowerShell Core cmdlets ported across Windows and Linux',
          'A desktop spreadsheet using nested manual filter formulas',
          'Ten lines of Python (json.loads, filter, CSV out)',
          'A plain text editor with case-insensitive regex search',
        ],
        answer: 2,
        explain: 'Python owns data-shaped, cross-platform work: JSON in, filter, dict-keyed joins, CSV out, counts printed — an hour of copy-paste replaced.',
        hint: 'Which tool is built for structured data?',
        optionNotes: [
          'Possible but awkward for JSON joins cross-platform.',
          'Spreadsheets cannot scale to recurring pivots and are not reproducible artifacts.',
          undefined,
          'A plain text editor reads; it does not parse or pivot.',
        ],
      },
      {
        q: 'What makes an analyst script\'s numbers reproducible for a peer?',
        options: [
          'A structured comment header listing the author and creation date',
          'It prints what it did: source file, row counts, filter applied',
          'Keeping the script body under twenty lines without helper modules',
          'Wrapping the command inside a point-and-click desktop interface',
        ],
        answer: 1,
        explain: 'The run record — source, counts, filter — lets a peer rerun and hit your numbers; that is the difference between a result and a claim.',
        hint: 'What does the peer need to rerun it identically?',
        optionNotes: [
          'A header helps but does not capture the run.',
          undefined,
          'Length is unrelated.',
          'A GUI is packaging.',
        ],
      },
      {
        q: 'In the four-rung analyst automation ladder, what does Level 2 specifically represent?',
        options: [
          'Typing the raw ad-hoc command manually for each new investigation',
          'Saving a working one-liner locally alongside a brief usage comment',
          'Parameterised script (param($HostName)/argv) so peers can run it',
          'A shared, code-reviewed team utility maintained in version control',
        ],
        answer: 2,
        explain: 'Rung 2 parameterises so others can run it against their host/user/case; rung 3 adds sharing and review.',
        hint: 'Count the rungs from 0.',
        optionNotes: [
          'That is rung 0.',
          'That is rung 1.',
          undefined,
          'That is rung 3 (ladder: 0 typing, 1 saved, 2 parameterised, 3 shared+reviewed).',
        ],
      },
    ],
  },
  {
    id: 'soc301-m16',
    questions: [
      {
        q: 'Which three core data operations form the hunting joins every hunt script relies on?',
        options: [
          'Union, minus, and intersect across static IOC watchlists',
          'Filter, entity-keyed join, group-and-count with time window',
          'Inner join, left outer join, and cross-product table scans',
          'Map, reduce, and shuffle stages across distributed clusters',
        ],
        answer: 1,
        explain: 'Behavior terms as filters; entity+time-window joins across sources; aggregation with interval windows for beacon shapes — plus set operations for scoping statements.',
        hint: 'Think in terms of what the hypothesis needs from rows.',
        optionNotes: [
          'Set operations are the scoping add-on, not the core trio.',
          undefined,
          'SQL join types are not the analyst\'s hunting joins.',
          'Big-data terms, not the analyst\'s loop.',
        ],
      },
      {
        q: 'Why are read-only API scopes non-negotiable for hunt scripts?',
        options: [
          'Read-only tokens bypass server-side authorization checks, making large time-range pulls execute noticeably faster in production',
          'A script with write scope taking automated action is exactly the unauthorised-destructive-action critical failure the capstone caps at FAIL',
          'Read-only scopes automatically double the vendor\'s hourly API rate-limit budget and remove pagination caps on SIEM event queries',
          'Commercial EDR vendors require read-only OAuth scopes strictly to preserve compatibility with Python pandas DataFrame serialization',
        ],
        answer: 1,
        explain: 'The authority/safety boundary applies to code as much as to analysts: scripts surface candidates; any write action goes through the same human review as any other detection candidate.',
        hint: 'What could a script DO with write scope?',
        optionNotes: [
          'Speed is not the safety reason.',
          undefined,
          'Quota differences are incidental.',
          'Vendors have no such requirement.',
        ],
      },
      {
        q: 'During baseline hunting, when is a mean + 4σ threshold statistically dishonest?',
        options: [
          'On symmetric Gaussian distributions where outliers sit reliably above four standard deviations from the mean',
          'On heavy-tailed (log-shaped) metrics like process counts per host — rank or median comparisons are honest there',
          'Whenever telemetry timestamps arrive normalized in UTC rather than the endpoint\'s local operating-system zone',
          'Only during weekend maintenance windows when automated patch jobs skew average workstation login frequencies',
        ],
        answer: 1,
        explain: 'Eyeball the distribution first: bell-shaped tolerates σ; heavy-tailed metrics need rank/median comparisons or the "outliers" are just the tail of normal.',
        hint: 'What does the distribution look like before you threshold it?',
        optionNotes: [
          'On roughly Gaussian distributions, σ thresholds behave predictably; heavy tails are where they break.',
          undefined,
          'Timezone hygiene is separate.',
          'Day of week is irrelevant to distribution shape.',
        ],
      },
      {
        q: 'How should a team\'s reusable threat-hunting script library grow over time?',
        options: [
          'Architected completely up front with generic abstractions before running the first hunt',
          'From real hunts, one refactor at a time — premature abstraction kills hunt tooling',
          'Copied directly from generic vendor documentation snippets before testing local schemas',
          'Cloned wholesale from DET-401\'s production rule-linting and CI deployment pipeline',
        ],
        answer: 1,
        explain: 'pull/joins/shapes modules emerge from the third real hunt onwards; building them up front produces unused abstractions that rot before use.',
        hint: 'When do you actually know what the join needs?',
        optionNotes: [
          'Advance building is precisely the anti-pattern.',
          undefined,
          'Docs inform but do not replace real usage.',
          'DET-401\'s pipeline is for production rules, not exploratory hunts.',
        ],
      },
      {
        q: 'What does the hunt report\'s "Queries and method" section become when the hunt is scripted?',
        options: [
          'A cropped screenshot of the terminal window showing the final output summary row',
          'A script path with arguments — rerunnable, reviewable, extendable by the next hunter',
          'A high-level prose narrative describing the hypothesis without sharing exact parameters',
          'An optional appendix, because executing a script replaces written hunt documentation',
        ],
        answer: 1,
        explain: 'The script IS the method artifact: hypothesis + parameters in code, which is what a detection engineer needs to turn the hunt into a production rule.',
        hint: 'What can another analyst execute?',
        optionNotes: [
          'Screenshots are not reproducible.',
          undefined,
          'Prose describes; code reproduces.',
          'The script supplements documentation — the ten sections still ship.',
        ],
      },
    ],
  },
]
