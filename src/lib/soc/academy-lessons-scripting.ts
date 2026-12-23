// ============================================================
// BlueTeamDeck SOC Simulator — Academy v135 scripting lessons
//
// The alignment audit's biggest single skills hole: the profiles
// assume scripting (SOC-301 entry: "Basic scripting"; DET/CTI
// assume Python) that no lesson teaches. Two new lessons:
//   • l1x-script — SOC-101: PowerShell/Bash/Python basics for
//     analysts (read-only triage, parsing, output discipline)
//   • l3x-script — SOC-301: Python-based threat hunting (API
//     pulls, DataFrame pivots, automation etiquette)
// Inserted via the SCRIPTING_EXPANSION blocks in each track.
// ============================================================
import type { TrackLesson } from './academy-types'
import type { LessonInsertion } from './academy-lesson-insert'

// ----------------------------------------------------------
export const L1_SCRIPTING: TrackLesson = {
  id: 'l1x-script', title: 'Scripting basics for analysts: PowerShell, Bash and Python', mins: 12,
  objectives: [
    'Read a one-line PowerShell, Bash or Python command well enough to know what it will do to evidence before running it.',
    'Apply the analyst scripting discipline: read-only first, output to files never to live systems, and no mutation of the data you are investigating.',
    'Write a small parser that turns a raw log into structured rows (CSV/JSON) you can pivot in the SIEM or a spreadsheet.',
    'Choose the right tool per task: PowerShell for Windows endpoints, Bash for Linux, Python for anything cross-platform or data-shaped.',
    'Keep an automation ladder: manual repetition → saved command → parameterised script → shared tool with a review.',
  ],
  sections: [
    { h: 'Why scripting is an L1 skill', md: `You will type the same five commands hundreds of times this year: pull a host\'s recent processes, extract failed logons for a user, count events by source IP, hash a file, grab a task list. The analyst who can save that as one command with a host parameter spends the saved minutes on thinking — and the L1 who can read a senior\'s script learns from it directly. Scripting at L1 is not development: it is **command fluency plus small tools**, and the boundary is sharp — automate the boring, keep the judgment manual.` },
    { h: 'PowerShell: the Windows analyst\'s hands', md: `Three families cover most L1 work. **Reading state**: \`Get-CimInstance Win32_Process | Select Name,ProcessId,CommandLine\` (live processes), \`Get-WinEvent -FilterHashtable @{LogName='Security';Id=4720} -MaxEvents 50\` (targeted event reads — faster than \`-FilterScript\`). **Files and hashes**: \`Get-FileHash\` (evidence integrity), \`Get-ChildItem -Recurse\` with \`Where-Object\` filters. **Remote, when authorised**: \`Invoke-Command\` on a machine you have rights to — the same commands, one host or fifty, and the transcript proves what ran. The discipline: prefer \`Get-*\` verbs, pipe to \`Select\` and \`Where\`, and NEVER run a \`Set-\`/\`Remove-\` command on a system under investigation without IR sign-off.` },
    { h: 'Bash: the Linux triage line', md: `\`grep 'Failed password' /var/log/auth.log\` with \`-c\` for counts, \`awk '{print $4}'\` to pull the account field, \`sort | uniq -c | sort -rn\` for the top-talker shape every analyst should be able to type half-asleep. \`journalctl -u ssh --since "2 hours ago"\`, \`ps aux --sort=-%cpu | head\`, \`ss -tunap\` for connections, \`stat\` and \`md5sum\` on suspicious files. The classic one-liner pattern: filter → extract field → count → rank, and it IS the SIEM search model (filter/aggregate/threshold) in shell form — learn it here and you already understand what \`stats count by\` does.` },
    { h: 'Python: the join-everything language', md: `Python earns its place the moment evidence is cross-platform or data-shaped: parse JSON from an API, read a CSV export, normalise timestamps, dedupe IOCs, or fetch a URL\'s response headers. The minimal analyst kit: \`json.loads\`/\`csv.DictReader\` for input, a \`dict\` keyed by entity for joining, \`datetime\` for timestamps (ALWAYS know your timezone before comparing — the classic first bug), \`requests\` for API pulls, and file output instead of printing floods. Ten lines of Python replacing an hour of copy-paste between tools is the whole skill at this level.` },
    { h: 'The output and evidence rules', md: `Non-negotiables when scripting touches an investigation: **output goes to files** (a results directory with the case number), **inputs are read as copies** — parse from a copy of the log, not a live file another process is rotating; **every script prints what it did** (source file, row counts, filter applied) so a peer can reproduce your numbers; and **nothing you run alters the original evidence** — the hash before and after must match. The test before you run anything you did not write: read it line by line, and if you cannot say what one line does, do not run it — ask the author or an L2, which is itself an escalation skill.` },
    { h: 'The automation ladder', md: `Level 0: you type the command each time (fine while learning it). Level 1: save it in your snippet file with a comment on what it is for. Level 2: parameterise — \`param($HostName)\` in PowerShell, \`sys.argv\` in Python — so peers can run it. Level 3: share it through the team tool repo where someone else reviews it. Every rung needs the same base: comments stating purpose and safety, and a read-only default. This ladder is also your growth path — SOC-301 will build full hunting scripts on exactly this foundation, and DET-401 assumes it.` },
  ],
  tips: [
    'Type the filter → extract → count → rank pipeline in Bash once and you understand every SIEM aggregation you will ever see.',
    'Read-only by default: Get-*/grep/Select before any Set-/Remove- — and never mutate the evidence you are investigating.',
    'Every analyst script prints what it did: source, row counts, filter — so your numbers are reproducible by a peer.',
  ],
  worked: {
    scenario: 'A user reports their laptop "acting slow". Before anything else you want the process and network picture from the endpoint — read-only — and then the same picture for failed logons from the Linux jump host they use. You have PowerShell on the laptop, Bash on the jump host, and one hour.',
    steps: [
      { action: 'Windows state pull, as a saved line', detail: 'Get-CimInstance Win32_Process | Select-Object Name,ProcessId,CommandLine | Export-Csv -NoTypeInformation case-2214-processes.csv — plus Get-NetTCPConnection | Select State,RemoteAddress,RemotePort for the network shape. Output files, no console flood, machine readable for later pivoting.' },
      { action: 'Linux logon counts', detail: "grep 'Failed password' /var/log/auth.log | awk '{print $4}' | sort | uniq -c | sort -rn | head -20 > case-2214-failed.txt — the classic pipeline; the field position is checked against one raw line BEFORE trusting the column." },
      { action: 'Compare against the user\'s normal', detail: 'The process CSV is diffed against the golden-image baseline the SOC keeps; the failed-logon file shows the user\'s own account with two failures at 08:02 — typo pattern, not spray (sprays hit many accounts: this file ranks accounts, which is exactly how you tell).' },
      { action: 'Document and stop', detail: 'Both output files are attached to the ticket with one paragraph of interpretation; nothing was modified on either host, and the next analyst can rerun both commands from the ticket text.' },
    ],
    verdict: 'No malware found in this pass — a slow laptop with a baseline-diff process list and a two-failure typo pattern on the jump host. The value delivered was speed WITH discipline: read-only commands, file outputs, documented interpretation — and the commands themselves are now reusable case tools.',
  },
  mistakes: [
    'Running a script you cannot read line by line — if you cannot say what one line does, it does not run (ask instead).',
    'Parsing the live log file in place: work from a copy so log rotation under your reader cannot corrupt the evidence.',
    'Comparing timestamps without checking timezones first — the classic first bug of every analyst\'s first parser.',
    'Writing a 200-line tool on day one: the ladder starts at one saved command with a comment.',
  ],
  practice: {
    guided: 'Take the worked commands and extend the Bash line to also show the hour of each failed logon (date field), so a burst pattern would be visible in the same output file.',
    challenge: 'Write the 15-line Python parser for a JSON sign-in export: read, filter to failures, output account + IP + timestamp rows to CSV, and print the counts — then document in the ticket how a peer reproduces your numbers.',
  },
  takeaway: 'Scripting at L1 is command fluency with discipline: read-only by default, file outputs, documented runs, and a small tool growing rung by rung. The filter → extract → count → rank pattern you can type in Bash is the same mental model as every SIEM search — learn it once, use it everywhere.',
      killChain: ['Command and Control', 'Actions on Objectives'],
}

