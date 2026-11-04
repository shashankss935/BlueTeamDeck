# API_AND_DATA_MODELS.md — API Routes, Contracts, Database Models

> Verified 2026-11-04 at git `d9535e1`. Every route below exists in `src/app/api/**/route.ts`. **No route performs authentication** (grep-verified: no `getServerSession`/`auth()`/session checks; no `middleware.ts` anywhere).

## 1. API route inventory

| Route | Methods | Purpose | DB | Notes |
|---|---|---|---|---|
| `/api` | GET | health stub `{message:"Hello, world!"}` | — | `src/app/api/route.ts` |
| `/api/soc/state` | GET | Full bootstrap state | reads 6 models via `loadPersisted()` | returns newest 100 alerts (`evidence` stripped, `groundTruth`/`why` redacted pre-classification), incidents, metrics, progress, shift, vm, playbooks, levels; hand-gzipped. `src/app/api/soc/state/route.ts:7-24`, `store.ts:1677-1703` |
| `/api/soc/action` | POST | **Single dispatcher for 31 action types** | writes profile/achievements/playbook steps/vuln assignments/scan runs | body = discriminated union `{type,…}` (`action/route.ts:19-51`); response `ActionOutcome{ok,message,kind,xpDelta,alert(redacted),incidents,progress,metrics,newAchievements,shift}` (`store.ts:117-128`). Includes **`reset`** (destructive, unauthenticated) |
| `/api/soc/alert/[id]` | GET | Full alert + evidence blob (lazy) | no | `groundTruth`/`why` redacted until classified (`store.ts:1625-1631,55-62`) |
| `/api/soc/ingest` | POST | Engine → platform alert push | no (memory) | **open to anyone**; validates only `id`/`title` strings (`ingest/route.ts:11-13`); dedup by id, cap 300 |
| `/api/soc/ai-assist` | POST | AI mentor chat | no | `{alertId, question?, level?}` → `{reply}`; ground truth excluded from context; `maxDuration=60`; errors → 500 `'AI assistant unavailable'` |
| `/api/soc/intel/lookup` | GET | Live IOC fan-out (20+ sources) + curated matches | no | `?q=` ≤200 chars (`lookup/route.ts:15-16`) |
| `/api/soc/intel/keys` | GET/POST | TI key status / set | writes `data/intel-keys.json` (0600) | GET returns masked hint only (`••••`+last4); POST `{id,value}` ≤300 (empty clears) (`keys/route.ts:11-29`) |
| `/api/soc/training` | GET/POST | Training engine | `TrainingAttempt` | GET `?view=state\|catalog\|history\|profile\|readiness\|recommend`; POST `{type:start\|start-alert\|decide\|hint\|complete\|abandon}`. **⚠ start/start-alert responses currently include raw `instance.decisions` (grading answers) — see §4** |
| `/api/soc/academy/quiz` | GET/POST | Lesson/rewind/exam quizzes, **server-graded** | `LessonProgress` | GET strips answers; POST `{kind,id,answers[]}` → score + per-question results (canonical answers **only after** submission) (`academy/quiz/route.ts:14-18,44-55`) |
| `/api/soc/vm/tick` | GET | VM world clock (polled ~2.5s during scans) | writes scan/finding completion | gzipped `VmWireState` (`vm/tick/route.ts:9-24`) |
| `/api/soc/vuln/[id]` | GET | Finding detail (plugin output, refs, activity) | reads | 404 if unknown |
| `/api/soc/vuln/export` | GET | CSV of findings | reads | attachment name typo: `cybersrange-soc-findings.csv` |
| `/engine/[[...path]]` | GET/POST/OPTIONS | Streaming proxy → `http://127.0.0.1:3004` | no | strips hop-by-hop headers, forwards body with `duplex:'half'`, copies back only `content-type/cache-control/etag`; 502 `"engine proxy error"` on failure |

Action types accepted by `/api/soc/action` (31, from `store.ts` `act()`): `classify, investigate, note, delete, escalate, resolve, track-view, open-peer, check-item, contain, adjust-severity, closure-summary, campaign-incident, incident-*, playbook-*, vm-*, lesson-complete, quiz-complete, shift, guided-mode, reset`.

## 2. Key request/response contracts

### Training API (the graded surface)
```
POST /api/soc/training
{ type:'start',       selection: { level:'L1'|'L2'|'L3', mode:'guided'|'independent'|'shift'|'ir'|'hunt'|'detection',
                                   categories:string[], difficulty:'standard'|'intermediate'|'advanced'|'expert',
                                   length:'quick'|'standard'|'full'|'extended', skills:string[] } }
{ type:'start-alert', alertId, level }          // practice an existing queue alert
{ type:'decide',      decisionId, value }        // value shape depends on decision kind
{ type:'hint',        decisionId }
{ type:'complete' } { type:'abandon' }
```
Responses: `start` → `{ok, instance, decisions}` (DTOs) — **but `instance` currently embeds raw `DecisionDef[]` (leak, §4)**; `decide` → `{ok, decision:DTO, feedback}`; `complete` → `{ok, report, xp}`.

GET views: `state` (active instance + DTOs), `catalog` (53 ScenarioSpecDTOs, "brief contains no verdict meta" per `types.ts:113`), `history` (attempts), `profile` (recency-weighted skill profile), `readiness` (prerequisite-gated per level), `recommend` (top-3 next-up).

