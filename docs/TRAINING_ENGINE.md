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

---

# Part II — Alert Catalogue & Variety Reference (v60.1, Phase 1B)

> Verified 2026-11-13 at git `c71d655`. Numbers are enforced by CI
> (`tests/v601-catalogue-validator.test.ts`, `tests/v601-variety-acceptance.test.ts`).
> Part I above documents the training/level system; this part documents the
> generation catalogue after the v60.1 variety upgrade.

## 9. Catalogue at a glance

| Metric | v59 | v60.1 | Spec bar |
| --- | --- | --- | --- |
| Total templates | 98 | **251** | ≥ 250 |
| Noise (FP + benign TP) | 21 | **85** | ≥ 85 |
| Campaign chains | 7 | **17** | ≥ 15 |
| Burst families | 5 | **11** | ≥ 9 |
| Look-alike pairs | 0 | **21** | ≥ 20 |
| Variant declarations | 0 | **45** (15 families × 3) | 3+ per variantized family |

Files: the original catalogue lives in `src/lib/soc/shared/templates.ts`
(untouched); the four v60.1 batches are `catalogue-v601-b1.ts` …
`catalogue-v601-b4.ts` with metadata in the matching `-meta.ts` modules
(KEY_META merge, variant registrations, look-alike pairs, frequency
classes, and — batch 4 — the new chains and burst-family definitions).
`templates.ts` imports each batch once: the catalogue stays single-sourced.

## 10. Family inventory (153 new templates)

**Identity & Access — 12 attack / 8 noise.** Attack: aitm-session-theft,
asrep-roasting, golden-ticket (rare), dcsync (rare), pass-the-hash,
pass-the-ticket, privgroup-change, svc-interactive-logon,
dormant-account-return, mfa-new-device-after-risk, helpdesk-social-reset,
mailbox-forward-rule. Noise: noise-exec-travel (calendar-matched),
noise-reset-wave, noise-svc-lockout (stale credential),
noise-admin-change-approved, noise-mfa-reenroll (phone upgrade),
noise-bulk-onboarding, noise-sso-outage (retry storm),
noise-shared-mailbox-rule (delegated).

**Email & Social — 11 attack / 6 noise.** Attack: qr-phishing,
html-smuggling, iso-lnk-loader, callback-phishing, bec-bank-detail,
vendor-impersonation, teams-slack-phishing, calendar-invite-phish,
phish-kit-mfa-bypass, exec-impersonation, malvertising-download. Noise:
noise-newsletter-trackers, noise-phish-sim-click, noise-vendor-invoice-link,
noise-dmarc-report, noise-esign-service, noise-shorturl-internal.

**Endpoint — 17 attack / 10 noise.** Attack: edr-encoded-powershell,
edr-rundll32-abuse, edr-mshta-exec, edr-certutil-download, edr-regsvr-proxy,
edr-wmi-persistence, edr-runkey-persistence, edr-lsass-dump (rare),
edr-dll-sideloading, edr-process-injection, edr-uac-bypass-fodhelper,
edr-shadow-copy-delete (rare), edr-edr-tamper, edr-unsigned-driver (rare
BYOVD), edr-office-script-child, edr-rmm-abuse, edr-infostealer. Noise:
noise-rmm-admin-script, noise-build-lineage, noise-av-scan-spike,
noise-backup-agent, noise-remote-support, noise-it-imaging,
noise-vuln-scanner-agent, noise-build-server-scripts,
noise-password-manager, noise-game-launcher.

**Network & Web — 11 attack / 8 noise.** Attack: net-tor-egress,
net-rdp-bruteforce, net-arp-spoof, net-exfil-uncommon-protocol,
web-shell-upload (rare), web-cmd-injection, web-path-traversal, web-ssrf,
net-edge-device-exploit (rare), net-login-portal-stuffing, net-data-staging.
Noise: noise-cdn-healthcheck, noise-monitor-polling,
noise-backup-replication, noise-software-updates, noise-vpn-reconnect-storm,
noise-crawler-bot, noise-internal-loadtest, noise-dns-misconfig.

**Cloud — 12 attack / 8 noise.** Attack: cloud-iam-privesc,
cloud-root-access-key (rare), cloud-logging-disabled, cloud-crypto-mining,
cloud-snapshot-shared (rare), cloud-sg-open-world,
cloud-role-assumption-anomaly, cloud-cicd-secret-theft,
cloud-mass-storage-download, cloud-k8s-pod-exec, cloud-container-escape
(rare), cloud-secrets-mass-read (rare). Noise: noise-iac-deploy,
noise-autoscaling, noise-scheduled-snapshot (org-internal),
noise-dev-test-bucket, noise-sandbox-pentest, noise-cost-cleanup,
noise-dr-test, noise-ci-service-role.

