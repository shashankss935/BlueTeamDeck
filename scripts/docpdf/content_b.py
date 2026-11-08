#!/usr/bin/env python3
"""Chapters 9-16: vulns, playbooks/AAR, training, academy, interview,
career + design system, engine service, client state."""
from doc_lib import (S, para, bullets, h1_block, h2_block, make_table, stat_row,
                     shot, code_cut, code_file, code_at, callout, Spacer)


def build(story):
    # ============================================================ CH 9
    story += h1_block('9.  Vulnerability Management', para(
        'The Vulnerabilities view is a complete VM workbench modelled on '
        'Tenable-grade workflows: a findings catalogue with CVSS 3.1 vectors '
        'and a VPR-style composite risk score, SLA policies per severity, '
        'zone and credentialed scan simulations, a per-finding lifecycle '
        '(assign → status → note → verify), risk acceptance with expiry and '
        'approver, false-positive justification with required evidence, and '
        'a verification re-scan that deterministically decides whether a '
        'fix actually held. Findings can be exported to CSV. Forty '
        'dedicated tests cover the CVSS maths, SLA bands, lifecycle '
        'transitions, VPR composition and scan simulation.'))
    story += shot('10-vulns.png',
                  'Figure 9.1 — Vulnerabilities: findings catalogue with VPR '
                  'risk, SLA clocks, lifecycle state and scan controls.')
    story += h2_block('9.1  Risk prioritisation', para(
        'Raw CVSS alone is a poor work queue, so the platform composes a '
        'VPR-style priority: the base score is modulated by exploit '
        'maturity, KEV listing, internet exposure and asset criticality. '
        'The result drives the default sort and the SLA countdowns. The '
        'excerpt below shows the composite; the surrounding module owns the '
        'full finding catalogue (stable ids across clock ticks, dormant '
        'findings that only surface during scans) and the verification '
        'state machine.'))
    story += code_at('src/lib/soc/vuln-mgmt.ts',
                     r'---------------- risk scoring', before=4, after=44,
                     caption='Listing 9.1 — vuln-mgmt.ts: the VPR-style composite risk '
                             'score built on top of CVSS.')

    # ============================================================ CH 10
    story += h1_block('10.  Playbooks and After-Action Reports', para(
        'Response knowledge lives in two places. <b>Playbooks</b> offers a '
        'fixed catalogue of scenario playbooks (phishing, ransomware, C2, '
        'insider, cloud takeover…) whose steps can be checked off in order, '
        'amended with custom steps — the amendments persist to the '
        '<font face="DejaVuSans" size="8.5">PlaybookStep</font> table — and '
        'used as the checklist during live containment. <b>After-Action '
        'Report</b> turns a completed shift or incident into a structured '
        'review: timeline of actions, what went well, what did not, and '
        'improvement items, so the learning loop closes like a real SOC '
        'post-incident process.'))
    story += shot('11-playbooks.png',
                  'Figure 10.1 — Playbooks: scenario playbook with ordered, '
                  'checkable and amendable steps.')
    story += code_at('src/lib/soc/playbooks.ts',
                     r'export const PLAYBOOKS', before=0, after=32,
                     caption='Listing 10.1 — playbooks.ts: the head of the playbook '
                             'catalogue; steps merge with persisted amendments at render time.')
    story += shot('13-aar.png',
                  'Figure 10.2 — After-Action Report: structured review of a '
                  'shift (empty state before the first report).')

    # ============================================================ CH 11
    story += h1_block('11.  Training Lab and the Scenario Engine', para(
        'The Training Lab turns the alert queue\u2019s mechanics into a '
        'graded curriculum. A scenario is generated at request time: the '
        'engine picks an archetype from the level/mode/category/difficulty/'
        'length/skills filters, builds one shared entity context, compiles '
        'an alert plus a full evidence set plus noise companions, and '
        'derives a decision script. The analyst then works through graded '
        'decisions — the client only ever receives decision DTOs with the '
        'answers stripped. Six modes exist (guided, independent, shift, '
        'incident-response, hunt, detection-engineering), four difficulty '
        'levels scale the written-report bar and decoy pools, and three '
        'hints per decision are level-aware: L1 gets directive scaffolding, '
        'L2 a baseline nudge, L3 Socratic reframes.'))
    story += shot('15-training.png',
                  'Figure 11.1 — Training Lab landing tab: Investigation School '
                  'with the Day-0 primer and module tracks.')
    story += shot('15b-training-lab.png',
                  'Figure 11.2 — Scenario Lab configuration: level, mode, '
                  'categories, difficulty, length, objectives and the sticky '
                  'start bar.')
    story += h2_block('11.1  The archetype library', para(
        'Ninety-seven archetypes power generation: 90 detection templates '
        'grouped as 37 attack, 13 catalogue, 11 noise (7 false positives and 4 '
        'benign true positives that train judgement, not just pattern '
        'matching) plus 5 playbook and 24 gap-fill templates, and 7 '
        'multi-stage chains such as '
        '<i>recon-to-breach</i> and <i>phish-to-c2</i>. Ground truth splits '
        '77 true positives / 7 false positives / 6 benign true positives, so '
        'judgement — not just pattern matching — is trained. Every key is '
        'mapped to the levels it fits and '
        'into 18 training categories. Chains thread one '
        'story through every stage — shared victim host and user, one '
        'attacker IP and domain, one dropper hash, a campaign clock whose '
        'event times ascend before detection.'))
    story += code_at('src/lib/soc/shared/templates.ts',
                     r"key: 'phishing-attachment'", before=1, after=44,
                     caption='Listing 11.1 — templates.ts: one attack template. The '
                             'generator function receives the shared entity context.')
    story += code_at('src/lib/soc/shared/templates.ts',
                     r'export const CHAINS', before=0, after=26,
                     caption='Listing 11.2 — templates.ts: multi-stage chains with '
                             'per-step delays.')
    story += h2_block('11.2  The fifteen graded decision kinds', para(
        'Every decision kind has its own server-side grader with partial '
        'credit, so method counts even when the final verdict does not '
        'match. Multi-select graders blend recall and precision; the '
        'timeline grader uses a Kendall-tau-style pairwise ratio; the '
        'written summary is scored on length, rubric keyword hits and '
        'verdict terms.'))
    story += make_table(
        ['#', 'Decision kind', 'Pts', 'Grading'],
        [['1', 'prioritize', '10', 'exact — max risk-score alert; 0.3 partial'],
         ['2', 'classify', '20', 'TP↔BTP 60%, FP↔BTP 40%, wrong 0'],
         ['3', 'evidence-select', '15', '0.6 recall + 0.4 precision blend'],
         ['4', 'entity-pivot', '10', 'exact strongest connector; 0.3 partial'],
         ['5', 'related-select', '15', 'set ratio over chain alerts'],
         ['6', 'timeline-order', '10', 'Kendall-τ pairwise ratio'],
         ['7', 'scope-select', '15', 'set ratio over hosts/users/IPs'],
         ['8', 'query-select', '10', 'exact hunt query; 0.3 for plausible wrong'],
         ['9', 'containment-select', '15', 'set ratio; verdict-aware answer set'],
         ['10', 'escalate', '10', 'tier 0/1/2; adjacent tier 0.5'],
         ['11', 'summary', '20', 'length + rubric hits + verdict terms'],
         ['12', 'hypothesis', '10', 'exact strong-hypothesis option'],
         ['13', 'findings', '15', 'set ratio over attack-timeline rows'],
         ['14', 'tune', '15', 'exact precision-preserving option'],
         ['15', 'rule-review', '10', 'set ratio over rule-intent events']],
        [0.07, 0.27, 0.10, 0.56], caption='Table 11.1 — decision kinds, weights and graders.')
    story += h2_block('11.3  Scenario generation and scoring', para(
        'The generator is a pipeline of pure functions: pick the archetype, '
        'build the context, build alert and evidence from the same '
        'variables, inject noise biased to non-true-positive templates, '
        'compile the decision script for the level and mode, and store the '
        'instance server-side. Scoring applies the hint penalty with a 0.5 '
        'floor so hints never zero a decision, aggregates per-skill '
        'subscores, and awards XP = pct × 25 × level multiplier (L1 ×1, L2 '
        '×1.25, L3 ×1.5). Completion writes a TrainingAttempt row and '
        'updates the recency-weighted skill profile, readiness gates and '
        'next-up recommendations that power the Career view.'))
    story += code_at('src/lib/soc/training/engine.ts',
                     r'export function startScenario', before=0, after=48,
                     caption='Listing 11.3 — engine.ts: startScenario picks the archetype, '
                             'builds the world and compiles the script.')
    story += code_at('src/lib/soc/training/engine.ts',
                     r'function scoreInstance', before=0, after=42,
                     caption='Listing 11.4 — engine.ts: scoreInstance applies hint '
                             'penalties and aggregates per-skill subscores.')
    story += code_at('src/lib/soc/training/decisions.ts',
                     r'export function gradeDecision', before=0, after=46,
                     caption='Listing 11.5 — decisions.ts: the grader dispatch — every '
                             'kind\u2019s partial-credit rules live here, server-side only.')
    story += code_at('src/lib/soc/training/decisions.ts',
                     r'function levelizeHints', before=0, after=34,
                     caption='Listing 11.6 — decisions.ts: hints are rewritten per '
                             'analyst level (L1 directive, L2 baseline, L3 Socratic).')

    # ============================================================ CH 12
    story += h1_block('12.  Academy and Frameworks', para(
        'The <b>Academy</b> is the structured curriculum layer: six tier '
        'tracks from SOC-100 foundations to the NET-401 networking '
        'specialisation, 22 lessons with knowledge-check quizzes and '
        '"rewind" reviews, a 135-term glossary and three 100-question '
        'certification exams balanced by a seeded shuffle so every attempt '
        'on a given day is comparable. Quizzes and exams are graded on the '
        'server — the GET responses strip answers, and canonical answers '
        'are only revealed after submission. Lesson and quiz progress '
        'persists through the <font face="DejaVuSans" size="8.5">'
        'LessonProgress</font> table. The <b>Frameworks</b> view is the '
        'reference library: MITRE ATT&CK tactics and techniques mapped '
        'to the platform\u2019s detections, plus the kill-chain and '
        'detection-engineering references used across coaching content.'))
    story += shot('16-academy.png',
                  'Figure 12.1 — Academy: tier tracks with progress, quizzes '
                  'and certification exams.')
    story += shot('19-academy-lesson.png',
                  'Figure 12.2 — A lesson in the reader: prose content, '
                  'knowledge checks and rewind quizzes, server-graded.')
    story += code_at('src/app/api/soc/academy/quiz/route.ts',
                     r'export async function POST|export async function GET', before=0, after=40,
                     caption='Listing 12.1 — academy/quiz/route.ts: server-side grading; '
                             'answers ship only after submission.')
    story += shot('14-frameworks.png',
                  'Figure 12.3 — Frameworks: MITRE ATT&CK mapping and '
                  'detection references.')

    # ============================================================ CH 13
    story += h1_block('13.  Interview Room — Voice Panels', para(
        'The Interview Room simulates a face-to-face technical interview: '
        'an AI interviewer speaks the questions out loud, the candidate '
        'answers by voice, and the answer submits itself the moment they '
        'stop speaking. Three technical rounds mirror real hiring loops — '
        '<b>Round 1 · Basic</b> (SOC analyst L1 screening, 55-question '
        'bank), <b>Round 2 · Mid-Level</b> (incident investigator panel, '
        '36 questions) and <b>Round 3 · Advanced</b> (hunter and detection '
        'lead deep dive, 28 questions) — each with its own persona '
        '(interviewer name, voice and ack style), and each running basic → '
        'advanced question ordering like real rounds. A second tab, '
        '<b>Record Grill</b>, anchors an AI panel to the candidate\u2019s '
        'real graded attempt history.'))
    story += shot('17-interview.png',
                  'Figure 13.1 — Interview Room: the three voice-panel rounds, '
                  'panel length control and previous-panel history.')
    story += h2_block('13.1  The voice pipeline', para(
        'Questions are asked through a text-to-speech route that splits '
        'long text at sentence boundaries, requests one audio chunk per '
        'segment, normalises loudness to a target RMS with a tanh soft '
        'limiter, inserts 260 ms inter-chunk pauses and concatenates the '
        'result into one WAV the browser plays. Answers are captured with '
        'MediaRecorder plus a voice-activity detector that auto-stops on '
        'silence; the recording is downsampled to 16 kHz, WAV-encoded and '
        'POSTed to the ASR transcription route, whose text auto-submits — '
        'no typing step unless the microphone is denied, in which case the '
        'review textarea becomes the input. Barge-in is honoured: speaking '
        'while the interviewer talks interrupts playback.'))
    story += code_at('src/lib/soc/interview-wav.ts',
                     r'export function normalizeWavLoudness', before=0, after=52,
                     caption='Listing 13.1 — interview-wav.ts: loudness normalisation '
                             'with a soft limiter keeps every voice at broadcast level.')
    story += h2_block('13.2  Grading and privacy', para(
        'Each answer is graded by the LLM against the question\u2019s '
        'rubric (guide points, playbook moves, red flags) with a keyword '
        'fallback when the SDK is unavailable; a weak first answer '
        'triggers a follow-up probe, and the two turns blend 0.65/0.35 '
        'into one score. Weak answers receive coaching feedback, and the '
        'finished panel produces a verdict report with per-question scores '
        'and transcripts. Privacy is structural: the 119-question bank, '
        'rubrics and grading material live server-side only — the client '
        'imports no bank module — and the database keeps only the '
        'sanitised <font face="DejaVuSans" size="8.5">InterviewRun</font> '
        'outcome (ids, transcripts, scores, voice-used flag, duration).'))
    story += code_at('src/app/api/soc/interview/room/route.ts',
                     r'async function aiGrade', before=0, after=36,
                     caption='Listing 13.2 — interview/room/route.ts: LLM grading against '
                             'the server-side rubric with a keyword fallback.')
    story += code_at('src/lib/soc/interview-bank.ts',
                     r'export function buildPanel', before=0, after=36,
                     caption='Listing 13.3 — interview-bank.ts: deterministic panel '
                             'assembly (seeded shuffle, length caps, no repeats).')
    story += code_at('src/components/soc/interview/voice.ts',
                     r'export function useVoiceRecorder', before=0, after=40,
                     caption='Listing 13.4 — voice.ts: MediaRecorder + VAD auto-stop '
                             'recorder hook (typed fallback on mic denial).')

    # ============================================================ CH 14
    story += h1_block('14.  Career Progress and the Design System', para(
        'The <b>Career Progress</b> view aggregates everything the '
        'platform knows about the analyst: rank and XP across the three '
        'ledgers (triage, training, Investigation School), a skill radar '
        'built from recency-weighted scenario subscores, certification '
        'progress, achievements, the personal ATT&CK heatmap of worked '
        'techniques with one-click gap drills, a calibration panel that '
        'scores confidence versus correctness (Brier score and bias '
        'bands), the daily-challenge streak and a downloadable text '
        'report. Gamification is deliberately restrained in the chrome '
        '(a quiet rank chip and XP counter) and fully expressed here.'))
    story += shot('18-career.png',
                  'Figure 14.1 — Career Progress: rank, skill radar, '
                  'certifications, ATT&CK coverage and calibration.')
    story += h2_block('14.1  Rank progression', para(
        'XP converts to ranks through a single function used by the shell '
        'chip, the Career view and the celebration banners; Training Lab '
        'XP lands in the same Prisma profile while Investigation School '
        'XP stays in localStorage and merges at display time.'))
    story += code_at('src/lib/soc/academy.ts',
                     r'export function levelFor', before=2, after=24,
                     caption='Listing 14.1 — academy.ts: the XP → rank ladder.')
    story += h2_block('14.2  Design system — Graphite & Electric Cyan', para(
        'The v33 "Flat Ops" pass settled the visual language: a neutral '
        'graphite canvas (<font face="DejaVuSans" size="8.5">#0d1117</font> '
        'background, <font face="DejaVuSans" size="8.5">#161b22</font> '
        'panels) in dark mode and a slate ramp in light mode; cards and '
        'chrome are solid with 1 px hairline borders — the heavy glass '
        'material is demoted to floating surfaces only (command palette, '
        'dialogs, tooltips); the cyan accent ramp '
        '(<font face="DejaVuSans" size="8.5">#22d3ee → #45c4d1</font>) is '
        'reserved for interactive states, selection and key data. Severity '
        'colours are immutable semantics: Critical red, High orange, '
        'Medium yellow, Low blue. UI text is Inter; every number, '
        'timestamp and code token is JetBrains Mono for columnar '
        'alignment. Both themes are first-class — the shots below are the '
        'same views in light mode, plus the ⌘K command palette overlay.'))
    story += shot('23-dashboard-light.png',
                  'Figure 14.2 — Command Center in light mode: the slate ramp '
                  'with the same arctic-cyan data ink.')
    story += shot('24-triage-light.png',
                  'Figure 14.3 — Alert Triage in light mode.')
    story += shot('22-command-palette.png',
                  'Figure 14.4 — The ⌘K command palette: every view and engine '
                  'action reachable from the keyboard.')
    story += code_cut('src/app/globals.css', 65, 128,
                      caption='Listing 14.2 — globals.css: the light/dark token roots '
                              'that every Tailwind utility remaps through @theme.')
    story += code_cut('src/app/globals.css', 374, 404,
                      caption='Listing 14.3 — globals.css: the v33 material inventory — '
                              'glass demoted to floating chrome only.')
    story += code_cut('src/components/soc/soc-app.tsx', 45, 64,
                      caption='Listing 14.4 — soc-app.tsx: the single NAV table drives '
                              'the sidebar, the mobile strip and the palette entries.')

    # ============================================================ CH 15
    story += h1_block('15.  The Detection Engine Service', para(
        'The engine is a 225-line Bun service with one job: make the SOC '
        'feel alive. It generates alerts from its own inline copy of the '
        'template library plus the seven chains (so it can run even before '
        'the platform asks for a scenario), emits one-per-second network '
        'telemetry and ~1.1-second log lines, and accepts exactly one '
        'client→engine message — the intensity selector (calm, normal, '
        'busy, storm). It is intentionally stateless: a restart resets '
        'generation counters and buffers, and since 2026-11-06 its ingest '
        'push is token-gated by the <font face="DejaVuSans" size="8.5">'
        'SOC_INGEST_TOKEN</font> environment variable with a constant-time '
        'header comparison. The full service follows.'))
    story += code_file('mini-services/soc-engine/index.ts',
                       caption='Listing 15.1 — mini-services/soc-engine/index.ts: the '
                               'complete detection engine.')

    # ============================================================ CH 16
    story += h1_block('16.  Client State and the Realtime Layer', para(
        'One zustand store drives the entire client. '
        '<font face="DejaVuSans" size="8.5">init()</font> fetches the boot '
        'state; <font face="DejaVuSans" size="8.5">refresh()</font> '
        're-pulls it; <font face="DejaVuSans" size="8.5">act()</font> POSTs '
        'mutations and delta-merges the returned '
        '<font face="DejaVuSans" size="8.5">ActionOutcome</font> (alert, '
        'incidents, progress, metrics, achievements, shift) into local '
        'state. The socket layer connects through the same-origin '
        '<font face="DejaVuSans" size="8.5">/engine/</font> proxy with a '
        'twenty-retry limit and falls back to HTTP polling (3 s growing to '
        '10 s) while disconnected, so the UI survives engine restarts. A '
        'recent fix matters for anyone extending this file: side effects '
        'must stay out of setState updaters — React runs updater functions '
        'during render, which is why the notification bell computes its '
        'next state in the click handler.'))
    story += code_cut('src/store/soc-client.ts', 167, 232,
                      caption='Listing 16.1 — soc-client.ts: the store head — boot '
                              'state shape and the init sequence.')
    story += code_cut('src/store/soc-client.ts', 288, 345,
                      caption='Listing 16.2 — soc-client.ts: the Socket.IO connection '
                              'with retry cap and polling fallback.')
    story += code_cut('src/store/soc-client.ts', 427, 478,
                      caption='Listing 16.3 — soc-client.ts: act() posts the mutation '
                              'and delta-merges the ActionOutcome.')