### Decision value shapes (15 kinds — full grading table in TRAINING_ENGINE.md §5)
`classify`: `'True Positive'|'False Positive'|'Benign True Positive'`; `escalate`: tier `0|1|2`; `evidence-select`/`related-select`/`scope-select`/`containment-select`/`findings`/`rule-review`: `string[]` (multi-select); `timeline-order`: ordered `string[]`; `prioritize`/`entity-pivot`/`query-select`/`hypothesis`/`tune`: single option id; `summary`: free text (min length by difficulty).

### ActionOutcome (every mutation)
`{ ok, message, kind:'ok'|'warn'|'xp'|'achievement', xpDelta, alert (redacted or null), incidents, progress, metrics, newAchievements, shift }` — the client delta-merges this (`soc-client.ts:383-425`).

## 3. Database models (`prisma/schema.prisma`, SQLite `db/custom.db`)

```mermaid
erDiagram
  ANALYSTPROFILE ||--o{ ACHIEVEMENT : "unlocks (id list, no FK)"
  ANALYSTPROFILE ||--o{ LESSONPROGRESS : "lesson ids"
  ANALYSTPROFILE ||--o{ TRAININGATTEMPT : "attempts (no FK)"
  PLAYBOOKSTEP { string id PK  string playbookId  int order  bool amended }
  VULNASSIGNMENT { string id PK  string assignedTo  string status  string activity_JSON  datetime riskExpiresAt }
  SCANRUN { string id PK  string zone  string type  string status  string targetAssets_JSON }
  TRAININGATTEMPT { string id PK  string scenarioKey  string level  string mode  int score  int maxScore  string skillScores_JSON  string decisions_JSON  int hintsUsed }
  ANALYSTPROFILE { string id PK "singleton"  int xp  int totalTriages  int correctTriages }
  ACHIEVEMENT { string id PK  datetime unlockedAt }
  LESSONPROGRESS { string id PK  int quizScore }
```

There are **no foreign keys** — relations are by id-string convention only. All JSON blobs (`activity`, `skills`, `decisions`, `skillScores`, `targetAssets`, `newFindings`, `newResolved`) are stored as `String` and parsed in code. No indexes beyond primary keys (fine at this scale; a `TrainingAttempt.completedAt` index would be the first one to add if history grows).

| Model | Purpose | Written by |
|---|---|---|
| `AnalystProfile` (id `"singleton"`) | XP, triage counters, escalations, incidents closed, playbooks used, shift count, guidedMode | `store.ts persistProfile :302-322,1709` |
| `Achievement` | unlocked achievement ids + timestamp | `store.ts:332` |
| `LessonProgress` | completed lesson/primer ids + quiz score | `store.ts:1514,1534` |
| `PlaybookStep` | user-created/amended playbook steps | `store.ts:905,917` |
| `VulnAssignment` | per-finding lifecycle: assignee, workflow status, activity JSON, risk acceptance (+expiry), FP justification, verification attempts | `store.ts:996` |
| `ScanRun` | simulated zone scans: type, status, targets, timing, new findings/resolutions | `store.ts:1001-1016` |
| `TrainingAttempt` | one row per completed scenario: config (level/mode/difficulty/length/categories/skills), score/max, skillScores JSON, decisions JSON (id, kind, verdict, earned, max, skills, hintsUsed), hintsUsed, durationSec | `training/engine.ts:400-417` |

**Scenario versioning:** none. Attempts store `scenarioKey` (template key) + config snapshot + decisions at completion time. If template content changes, old attempts remain but their `decisions` JSON may no longer match the new template's artifacts — there is no `templateVersion` column (risk noted in ROADMAP).

**Duplicate submissions:** `decide` on an already-answered decision re-grades idempotently in memory but `complete` inserts a **new** `TrainingAttempt` row each call (id `SCN-<ts>-<hex>` is generated at *start*; calling `complete` twice persists two rows with the same instance id — untested edge, low impact, see ROADMAP).

**Concurrent updates:** none guarded. Single-user assumption; Prisma upserts are last-write-wins.

**Restart behavior:** memory state (alerts/incidents/shift/notifications/active instance) is lost; persisted models re-hydrate on first `loadPersisted()`; VM re-queues lost verification scans (`store.ts:1229-1240`) and re-seeds historical scans if none persist (`:1247-1272`).

## 4. Known contract defects (verified in code, unfixed by this task)

| # | Defect | Location | Impact |
|---|---|---|---|
| 1 | `POST …/training {type:'start'|'start-alert'}` returns `instance` whose `.decisions` is the raw `DecisionDef[]` (contains `correct`, `grading`, `alertGroundTruth`, `hintPenalty`) — the DTO strip (`toDecisionDTO`) only applies to the sibling `decisions` field | `src/app/api/soc/training/route.ts:50-51,61`; `training/engine.ts:219`; `types.ts:168-174` | any client can read every answer key via devtools; shipped UI ignores it (refetches `?view=state`), so unexploited in-app. One-line fix: `{...r.instance, decisions: r.decisions}` |
| 2 | `redactAlert` strips `groundTruth`/`why` but the alert's `actions` array (the graded answer set of `containment-select`) still ships in alert payloads | `store.ts:55-62`; `decisions.ts:288-329` | containment step is derivable pre-answer; design tradeoff, document or redact |
| 3 | `/api/soc/ingest` accepts arbitrary anonymous alerts (only `id`+`title` checked) | `ingest/route.ts:11-13` | queue spoofing/flooding; also *required* by the engine — needs a shared token if locked down |
| 4 | `/api/soc/action {type:'reset'}` wipes state with no auth/confirm | `store.ts` | destructive; fine single-player local, dangerous multi-tenant |
| 5 | CSV export filename typo | `vuln/export/route.ts:13` | cosmetic |
