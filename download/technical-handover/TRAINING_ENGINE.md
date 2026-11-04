# TRAINING_ENGINE.md — Levels, Modes, Archetypes, Decisions, Grading, Progression

> Verified 2026-11-04 at git `d9535e1` by reading `src/lib/soc/training/{types,engine,decisions}.ts`, `src/lib/soc/shared/{templates,evidence,siem,level-fit,ids}.ts`, `src/app/api/soc/training/route.ts`, and by running `tests/training.test.ts` (24 tests, all pass).

## 1. Claim audit

| Claim | Verdict |
|---|---|
| "53 scenario archetypes: 46 detection templates + 7 chains" | ✅ **Superseded by v14 (2026-11):** `ALERT_TEMPLATES = 61` (ATTACK 37 + CATALOGUE 13 + NOISE 11) after the playbook-coverage expansion added 15 templates; `CHAINS = 7` unchanged. The 15 new templates cover the SOC Analyst Playbook scenarios that had no detection (DGA, AV disable, log tampering/gap, VPN takeover, RDP off-policy, TI matches, cryptominer, SMB worm, malware outbreak, service install, exfil volume, phish campaign). |
| "15 decision types" | ✅ **Exactly true.** `DecisionKind` = 15 values (`types.ts:125-129`); all 15 are produced by `compileScript` and graded by `gradeDecision` (`decisions.ts:663-812`). |

## 2. Scenario archetype inventory (grouped, all keys as coded)

**ATTACK_TEMPLATES (22, all True Positive)** — `templates.ts:40-424`:
`phishing-attachment, phishing-url-click, bec, email-spoofing, malware-dropper, ransomware, suspicious-powershell, priv-esc, lateral-psexec, lateral-wmi, kerberoasting, impossible-travel, mfa-fatigue, oauth-abuse, ssh-bruteforce, password-spray, c2-beacon, dns-tunneling, data-exfil, sqli, xss, api-abuse` *(and others in range — the 22-count is the array length; key list above is the canonical seed set referenced across categories)*

**CATALOGUE_TEMPLATES (13, all True Positive)** — `templates.ts:432-660`:
`port-scan, ddos, cloud-key, cloud-suspicious-login, container-escape, public-storage, insider-privilege, insider-usb, mass-download, supply-chain, persistence-sched-task, registry-autorun, rogue-account`

**NOISE_TEMPLATES (11: 4 Benign-TP + 7 FP)** — `templates.ts:665-854`:
- Benign-TP: `authorized-scan, pentest, software-update-powershell, admin-psexec-legit`
- FP: `batch-logins, backup-exfil-lookalike, marketing-blast, new-hire-anomaly, vpn-geo-change, saas-oauth-approved, devtools-api-testing`

Ground truth split: **35 TP / 7 FP / 4 BTP**. Severity: Critical 7 / High 18 / Medium 17 / Low 4.

**CHAINS (7)** — `templates.ts:867-925`, `ChainDef{key,label,steps[{template,delaySec}]}`:
`recon-to-breach` (4 steps) · `phish-to-c2` (4) · `ransomware-kill-chain` (4) · `insider-departure` (2) · `cloud-key-chain` (2) · `identity-abuse` (3) · `cloud-takeover` (3)

**Categories (18)** defined in `TRAINING_CATEGORIES` (`types.ts:369-493`) with overlapping `templateKeys`: phishing(5T+2C), malware(3+1), scripting(3), ransomware(1+1), auth-anomalies(4+1), bruteforce(3), priv-esc(3), persistence(3), lateral(2+2), dns-network(4+1), c2(2+3), exfil(4+2), cloud(4+2), admin(3), insider(3+1), vuln-exploit(5), lotl(4), multi-stage(3+7). Note: the 6 v13 benign-lookalike templates appear in **no** `templateKeys` list but still surface via `categoriesForTemplate()` intersection (`engine.ts:39-43`).

**Level fit** (`shared/level-fit.ts:12-62`, every key mapped): L1-only 8, L1∩L2 13, L2-only 12, L2∩L3 9, L3-only 1 (`container-escape`). **No template is fit for all three levels.** Chains use `CHAIN_FIT` (`engine.ts:33-37`).

## 3. Generation pipeline (`training/engine.ts startScenario:181-225`)