// ----------------------------------------------------------
export const L3_SCRIPTING: TrackLesson = {
  id: 'l3x-script', title: 'Python for threat hunting: automation, APIs and the analyst-built query', mins: 14,
  objectives: [
    'Pull investigation telemetry from APIs (SIEM, EDR, TI platform) into Python and cache it so hunts are repeatable without hammering production.',
    'Do the pivot operations hunting actually needs in pandas-style DataFrames: filter, join across sources, group and count, time-window sequence checks.',
    'Turn a hunt hypothesis into a parameterised script with documented assumptions, so another hunter can rerun and extend it.',
    'Apply the hunting automation etiquette: rate limits, read-only API scopes, caching, and results written to versioned artifacts.',
    'Know the boundary: scripts surface and correlate candidates — the hypothesis judgment and the verdict stay human.',
  ],
  sections: [
    { h: 'From saved queries to hunt scripts', md: `The L1 ladder ended at parameterised tools; hunting starts one rung up: a hunt script wraps an ENTIRE loop — fetch the data, apply the hypothesis as filters and joins, rank the survivors, emit the triage queue. The payoff is not fewer keystrokes: it is that the hunt becomes a rerunnable artifact (the same question next month, next quarter, after the telemetry changes) and the method becomes reviewable code instead of console archaeology. The hunt report\'s "Queries and method" section (lesson l3-01) becomes a script path with arguments — which is exactly what a detection engineer needs to turn your hunt into a production rule.` },
    { h: 'The API pull pattern', md: `Every SIEM/EDR/TI platform exposes one; the shape is always the same: **auth once** (token/credential from your secrets store, never hardcoded — hunt scripts get read with the code), **paginate** (pull by time window, respect \`rate-limit\` headers, back off on 429), **cache locally** (parquet/CSV in a dated hunt directory — rerun analysis without re-pulling), and **normalise immediately** (UTC timestamps, canonical field names) so every later step compares apples to apples. A hunt that re-queries production for every tweak burns quota and patience; the cache-first pattern is what makes exploratory hunting cheap.` },
    { h: 'The three hunting joins', md: `Ninety percent of hunt scripting is three operations on DataFrames. **Filter**: the hypothesis\'s behavior terms — \`df[(df.parent.isin(office)) & (df.integrity == 'unsigned')]\`. **Join**: entity-keyed — process frame joined to network frame on host+time-window (the "did the suspicious process talk?" question), or identity frame joined to endpoint on user. **Group-and-count with a time window**: the beacon shape — \`groupby(['host','remote']).agg(intervals)\` then compare first-to-last spacing; jittered C2 survives a count-of-events threshold but not an interval-regularity check. Add a fourth when scoping: **set operations** — your finding\'s hosts against the fleet list, so "6 of 400" reads as a scope statement, not a vibe.` },
    { h: 'Statistics without the ceremony', md: `Two honest tools carry most statistical hunts. **Baseline windows**: compute the same metric over N comparable past windows (per host, per user), and flag today\'s value against that distribution — \`value > mean + 4σ\` is fine IF you eyeballed the distribution first (heavy-tailed metrics need rank or median-comparison instead — process counts per host are log-shaped, not bell-shaped). **Rare-vs-never**: for first-seen logic, "never in 90 days" needs a retention-honest denominator — 5 days of logs makes "never" a lie. State the window in the output: \`new parent-child pairs (90d baseline, 12 hosts)\`. The statistical hunt fails honestly when the output row carries its own denominator and window.` },
    { h: 'The boundary: scripts surface, humans conclude', md: `A hunt script lists candidates; it does not conclude. The script cannot know that the "impossible" beacon interval is a monitoring agent\'s heartbeat, or that the user\'s OAuth grant was approved change — the hunter reads the evidence and decides. Guardrails that keep it that way: every script output is a TRIAGE queue with evidence columns, never a verdict column; scripts use read-only API scopes; and any output destined for an automated action (block, isolate) goes through the same human review as any other detection candidate — the SOC-301 authority rules apply to scripts too. When the script\'s method is validated enough to become a rule, that is detection engineering\'s job (DET-401), with tests and staging — not a cron entry on the hunt box.` },
    { h: 'The reusable hunt library', md: `Mature hunters converge on a small shared library: \`pull.py\` (the API/cache layer per platform), \`joins.py\` (entity/time-window joins), \`shapes.py\` (beacon intervals, burst windows, rarity baselines), and per-hunt scripts that import them — each hunt script then reads as hypothesis + parameters, which is precisely the documentation the ten-section hunt report requires. The library grows from real hunts, one refactor at a time; do not build it in advance. And when a library shape stabilises and the same question keeps recurring — that is the signal to hand it to detection engineering as a rule proposal, closing the hunt→detection loop the L3 role exists to run.` },
  ],
  tips: [
    'Cache-first: pull once to dated local files, explore freely — re-querying production for every analysis tweak burns quota and good will.',
    'Every statistical output row carries its own denominator and window — "new pairs (90d, 12 hosts)" can be judged; bare "new pairs" cannot.',
    'Read-only API scopes for hunt scripts, always; and a script output is a triage queue with evidence columns, never a verdict column.',
  ],
  worked: {
    scenario: 'Your hunt question: across the fleet, which hosts show unsigned binaries executed from user-writable paths that then made external connections on regular intervals? The pieces live in three exports — EDR process telemetry, proxy flow records, and the asset inventory — and manual spreadsheet work died at 4,000 rows on the last attempt.',
    steps: [
      { action: 'Pull and cache the three sources', detail: 'pull.py fetches 7 days of process events and flow records through the EDR/proxy APIs (paginated, rate-limit-aware, read-only scopes) into dated parquet files; the asset inventory CSV is copied in. All timestamps normalised to UTC at load.' },
      { action: 'The hypothesis as filters and one join', detail: 'Processes: integrity == unsigned AND path startswith a user-writable root; the survivors joined to flows on host + 5-minute window after each execution. 4,000 rows collapse to 41 surviving binaries on 17 hosts.' },
      { action: 'The beacon-shape check', detail: 'shapes.py computes per (host, remote) the interval regularity of follow-on connections: 15 hosts show business-hours irregularity (noise), 2 show 60±3s spacing across 40+ hours — the regularity flag a count threshold would never see.' },
      { action: 'Denominator-honest output and handoff', detail: 'The output CSV carries host, binary path, remote, interval stats, and the window fields; the hunt report\'s findings section names the 2 hosts with their evidence, section 4 records the 7-day/17-host scope and the 90-day retention limit on the process source, and the follow-on hypothesis goes to next steps.' },
    ],
    verdict: 'Two hosts carry the full behavior chain the hypothesis named; the other 39 survivors are explainable benign twins — and the method (the script, with its filters, join window and interval logic) is now a rerunnable artifact any hunter or detection engineer can execute, review, or extend next month.',
  },
  mistakes: [
    'Re-querying the production API for every exploratory tweak — cache once, then explore; your quota and the platform team will notice either way.',
    'Trusting a σ threshold on a heavy-tailed metric without eyeballing the distribution first — rank or median comparisons, not mean+4σ on log-shaped counts.',
    'Letting a script column named "verdict" leak into the output — scripts surface candidates with evidence; humans conclude.',
    'Building the shared library before the third real hunt: premature abstraction is how hunt tooling dies.',
  ],
  practice: {
    guided: 'Take the worked hunt and add the benign-twin annotation: pull change tickets for the 15 irregular hosts and mark each survivor row explainable/unexplained, so the triage queue arrives pre-annotated.',
    challenge: 'Write the parameterised version of the worked hunt script: host scope, time window, and interval tolerance as arguments, with the assumptions block at the top — then rerun it on last month\'s window to prove the artifact is time-portable.',
  },
  takeaway: 'Python-based hunting is the hunt loop with engineering hygiene: pull and cache, join on entities, check shapes statistically, and emit a denominator-honest triage queue. The script makes the method rerunnable and reviewable — which is exactly what turns a good hunt into a production detection, and a hunter into the L3 who feeds the whole programme.',
      killChain: ['Reconnaissance', 'Command and Control'],
}

/** Insertion blocks for both tracks (v135). */
export const SCRIPTING_EXPANSIONS: Record<'l1' | 'l3', LessonInsertion[]> = {
  l1: [{ after: 'l1-08', lessons: [L1_SCRIPTING] }],
  // v152 F2 fix (platform review): the Python lesson was spliced after l3-02
  // (position 7) while its module soc301-m16 sits between m9 (ends at l3-10)
  // and m14 — the page header read "Lesson 7 of 27" at contents-position 25.
  // Anchor it where its module lives.
  l3: [{ after: 'l3-10', lessons: [L3_SCRIPTING] }],
}
