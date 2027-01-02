# Academy Labs, Artifact Packs & Capstones

Visible in Academy as the **Labs & Capstones** tab. Everything is a
simulated lab VM — no real host, network, Splunk, Sentinel or
Wireshark instance is touched, and all datasets are synthetic.

## What shipped

- 43 executable, server-graded labs across all 7 courses:
  terminal (log triage, email headers, IOC pack, cloud audit, CTI
  feed), Splunk SPL (password spray, proxy exfiltration/top
  talkers, email campaign, success-after-spray, KEV vulnerability
  queue, flow beacon/exfiltration, CTI confidence/expiry,
  detection threshold tuning), KQL (impossible travel, process
  tree, sign-in failures, mailbox forwarding, certutil hunt,
  cloud role assignment/NSG, identity risk, process baseline),
  tshark display filters (DNS tunnelling, cleartext POST, TLS
  SNI, rogue resolver, oversized frames), Sigma (encoded
  PowerShell, certutil, rundll32-Temp, Office-spawns-shell,
  selection-with-benign-filter), YARA (webshell, loader,
  PowerShell downloader, MZ+behaviour) and DFIR (persistence,
  timeline, browser provenance, USB/LNK). Datasets: auth, proxy,
  sign-in, process, packets, files, artifacts, email, vuln,
  cloud audit, mailbox, identity risk, flow and CTI feed.
- 7 graded artifact packs (DFIR host, malware sample, phishing,
  AD attacks, SC-200, CTI products, PCAP) wired into the Labs UI
  and API (`grade-artifact-pack`). Packs are Guide OFF by design:
  examine the simulated VM files, answer graded tasks, no hints
  and no AI coaching; score + per-task debrief after submission.
  Accepted answers live server-only.
- 7 practical capstones, one per course, each a **timed
  certification gate**: start a server-issued, HMAC-signed timed
  attempt (90–150 minutes, Guide OFF, minimum 300 words), submit
  inside the window, and a pass records the course capstone gate
  score used by certification completion. Practice submissions
  remain available and do not count toward the gate.
- Capstone grading is semantic + anti-stuffing: evidence counts
  at full value only inside analytical sentences; vocabulary
  collapse, repeated sentences, keyword density or list-only
  evidence caps the score below the pass line. An AI semantic
  judge (existing NVIDIA → GLM → Kimi → MiniMax ladder, shared
  budget) may adjust a cert-gate grade by −15…+10 after
  submission — assessment, not coaching — and can never rescue a
  stuffed report or a deterministic score below 60. Without an
  AI upstream the deterministic grade stands, labelled honestly.
- Syllabus table per course: lesson/lab/capstone/exam weights,
  lab + capstone hours, and certification mapping labelled
  "aligned practice" (not vendor certification). Lab counts and
  hours in the syllabus benchmarks match the live catalogue.
- Guide ON (learn/guided): server hints + AI feedback.
  Guide OFF / Solo / live certification / artifact packs /
  timed capstone: zero hints and zero AI coaching, enforced
  server-side by `serverGuideGate` and the pack/gate contracts;
  score + check debrief after submit only.
- Hints, grading checks and rubric evidence live server-only
  (`src/lib/soc/academy-labs/server.ts`); the browser runs the same
  pure engines for instant feedback and the server re-runs them
  for grading. Best scores are recorded per learner server-side
  (labs, packs, capstone gate) and mirrored device-locally.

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