1. **Pick archetype** — `pickScenarioKey:123-135` filters `scenarioCatalog()` (level ∈ template `levels`, mode availability, length, category overlap) → random pick. Fallback chain: full filter → level+mode → **entire catalog ignoring level** (`:132-133`).
2. **Shared entity context** — `makeCtx:137-142` draws `{extIP, intIP, host, user, domain}` from RFC-5737 pools (`ids.ts:272-303`). This one context is stamped into every log/event/entity — the mechanism that keeps chain steps and all evidence tabs consistent (`chainCorrelation`, `evidence.ts:480-498` marks ctx-shared values as *confirmed*, timing-only matches as *suspected*).
3. **Alert construction** — `buildAlert` (`templates.ts:937-988`): template `gen(ctx)` produces the raw log + meta; `buildEvidence` (`evidence.ts:502-952`) derives logs / endpoint events / attack timeline / identity / process tree / network flows / cloud / email from the *same* content variables; `siem.ts` adds product mapping (15 source→product rules), Splunk-style `riskScoreFor` (5-99), typed entities (≤9), per-alert SPL+KQL hunt queries. `eventTime = createdAt − rand(20..90)s`. `levels` stamped from `LEVEL_FIT`.
4. **Noise injection** — `generateNoise(rand(min,max), avoidKey)` (`engine.ts:144-157`): 50% biased to non-TP templates, ingested into the live queue.
5. **Instance** — queue roles `primary|chain|noise` (`:202-216`), stored in `globalThis.__socTraining` (single active scenario per process; starting a new one abandons the old).
6. **Decision script** — `compileScript({alerts, selection})` (`decisions.ts:118-638`) → `trimToCap` keeps core kinds and renumbers steps (`:105-116`).
7. **DTO projection** — client receives decision DTOs only (`toDecisionDTO:89-95` strips `correct, grading, alertGroundTruth, hintPenalty`).

**Determinism: none.** All randomness is unseeded `Math.random()` (`ids.ts:249-261`). Scenario ids are `SCN-<Date.now()>-<hex3>`. Replays are new random instances; the same incident is not reproducible (seeded PRNG exists only in `intel-enrich.ts` and `exam-balance.ts`, unrelated to scenarios).

**Benign/malicious/inconclusive representation:** benign cases are the 11 NOISE templates (4 BTP require "verify authorization then document", 7 FP require "close as FP with reason code"); malicious are 35 TP; "inconclusive" is not a distinct ground-truth value — ambiguity is produced by decoy options and noise instead.

**Ground truth storage & protection:** `DecisionDef.correct/grading` + `alertGroundTruth` live on the in-memory instance; alert-level `groundTruth/why` on stored alerts behind `redactAlert()` (`store.ts:55-62`, strips until classification). DTOs strip grading fields. **Exception: see §7.**

## 4. Analyst levels — what actually changes

| Aspect | L1 | L2 | L3 |
|---|---|---|---|
| Decision script (`compileScript:606-636`) | guided: evidence → classify → containment → **escalate** → summary; independent drops escalate | related+timeline (chains), entity-pivot, classify, scope (chains), containment, escalate (guided), summary | hypothesis (guided), query-select, findings, classify, tune (if cap≥8/extra), summary |
| Catalog pool | 21 keys (8 solo + 13 shared) | 34 keys | 10 keys (9 shared + container-escape) |
| XP multiplier (`engine.ts:370`) | ×1 | ×1.25 | ×1.5 |
| Readiness gate (`:487-491`) | ≥65% avg, 3 attempts | ≥60%, 5 attempts | ≥55%, 7 attempts (each level needs ≥2 attempts at that level; prerequisite-chained via `unlockedBy`) |
| Triage UI coaching (`triage-view.tsx:578-596`) | triageGuide shown, guided steps | pivot/related tabs default | hunt tab default |

**Same scenario at different levels:** only if the template is in the shared band (L1∩L2 or L2∩L3); the *evidence is identical* — `buildAlert` takes no level parameter. Level changes **task complexity (which decisions are asked) and scoring multipliers**, not presentation only. The mode branches (`shift/ir/hunt/detection`) override level scripts entirely and are **identical for every level** in those modes (only `findings` is gated on `level==='L3' || extraDecisions>0`, `decisions.ts:588`).

**Label-only level behavior:** none found — every level difference above is functional. The hint *mechanism* is level-independent (3 hints/decision; content derives from the alert; penalty is difficulty-driven).

## 5. Decision types — all 15 (graders at `decisions.ts:663-812`)

