# Academy Labs, Artifact Packs & Capstones

Visible in Academy as the **Labs & Capstones** tab. Everything is a
simulated lab VM — no real host, network, Splunk, Sentinel or
Wireshark instance is touched, and all datasets are synthetic.

## What shipped

- 86 executable, server-graded labs across all 7 courses (SOC-301 deepest at 14, SOC-201 13, SOC-101 12, CLOUD-401 12, DET-401 12, CTI-401 12, NET-401 11):
  terminal/DFIR shell with real Unix pipes (`|`, `grep -ivc`, `sort`, `uniq -c`, `cut`, `strings`, `base64`, `sha256sum`) over 19 VM files, Splunk SPL, Sentinel/Defender KQL, tshark display filters, Sigma rules with live **Sigma → SPL / KQL transpiler**, YARA v2 (hex wildcards `??`, `wide`/`ascii`/`nocase`, `filesize`, `uint16(0) == 0x5A4D`, `N of ($p*)`), and platform labs (MISP warninglists/decay/TLP sanitization, OpenCTI STIX 2.1 graphs, Sentinel/CloudTrail connector health, Detection-as-Code CI/CD gates).
  21 noisy enterprise datasets: auth, proxy, sign-in, process, packets, files, artifacts, email, vuln, cloud audit, mailbox, identity risk, flow, CTI feed, Windows EVTX (4624/4625/4688/4698/4104/1102/Sysmon 1/3/10/11), Volatility3 memory (`pslist`/`malfind`/`cmdline`/`netscan`), RFC 5322 `.eml` headers, Active Directory (`4769`/`4662`/`4887`/`5136`), MISP, OpenCTI STIX 2.1, and detection pipeline health.
- 7 multi-stage timed practical capstones (4 investigation stages each, HMAC-signed 90–150 min window, brief-echo & speed-anomaly anti-cheating flags alongside semantic anti-stuffing).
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
