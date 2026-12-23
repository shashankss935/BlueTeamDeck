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
          'Write scripts only when a senior asks for them',
          'Read-only by default, output to files, never mutate the evidence under investigation',
          'Always run from the SIEM so everything is logged',
          'Prefer complex one-liners to show fluency',
        ],
        answer: 1,
        explain: 'Get-*/grep before any Set-/Remove-; results go to files; parse from copies so the original evidence hash never changes.',
        hint: 'What do the output rules and evidence rules have in common?',
        optionNotes: ['Senior sign-off is an escalation habit, not the scripting discipline itself.', undefined, 'The SIEM logs its own queries but says nothing about endpoint commands you run locally.', 'Complexity is the opposite of the maintainable analyst tool.'],
      },
      {
        q: 'The Bash pipeline `grep ... | awk ... | sort | uniq -c | sort -rn` is the shell form of which SIEM concept?',
        options: ['Data enrichment', 'Filter → extract → count → rank (the aggregation pattern)', 'Correlation search', 'Dashboards'],
        answer: 1,
        explain: 'The classic top-talker shape is the filter/aggregate/threshold model — learn it in Bash and every stats count by makes sense.',
        hint: 'Think about what the pipeline does to rows, not the tools.',
        optionNotes: ['Enrichment joins external data — nothing is being joined here.', undefined, 'Correlation joins two event streams; this is one stream, aggregated.', 'Dashboards schedule known questions; this is an ad-hoc shape.'],
      },
      {
        q: 'You are handed a 30-line PowerShell script to run against a suspect host. You cannot explain three of the lines. What do you do?',
        options: [
          'Run it — the author is senior',
          'Run it in a VM to be safe',
          'Do not run it: ask the author or an L2 to explain those lines first',
          'Delete the three lines and run the rest',
        ],
        answer: 2,
        explain: 'The read-every-line rule: if you cannot say what a line does, it does not run — removing unknown lines is worse (you run a script that is now also incorrect).',
        hint: 'The rule is about the operator understanding, not the author\'s rank.',
        optionNotes: ['Senior authorship does not transfer understanding — and mis-typed senior scripts are real.', 'A VM protects the VM; your evidence and credentials are what matter here.', undefined, 'Deleting unknown lines makes the script different AND still un-understood.'],
      },
      {
        q: 'Why parse logs from a copy rather than the live file?',
        options: [
          'Copies are faster to read',
          'Log rotation under your reader can truncate/corrupt the evidence you are parsing',
          'The live file is encrypted',
          'grep refuses to read live files',
        ],
        answer: 1,
        explain: 'The rotation race is the real hazard: a half-read rotated file loses lines silently; the copy freezes a point-in-time view and the original stays untouched.',
        hint: 'What is happening to that file while you read it?',
        optionNotes: ['Copy speed is irrelevant.', undefined, 'Live logs are plaintext by default.', 'grep reads live files fine — that is exactly the risk.'],
      },
      {
        q: 'What does the automation ladder\'s rung growth protect against?',
        options: [
          'Analysts learning to code too fast',
          'Premature tool-building: shared, reviewed tools growing from real repeated needs instead of speculative libraries',
          'The SIEM vendor\'s licensing',
          'Ticket backlog',
        ],
        answer: 1,
        explain: 'Manual repetition → saved command → parameterised script → reviewed shared tool: each rung is earned by real reuse, and review arrives before sharing.',
        hint: 'When is a tool ready to be shared?',
        optionNotes: ['Learning pace is not what the ladder governs.', undefined, 'Licensing is unrelated to the ladder\'s structure.', 'The backlog neither drives nor blocks the ladder.'],
      },
    ],
  },
  {
    id: 'l3x-script',
    questions: [
      {
        q: 'Why does the hunt script cache its API pulls locally before exploring?',
        options: [
          'To hide the queries from the platform team',
          'So exploratory re-analysis does not re-query production — quota and rate limits stay intact',
          'Because APIs cannot be queried twice',
          'To bypass read-only scopes',
        ],
        answer: 1,
        explain: 'Cache-first: pull once to dated files, then iterate freely — re-querying production for every analysis tweak burns quota and patience.',
        hint: 'What resource does exploratory analysis consume?',
        optionNotes: ['Nothing is hidden — the platform team sees the pull regardless.', undefined, 'APIs can be re-queried; the question is cost.', 'Caching does not change scopes; read-only stays read-only.'],
      },
      {
        q: 'Which beacon pattern survives a count-of-events threshold but not an interval-regularity check?',
        options: [
          'A single huge burst',
          'Jittered-but-regular spacing across long windows (e.g. 60±3s for 40+ hours)',
          'One connection at 02:00',
          'Business-hours-only browsing',
        ],
        answer: 1,
        explain: 'Low-and-regular evades volume thresholds; the interval distribution (first-to-last spacing, stddev of gaps) exposes the machine-timed pattern.',
        hint: 'What distinguishes a machine\'s schedule from a human\'s?',
        optionNotes: ['A single burst is exactly what count thresholds catch.', undefined, 'A single connection is triaged on content, not cadence.', 'Business-hours irregularity is the benign shape the check filters out.'],
      },
      {
        q: 'Why must a statistical hunt output row carry its own denominator and window?',
        options: [
          'To make the CSV bigger',
          'Because "new pairs" is unjudgeable without the baseline window and host count — retention-limited baselines make "never" a lie',
          'Because pandas requires it',
          'To comply with GDPR',
        ],
        answer: 1,
        explain: '"new parent-child pairs (90d baseline, 12 hosts)" can be judged; bare "new pairs" cannot — and 5 days of logs makes "never seen" a false claim.',
        hint: 'What makes a number interpretable by a reviewer?',
        optionNotes: ['Row size is not the point.', undefined, 'pandas needs nothing of the sort — it is an honesty convention.', 'GDPR governs personal data, not hunt statistics.'],
      },
      {
        q: 'A hunt script column appears headed "verdict". What is wrong?',
        options: [
          'Nothing — automation should conclude',
          'Scripts surface candidates with evidence; conclusions are human — the column must be triage/status, never verdict',
          'The column name is too short',
          'It should be named "AI verdict"',
        ],
        answer: 1,
        explain: 'The script cannot know the monitoring agent\'s heartbeat or the approved change — the hunter reads the evidence and concludes; verdict columns invite automation of judgment.',
        hint: 'What can a script never know about a hit?',
        optionNotes: ['Automation concluding is exactly the failure the boundary exists to prevent.', undefined, 'Naming is trivia; the semantics are the problem.', 'Same failure with a trendier name.'],
      },
      {
        q: 'What signals it is time to hand a stabilised hunt shape to detection engineering?',
        options: [
          'The script is three months old',
          'The same question keeps recurring and the method has stabilised — with tests and staging, as a rule proposal, not a cron entry',
          'The script reached 200 lines',
          'A vendor published a similar rule',
        ],
        answer: 1,
        explain: 'Recurring question + stable method = production candidate — but the path is DET-401\'s lifecycle (tests, review, staging), never a quiet cron on the hunt box.',
        hint: 'Which combination of frequency and maturity is the trigger?',
        optionNotes: ['Age alone says nothing about recurrence or stability.', undefined, 'Length is not maturity.', 'Vendor coincidence is not a trigger for YOUR method\'s lifecycle.'],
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
        options: ['Set-* / Remove-*', 'Get-* (read) with output to files', 'Format-* on live disks', 'Invoke-Expression of downloaded code'],
        answer: 1,
        explain: 'Read verbs with file outputs preserve evidence; the before/after hash must match — anything mutating the system needs IR sign-off.',
        hint: 'Read verbs first.',
        optionNotes: ['Those mutate state — never without sign-off.', undefined, 'Formatting a disk under investigation destroys evidence outright.', 'Invoke-Expression of remote code is executing attacker-controlled text.'],
      },
      {
        q: 'The one bug every first-time timestamp parser hits:',
        options: ['Timezone comparison before checking what timezone the data is in', 'Using too many decimal places', 'Sorting alphabetically', 'Using UTC at all'],
        answer: 0,
        explain: 'The classic first bug: comparing timestamps without knowing their timezones — normalise to UTC at load, and state it.',
        hint: 'What two clocks are you comparing?',
        optionNotes: [undefined, 'Precision is cosmetic.', 'Alphabetical sorting of timestamps only fails for non-ISO formats — the timezone bug is the classic.', 'UTC done consistently is the fix, not the bug.'],
      },
      {
        q: 'Best L1 choice for parsing a JSON sign-in export cross-platform?',
        options: ['PowerShell on Linux', 'A spreadsheet', 'Ten lines of Python (json.loads, filter, CSV out)', 'Notepad'],
        answer: 2,
        explain: 'Python owns data-shaped, cross-platform work: JSON in, filter, dict-keyed joins, CSV out, counts printed — an hour of copy-paste replaced.',
        hint: 'Which tool is built for structured data?',
        optionNotes: ['Possible but awkward for JSON joins cross-platform.', 'Spreadsheets cannot scale to recurring pivots and are not reproducible artifacts.', undefined, 'Notepad reads; it does not parse or pivot.'],
      },
      {
        q: 'What makes an analyst script\'s numbers reproducible for a peer?',
        options: ['A comment header only', 'It prints what it did: source file, row counts, filter applied', 'Being short', 'A GUI'],
        answer: 1,
        explain: 'The run record — source, counts, filter — lets a peer rerun and hit your numbers; that is the difference between a result and a claim.',
        hint: 'What does the peer need to rerun it identically?',
        optionNotes: ['A header helps but does not capture the run.', undefined, 'Length is unrelated.', 'A GUI is packaging.'],
      },
      {
        q: 'Level 2 of the automation ladder means:',
        options: ['Typing the command each time', 'A saved command with a comment', 'Parameterised script (param($HostName)/argv) so peers can run it', 'A shared reviewed tool in the team repo'],
        answer: 2,
        explain: 'Rung 2 parameterises so others can run it against their host/user/case; rung 3 adds sharing and review.',
        hint: 'Count the rungs from 0.',
        optionNotes: ['That is rung 0.', 'That is rung 1.', 'That is rung 3 (ladder: 0 typing, 1 saved, 2 parameterised, 3 shared+reviewed).'],
      },
    ],
  },
  {
    id: 'soc301-m16',
    questions: [
      {
        q: 'The three hunting joins every hunt script needs are:',
        options: ['Union, minus, intersect', 'Filter, entity-keyed join, group-and-count with time window', 'Inner, outer, cross', 'Map, reduce, filter'],
        answer: 1,
        explain: 'Behavior terms as filters; entity+time-window joins across sources; aggregation with interval windows for beacon shapes — plus set operations for scoping statements.',
        hint: 'Think in terms of what the hypothesis needs from rows.',
        optionNotes: ['Set operations are the scoping add-on, not the core trio.', undefined, 'SQL join types are not the analyst\'s hunting joins.', 'Big-data terms, not the analyst\'s loop.'],
      },
      {
        q: 'Why are read-only API scopes non-negotiable for hunt scripts?',
        options: ['They are faster', 'A script with write scope taking automated action is exactly the unauthorised-destructive-action critical failure the capstone caps at FAIL', 'They use less quota', 'Vendors require them for pandas'],
        answer: 1,
        explain: 'The authority/safety boundary applies to code as much as to analysts: scripts surface candidates; any write action goes through the same human review as any other detection candidate.',
        hint: 'What could a script DO with write scope?',
        optionNotes: ['Speed is not the safety reason.', undefined, 'Quota differences are incidental.', 'Vendors have no such requirement.'],
      },
      {
        q: 'When is mean + 4σ a dishonest hunting threshold?',
        options: ['Never', 'On heavy-tailed (log-shaped) metrics like process counts per host — rank or median comparisons are honest there', 'When the data is UTC', 'Only on weekends'],
        answer: 1,
        explain: 'Eyeball the distribution first: bell-shaped tolerates σ; heavy-tailed metrics need rank/median comparisons or the "outliers" are just the tail of normal.',
        hint: 'What does the distribution look like before you threshold it?',
        optionNotes: ['It is dishonest on any heavy-tailed metric — which is most SOC count metrics.', undefined, 'Timezone hygiene is separate.', 'Day of week is irrelevant to distribution shape.'],
      },
      {
        q: 'The reusable hunt library should grow:',
        options: ['In advance, before the first hunt', 'From real hunts, one refactor at a time — premature abstraction kills hunt tooling', 'From vendor documentation only', 'By copying DET-401\'s CI pipeline'],
        answer: 1,
        explain: 'pull/joins/shapes modules emerge from the third real hunt onwards; building them up front produces unused abstractions that rot before use.',
        hint: 'When do you actually know what the join needs?',
        optionNotes: ['Advance building is precisely the anti-pattern.', undefined, 'Docs inform but do not replace real usage.', 'DET-401\'s pipeline is for production rules, not exploratory hunts.'],
      },
      {
        q: 'What does the hunt report\'s "Queries and method" section become when the hunt is scripted?',
        options: ['A screenshot', 'A script path with arguments — rerunnable, reviewable, extendable by the next hunter', 'A prose description', 'Nothing — scripts replace documentation'],
        answer: 1,
        explain: 'The script IS the method artifact: hypothesis + parameters in code, which is what a detection engineer needs to turn the hunt into a production rule.',
        hint: 'What can another analyst execute?',
        optionNotes: ['Screenshots are not reproducible.', undefined, 'Prose describes; code reproduces.', 'The script supplements documentation — the ten sections still ship.'],
      },
    ],
  },
]
