# Academy Labs & Capstones

Visible in Academy as the **Labs & Capstones** tab. Everything is a
simulated lab VM — no real host, network, Splunk, Sentinel or
Wireshark instance is touched, and all datasets are synthetic.

## What shipped

- 13 executable, server-graded labs: terminal log triage, Splunk
  SPL (password spray, proxy exfiltration), KQL (impossible travel,
  Office-spawns-shell), tshark display filters (DNS tunnelling,
  cleartext POST), Sigma (encoded PowerShell, certutil LOLBin),
  YARA (PHP webshell, loader strings), DFIR (persistence artifacts,
  intrusion timeline with sha256sum).
- 7 practical capstones, one per course, graded against a published
  weighted rubric (pass mark 70/100, minimum 150-word report).
- Syllabus table per course: lesson/lab/capstone/exam weights,
  lab + capstone hours, and certification mapping labelled
  "aligned practice" (not vendor certification).
- Guide ON (learn/guided): server hints + AI feedback via the
  existing NVIDIA → GLM → Kimi → MiniMax ladder, deterministic
  fallback, shared AI budget. Guide OFF / Solo / live certification:
  zero hints and zero AI coaching, enforced server-side by
  `serverGuideGate`; score + check debrief after submit only.
- Hints, grading checks and rubric evidence live server-only
  (`src/lib/soc/academy-labs/server.ts`); the browser runs the same
  pure engines for instant feedback and the server re-runs them
  for grading. Best scores are device-local (localStorage).

## Engine subsets (honest scope)

SPL: field terms, wildcards, `stats count by`, `where`, `sort`,
`head`, `dedup`, `table`. KQL: `where` (==/!=/contains/startswith/
endswith, and/or), `summarize count() by`, `sort by`, `take`,
`project`, `distinct`, `count`. tshark: display-filter comparisons
with `&&`/`||`/`!`/parentheses. Sigma: selection/filter maps,
`|contains`/`|endswith`/`|startswith`, list values,
`condition: selection [and not filter]`. YARA: text/`nocase`/hex
strings, `any|all|N of them`, `$a and/or/not $b`. Shell: `ls cd pwd
cat grep head tail wc find sha256sum whoami hostname history echo
clear help` over a virtual filesystem.
