# Batches 5–11 + 13 — Teaching Report (v234–v236)

Scope delivered in small sequential batches on `main`, each verified READY
on Vercel before the next: proof-board conclusion labs mounted in every
module whose conclusion was previously ungated, server-graded through the
existing `/api/soc/action` route (no new serverless function), answer keys
server-only (`src/lib/soc/module-labs-server.ts`), public briefs/evidence
client-safe (`src/lib/soc/module-labs.ts`), shared FOR/AGAINST/UNKNOWN
proof board reused (`ProofBoardPanel`).

## Per-batch teaching report

| Batch | Module(s) | What the learner must prove | Gate |
|---|---|---|---|
| 5 | Network Monitor | Beacon interval/jitter + destination purpose; DNS entropy/DGA; top-talker baseline+window (restraint) | Proof board + falsification + confidence; server grade |
| 6 | Training Lab | BEC header-auth chain (SPF/DKIM/DMARC alignment, Reply-To); sandbox detonation behaviour chain | Same |
| 7 | Threat Intel / IOA / Sigma / Hunt | IOC freshness + shared-infra judgement; authorised-tool scope proof (no permanent suppression); Sigma precision/tune proof; hunt log-health honesty (inconclusive) | Same |
| 8 | Vulnerabilities / Playbooks / Terminal | KEV/EPSS/exposure over raw CVSS; containment order + evidence preservation; KQL result-set proof (right status class) | Same |
| 9 | Academy | PBQ cloud-exposure containment + scoping from audit logs | Same |
| 10 | Frameworks / Interview / Career | ATT&CK proven-technique mapping; L2 investigation-method rubric; evidence-based readiness (calibration) | Same |
| 11 | AAR / Admin / Incidents | Honest 0/0 = no data; scenario-authoring spoiler gate; reopen on new evidence vs closure story | Same |
| 13 | Hardening | CI spoiler scan extended to client lab files; docs truth; secret scan; honest-percent helper | CI |

## 12-rule Learning Doctrine mapping

1. Search for proof yourself — pivots must be run and evidence pinned.
2. FOR / AGAINST / UNKNOWN board in every lab.
3. Falsification check required before any conclusion unlocks.
4. Confidence stated and calibration-graded (Brier-style).
5. Seat-scaled standards (L1/L2/L3 severity proof minimums).
6. Estate variety: finance/banking, identity, app/API security, AI, cloud.
7. Guide ON: Socratic priced hints + teaching line. Guide OFF: zero help.
8. Debrief (expert proof chain) only after submission.
9. Remediation next-step on every grade; stretch task on correct.
10. Honest empty/zero states (0/0 = no data; logging gaps = inconclusive).
11. No spoilers: public payloads scanned in tests + CI; keys server-only.
12. Dynamic feedback: live proof gauge, pivot-source graph, skeleton
    grading state, reduced-motion safe, Signal Desk tokens only.

## Dynamic features status

Already present and preserved: command palette, live stream, SLA gauges,
entity pivot graph, Canva dynamic CSS layer. Added: module-loading
skeleton bars, proof-completeness gauge, pinned-source pivot graph,
grading skeleton.

## Honest DEFERRED list

- Full 168-check matrix (21 modules × 2 themes × 4 modes) with screenshots:
  not run in this pass; CI typecheck/lint/tests/build + live probes only.
- Measured contrast ratios across all 21 modules: not measured; new UI
  uses existing Signal Desk tokens only.
- Academy A2–A6/C5 full content completion, NIST Rev.3 mapping, ATT&CK
  sweep of all lessons: existing curriculum preserved; only the PBQ
  conclusion lab added here.
- Playbook CRUD/reorder/history, interview voice flow, admin scenario
  persistence: existing implementations preserved untouched; labs grade
  the judgement layer only.
- Planted-failure CI proof run: scan patterns extended and unit-tested;
  a deliberately failing CI run was not pushed to `main`.
- Performance bundle budget measurement: not measured this pass.
- CI workflow edit (extend spoiler scan to client lab files): BLOCKED by
  GitHub App permission — `403 Resource not accessible by integration` on
  `.github/workflows/ci.yml` tree creation (verified twice, v236). The
  equivalent scan is unit-tested (`tests/module-labs-v234.test.ts`) and
  was run locally clean. To apply manually, add to the existing
  "Spoiler & client NVIDIA leak scan" step:
  `grep -rnE '^\s*(answer|debrief):' src/lib/soc/module-labs.ts src/components/soc/module-conclusion-lab.tsx` and fail if non-empty.