**Data & Insider — 8 attack / 6 noise.** Attack: insider-resignation-download,
insider-personal-cloud-upload, insider-email-personal, insider-db-dump-nodba,
insider-print-anomaly, insider-hr-file-access, insider-share-deletion (rare
sabotage), insider-public-paste. Noise: noise-finance-report-run,
noise-legal-discovery, noise-offboarding-handover, noise-archive-job,
noise-ds-dataset-pull, noise-cloud-migration.

**Ransomware & Destructive — 6 attack / 4 noise.** Attack: rw-mass-rename,
rw-backup-server-access, rw-hypervisor-encrypt (rare), rw-wiper (rare),
rw-malicious-gpo (rare), rw-staging-exfil-pre-encrypt. Noise:
noise-backup-rotation, noise-disk-encryption-rollout, noise-migration-rename,
noise-archive-compress.

**Supply Chain — 6 attack / 4 noise.** Attack: sc-malicious-package,
sc-typosquat, sc-vendor-update-compromised (rare), sc-vendor-vpn-odd-hours,
sc-oauth-scope-creep, sc-repo-secret-commit. Noise: noise-dep-update-bot,
noise-vendor-maintenance-ticket, noise-saas-integration-approved,
noise-package-mirror-sync.

**Exposure & Hygiene — 3 attack / 3 noise.** Attack: ex-cve-exploit-attempt,
ex-default-creds, ex-admin-panel-hit. Noise: noise-scanner-lab-host,
noise-expired-cert, noise-unpatched-isolated.

**IoT & Physical — 3 attack / 6 noise.** Attack: iot-beacon-unknown,
iot-rogue-device (evil twin), iot-badge-mismatch. Noise:
noise-printer-firmware-check, noise-smart-display-dns,
noise-conference-room-update, noise-new-employee-first-day,
noise-iot-dhcp-snooping, noise-mailbox-full-autoresponder.

## 11. Variant system

`src/lib/soc/shared/variants.ts` defines `VariantSpec` along seven axes:
entity context, detection wording, presentation patch, cause/technique,
subtlety (obvious/moderate/subtle — feeds the later difficulty dial),
severity/confidence jitter, look-alike linkage. **Every variant declares
its own groundTruth and a tell** — a defensible indicator for TP variants
or the benign explanation for FP/benign ones. 45 variants across 15
families (3 each): aitm-session-theft, privgroup-change, bec-bank-detail,
noise-exec-travel, noise-sso-outage, edr-infostealer,
net-login-portal-stuffing, noise-vpn-reconnect-storm, web-ssrf,
cloud-crypto-mining, insider-personal-cloud-upload, cloud-snapshot-shared,
rw-staging-exfil-pre-encrypt, sc-malicious-package, ex-cve-exploit-attempt.

`buildAlert()` picks the variant through the seeded module rng (same seed
replays the same variants); `variantKey`/`variantTell` are grading-side
only — stripped by `toPublicAlert`, carried by `GradingRecord` for the
Phase 2 blueprints.

## 12. Look-alike pairs (21)

Same surface, opposite verdict, separable only through evidence:
(1) aitm vs exec-travel — new-country sign-in; (2) MFA-takeover vs phone
upgrade; (3) group change vs approved ticket; (4) forwarding rule vs
delegated assistant; (5) vendor fraud vs legitimate invoice portal;
(6) phishing kit vs awareness simulation; (7) RMM abuse vs approved
script; (8) infostealer vs password manager; (9) covert-channel exfil vs
backup replication; (10) ransomware prep vs AV scan; (11) snapshot shared
externally vs org-internal copy; (12) mass download vs migration;
(13) departing-employee theft vs HR handover; (14) DB dump vs dataset
pull; (15) mining fleet vs autoscaling; (16) backup-server recon vs
retention rotation; (17) mass rename vs migration rename; (18) vendor
odd-hours vs in-window maintenance; (19) OAuth scope creep vs approved
SaaS grant; (20) IoT C2 vs printer check-in; (21) pre-encryption staging
vs cloud migration. Registered via `registerLookAlike` in the batch meta
modules; the validator asserts 20+ with opposite verdicts.