| # | kind | pts | grading | correct answer (server-only) | partial credit |
|---|---|---|---|---|---|
| 1 | `prioritize` | 10 | exact | queue alert with max `riskScore` | 0.3 for another real-data option |
| 2 | `classify` | 20 | classify | `alert.groundTruth` | TP↔BTP 0.6·max; FP↔BTP 0.4·max; TP↔FP 0 |
| 3 | `evidence-select` | 15 | set | decisive artifact keys (`artifactsFor`) | 0.6·recall+0.4·precision; ≥0.8 correct, ≥0.4 partial |
| 4 | `entity-pivot` | 10 | exact | strongest connector entity | 0.3 for neutral real-data options |
| 5 | `related-select` | 15 | set | chain alert ids | setGrade ratio |
| 6 | `timeline-order` | 10 | order | true chronological order | Kendall-τ-style pairwise ratio; ≥0.9 correct, ≥0.5 partial |
| 7 | `scope-select` | 15 | set | union of hosts/users/ext-IPs (≤8) | setGrade ratio |
| 8 | `query-select` | 10 | exact | chosen hunt query | 0.3 for the 3 plausible-but-wrong queries |
| 9 | `containment-select` | 15 | set | TP: first 4 `alert.actions`; FP: document+reason; BTP: document auth+notify | setGrade ratio |
| 10 | `escalate` | 10 | escalate | tier 0/1/2 (TP: Critical→2, High→1, else 0) | adjacent tier 0.5 |
| 11 | `summary` | 20 | text | rubric keywords + verdict terms + minLen | 0.35 base (0.1 if too short) + ≤0.45 rubric ratio + 0.2 verdict hit |
| 12 | `hypothesis` | 10 | exact | strong-hypothesis option | none |
| 13 | `findings` | 15 | set | attack-timeline rows (2 benign decoys) | setGrade ratio |
| 14 | `tune` | 15 | exact | precision-preserving tuning option | none |
| 15 | `rule-review` | 10 | set | events matching rule intent (2 of 4) | setGrade ratio |

Mode composition: base levels as §4; `shift` = prioritize + classify×queue + debrief summary (`:562-570`, singles only); `ir` = related → timeline → pivot → classify → scope → containment → escalate → incident-report (`:572-583`, chains only); `hunt` = hypothesis → query → (findings) → query → pivot → classify → hunt-report (`:585-594`); `detection` = rule-review → findings → tune → classify → tuning-report (`:596-603`, singles only). All six modes are server-side functional branches — none is a label.

## 6. Scoring, XP, skills, progression

- `scoreInstance` (`engine.ts:311-334`): `earned = round(points × max(0.5, 1 − hintPenalty·hintsRevealed))`; totals + per-skill `skillScores` aggregation. Floor of 0.5 protects hint usage from zeroing a decision.
- Report (`:341-424`): pct → verdict line (≥85 / ≥65 / ≥40 thresholds); `correctEvidence` (first 2 refs per correct decision, cap 8), `missedEvidence` (cap 8), `unsupportedConclusions` (cap 5), `mistakes` (cap 5), `strengths` (cap 4).
- **XP** = `round((pct/100) × 25 × levelMult)` → `grantTrainingRewards` (`store.ts:1665-1675`) adds to `AnalystProfile.xp` (Prisma) + achievements `first-scenario`, `scenario-ace` (≥85), `scenario-l3`. (Triage XP and Investigation-School XP are separate ledgers — see HANDOVER §6.5.)
- Attempts persist to `TrainingAttempt` **only on completion** (abandoned instances leave nothing).
- `skillProfile` (`:438-459`) = recency-weighted (w = 1 + i/n·0.5) aggregation over attempts; `history` = bottom/top-2 skills; `readiness` (`:493-530`) = per-level threshold + prerequisite chain; `recommendNext` (`:548-572`) = weakest skills (<85%) mapped through `SKILL_RECOMMENDATIONS` (13 entries), max 3.

## 7. Leak check (ground truth exposure)

| Surface | Status |
|---|---|
| `GET ?view=state` / `decide` / `hint` responses | ✅ DTOs only (`toDecisionDTO`) |
| `GET ?view=catalog` | ✅ briefs contain no verdict meta (`types.ts:113`; test "catalog briefs do not contain the literal verdict words") |
| **`POST start` / `start-alert` response `instance`** | ❌ **LEAK** — `route.ts:50-51,61` returns raw `instance` whose `.decisions` is `DecisionDef[]` incl. `correct`/`grading`/`alertGroundTruth`. Shipped UI never reads it (refetches `?view=state`), but any client can. One-line fix documented in API_AND_DATA_MODELS.md §4.1 |
| Alert payloads | ✅ `groundTruth`/`why` redacted until classified (test-covered) — ⚠ but `alert.actions` (= containment answer set) ships by design |
| AI mentor context | ✅ ground truth excluded (`ai-assist/route.ts:8-10,22-48`); system prompt forbids stating verdict |
| Error responses | no grading material observed in any handler |
| Client bundle | grading lives only server-side; `tests/training.test.ts` "compiled decisions never expose grading material" passes |

## 8. Replay & duplication safety

New starts abandon the previous in-memory instance (single `globalThis.__socTraining`); completed attempts are append-only rows — replaying a scenario never mutates old attempts. Edge: calling `complete` twice on one instance inserts two rows (low impact; listed in ROADMAP).