## 13. Frequency classes

common (weight as authored) / uncommon (×0.5) / rare (×0.2). Rare tier:
golden-ticket, dcsync, edr-lsass-dump, edr-shadow-copy-delete,
edr-unsigned-driver, web-shell-upload, net-edge-device-exploit,
cloud-root-access-key, cloud-snapshot-shared, cloud-container-escape,
cloud-secrets-mass-read, insider-share-deletion, rw-hypervisor-encrypt,
rw-wiper, rw-malicious-gpo, sc-vendor-update-compromised —
catastrophic-but-occasional.

## 14. New chains (17 total) and burst families (11 total)

New chains: vpn-ransomware (brute force → VPN-noise cover → backup recon →
staging/exfil → lock), bec-aitm, supply-chain-cloud, edge-webshell-lateral,
helpdesk-takeover, kerberoast-domain, cloud-key-mining, insider-wiper,
stealer-rdp-lateral, qr-aitm-c2. New burst families: stuffing-wave,
volumetric-ddos, vuln-scan-storm, reset-wave, phish-qr-wave,
portal-brute-storm.

## 15. Anti-repeat sampling (final behavior)

`weightedTemplate(rng, recent)` / `pickNoiseTemplate(prefer, rng, recent)`
draw **without replacement among non-window candidates** whenever any
exist: no template repeats within the last K=15 singles (refires excluded
by design). When the window saturates the pool (pool < window), the
weighted draw resumes with window items down-weighted 1/8. CI: 5,000
seeded singles per tier — ≥80% coverage, no template >2%, **zero** window
repeats.

## 16. Authoring conventions

- Single-quoted strings in catalogue files contain **no apostrophes**;
  template literals only for interpolation (an apostrophe pass corrupted
  batch 2 mid-upgrade and forced a rewrite).
- Every template needs the full recipe (5-tuple, MITRE, triage/why/actions,
  enrichment) + `KEY_META` + `LEVEL_FIT` entries.
- Analyst-visible text must not name the verdict or the words "ground
  truth" (invariant test enforces).
- MITRE tactics use project names ("Defense Impairment", not "Defense
  Evasion") — the coverage-map test enforces the order.
- External IPs from the RFC 5737 pools in `ids.ts`; fictional domains;
  no real victim/company names or IOCs.

## 17. Random sample of 20 new templates (human spot-check, seed 60101)

| # | key | groundTruth | MITRE |
| --- | --- | --- | --- |
| 1 | edr-dll-sideloading | True Positive | T1574.002 DLL Side-Loading |
| 2 | noise-unpatched-isolated | Benign True Positive | T1190 Exploit Public-Facing Application |
| 3 | noise-new-employee-first-day | Benign True Positive | T1078 Valid Accounts |
| 4 | noise-archive-job | Benign True Positive | T1560.001 Archive via Utility |
| 5 | sc-repo-secret-commit | True Positive | T1552.001 Credentials In Files |
| 6 | noise-backup-replication | Benign True Positive | T1048 Exfiltration Over Alternative Protocol |
| 7 | edr-uac-bypass-fodhelper | True Positive | T1548.002 Bypass UAC |
| 8 | calendar-invite-phish | True Positive | T1566.002 Spearphishing Link |
| 9 | edr-edr-tamper | True Positive | T1562.001 Disable or Modify Tools |
| 10 | noise-cloud-migration | Benign True Positive | T1567.002 Exfiltration to Cloud Storage |
| 11 | golden-ticket | True Positive | T1558.001 Golden Ticket |
| 12 | phish-kit-mfa-bypass | True Positive | T1557 Adversary-in-the-Middle |
| 13 | insider-resignation-download | True Positive | T1560 Archive Collected Data |
| 14 | rw-backup-server-access | True Positive | T1490 Inhibit System Recovery |
| 15 | rw-hypervisor-encrypt | True Positive | T1486 Data Encrypted for Impact |
| 16 | noise-iac-deploy | Benign True Positive | T1098 Account Manipulation |
| 17 | rw-malicious-gpo | True Positive | T1484.001 Domain Policy Modification |
| 18 | edr-regsvr-proxy | True Positive | T1218.010 Regsvr32 Proxy Execution |
| 19 | edr-encoded-powershell | True Positive | T1059.001 PowerShell |
| 20 | noise-password-manager | Benign True Positive | T1555.003 Credentials from Web Browsers |
