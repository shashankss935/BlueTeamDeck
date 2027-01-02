'use client'

// ============================================================
// CyberRange SOC — Framework Library
// A whole-model learning surface for the two frameworks every
// SOC analyst is expected to speak fluently:
//   • Cyber Kill Chain — the 7-stage attack progression model,
//     with the CRIMSON TOLL classification exercise.
//   • MITRE ATT&CK — the Enterprise tactics & techniques matrix,
//     cross-linked to the alert templates this platform runs.
//   • Compare & Use — how the models relate and how each analyst
//     tier (L1/L2/L3) applies them on shift.
// ============================================================

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { cn } from '@/lib/utils'
import { useSoc } from '@/store/soc-client'
import { KILL_CHAIN_STAGES } from '@/lib/soc/kill-chain'
import {
  ATTACK_TACTICS, ATTACK_TECHNIQUES, ATTACK_META, KILL_CHAIN_BRIDGE, FRAMEWORK_COMPARE, TIER_USAGE,
  techniquesForTactic, type AttackTechnique,
} from '@/lib/soc/frameworks'
import {
  DIAMOND_META, DIAMOND_VERTICES, DIAMOND_PIVOT_PAIRS, DIAMOND_WORKED, DIAMOND_LIMITS, DIAMOND_TIER,
  PYRAMID_LEVELS, PYRAMID_IOC_TRAP, PYRAMID_TIER,
  UKC_META, UNIFIED_KILL_CHAIN, UKC_NOTES, UKC_TIER,
  NIST_CSF_META, NIST_CSF_FUNCTIONS, NIST_CSF_TIER,
  NIST_IR_META, NIST_IR_PHASES, NIST_IR_TIER,
  SANS_PICERL_META, SANS_PICERL, SANS_PICERL_NOTE,
  D3FEND_META, D3FEND_GROUPS, D3FEND_TIER,
  INTEL_CYCLE_META, INTEL_CYCLE, F3EAD_META, F3EAD_STEPS, INTEL_TIER,
  TLP_META, TLP_MARKINGS, TLP_RULES, ADMIRALTY_META, ADMIRALTY_RELIABILITY, ADMIRALTY_CREDIBILITY, ADMIRALTY_USAGE,
  STRIDE_META, STRIDE_THREATS,
  CVSS_META, CVSS_BANDS, CVSS_NOTES,
  HUNTING_META, PEAK_PHASES, PEAK_HUNT_TYPES, HMM_LEVELS,
  TOOLKIT_SECTIONS,
} from '@/lib/soc/frameworks-extra'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { TollConsole, FrameworkDrill } from './framework-exercises'
import { CrossFrameworkMapper, PyramidRetoolSimulator, CvssPriorityCalculator } from './frameworks-advanced-widgets'
import {
  GlobalFrameworkSearch,
  AttackChainBuilder,
  DiamondChainVisualizer,
  D3fendCountermeasureMatrix,
  TlpMixingChecker,
  AdmiraltyCombiner,
  UkcFlowDiagram,
} from './frameworks-studio-widgets'
import {
  buildAttackNavigatorLayer,
  type FrameworkSearchEntry,
} from '@/lib/soc/frameworks-studio'
import {
  emptyFrameworksProgress,
  parseFrameworksProgress,
  readFrameworksProgressRaw,
  subscribeFrameworksProgress,
  writeFrameworksProgress,
  type FrameworksProgress,
} from '@/lib/soc/frameworks-advanced'
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type {  FrameworkTutorData  } from '@/lib/soc/ai-task-types'
import { TRAINING_CATEGORIES, difficultySpec, lengthSpec, modeSpec } from '@/lib/soc/training/types'
import { levelsForKey } from '@/lib/soc/shared/level-fit'
import type { AnalystLevel, TrainingSelection } from '@/lib/soc/training/types'
import { launchTrainingScenario } from '@/lib/soc/training/launch-client'
import {
  Milestone, Network, Search, ChevronDown, Target, Layers, Route, ShieldAlert,
  Sparkles, BookOpen, Table2, Play, Diamond, Triangle, Wrench, Award, Loader2, ArrowRight,
  Copy, Check, RotateCcw, Download,
} from 'lucide-react'

const TOOLKIT_EXAMPLES: Record<string, { plain: string; example: string; useWhen: string }> = {
  diamond: {
    plain: 'Connects four sides of every single alert: Who (Adversary), Tool (Capability), Server/IP (Infrastructure), and Target (Victim).',
    example: 'One beacon alert links: Unknown crew → th.exe hash → 198.51.100.77 → FRT-APP-02. Pivot any corner to find related alerts.',
    useWhen: 'Pivoting from one clue to scope an entire campaign.',
  },
  pyramid: {
    plain: 'Ranks indicators by how painful it is for an attacker to change them — hashes at the bottom (easy), behaviors/TTPs at the top (hard).',
    example: 'Blocking a file hash fails the second malware is rebuilt; detecting "Office spawns encoded PowerShell" catches every rebuild.',
    useWhen: 'Choosing whether to write a quick block or a lasting detection rule.',
  },
  ukc: {
    plain: 'Modern 18-step upgrade to the 7-stage Kill Chain grouped into IN (get access), THROUGH (move inside), and OUT (steal/impact).',
    example: 'Pass 1 enters by phish; Pass 2 loops back through Delivery internally via SMB with stolen credentials — something the 7-stage chain cannot show.',
    useWhen: 'Documenting multi-stage intrusions that loop or pivot internally.',
  },
  'nist-csf': {
    plain: 'Leadership-level map of a whole security program across 6 functions: Govern, Identify, Protect, Detect, Respond, Recover.',
    example: 'SIEM rules live in Detect; patching sits in Protect; incident playbooks sit in Respond; clean backups sit in Recover.',
    useWhen: 'Explaining SOC coverage and gaps to managers or auditors.',
  },
  'nist-ir': {
    plain: 'The official 4-phase incident response playbook: Prepare → Detect & Analyze → Contain/Eradicate/Recover → Post-Incident Activity.',
    example: 'Confirming a live beacon puts you in Detect & Analyze; isolating the host and removing the scheduled task completes Containment & Eradication.',
    useWhen: 'Running a real incident from first alert to lessons learned.',
  },
  picerl: {
    plain: 'SANS 6-step IR checklist: Preparation, Identification, Containment, Eradication, Recovery, Lessons Learned.',
    example: 'Disabling the VPN account contained access, but skipping Eradication left the scheduled task alive — beacons kept running for 9 days.',
    useWhen: 'Checking you did not skip a step during a stressful shift.',
  },
  d3fend: {
    plain: 'The defensive partner to MITRE ATT&CK: maps concrete countermeasures (harden, detect, isolate, evict) directly to attack techniques.',
    example: 'Against T1059.001 PowerShell abuse, D3FEND recommends Script Execution Analysis (detect) and Execution Isolation (contain).',
    useWhen: 'Turning an ATT&CK finding into concrete remediation actions.',
  },
  'intel-cycle': {
    plain: 'Turns raw noisy data into usable decisions through 6 repeating steps: Direction, Collection, Processing, Analysis, Dissemination, Feedback.',
    example: 'SOC asks "are we targeted by QR phishing?" → CTI collects feeds, filters false clues, briefs analysts, and tunes rules based on hits.',
    useWhen: 'Building or reviewing a threat intelligence brief.',
  },
  tlp: {
    plain: 'Traffic Light Protocol 2.0 sets who is allowed to read a report: RED (named people), AMBER+STRICT (your org only), AMBER (org+clients), GREEN (community), CLEAR (public).',
    example: 'If your internal report quotes one TLP:RED line from a partner, the entire document becomes TLP:RED unless they approve downgrading it.',
    useWhen: 'Sharing IOCs, post-mortems, or advisories inside or outside your org.',
  },
  admiralty: {
    plain: 'Grades intel with two honest tags: Source Reliability (A=proven reliable to F=unknown) and Info Credibility (1=confirmed to 6=unknown).',
    example: 'An unverified anonymous forum post about an exploit is rated E4 — never write it in a CISO brief as if it were A1 confirmed fact.',
    useWhen: 'Separating solid telemetry from rumors in threat intel.',
  },
  stride: {
    plain: 'Breaks security threats into 6 broken properties: Spoofing, Tampering, Repudiation, Info Disclosure, Denial of Service, Elevation of Privilege.',
    example: 'Clearing Windows Security logs breaks Repudiation (the audit trail is gone); an API showing another customer’s invoice breaks Info Disclosure.',
    useWhen: 'Reviewing a new app, API, or alert to name what actually broke.',
  },
  cvss: {
    plain: 'Scores how severe a flaw is in theory (0.0–10.0) — always combine it with Exposure, Asset Value, EPSS, and CISA KEV before patching.',
    example: 'A 7.1 internet-facing VPN flaw on CISA KEV gets patched tonight before a 9.8 bug sitting on an isolated offline lab server.',
    useWhen: 'Deciding which vulnerabilities deserve emergency patching first.',
  },
  peak: {
    plain: 'Splunk’s 3-step hunting framework (Prepare, Execute, Act with Knowledge) with 3 hunt types: Hypothesis, Baseline, and Model-Assisted.',
    example: 'Hypothesis: "Attackers hide persistence in scheduled tasks." Query 4698 events, rule out IT tickets, then convert real finds into alerts.',
    useWhen: 'Proactively hunting for threats that did not trigger an alert.',
  },
  hmm: {
    plain: 'Hunting Maturity Model (HMM0–HMM4) measures how ready your SOC is to hunt — from relying only on alerts (0) to automating hunts (4).',
    example: 'A team with centralized logs but no repeatable hunt notebooks is usually HMM1/HMM2; writing scheduled hunts moves it to HMM3.',
    useWhen: 'Planning how to level up a SOC team’s detection and hunting maturity.',
  },
}

/* ---------------- small building blocks ---------------- */

const FRAMEWORKS_PROGRESS_KEY = 'soc-frameworks-progress-v1'
type FrameworkProgress = Record<string, number>

const TOOLKIT_DRILL_FOR: Partial<Record<string, string>> = {
  ukc: 'ukc-sequence',
  picerl: 'picerl-seq',
  cvss: 'cvss-priority',
  d3fend: 'd3fend-match',
  peak: 'peak-hunt',
  'intel-cycle': 'intel-cycle',
  tlp: 'tlp-handling',
  admiralty: 'admiralty-rate',
  stride: 'stride-class',
}

function readFrameworkProgress(): FrameworkProgress {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(FRAMEWORKS_PROGRESS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: FrameworkProgress = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.max(0, Math.min(100, Math.round(v)))
    }
    return out
  } catch {
    return {}
  }
}

function writeFrameworkProgress(next: FrameworkProgress) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(FRAMEWORKS_PROGRESS_KEY, JSON.stringify(next))
  } catch {
    /* ignore storage quota / private mode */
  }
}

function MasteryBadge({ score, compact }: { score: number; compact?: boolean }) {
  const tone = score >= 80
    ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text'
    : score >= 50
      ? 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh'
      : 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 text-sd-sevcrit-soft'
  return (
    <span className={cn('inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold', tone)}>
      <Award className="h-2.5 w-2.5" />
      {compact ? `${score}%` : score >= 80 ? `mastered ${score}%` : `best ${score}%`}
    </span>
  )
}

const TIER_TONE: Record<AnalystLevel, string> = {
  L1: 'text-sd-mint-text border-sd-mint/40 bg-sd-mint/5',
  L2: 'text-sd-sevhigh border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/5',
  L3: 'text-sd-cobalt-fixed-text border-sd-cobalt/40 bg-sd-cobalt/5',
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold', className ?? 'border-sd-line bg-sd-surface/80 text-sd-sec')}>{children}</span>
}

function Block({ title, items, tone }: { title: string; items: string[]; tone?: string }) {
  if (!items.length) return null
  return (
    <div>
      <div className={cn('mb-1 text-[10px] font-bold uppercase tracking-wider', tone ?? 'text-sd-sec-mid')}>{title}</div>
      <ul className="space-y-0.5">
        {items.map((x, i) => (
          <li key={i} className="flex gap-1.5 text-[11px] leading-snug text-sd-sec-strong">
            <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-sd-cobalt-deep/70" aria-hidden />{x}
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ---------------- technique ↔ platform-template mapping ---------------- */

interface TemplateRef { key: string; title: string; severity: string; source: string }

function useTemplateIndex(): Map<string, TemplateRef[]> {
  // v60 P1.1: the template catalogue is served by the platform (see
  // /api/soc/catalogue) — nothing about the 98 templates, least of all
  // their ground truths, ships in client JS anymore
  const catalogue = useSoc((s) => s.catalogue)
  return useMemo(() => {
    const idx = new Map<string, TemplateRef[]>()
    const put = (id: string, ref: TemplateRef) => {
      const arr = idx.get(id) ?? []
      arr.push(ref)
      idx.set(id, arr)
    }
    for (const t of catalogue?.templates ?? []) {
      const ref: TemplateRef = { key: t.key, title: t.title, severity: t.severity, source: t.source }
      put(t.mitreId, ref)
      const base = t.mitreId.split('.')[0]
      if (base !== t.mitreId) put(base, ref)
    }
    return idx
  }, [catalogue])
}

function trainSelectionFor(key: string): TrainingSelection {
  const meta = metaForKey(key)
  const cats = TRAINING_CATEGORIES
    .filter((c) => (meta ? c.systemCategories.includes(meta.category) : false) || c.templateKeys.includes(key))
    .map((c) => c.id)
  const fit = levelsForKey(key)
  const level: AnalystLevel = fit[0] ?? 'L1'
  return {
    level,
    mode: 'guided',
    categories: cats.slice(0, 2),
    difficulty: 'standard',
    length: 'standard',
    skills: [],
    pathId: undefined,
    templateKey: key,
    autoStart: true,
  }
}

/* ---------------- tab 1 — Cyber Kill Chain ---------------- */

const STAGE_QUICK_EXAMPLES: Record<number, {
  simple: string
  visibility: string
  sampleLabel: string
  sampleLog: string
  takeaway: string
}> = {
  1: {
    simple: 'The attacker studies you from outside before touching anything inside.',
    visibility: 'Mostly outside your logs',
    sampleLabel: 'Example — DNS / Firewall scan log',
    sampleLog: '2026-03-01 02:11:04Z firewall DENY src=198.51.100.44 -> 10.0.0.10:22,80,443,3389 (412 probes in 90s)\n2026-03-01 02:14:22Z dns QUERY vpn.meridian.example, admin.meridian.example, mail.meridian.example NXDOMAIN x64',
    takeaway: 'Seeing a scan means someone looked — NOT that they broke in yet.',
  },
  2: {
    simple: 'The attacker builds the trap (macro, fake installer, or link) on their own computer.',
    visibility: 'Attacker-side (rarely logged)',
    sampleLabel: 'Example — Build artifact found later during IR',
    sampleLog: 'File: Q4_board_summary.xlsm (SHA-256: 9f86...a31c)\nMacro stream: Auto_Open() -> CreateObject("WScript.Shell").Run "powershell -enc SQBFAFgA..."\nCompile/Save timestamp: 2026-03-03 18:40:11Z',
    takeaway: 'You almost never see Weaponization live — you reconstruct it after recovering the file.',
  },
  3: {
    simple: 'The attacker sends the trap into your company by email, web link, USB, or exposed app.',
    visibility: 'Visible in Email, Proxy & WAF',
    sampleLabel: 'Example — Email gateway delivery log',
    sampleLog: 'From: ceo@merid1an-freight.example (Return-Path: bounce@bulk-mail.example)\nTo: j.alvarez@meridian-freight.example | Subject: Urgent Q4 Board Summary\nSPF=fail DKIM=none DMARC=fail | Attachment: Q4_board_summary.xlsm (Delivered)',
    takeaway: 'Scope EVERY recipient who received it — finding one mailbox is never the whole list.',
  },
  4: {
    simple: 'Something runs the malicious code — either a person clicks, or a software bug is triggered.',
    visibility: 'Visible in EDR & Sysmon',
    sampleLabel: 'Example — Endpoint process tree (Sysmon EID 1)',
    sampleLog: 'ParentImage: C:\\Program Files\\Microsoft Office\\EXCEL.EXE\nImage:       C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe\nCommandLine: powershell.exe -nop -w hidden -enc JABjAD0ATgBlAHcA...',
    takeaway: 'Office apps (Word/Excel) spawning PowerShell or cmd.exe is one of the highest-signal alerts in SOC work.',
  },
  5: {
    simple: 'The attacker drops a foothold so they stay inside even after a reboot or logout.',
    visibility: 'Visible in Registry & Tasks',
    sampleLabel: 'Example — Windows Scheduled Task (Security 4698)',
    sampleLog: 'EventID: 4698 | Host: FRT-APP-02 | User: j.alvarez\nTaskName: \\Updates\\TollHelper | Trigger: Every 5 minutes\nAction: C:\\Users\\j.alvarez\\AppData\\Roaming\\th\\th.exe',
    takeaway: 'Killing a user session is NOT enough — if you miss persistence, the attacker comes right back.',
  },
  6: {
    simple: 'The infected machine calls home regularly to receive attacker commands.',
    visibility: 'Visible in Proxy, DNS & NetFlow',
    sampleLabel: 'Example — Proxy beacon pattern',
    sampleLog: 'POST https://updates-cdn.example/api/sync (198.51.100.77:443) ~2.1 KB\n02:41:02Z · 02:42:05Z · 02:43:01Z · 02:44:09Z · 02:45:03Z (every 60s ± 12s)\nProcess: th.exe (parent: svchost.exe -s Schedule)',
    takeaway: 'Human browsing is bursty; malware check-ins tick on a steady timer to one destination.',
  },
  7: {
    simple: 'The attacker completes their actual goal: steal data, dump passwords, or encrypt files.',
    visibility: 'Visible in EDR, File & Egress logs',
    sampleLabel: 'Example — Staging & credential-dump attempt',
    sampleLog: '03:52:10Z EDR BLOCKED: powershell.exe -> comsvcs.dll MiniDump lsass.exe\n04:47:19Z Sysmon EID 11: Created C:\\Users\\j.alvarez\\Temp\\freight-rates.7z (212 MB)\n04:00–06:30Z NetFlow: EGRESS COLLECTOR GAP (exfil unproven)',
    takeaway: 'Staging a zip file proves collection — NOT exfiltration. Check egress logs honestly before claiming theft.',
  },
}

function KillChainTab({ bestScore, onComplete, onStageVisit, initialStage }: { bestScore?: number; onComplete: (id: string, scorePct: number) => void; onStageVisit?: (stageN: number) => void; initialStage?: number }) {
  const [sel, setSel] = useState(() => (initialStage && initialStage >= 1 && initialStage <= 7 ? initialStage - 1 : 0))
  const stage = KILL_CHAIN_STAGES[sel]
  const qex = STAGE_QUICK_EXAMPLES[stage.n]
  const bridge = KILL_CHAIN_BRIDGE.find((b) => b.stage === stage.stage)
  const primaryTactic = bridge?.tactics[0] ? ATTACK_TACTICS.find((t) => t.name === bridge.tactics[0]) : undefined
  const pickStage = (idx: number) => {
    setSel(idx)
    const next = KILL_CHAIN_STAGES[idx]
    if (next) onStageVisit?.(next.n)
  }

  return (
    <div className="space-y-4">
      {/* connected 7-stage step flow */}
      <div className="overflow-x-auto pb-1">
        <div className="flex min-w-[760px] items-stretch gap-1.5">
          {KILL_CHAIN_STAGES.map((s, i) => {
            const active = sel === i
            return (
              <div key={s.stage} className="flex flex-1 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => pickStage(i)}
                  className={cn(
                    'press flex h-full w-full flex-col justify-between rounded-lg border px-2.5 py-2 text-left transition-all',
                    active
                      ? 'border-sd-cobalt-btn bg-sd-cobalt-btn text-sd-on-cobalt shadow-sm'
                      : 'border-sd-line bg-sd-surface/60 text-sd-ink hover:border-sd-cobalt/50 hover:bg-sd-surface',
                  )}
                >
                  <span className={cn('font-mono text-[10px] font-black', active ? 'text-sd-on-cobalt/80' : 'text-sd-sec-dim')}>STEP {s.n}</span>
                  <span className="mt-0.5 text-[11px] font-bold leading-tight">{s.stage}</span>
                </button>
                {i < KILL_CHAIN_STAGES.length - 1 ? <ArrowRight className="h-3 w-3 shrink-0 text-sd-sec-dim" aria-hidden /> : null}
              </div>
            )
          })}
        </div>
      </div>

      {/* clean stage learning card: simple summary + real log example FIRST */}
      <div className="space-y-4 rounded-xl border border-sd-line bg-sd-surface/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line/70 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sd-cobalt-btn font-mono text-xs font-black text-sd-on-cobalt">{stage.n}</span>
            <div>
              <h3 className="text-base font-black text-sd-ink">{stage.stage}</h3>
              {qex ? <p className="text-xs text-sd-sec">{qex.simple}</p> : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {qex ? <Chip className="border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text">{qex.visibility}</Chip> : null}
            {bridge?.tactics.map((t) => <Chip key={t} className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text">ATT&amp;CK: {t}</Chip>)}
          </div>
        </div>

        {/* real simulated log example right up front */}
        {qex ? (
          <div className="overflow-hidden rounded-lg border border-sd-cobalt/30 bg-sd-base/80">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line/70 bg-sd-cobalt/[0.06] px-3 py-1.5">
              <span className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-sd-cobalt-text">
                <Play className="h-3 w-3" /> {qex.sampleLabel}
              </span>
              <span className="text-[10px] text-sd-sec-dim">SIMULATED teaching snippet</span>
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap px-3 py-2.5 font-mono text-[11px] leading-relaxed text-sd-ink-2">{qex.sampleLog}</pre>
            <div className="border-t border-sd-line/60 bg-sd-mint/[0.05] px-3 py-1.5 text-[11px] text-sd-sec-strong">
              <span className="font-bold text-sd-mint-text">Key lesson:</span> {qex.takeaway}
            </div>
          </div>
        ) : null}

        {/* worked story (CRIMSON TOLL) lifted ABOVE dense bullet checklists */}
        {stage.workedExample ? (
          <div className="rounded-lg border border-sd-mint/25 bg-sd-mint/[0.04] p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-wider text-sd-mint-text">
                <BookOpen className="h-3.5 w-3.5" /> Story walkthrough — CRIMSON TOLL, stage {stage.n}
              </span>
              <span className="text-[10px] text-sd-sec-mid">same fictional attack tracked across all 7 stages</span>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <Block title="What happened" items={stage.workedExample.example} tone="text-sd-ink-2" />
              <Block title="Techniques used" items={stage.workedExample.techniques} tone="text-sd-cobalt-text" />
              <Block title="How defenders saw it" items={stage.workedExample.detectionNotes} tone="text-sd-mint-text" />
            </div>
          </div>
        ) : null}

        {/* clean grouped reference checklists */}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-3 rounded-lg border border-sd-line bg-sd-base/50 p-3">
            <Block title="Common attacker moves" items={stage.behaviors} />
            <Block title="Logs & proof to check" items={stage.evidence} tone="text-sd-cobalt-text" />
          </div>
          <div className="space-y-3 rounded-lg border border-sd-line bg-sd-base/50 p-3">
            <Block title="How to catch it" items={stage.detection} tone="text-sd-mint-text" />
            <Block title="Normal activity that looks similar (false-alarm traps)" items={stage.benignLookalikes} tone="text-sd-sevhigh" />
          </div>
        </div>

        <details className="rounded-lg border border-sd-line bg-sd-base/40 p-3">
          <summary className="cursor-pointer text-[11px] font-bold text-sd-ink hover:text-sd-cobalt-text">
            Analyst checklist: questions to ask, response &amp; limits
          </summary>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <Block title="Questions to ask" items={stage.investigationQuestions} tone="text-sd-cobalt-text" />
            <Block title="Response steps" items={stage.response} tone="text-sd-mint-text" />
            <Block title="What this cannot prove" items={stage.limitations} tone="text-sd-sevcrit" />
          </div>
        </details>

        {primaryTactic ? (
          <div className="grid gap-2 sm:grid-cols-3">
            {(['L1', 'L2', 'L3'] as AnalystLevel[]).map((l) => (
              <div key={l} className={cn('rounded-md border p-2.5', TIER_TONE[l])}>
                <div className="text-[10px] font-black">{l} on shift</div>
                <p className="mt-0.5 text-[10.5px] leading-snug text-sd-sec-strong">
                  {l === 'L1' ? primaryTactic.tier.l1 : l === 'L2' ? primaryTactic.tier.l2 : primaryTactic.tier.l3}
                </p>
              </div>
            ))}
          </div>
        ) : null}

        {/* prev / next stage navigation */}
        <div className="flex items-center justify-between border-t border-sd-line/70 pt-3">
          <button
            type="button"
            disabled={sel === 0}
            onClick={() => pickStage(Math.max(0, sel - 1))}
            className="rounded-md border border-sd-line bg-sd-base px-3 py-1.5 text-[11px] font-semibold text-sd-ink hover:border-sd-cobalt/50 disabled:opacity-40"
          >
            ← Previous stage
          </button>
          <span className="font-mono text-[10px] text-sd-sec-dim">Stage {stage.n} of {KILL_CHAIN_STAGES.length}</span>
          <button
            type="button"
            disabled={sel === KILL_CHAIN_STAGES.length - 1}
            onClick={() => pickStage(Math.min(KILL_CHAIN_STAGES.length - 1, sel + 1))}
            className="rounded-md border border-sd-cobalt-btn/40 bg-sd-cobalt/10 px-3 py-1.5 text-[11px] font-semibold text-sd-cobalt-text hover:bg-sd-cobalt/20 disabled:opacity-40"
          >
            Next stage →
          </button>
        </div>
      </div>

      {/* CRIMSON TOLL investigation console (v86: the classification
          quiz grew up — evidence triage → four-state classification →
          ATT&CK tagging → case verdicts, weighted scoring + debrief) */}
      {bestScore !== undefined ? (
        <div className="flex justify-end"><MasteryBadge score={bestScore} /></div>
      ) : null}
      <TollConsole onComplete={(pct) => onComplete('crimson-toll', pct)} />
    </div>
  )
}

/* ---------------- tab 2 — MITRE ATT&CK ---------------- */

function TechniqueCard({ tech, open, onToggle, templateIdx }: {
  tech: AttackTechnique; open: boolean; onToggle: () => void
  templateIdx: Map<string, TemplateRef[]>
}) {
  const setTrainingPreset = useSoc((s) => s.setTrainingPreset)
  const setView = useSoc((s) => s.setView)
  const pushNotif = useSoc((s) => s.pushNotif)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState(false)
  // v42: AI technique tutor — plain-English + per-tier on-shift usage
  const tutor = useAiTask<FrameworkTutorData>('framework-tutor')
  const refs = templateIdx.get(tech.id) ?? []

  const copyId = (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      void navigator.clipboard?.writeText(tech.id)
      setCopiedId(true)
      window.setTimeout(() => setCopiedId(false), 1400)
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className={cn('rounded-lg border transition-all', open ? 'border-sd-cobalt-deep/40 bg-sd-cobalt-deep/5' : 'card-hover border-sd-line bg-sd-surface/40')}>
      <div className="flex w-full items-center gap-2 p-2.5 text-left">
        <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="font-mono text-[10px] font-black text-sd-cobalt-deep/90">{tech.id}</span>
          <span className="truncate text-[11px] font-bold text-sd-ink">{tech.name}</span>
          <span className="ml-auto flex shrink-0 items-center gap-1.5">
            {tech.killChain.map((k) => <Chip key={k}>{k}</Chip>)}
            {refs.length ? <Chip className="border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text">{refs.length} alert{refs.length > 1 ? 's' : ''}</Chip> : null}
          </span>
        </button>
        <button
          type="button"
          onClick={copyId}
          title={`Copy ${tech.id}`}
          aria-label={`Copy ATT&CK ID ${tech.id}`}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-sd-line bg-sd-base/60 text-sd-sec hover:border-sd-cobalt/50 hover:text-sd-cobalt-text"
        >
          {copiedId ? <Check className="h-3 w-3 text-sd-mint-text" /> : <Copy className="h-3 w-3" />}
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-label={open ? `Collapse ${tech.id}` : `Expand ${tech.id}`}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-sd-sec-mid hover:text-sd-ink"
        >
          <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
        </button>
      </div>
      {open ? (
        <div className="space-y-3 border-t border-sd-line/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-sd-sec-strong">{tech.what}</p>
            <AiButton onClick={() => void tutor.run({ techniqueId: tech.id })} busy={tutor.busy} label="AI tutor" className="h-7" />
          </div>

          {/* v42: AI technique tutor panel */}
          {tutor.data || tutor.error ? (
            <AiPanel
              title={`AI tutor — ${tech.id}`}
              busy={tutor.busy}
              error={tutor.error}
              source={tutor.source}
              onRetry={() => void tutor.run({ techniqueId: tech.id })}
              onClose={tutor.clear}
              note="behavior-first, tier-aware"
            >
              {tutor.data ? (
                <div className="space-y-2">
                  <p className="text-[11px] leading-relaxed text-sd-sec-strong">{tutor.data.plain}</p>
                  <div className="grid gap-1.5 sm:grid-cols-3">
                    {([['L1', tutor.data.onShift.l1, 'text-sd-mint-text border-sd-mint/40 bg-sd-mint/5'], ['L2', tutor.data.onShift.l2, 'text-sd-sevhigh border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/5'], ['L3', tutor.data.onShift.l3, 'text-sd-cobalt-fixed-text border-sd-cobalt/40 bg-sd-cobalt/5']] as const).map(([tier, text, tone]) => (
                      <div key={tier} className={cn('rounded border px-2 py-1.5', tone)}>
                        <div className="font-mono text-[9px] font-bold uppercase tracking-wider">{tier}</div>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-sd-sec-strong/90">{text}</p>
                      </div>
                    ))}
                  </div>
                  {tutor.data.detect.length ? (
                    <div>
                      <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">detection angles</span>
                      <ul className="mt-1 space-y-1">
                        {tutor.data.detect.map((d, i) => (
                          <li key={i} className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-sd-sec">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sd-mint" /> {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  <p className="text-[10px] leading-relaxed text-sd-cobalt-btn-deep dark:text-sd-cobalt-text/90">{tutor.data.here}</p>
                </div>
              ) : null}
            </AiPanel>
          ) : null}
          <div className="grid gap-3 md:grid-cols-2">
            <Block title="Data sources" items={tech.sources} tone="text-sd-cobalt-deep/90" />
            <Block title="Detection advice" items={tech.detection} tone="text-sd-mint/90" />
            <Block title="Benign lookalikes" items={tech.lookalikes} tone="text-sd-sevhigh/90" />
            <div>
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-mid/90">Practise this exact alert</div>
              {refs.length ? (
                <div className="space-y-1">
                  {refs.map((r) => {
                    const isBusy = busyKey === r.key
                    return (
                      <div key={r.key} className="flex items-center gap-1.5 rounded border border-sd-line bg-sd-base/60 px-2 py-1.5">
                        <span className={cn('shrink-0 rounded px-1 py-px font-mono text-[8.5px] font-bold',
                          r.severity === 'Critical' ? 'bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft' : r.severity === 'High' ? 'bg-sd-orange-btn/15 text-sd-orange-ink' : 'bg-sd-line text-sd-sec')}>{r.severity}</span>
                        <span className="min-w-0 flex-1 truncate text-[10.5px] text-sd-sec-strong" title={r.title}>{r.title}</span>
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          title={`Launch Training Lab directly on "${r.title}"`}
                          onClick={() => {
                            setBusyKey(r.key)
                            void launchTrainingScenario(
                              trainSelectionFor(r.key),
                              { setTrainingPreset, setView, pushNotif, label: r.title },
                            ).finally(() => setBusyKey(null))
                          }}
                          className="press inline-flex shrink-0 items-center gap-1 rounded bg-sd-cobalt-btn px-2 py-0.5 text-[9.5px] font-bold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep disabled:opacity-60">
                          {isBusy ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Play className="h-2.5 w-2.5" />}
                          {isBusy ? 'Starting…' : 'Train'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              ) : <p className="text-[10px] text-sd-sec-mid">No template in this simulator exercises {tech.id} yet — read the detection advice as your hunt hypothesis.</p>}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function AttackTab({ bestScore, onComplete, initialTechId }: { bestScore?: number; onComplete: (id: string, scorePct: number) => void; initialTechId?: string }) {
  const [q, setQ] = useState('')
  const [tactic, setTactic] = useState<string>('all')
  const [onlyWithAlerts, setOnlyWithAlerts] = useState(false)
  const [open, setOpen] = useState<string | null>(initialTechId ?? null)
  const templateIdx = useTemplateIndex()

  const exportNavigatorLayer = () => {
    const counts: Record<string, number> = {}
    for (const tech of ATTACK_TECHNIQUES) {
      counts[tech.id] = (templateIdx.get(tech.id) ?? []).length
    }
    const layer = buildAttackNavigatorLayer(ATTACK_TECHNIQUES, counts, ATTACK_META.version)
    try {
      const blob = new Blob([JSON.stringify(layer, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `blueteamdeck-attack-${ATTACK_META.version}-navigator-layer.json`
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      // Ignore environments blocking Blob downloads
    }
  }

  const tacticStats = useMemo(() => {
    return ATTACK_TACTICS.map((tac) => {
      const techs = techniquesForTactic(tac.name)
      const uniqueKeys = new Set<string>()
      for (const tech of techs) {
        for (const ref of templateIdx.get(tech.id) ?? []) uniqueKeys.add(ref.key)
      }
      return { tactic: tac, techCount: techs.length, alertCount: uniqueKeys.size }
    })
  }, [templateIdx])

  const query = q.trim().toLowerCase()
  const filtered = ATTACK_TECHNIQUES.filter((t) => {
    if (tactic !== 'all' && t.tactic !== tactic) return false
    if (onlyWithAlerts && !(templateIdx.get(t.id)?.length)) return false
    if (!query) return true
    return t.id.toLowerCase().includes(query) || t.name.toLowerCase().includes(query)
      || t.what.toLowerCase().includes(query) || t.tactic.toLowerCase().includes(query)
  })
  const tacticsShown = ATTACK_TACTICS.filter((t) => filtered.some((x) => x.tactic === t.name))

  return (
    <div className="space-y-3">
      {/* intro + search */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Network className="h-4 w-4 text-sd-cobalt-text" />
          <h3 className="text-sm font-black text-sd-ink">MITRE ATT&amp;CK Enterprise — the tactics &amp; techniques catalog</h3>
          <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">{ATTACK_META.version} · {ATTACK_META.released}</Chip>
          <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">{ATTACK_TACTICS.length} tactics</Chip>
          <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">{ATTACK_META.techniques} techniques in the live matrix</Chip>
          <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">{ATTACK_META.subTechniques} sub-techniques</Chip>
          <Chip className="border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text">{ATTACK_TECHNIQUES.length} curated &amp; taught here</Chip>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-sd-sec">
          ATT&amp;CK does not describe an attack ORDER — it names WHAT an attacker can do and HOW to see it. Tactics answer “what is the attacker trying to achieve right now?”, techniques answer “how, exactly?”. Every alert in this simulator carries its technique tag (e.g. <span className="font-mono text-sd-cobalt-text">T1566.001</span>) — the cards below cross-link each technique to the platform alerts that exercise it.
        </p>
        <p className="mt-1.5 rounded-md border border-sd-cobalt/20 bg-sd-cobalt/5 px-2 py-1.5 text-[10px] leading-snug text-sd-sec-mid">
          <span className="font-bold text-sd-cobalt-text/90">Live-matrix numbers — verified {ATTACK_META.verifiedOn} against {ATTACK_META.source} (ATT&amp;CK {ATTACK_META.version}, released {ATTACK_META.released}).</span> Since v19 (April 2026) the former <span className="font-semibold text-sd-sec-strong">Defense Evasion</span> tactic is two: <span className="font-semibold text-sd-sec-strong">Stealth (TA0005)</span> — hiding in plain sight, masquerading, obfuscation — and <span className="font-semibold text-sd-sec-strong">Defense Impairment (TA0112)</span> — breaking security tools, logs and trust controls. The {ATTACK_TECHNIQUES.length} techniques below are this platform&rsquo;s curated teaching set: every one of the {ATTACK_META.techniques} in the live matrix is fair game on shift.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="flex min-w-[200px] flex-1 items-center gap-1.5 rounded-md border border-sd-line bg-sd-base/60 px-2 py-1.5">
            <Search className="h-3.5 w-3.5 text-sd-sec-mid" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search technique id, name or keyword — try 'beacon' or 'T1110'"
              className="w-full bg-transparent text-[11px] text-sd-ink-2 outline-none placeholder:text-sd-sec-dim" />
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={onlyWithAlerts}
            onClick={() => setOnlyWithAlerts((v) => !v)}
            className={cn(
              'shrink-0 rounded-md border px-2.5 py-1.5 text-[10.5px] font-bold transition-all',
              onlyWithAlerts
                ? 'border-sd-mint/50 bg-sd-mint/15 text-sd-mint-text'
                : 'border-sd-line bg-sd-base/60 text-sd-sec-strong hover:border-sd-mint/40',
            )}
          >
            Has live alerts{onlyWithAlerts ? ' · ON' : ''}
          </button>
          {tactic !== 'all' ? (
            <button
              type="button"
              onClick={() => setTactic('all')}
              className="shrink-0 rounded-md border border-sd-line bg-sd-base/60 px-2.5 py-1.5 text-[10.5px] font-semibold text-sd-sec hover:text-sd-ink"
            >
              Show all tactics
            </button>
          ) : null}
        </div>

        {/* 15-tactic coverage heatmap */}
        <div className="mt-3">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <span className="font-bold uppercase tracking-wider text-sd-cobalt-text">Tactic Coverage Heatmap — click any tile to filter</span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sd-sec-dim">techniques taught · linked live alerts</span>
              <button
                type="button"
                onClick={exportNavigatorLayer}
                title="Download MITRE ATT&CK Navigator v4.5 JSON layer"
                className="inline-flex items-center gap-1 rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-0.5 text-[9.5px] font-bold text-sd-cobalt-text hover:bg-sd-cobalt/20"
              >
                <Download className="h-3 w-3" /> Export Navigator JSON
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-5">
            {tacticStats.map(({ tactic: t, techCount, alertCount }) => {
              const active = tactic === t.name
              const heatTone = active
                ? 'border-sd-cobalt-btn bg-sd-cobalt-btn text-sd-on-cobalt shadow-sm'
                : alertCount >= 10
                  ? 'border-sd-mint/45 bg-sd-mint/15 text-sd-ink hover:border-sd-mint'
                  : alertCount >= 1
                    ? 'border-sd-cobalt/35 bg-sd-cobalt/10 text-sd-ink hover:border-sd-cobalt'
                    : 'border-sd-line bg-sd-base/50 text-sd-sec hover:border-sd-cobalt/40'
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTactic(active ? 'all' : t.name)}
                  title={`${t.id} — ${t.goal}`}
                  className={cn('rounded-md border px-2 py-1.5 text-left transition-all', heatTone)}
                >
                  <div className={cn('font-mono text-[9px] font-bold', active ? 'text-sd-on-cobalt/80' : 'text-sd-sec-dim')}>{t.id}</div>
                  <div className="truncate text-[10.5px] font-bold leading-tight">{t.name}</div>
                  <div className={cn('mt-1 flex items-center justify-between font-mono text-[9px]', active ? 'text-sd-on-cobalt/90' : 'text-sd-sec-mid')}>
                    <span>{techCount} tech</span>
                    <span className={cn('font-bold', active ? 'text-sd-on-cobalt' : alertCount > 0 ? 'text-sd-mint-text' : 'text-sd-sec-dim')}>
                      {alertCount} alerts
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* tactics with techniques */}
      {tacticsShown.map((tac) => {
        const techs = techniquesForTactic(tac.name).filter((t) => filtered.includes(t))
        return (
          <div key={tac.id} className="rounded-lg border border-sd-line bg-sd-surface/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-black text-sd-cobalt-fixed-text">{tac.id}</span>
              <h4 className="text-xs font-black text-sd-ink">{tac.name}</h4>
              <span className="text-[10px] font-semibold text-sd-sec-mid">— {tac.goal}</span>
              <div className="ml-auto flex gap-1">{tac.killChain.map((k) => <Chip key={k} className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text">{k}</Chip>)}</div>
            </div>
            <p className="mt-1 text-[10px] leading-snug text-sd-sec-mid">{tac.blurb}</p>
            <div className="mt-2 space-y-1.5">
              {techs.map((t) => (
                <TechniqueCard key={t.id} tech={t} open={open === t.id}
                  onToggle={() => setOpen(open === t.id ? null : t.id)} templateIdx={templateIdx} />
              ))}
            </div>
          </div>
        )
      })}
      {!tacticsShown.length ? <p className="py-6 text-center text-xs text-sd-sec-mid">No technique matches the current filter{q ? ` “${q}”` : ''}.</p> : null}

      {/* v86: from reading the catalog to naming behavior */}
      {bestScore !== undefined ? (
        <div className="flex justify-end"><MasteryBadge score={bestScore} /></div>
      ) : null}
      <FrameworkDrill id="attack-map" onComplete={(pct) => onComplete('attack-map', pct)} />
    </div>
  )
}

/* ---------------- tab 3 — Compare & Use ---------------- */

function CompareTab() {
  return (
    <div className="space-y-4">
      {/* interactive cross-framework scenario mapper */}
      <CrossFrameworkMapper />

      {/* interactive attack-chain & incident brief builder */}
      <AttackChainBuilder />

      {/* comparison table */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex items-center gap-2">
          <Table2 className="h-4 w-4 text-sd-cobalt-text" />
          <h3 className="text-sm font-black text-sd-ink">Kill Chain vs ATT&amp;CK — same intrusion, two lenses</h3>
        </div>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead>
              <tr className="border-b border-sd-line">
                <th className="py-1.5 pr-3 font-bold text-sd-sec-mid">Aspect</th>
                <th className="py-1.5 pr-3 font-bold text-sd-mint-text">Cyber Kill Chain</th>
                <th className="py-1.5 font-bold text-sd-sevhigh">MITRE ATT&amp;CK</th>
              </tr>
            </thead>
            <tbody>
              {FRAMEWORK_COMPARE.map((r) => (
                <tr key={r.aspect} className="border-b border-sd-line/50 align-top">
                  <td className="py-2 pr-3 font-bold text-sd-sec-strong">{r.aspect}</td>
                  <td className="py-2 pr-3 leading-snug text-sd-sec">{r.killChain}</td>
                  <td className="py-2 leading-snug text-sd-sec">{r.attack}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 rounded-md border border-sd-line bg-sd-base/60 p-2.5 text-[11px] leading-snug text-sd-sec-strong">
          <span className="font-bold text-sd-cobalt-text">The one-sentence version:</span> use the kill chain to STRUCTURE the story and ATT&amp;CK to NAME the behaviors — “the intrusion reached <em>Installation</em> (kill chain), implemented as <span className="font-mono text-sd-cobalt-text">T1053.005</span> Scheduled Task and <span className="font-mono text-sd-cobalt-text">T1547.001</span> Run Keys (ATT&amp;CK).” Neither model replaces evidence discipline: classify every stage Supported / Suspected / Not observed / Not applicable.
        </p>
      </div>

      {/* bridge */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex items-center gap-2">
          <Route className="h-4 w-4 text-sd-cobalt-fixed-text" />
          <h3 className="text-sm font-black text-sd-ink">Stage → tactic bridge</h3>
          <span className="text-[10px] text-sd-sec-mid">why each mapping is loose, and what that teaches</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {KILL_CHAIN_BRIDGE.map((b) => (
            <div key={b.stage} className="rounded-md border border-sd-line bg-sd-base/60 p-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-sd-ink-2">{b.stage}</span>
                <span className="text-sd-sec-dim">→</span>
                {b.tactics.map((t) => <Chip key={t} className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-fixed-text">{t}</Chip>)}
              </div>
              <p className="mt-1 text-[10px] leading-snug text-sd-sec-mid">{b.note}</p>
            </div>
          ))}
        </div>
      </div>

      {/* tier usage */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-sd-cobalt-text" />
          <h3 className="text-sm font-black text-sd-ink">How each tier works with the frameworks</h3>
        </div>
        <div className="mt-2 space-y-1.5">
          {TIER_USAGE.map((u, i) => {
            const lvl = (['L1', 'L2', 'L3'] as AnalystLevel[])[i]
            return (
              <div key={u.tier} className={cn('rounded-md border p-2.5', TIER_TONE[lvl])}>
                <div className="flex items-center gap-2 text-[11px] font-black">
                  <ShieldAlert className="h-3.5 w-3.5" /> {u.tier}
                </div>
                <div className="mt-1 grid gap-2 md:grid-cols-2">
                  <p className="text-[10px] leading-snug text-sd-sec-strong"><span className="font-bold text-sd-mint-text">Kill Chain:</span> {u.killChainUse}</p>
                  <p className="text-[10px] leading-snug text-sd-sec-strong"><span className="font-bold text-sd-sevhigh">ATT&amp;CK:</span> {u.attackUse}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* from alert to report */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-sd-mint-text" />
          <h3 className="text-sm font-black text-sd-ink">From alert to framework-mapped report</h3>
          <span className="text-[10px] text-sd-sec-mid">the four habits that make findings defensible</span>
        </div>
        <ol className="mt-2 space-y-1.5">
          {[
            ['Locate the stage', 'Name the kill-chain stage the alert belongs to — it tells you which QUESTION to investigate next (Delivery → who opened it; Installation → what persists; C2 → what talks out and why).'],
            ['Tag the technique', 'Attach the ATT&CK technique ID from the alert (this platform stamps one on every alert) and extend the tag set as you correlate related alerts.'],
            ['Classify honestly', 'Mark every stage Supported / Suspected / Not observed / Not applicable. "Not observed" is a finding, not a failure — it defines your blind spots.'],
            ['State residual risk', 'Close with what the evidence CANNOT establish (exfil unproven, recon invisible) — that is what separates a senior report from a summary.'],
          ].map(([h, d], i) => (
            <li key={i} className="flex gap-2 rounded-md border border-sd-line bg-sd-base/60 p-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sd-mint/15 font-mono text-[10px] font-black text-sd-mint-text">{i + 1}</span>
              <p className="text-[11px] leading-snug text-sd-sec-strong"><span className="font-bold text-sd-ink">{h}:</span> {d}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

/* ---------------- tab 4 — Diamond Model ---------------- */

function TierGrid({ lens }: { lens: { l1: string; l2: string; l3: string } }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-3">
      {(['L1', 'L2', 'L3'] as AnalystLevel[]).map((l) => (
        <div key={l} className={cn('rounded-md border p-2', TIER_TONE[l])}>
          <div className="text-[10px] font-black">{l} on shift</div>
          <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{lens[l.toLowerCase() as 'l1' | 'l2' | 'l3']}</p>
        </div>
      ))}
    </div>
  )
}

function DiamondTab({ bestScore, onComplete }: { bestScore?: number; onComplete: (id: string, scorePct: number) => void }) {
  const [sel, setSel] = useState(0)
  const [openEvent, setOpenEvent] = useState<string | null>(DIAMOND_WORKED[0]?.event ?? null)
  const vertex = DIAMOND_VERTICES[sel]

  return (
    <div className="space-y-4">
      {/* meta */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Diamond className="h-4 w-4 text-sd-cobalt-text" />
          <h3 className="text-sm font-black text-sd-ink">{DIAMOND_META.name}</h3>
          <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">{DIAMOND_META.type}</Chip>
          <span className="text-[10px] text-sd-sec-mid">{DIAMOND_META.origin}</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-sd-sec">
          Every intrusion event connects four vertices: an <span className="font-bold text-sd-ink-2">Adversary</span> deploys a <span className="font-bold text-sd-ink-2">Capability</span> over <span className="font-bold text-sd-ink-2">Infrastructure</span> against a <span className="font-bold text-sd-ink-2">Victim</span>. The model&apos;s superpower is not the picture — it is that ANY feature on ANY vertex pivots to every other vertex. One event = one diamond; an intrusion = a chain of diamonds linked by pivots.
        </p>
      </div>

      {/* interactive visual diamond */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-text">Visual map — click any corner to inspect pivots</span>
          <span className="text-[10px] text-sd-sec-dim">1 event = 1 diamond</span>
        </div>
        <div className="mx-auto max-w-[420px]">
          <svg viewBox="0 0 420 220" className="h-auto w-full" role="img" aria-label="Diamond Model of Intrusion Analysis connecting Adversary, Capability, Infrastructure, and Victim">
            <line x1="210" y1="36" x2="78" y2="110" className="stroke-sd-line-soft" strokeWidth="2" />
            <line x1="210" y1="36" x2="342" y2="110" className="stroke-sd-line-soft" strokeWidth="2" />
            <line x1="78" y1="110" x2="210" y2="184" className="stroke-sd-line-soft" strokeWidth="2" />
            <line x1="342" y1="110" x2="210" y2="184" className="stroke-sd-line-soft" strokeWidth="2" />
            <line x1="78" y1="110" x2="342" y2="110" className="stroke-sd-cobalt/40" strokeWidth="1.5" strokeDasharray="4 4" />
            <line x1="210" y1="36" x2="210" y2="184" className="stroke-sd-cobalt/40" strokeWidth="1.5" strokeDasharray="4 4" />
            {[
              { i: 0, x: 210, y: 28, label: DIAMOND_VERTICES[0]?.name ?? 'Adversary' },
              { i: 1, x: 78, y: 110, label: DIAMOND_VERTICES[1]?.name ?? 'Capability' },
              { i: 2, x: 342, y: 110, label: DIAMOND_VERTICES[2]?.name ?? 'Infrastructure' },
              { i: 3, x: 210, y: 192, label: DIAMOND_VERTICES[3]?.name ?? 'Victim' },
            ].map((node) => {
              const active = sel === node.i
              return (
                <g key={node.i} role="button" tabIndex={0} className="cursor-pointer focus:outline-none"
                  onClick={() => setSel(node.i)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(node.i) } }}>
                  <rect
                    x={node.x - 62} y={node.y - 18} width="124" height="36" rx="10"
                    className={active ? 'fill-sd-cobalt-btn stroke-sd-cobalt-btn' : 'fill-sd-base stroke-sd-line-soft hover:stroke-sd-cobalt'}
                    strokeWidth={active ? 2 : 1.5}
                  />
                  <text
                    x={node.x} y={node.y + 4} textAnchor="middle"
                    className={cn('text-[11px] font-bold', active ? 'fill-sd-on-cobalt' : 'fill-sd-ink')}
                  >
                    {node.label}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>

      {/* vertex rail */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {DIAMOND_VERTICES.map((v, i) => (
          <button key={v.id} onClick={() => setSel(i)}
            className={cn('press flex min-w-[140px] flex-1 items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-all',
              sel === i ? 'border-sd-cobalt-deep/50 bg-sd-cobalt-deep/10 shadow-sm' : 'card-hover border-sd-line bg-sd-surface/40')}>
            <Diamond className={cn('h-3.5 w-3.5', sel === i ? 'text-sd-cobalt-text' : 'text-sd-sec-dim')} />
            <span className="text-[11px] font-bold leading-tight text-sd-ink-2">{v.name}</span>
          </button>
        ))}
      </div>

      {/* vertex detail */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <h3 className="text-sm font-black text-sd-ink">{vertex.name}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-sd-sec-strong">{vertex.definition}</p>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <Block title="Questions a good analyst asks" items={vertex.questions} tone="text-sd-cobalt-deep/90" />
          <Block title="Where this vertex pivots" items={vertex.pivots} tone="text-sd-mint/90" />
        </div>
      </div>

      {/* pivot pairs */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex items-center gap-2">
          <Route className="h-4 w-4 text-sd-cobalt-fixed-text" />
          <h3 className="text-sm font-black text-sd-ink">The pivot questions — the method itself</h3>
          <span className="text-[10px] text-sd-sec-mid">walk these in every investigation</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {DIAMOND_PIVOT_PAIRS.map((p) => (
            <div key={`${p.from}-${p.to}`} className="flex flex-wrap items-baseline gap-x-2 rounded-md border border-sd-line bg-sd-base/60 p-2.5">
              <span className="text-[10px] font-black text-sd-cobalt-fixed-text">{p.from} → {p.to}</span>
              <span className="text-[11px] leading-snug text-sd-sec-strong">{p.question}</span>
            </div>
          ))}
        </div>
      </div>

      {/* interactive connected 5-event campaign pivot chain */}
      <DiamondChainVisualizer />

      {/* worked chain */}
      <div className="rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/5 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-sd-cobalt-fixed-text" />
          <h3 className="text-sm font-black text-sd-ink">Worked example — the CRIMSON TOLL campaign as a diamond chain</h3>
          <span className="text-[10px] text-sd-sec-mid">one intrusion, five linked diamonds</span>
        </div>
        <div className="mt-2 space-y-1.5">
          {DIAMOND_WORKED.map((e) => {
            const open = openEvent === e.event
            return (
              <div key={e.event} className={cn('rounded-md border transition-all', open ? 'border-sd-cobalt-mid/40 bg-sd-surface/80' : 'border-sd-line bg-sd-surface/60')}>
                <button onClick={() => setOpenEvent(open ? null : e.event)} className="flex w-full items-center gap-2 p-2.5 text-left">
                  <span className="text-[11px] font-bold text-sd-ink">{e.event}</span>
                  <ChevronDown className={cn('ml-auto h-3.5 w-3.5 text-sd-sec-mid transition-transform', open && 'rotate-180')} />
                </button>
                {open ? (
                  <div className="space-y-2 border-t border-sd-line/60 p-3">
                    <div className="grid gap-2 md:grid-cols-2">
                      <div className="rounded border border-sd-line bg-sd-base/60 p-2">
                        <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-deep/90">Adversary</div>
                        <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{e.adversary}</p>
                      </div>
                      <div className="rounded border border-sd-line bg-sd-base/60 p-2">
                        <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-deep/90">Capability</div>
                        <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{e.capability}</p>
                      </div>
                      <div className="rounded border border-sd-line bg-sd-base/60 p-2">
                        <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-deep/90">Infrastructure</div>
                        <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{e.infrastructure}</p>
                      </div>
                      <div className="rounded border border-sd-line bg-sd-base/60 p-2">
                        <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-deep/90">Victim</div>
                        <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{e.victim}</p>
                      </div>
                    </div>
                    <p className="text-[10px] leading-snug text-sd-mint-text"><span className="font-black">Next pivot:</span> {e.pivots}</p>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
        <p className="mt-2 rounded-md border border-sd-line bg-sd-base/60 p-2.5 text-[11px] leading-snug text-sd-sec-strong">
          <span className="font-bold text-sd-sevcrit-soft">Notice event 05:</span> the chain ends with an OPEN diamond — staging observed, egress never captured. The model forces you to show which vertices are filled by evidence and which are inference. That honesty is the feature.
        </p>
      </div>

      {/* limits + tier */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-sd-sevcrit-soft" />
          <h3 className="text-sm font-black text-sd-ink">What the Diamond can and cannot do</h3>
        </div>
        <div className="mt-2">
          <Block title="Limitations to respect" items={DIAMOND_LIMITS} tone="text-sd-sevcrit/90" />
        </div>
        <div className="mt-3">
          <TierGrid lens={DIAMOND_TIER} />
        </div>
      </div>

      {/* v86: file the features yourself */}
      {bestScore !== undefined ? (
        <div className="flex justify-end"><MasteryBadge score={bestScore} /></div>
      ) : null}
      <FrameworkDrill id="diamond-vertex" accent="violet" onComplete={(pct) => onComplete('diamond-vertex', pct)} />
    </div>
  )
}

/* ---------------- tab 5 — Pyramid of Pain ---------------- */

const PYRAMID_WIDTHS = [100, 88, 76, 62, 48, 36] // % width for levels 1..6 (hash widest → TTPs narrowest)

function PyramidTab({ bestScore, onComplete, onTestRetool }: { bestScore?: number; onComplete: (id: string, scorePct: number) => void; onTestRetool?: (moveId: string) => void }) {
  const [sel, setSel] = useState(5)
  const level = PYRAMID_LEVELS[sel]

  return (
    <div className="space-y-4">
      {/* meta */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Triangle className="h-4 w-4 text-sd-sevhigh" />
          <h3 className="text-sm font-black text-sd-ink">The Pyramid of Pain</h3>
          <Chip className="border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh">Indicator strategy</Chip>
          <span className="text-[10px] text-sd-sec-mid">David J. Bianco, 2013</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-sd-sec">
          Six kinds of indicators, ranked by how much it <span className="font-bold text-sd-ink-2">hurts the adversary</span> when you block them. Hashes are free to rotate; TTPs require retraining the whole operation. The ranking tells you where your detection effort pays rent — and why a SOC that lives on vendor IOC feeds loses every race by design.
        </p>
      </div>

      {/* the pyramid */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[10px] font-black uppercase tracking-wider text-sd-cobalt-fixed-text">▲ more pain for the adversary · more durable for you</span>
          <span className="text-[10px] text-sd-sec-mid">click a level</span>
        </div>
        <div className="mt-2 flex flex-col items-center gap-1.5">
          {[...PYRAMID_LEVELS].reverse().map((l) => {
            const width = PYRAMID_WIDTHS[l.n - 1]
            const active = sel === l.n - 1
            const lightBar = l.n === 1
            return (
              <button
                key={l.n}
                type="button"
                onClick={() => setSel(l.n - 1)}
                style={{ width: `${width}%` }}
                className={cn(
                  'min-w-[210px] max-w-full flex items-center justify-center gap-2 rounded-md border px-2.5 py-2 transition-all',
                  l.tone,
                  active ? 'border-sd-orange-btn ring-2 ring-sd-orange-btn/40' : 'border-sd-line/50 hover:border-sd-ink/40',
                )}
              >
                <span className={cn('text-[11.5px] font-bold', lightBar ? 'text-sd-ink' : 'text-white')}>{l.label}</span>
                <span className={cn('rounded px-1.5 py-0.5 font-mono text-[10px] font-bold', lightBar ? 'bg-sd-surface text-sd-sec' : 'bg-black/35 text-white/95')}>{l.pain}</span>
              </button>
            )
          })}
        </div>
        <div className="mt-1.5 flex items-baseline justify-between">
          <span className="text-[10px] font-black uppercase tracking-wider text-sd-sec-mid">▼ trivial to rotate · resets every rotation</span>
          <span className="text-[10px] text-sd-sec-mid">levels 1-2 = IOC work · 4-6 = detection &amp; hunting</span>
        </div>

        {/* level detail */}
        <div className="mt-3 rounded-md border border-sd-line bg-sd-base/60 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-black text-sd-sevhigh">L{level.n}</span>
            <h4 className="text-xs font-black text-sd-ink">{level.label}</h4>
            <Chip className="border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh">adversary pain: {level.pain}</Chip>
          </div>
          <p className="mt-1.5 text-[11px] leading-snug text-sd-sec-strong">{level.what}</p>
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            <div className="rounded border border-sd-line bg-sd-surface/60 p-2">
              <div className="text-[9px] font-black uppercase tracking-wider text-sd-sevcrit/90">Cost to the adversary</div>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{level.adversaryCost}</p>
            </div>
            <div className="rounded border border-sd-line bg-sd-surface/60 p-2">
              <div className="text-[9px] font-black uppercase tracking-wider text-sd-mint/90">Value to you</div>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{level.defenderValue}</p>
            </div>
            <div className="rounded border border-sd-line bg-sd-surface/60 p-2">
              <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-deep/90">In this platform&apos;s world</div>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{level.example}</p>
            </div>
            <div className="rounded border border-sd-line bg-sd-surface/60 p-2">
              <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-mid/90">How to work at this level</div>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{level.guidance}</p>
            </div>
          </div>
        </div>
      </div>

      {/* interactive attacker retool simulator */}
      <PyramidRetoolSimulator onTestMove={onTestRetool} />

      {/* IOC trap */}
      <div className="rounded-lg border border-sd-sevcrit-btn/25 bg-sd-sevcrit-btn/5 p-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-sd-sevcrit-soft" />
          <h3 className="text-sm font-black text-sd-ink">The IOC trap — where indicator-driven SOCs go to die</h3>
        </div>
        <div className="mt-2">
          <Block title="Discipline" items={PYRAMID_IOC_TRAP} tone="text-sd-sevcrit/90" />
        </div>
      </div>

      {/* tier */}
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-sd-cobalt-text" />
          <h3 className="text-sm font-black text-sd-ink">How each tier climbs the pyramid</h3>
        </div>
        <div className="mt-2">
          <TierGrid lens={PYRAMID_TIER} />
        </div>
      </div>

      {/* v86: rotation survival, judged */}
      {bestScore !== undefined ? (
        <div className="flex justify-end"><MasteryBadge score={bestScore} /></div>
      ) : null}
      <FrameworkDrill id="pyramid-rotation" onComplete={(pct) => onComplete('pyramid-rotation', pct)} />
    </div>
  )
}

/* ---------------- tab 6 — Analyst Toolkit ---------------- */

function ToolkitCard({
  id, name, origin, tag, why, open, onToggle, progress, onComplete, onOpenToolkit, onGoTab,
}: {
  id: string; name: string; origin: string; tag: string; why: string; open: boolean; onToggle: () => void
  progress: FrameworkProgress
  onComplete: (drillId: string, scorePct: number) => void
  onOpenToolkit: (toolkitId: string) => void
  onGoTab: (tab: (typeof TABS)[number]['id']) => void
}) {
  const scoreKey = id === 'diamond' ? 'diamond-vertex' : id === 'pyramid' ? 'pyramid-rotation' : TOOLKIT_DRILL_FOR[id]
  const bestScore = scoreKey ? progress[scoreKey] : undefined
  return (
    <div className={cn('rounded-lg border transition-all', open ? 'border-sd-cobalt-deep/40 bg-sd-cobalt-deep/5' : 'card-hover border-sd-line bg-sd-surface/40')}>
      <button onClick={onToggle} className="flex w-full items-center gap-2 p-2.5 text-left">
        <span className="text-[11px] font-bold text-sd-ink">{name}</span>
        <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">{tag}</Chip>
        <span className="ml-auto flex items-center gap-2">
          {bestScore !== undefined ? <MasteryBadge score={bestScore} compact /> : null}
          <span className="hidden text-[9px] text-sd-sec-mid sm:inline">{origin}</span>
          <ChevronDown className={cn('h-3.5 w-3.5 text-sd-sec-mid transition-transform', open && 'rotate-180')} />
        </span>
      </button>
      {open ? (
        <div className="space-y-3 border-t border-sd-line/60 p-3">
          <ToolkitDetail id={id} why={why} onComplete={onComplete} onOpenToolkit={onOpenToolkit} onGoTab={onGoTab} />
        </div>
      ) : null}
    </div>
  )
}

function ToolkitDetail({
  id, why, onComplete, onOpenToolkit, onGoTab,
}: {
  id: string; why: string
  onComplete: (drillId: string, scorePct: number) => void
  onOpenToolkit: (toolkitId: string) => void
  onGoTab: (tab: (typeof TABS)[number]['id']) => void
}) {
  const setView = useSoc((s) => s.setView)
  const drillId = TOOLKIT_DRILL_FOR[id]
  const guide = TOOLKIT_EXAMPLES[id]
  return (
    <div className="space-y-2.5">
      {guide ? (
        <div className="grid gap-2 md:grid-cols-3">
          <div className="rounded-md border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-2.5">
            <div className="text-[9px] font-black uppercase tracking-wider text-sd-cobalt-text">How it works (plain English)</div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-sd-sec-strong">{guide.plain}</p>
          </div>
          <div className="rounded-md border border-sd-mint/25 bg-sd-mint/[0.04] p-2.5">
            <div className="text-[9px] font-black uppercase tracking-wider text-sd-mint-text">Real example</div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-sd-sec-strong">{guide.example}</p>
          </div>
          <div className="rounded-md border border-sd-sevhigh-btn/25 bg-sd-sevhigh-btn/[0.04] p-2.5">
            <div className="text-[9px] font-black uppercase tracking-wider text-sd-sevhigh">When to use it</div>
            <p className="mt-1 text-[10.5px] leading-relaxed text-sd-sec-strong">{guide.useWhen}</p>
          </div>
        </div>
      ) : null}
      <p className="text-[11px] leading-snug text-sd-sec-strong"><span className="font-bold text-sd-cobalt-text">Why it matters:</span> {why}</p>
      {id === 'diamond' ? (
        <div className="space-y-1.5">
          {DIAMOND_VERTICES.map((v) => (
            <div key={v.id} className="rounded border border-sd-line bg-sd-base/60 p-2">
              <span className="text-[10px] font-black text-sd-cobalt-text">{v.name}</span>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec">{v.definition}</p>
            </div>
          ))}
          <button
            type="button"
            onClick={() => onGoTab('diamond')}
            className="press inline-flex items-center gap-1 rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2.5 py-1 text-[10px] font-bold text-sd-cobalt-text hover:bg-sd-cobalt/15"
          >
            Open Diamond Model explorer &amp; drill <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      ) : null}
      {id === 'pyramid' ? (
        <div className="space-y-1">
          {PYRAMID_LEVELS.map((l) => (
            <div key={l.n} className="flex items-center gap-2 rounded border border-sd-line bg-sd-base/60 px-2 py-1">
              <span className="font-mono text-[9px] font-black text-sd-sec-mid">L{l.n}</span>
              <span className="text-[10px] font-bold text-sd-ink-2">{l.label}</span>
              <span className="ml-auto text-[9px] font-bold text-sd-sevhigh">{l.pain}</span>
            </div>
          ))}
          <button
            type="button"
            onClick={() => onGoTab('pyramid')}
            className="press inline-flex items-center gap-1 rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-2.5 py-1 text-[10px] font-bold text-sd-sevhigh hover:bg-sd-sevhigh-btn/15"
          >
            Open Pyramid of Pain explorer &amp; drill <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      ) : null}
      {id === 'ukc' ? (
        <div className="space-y-2.5">
          <UkcFlowDiagram />
          {(['In', 'Through', 'Out'] as const).map((cycle) => (
            <div key={cycle}>
              <div className="text-[10px] font-black uppercase tracking-wider text-sd-cobalt-mid/90">{cycle === 'In' ? 'IN — getting in (1-8)' : cycle === 'Through' ? 'THROUGH — hacking through (9-14)' : 'OUT — taking it out (15-18)'}</div>
              <div className="mt-1 space-y-1">
                {UNIFIED_KILL_CHAIN.filter((p) => p.cycle === cycle).map((p) => (
                  <div key={p.n} className="rounded border border-sd-line bg-sd-base/60 p-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-[9px] font-black text-sd-sec-mid">{p.n}</span>
                      <span className="text-[10px] font-bold text-sd-ink-2">{p.name}</span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-snug text-sd-sec">{p.note}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <Block title="How to use it" items={UKC_NOTES} tone="text-sd-cobalt-mid/90" />
          <TierGrid lens={UKC_TIER} />
        </div>
      ) : null}
      {id === 'nist-ir' ? (
        <div className="space-y-1.5">
          {NIST_IR_PHASES.map((p) => (
            <div key={p.n} className="rounded border border-sd-line bg-sd-base/60 p-2">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-[9px] font-black text-sd-sec-mid">Phase {p.n}</span>
                <span className="text-[10px] font-bold text-sd-ink-2">{p.name}</span>
              </div>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec-strong">{p.goal}</p>
              <div className="mt-1 grid gap-2 md:grid-cols-2">
                <Block title="What good looks like" items={p.actions} tone="text-sd-mint/90" />
                <Block title="Classic failure modes" items={p.pitfalls} tone="text-sd-sevcrit/90" />
              </div>
            </div>
          ))}
          <TierGrid lens={NIST_IR_TIER} />
          <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-sd-cobalt/25 bg-sd-cobalt/5 p-2">
            <span className="mr-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Apply it:</span>
            <button type="button" onClick={() => setView('playbooks')} className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold text-sd-ink-2 hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">
              Open Playbooks <ArrowRight className="h-2.5 w-2.5" />
            </button>
            <button type="button" onClick={() => setView('training')} className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold text-sd-ink-2 hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">
              Practice in Training Lab <ArrowRight className="h-2.5 w-2.5" />
            </button>
            <button type="button" onClick={() => onOpenToolkit('picerl')} className="press inline-flex items-center gap-1 rounded border border-sd-mint/40 bg-sd-mint/10 px-2 py-1 text-[10px] font-bold text-sd-mint-text hover:bg-sd-mint/15">
              Pair with SANS PICERL drill <ArrowRight className="h-2.5 w-2.5" />
            </button>
          </div>
        </div>
      ) : null}
      {id === 'picerl' ? (
        <div className="space-y-1.5">
          {SANS_PICERL.map((s) => (
            <div key={s.letter} className="flex gap-2 rounded border border-sd-line bg-sd-base/60 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-sd-mint/15 font-mono text-[10px] font-black text-sd-mint-text">{s.letter}</span>
              <div>
                <div className="text-[10px] font-bold text-sd-ink-2">{s.name}</div>
                <p className="text-[10px] leading-snug text-sd-sec">{s.action}</p>
                <p className="mt-0.5 text-[10px] leading-snug text-sd-mint-text/90">Floor: {s.floor}</p>
              </div>
            </div>
          ))}
          <p className="rounded border border-sd-line bg-sd-base/60 p-2 text-[10px] leading-snug text-sd-sec-strong">{SANS_PICERL_NOTE}</p>
        </div>
      ) : null}
      {id === 'nist-csf' ? (
        <div className="space-y-1.5">
          {NIST_CSF_FUNCTIONS.map((f) => (
            <div key={f.id} className="rounded border border-sd-line bg-sd-base/60 p-2">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-[9px] font-black text-sd-cobalt-fixed-text">{f.id}</span>
                <span className="text-[10px] font-bold text-sd-ink-2">{f.name}</span>
              </div>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec">{f.purpose}</p>
              <p className="mt-1 text-[10px] leading-snug text-sd-cobalt-text/90">SOC angle: {f.socWork}</p>
              <div className="mt-1 flex flex-wrap gap-1">{f.categories.map((c) => <Chip key={c}>{c}</Chip>)}</div>
            </div>
          ))}
          <TierGrid lens={NIST_CSF_TIER} />
          <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-sd-cobalt/25 bg-sd-cobalt/5 p-2">
            <span className="mr-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Explore in platform:</span>
            <button type="button" onClick={() => setView('academy')} className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold text-sd-ink-2 hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">
              Open Academy <ArrowRight className="h-2.5 w-2.5" />
            </button>
            <button type="button" onClick={() => setView('detections')} className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold text-sd-ink-2 hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">
              IOA Detections (Detect) <ArrowRight className="h-2.5 w-2.5" />
            </button>
            <button type="button" onClick={() => setView('aar')} className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold text-sd-ink-2 hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">
              After-Action Reports (Recover) <ArrowRight className="h-2.5 w-2.5" />
            </button>
          </div>
        </div>
      ) : null}
      {id === 'cvss' ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {CVSS_BANDS.map((b) => (
              <div key={b.label} className="rounded border border-sd-line bg-sd-base/60 p-2 text-center">
                <div className={cn('text-[11px] font-black', b.tone)}>{b.label}</div>
                <div className="font-mono text-[9px] text-sd-sec-mid">{b.range}</div>
              </div>
            ))}
          </div>
          <CvssPriorityCalculator />
          <Block title="Reading it like an analyst" items={CVSS_NOTES} tone="text-sd-cobalt-deep/90" />
        </div>
      ) : null}
      {id === 'd3fend' ? (
        <div className="space-y-2.5">
          <p className="text-[10px] leading-snug text-sd-sec">{D3FEND_META.origin} — where ATT&amp;CK answers &quot;what can they do&quot;, D3FEND answers &quot;what do WE do about it&quot;.</p>
          <D3fendCountermeasureMatrix />
          {D3FEND_GROUPS.map((g) => (
            <div key={g.name} className="rounded border border-sd-line bg-sd-base/60 p-2">
              <div className="text-[10px] font-black text-sd-mint-text">{g.name}</div>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec">{g.goal}</p>
              <div className="mt-1 space-y-0.5">
                {g.countermeasures.map((c) => (
                  <div key={c.d3} className="flex flex-wrap items-baseline gap-1.5">
                    <Chip className="border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text">{c.d3}</Chip>
                    <span className="text-[10px] font-bold text-sd-ink-2">{c.name}</span>
                    <span className="text-[9px] text-sd-sec-mid">vs {c.maps}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <TierGrid lens={D3FEND_TIER} />
        </div>
      ) : null}
      {id === 'peak' ? (
        <div className="space-y-2">
          {PEAK_PHASES.map((p) => (
            <div key={p.name} className="rounded border border-sd-line bg-sd-base/60 p-2">
              <div className="text-[10px] font-black text-sd-cobalt-text">{p.name}</div>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec">{p.what}</p>
            </div>
          ))}
          <div className="text-[10px] font-black uppercase tracking-wider text-sd-sec-mid">The three hunt types</div>
          {PEAK_HUNT_TYPES.map((t) => (
            <div key={t.name} className="rounded border border-sd-line bg-sd-base/60 p-2">
              <span className="text-[10px] font-bold text-sd-ink-2">{t.name}</span>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-sec">{t.desc}</p>
            </div>
          ))}
        </div>
      ) : null}
      {id === 'hmm' ? (
        <div className="space-y-1.5">
          {HMM_LEVELS.map((l) => (
            <div key={l.id} className="flex gap-2 rounded border border-sd-line bg-sd-base/60 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-sd-cobalt/15 font-mono text-[9px] font-black text-sd-cobalt-fixed-text">{l.id}</span>
              <div>
                <span className="text-[10px] font-bold text-sd-ink-2">{l.name}</span>
                <p className="text-[10px] leading-snug text-sd-sec">{l.desc}</p>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-sd-cobalt/25 bg-sd-cobalt/5 p-2">
            <span className="mr-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Level up:</span>
            <button type="button" onClick={() => setView('hunt')} className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold text-sd-ink-2 hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">
              Open Threat Hunt <ArrowRight className="h-2.5 w-2.5" />
            </button>
            <button type="button" onClick={() => setView('detections')} className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold text-sd-ink-2 hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">
              Open IOA Detections <ArrowRight className="h-2.5 w-2.5" />
            </button>
            <button type="button" onClick={() => onOpenToolkit('peak')} className="press inline-flex items-center gap-1 rounded border border-sd-mint/40 bg-sd-mint/10 px-2 py-1 text-[10px] font-bold text-sd-mint-text hover:bg-sd-mint/15">
              Practice PEAK hunt drill <ArrowRight className="h-2.5 w-2.5" />
            </button>
          </div>
        </div>
      ) : null}
      {id === 'intel-cycle' ? (
        <div className="space-y-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-sd-sec-mid">{INTEL_CYCLE_META.name}</div>
          {INTEL_CYCLE.map((s) => (
            <div key={s.n} className="flex gap-2 rounded border border-sd-line bg-sd-base/60 p-2">
              <span className="font-mono text-[10px] font-black text-sd-sec-mid">{s.n}</span>
              <div>
                <span className="text-[10px] font-bold text-sd-ink-2">{s.name}</span>
                <p className="text-[10px] leading-snug text-sd-sec">{s.socReality}</p>
              </div>
            </div>
          ))}
          <div className="mt-2 text-[10px] font-black uppercase tracking-wider text-sd-sec-mid">{F3EAD_META.name}</div>
          {F3EAD_STEPS.map((s) => (
            <div key={s.name} className="flex gap-2 rounded border border-sd-line bg-sd-base/60 p-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-sd-cobalt/15 font-mono text-[10px] font-black text-sd-cobalt-text">{s.letter}</span>
              <div>
                <span className="text-[10px] font-bold text-sd-ink-2">{s.name}</span>
                <p className="text-[10px] leading-snug text-sd-sec">{s.analyst}</p>
              </div>
            </div>
          ))}
          <TierGrid lens={INTEL_TIER} />
        </div>
      ) : null}
      {id === 'f3ead' ? (
        <div className="space-y-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-sd-sec-mid">{F3EAD_META.name} · {F3EAD_META.type}</div>
          <p className="text-[10px] leading-snug text-sd-sec-mid">{F3EAD_META.origin}</p>
          <div className="space-y-1.5">
            {F3EAD_STEPS.map((s) => (
              <div key={s.name} className="flex gap-2 rounded border border-sd-line bg-sd-base/60 p-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-sd-cobalt/15 font-mono text-[10px] font-black text-sd-cobalt-text">{s.letter}</span>
                <div>
                  <span className="text-[10px] font-bold text-sd-ink-2">{s.name}</span>
                  <p className="text-[10px] leading-snug text-sd-sec">{s.analyst}</p>
                </div>
              </div>
            ))}
          </div>
          <TierGrid lens={INTEL_TIER} />
          <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-sd-cobalt/25 bg-sd-cobalt/5 p-2">
            <span className="mr-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">Apply it:</span>
            <button type="button" onClick={() => setView('intel')} className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold text-sd-ink-2 hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">
              Open Threat Intel <ArrowRight className="h-2.5 w-2.5" />
            </button>
            <button type="button" onClick={() => setView('hunt')} className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-bold text-sd-ink-2 hover:border-sd-cobalt/50 hover:text-sd-cobalt-text">
              Open Threat Hunt <ArrowRight className="h-2.5 w-2.5" />
            </button>
            <button type="button" onClick={() => onOpenToolkit('intel-cycle')} className="press inline-flex items-center gap-1 rounded border border-sd-mint/40 bg-sd-mint/10 px-2 py-1 text-[10px] font-bold text-sd-mint-text hover:bg-sd-mint/15">
              Pair with Intelligence Cycle drill <ArrowRight className="h-2.5 w-2.5" />
            </button>
          </div>
        </div>
      ) : null}
      {id === 'tlp' ? (
        <div className="space-y-2.5">
          <TlpMixingChecker />
          {TLP_MARKINGS.map((m) => (
            <div key={m.id} className="flex gap-2 rounded border border-sd-line bg-sd-base/60 p-2">
              <span className={cn('h-5 w-1.5 shrink-0 rounded', m.tone)} />
              <div>
                <span className="text-[10px] font-black text-sd-ink">{m.label}</span>
                <span className="ml-2 text-[9px] font-bold text-sd-sec-mid">{m.share}</span>
                <p className="mt-0.5 text-[10px] leading-snug text-sd-sec">{m.use}</p>
              </div>
            </div>
          ))}
          <Block title="The rules that get people fired" items={TLP_RULES} tone="text-sd-sevcrit/90" />
        </div>
      ) : null}
      {id === 'admiralty' ? (
        <div className="space-y-2.5">
          <AdmiraltyCombiner />
          <div className="grid gap-2 md:grid-cols-2">
            <div className="rounded border border-sd-line bg-sd-base/60 p-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-sd-cobalt-deep/90">Source reliability (A-F)</div>
              <div className="mt-1 space-y-0.5">
                {ADMIRALTY_RELIABILITY.map((r) => (
                  <div key={r.code} className="flex items-baseline gap-1.5">
                    <span className="font-mono text-[10px] font-black text-sd-cobalt-text">{r.code}</span>
                    <span className="text-[10px] leading-snug text-sd-sec">{r.label}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded border border-sd-line bg-sd-base/60 p-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-sd-mint/90">Information credibility (1-6)</div>
              <div className="mt-1 space-y-0.5">
                {ADMIRALTY_CREDIBILITY.map((r) => (
                  <div key={r.code} className="flex items-baseline gap-1.5">
                    <span className="font-mono text-[10px] font-black text-sd-mint-text">{r.code}</span>
                    <span className="text-[10px] leading-snug text-sd-sec">{r.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="rounded border border-sd-line bg-sd-base/60 p-2 text-[10px] leading-snug text-sd-sec-strong">{ADMIRALTY_USAGE}</p>
        </div>
      ) : null}
      {id === 'stride' ? (
        <div className="space-y-1.5">
          {STRIDE_THREATS.map((t) => (
            <div key={t.letter} className="rounded border border-sd-line bg-sd-base/60 p-2">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-sd-sevhigh-btn/15 font-mono text-[10px] font-black text-sd-sevhigh">{t.letter}</span>
                <span className="text-[10px] font-bold text-sd-ink-2">{t.name}</span>
                <span className="text-[9px] text-sd-sec-mid">violates: {t.violates}</span>
              </div>
              <p className="mt-1 text-[10px] leading-snug text-sd-sec"><span className="font-bold text-sd-sec-strong">Example:</span> {t.example}</p>
              <p className="mt-0.5 text-[10px] leading-snug text-sd-cobalt-text/90"><span className="font-bold">SOC lens:</span> {t.socLens}</p>
            </div>
          ))}
        </div>
      ) : null}
      {drillId ? <FrameworkDrill id={drillId} accent="violet" onComplete={(pct) => onComplete(drillId, pct)} /> : null}
    </div>
  )
}

function ToolkitTab({
  progress, onComplete, onGoTab, initialOpenId, onOpenToolkit,
}: {
  progress: FrameworkProgress
  onComplete: (drillId: string, scorePct: number) => void
  onGoTab: (tab: (typeof TABS)[number]['id']) => void
  initialOpenId?: string
  onOpenToolkit?: (id: string) => void
}) {
  const [open, setOpen] = useState<string | null>(initialOpenId ?? null)
  const toolkitDrillIds = Object.values(TOOLKIT_DRILL_FOR).filter((x): x is string => Boolean(x))
  const completedCount = toolkitDrillIds.filter((d) => progress[d] !== undefined).length

  const toggle = (id: string) => {
    const next = open === id ? null : id
    setOpen(next)
    if (next) onOpenToolkit?.(next)
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Wrench className="h-4 w-4 text-sd-cobalt-text" />
          <h3 className="text-sm font-black text-sd-ink">The analyst&apos;s toolkit — every framework beyond the big two</h3>
          <Chip className="border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text">{TOOLKIT_SECTIONS.reduce((n, s) => n + s.items.length, 0)} frameworks</Chip>
          <Chip className={cn(completedCount > 0 ? 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text' : 'border-sd-line bg-sd-surface/80 text-sd-sec-mid')}>
            {completedCount}/{toolkitDrillIds.length} drills completed
          </Chip>
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-sd-sec">
          Kill Chain and ATT&amp;CK are the headliners, but shift work runs on this wider set: correlation lenses for single events, process structures for response, defensive catalogs, and the rules that let intelligence travel safely. Each card is the model in field form — what it is, how to use it, where it breaks, what your tier does with it.
        </p>
      </div>

      {TOOLKIT_SECTIONS.map((sec) => (
        <div key={sec.id} className="rounded-lg border border-sd-line bg-sd-surface/60 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-xs font-black text-sd-ink">{sec.title}</h4>
            <span className="text-[10px] text-sd-sec-mid">{sec.blurb}</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {sec.items.map((it) => (
              <ToolkitCard
                key={it.id}
                id={it.id}
                name={it.name}
                origin={it.origin}
                tag={it.tag}
                why={it.why}
                open={open === it.id}
                onToggle={() => toggle(it.id)}
                progress={progress}
                onComplete={onComplete}
                onOpenToolkit={(nextId) => { setOpen(nextId); onOpenToolkit?.(nextId) }}
                onGoTab={onGoTab}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------------- root view ---------------- */

const TABS = [
  { id: 'chain', label: 'Cyber Kill Chain', icon: Milestone, blurb: 'See the 7-stage attack story from first scan to final impact — with a full worked intrusion and triage console.' },
  { id: 'attack', label: 'MITRE ATT&CK', icon: Network, blurb: 'Look up every attacker behavior by tactic and technique ID, and launch any linked alert directly in the Training Lab.' },
  { id: 'diamond', label: 'Diamond Model', icon: Diamond, blurb: 'Link Who, Tool, Server, and Victim on one visual map — pivot from any clue to uncover the rest of the campaign.' },
  { id: 'pyramid', label: 'Pyramid of Pain', icon: Triangle, blurb: 'Rank indicators by how hard they are for attackers to replace — focus on rules that survive overnight retooling.' },
  { id: 'toolkit', label: 'Analyst Toolkit', icon: Wrench, blurb: 'Every other core SOC framework in plain English with real examples — UKC, NIST, PICERL, D3FEND, STRIDE, CVSS, TLP, Admiralty, PEAK/HMM.' },
  { id: 'use', label: 'Compare & Use', icon: Table2, blurb: 'Side-by-side cheat sheet: which framework answers which question, and how L1, L2, and L3 use them together.' },
] as const

type FrameworkTabId = (typeof TABS)[number]['id']

const QUICK_MAP: Array<{ id: FrameworkTabId; name: string; question: string; example: string }> = [
  { id: 'chain', name: 'Cyber Kill Chain', question: 'What stage is the attack in?', example: 'Phish landed = Delivery; task created = Installation.' },
  { id: 'attack', name: 'MITRE ATT&CK', question: 'What exact behavior happened?', example: 'T1059.001 = encoded PowerShell ran.' },
  { id: 'diamond', name: 'Diamond Model', question: 'How do these clues connect?', example: 'IP → Domain → Hash → User pivot.' },
  { id: 'pyramid', name: 'Pyramid of Pain', question: 'Will my block last tomorrow?', example: 'Hash dies fast; behavior rule lasts.' },
  { id: 'toolkit', name: 'Analyst Toolkit', question: 'How do we respond, rank & share?', example: 'PICERL steps, CVSS+KEV, TLP 2.0.' },
  { id: 'use', name: 'Compare & Use', question: 'Which model fits this ticket?', example: 'Kill Chain tells the story; ATT&CK tags the moves.' },
]

const TAB_GUIDES: Record<FrameworkTabId, { how: string; example: string; remember: string }> = {
  chain: {
    how: 'Follows an intrusion step-by-step from outside reconnaissance (1) to final impact (7).',
    example: 'A phished password skips Weaponization & Exploitation and jumps straight to Delivery → Installation → C2.',
    remember: 'Classify every stage honestly: Supported, Suspected, Not observed, or Not applicable.',
  },
  attack: {
    how: 'Organizes real attacker goals (Tactics) and specific methods (Techniques like T1566.001) without forcing a fixed order.',
    example: 'Open any technique below and click Train on an alert row to launch that exact alert in the Training Lab.',
    remember: 'Since v19/v20.2, former Defense Evasion is split into Stealth (TA0005) and Defense Impairment (TA0112).',
  },
  diamond: {
    how: 'Maps one single event onto 4 corners — Adversary, Capability, Infrastructure, Victim — so any clue pivots to the other three.',
    example: 'Start with a beacon IP (Infrastructure) → find every host hitting it (Victim) → pull the process hash (Capability).',
    remember: 'One event = one diamond. Real incidents are chains of diamonds linked by pivots.',
  },
  pyramid: {
    how: 'Shows 6 layers of indicators ranked by attacker cost: Hashes (bottom, easy to change) up to TTPs (top, hardest to change).',
    example: 'Rebuilding malware changes its SHA-256 hash in seconds, but "Office spawns PowerShell" still fires.',
    remember: 'Use IPs/hashes to scope fast today; write behavior/TTP rules to stay protected tomorrow.',
  },
  toolkit: {
    how: 'Plain-English cards for the 14 other frameworks you hear in interviews, incident calls, and compliance reviews.',
    example: 'Open any card below to see How it works, a Real example, When to use it, and a quick drill.',
    remember: 'Frameworks are checklists that stop you from forgetting key questions — not rules that detect malware by themselves.',
  },
  use: {
    how: 'Combines the models so every team member speaks the same clear language from first triage to final report.',
    example: '"Reached Installation (Kill Chain) via T1053.005 Scheduled Task (ATT&CK); eradicated under PICERL step 4."',
    remember: 'Use the simplest framework that answers your current question — never stuff jargon into a ticket.',
  },
}

export function FrameworksView() {
  const [tab, setTab] = useState<FrameworkTabId>('chain')
  const [drillProgress, setDrillProgress] = useState<FrameworkProgress>({})
  const [jumpSeq, setJumpSeq] = useState(0)
  const [jumpTarget, setJumpTarget] = useState<string | undefined>(undefined)
  const rawProgress = useSyncExternalStore(
    subscribeFrameworksProgress,
    readFrameworksProgressRaw,
    () => '',
  )
  const progress = useMemo(() => parseFrameworksProgress(rawProgress), [rawProgress])
  const active = TABS.find((t) => t.id === tab)!
  const guide = TAB_GUIDES[tab]

  useEffect(() => {
    const t = window.setTimeout(() => setDrillProgress(readFrameworkProgress()), 0)
    return () => window.clearTimeout(t)
  }, [])

  const recordScore = useCallback((id: string, scorePct: number) => {
    const clean = Math.max(0, Math.min(100, Math.round(scorePct)))
    setDrillProgress((prev) => {
      const best = Math.max(prev[id] ?? -1, clean)
      if (prev[id] === best) return prev
      const next = { ...prev, [id]: best }
      writeFrameworkProgress(next)
      return next
    })
  }, [])

  const toolkitDrillIds = Object.values(TOOLKIT_DRILL_FOR).filter((x): x is string => Boolean(x))
  const toolkitDone = toolkitDrillIds.filter((d) => drillProgress[d] !== undefined).length
  const tabBadge = (tabId: (typeof TABS)[number]['id']): string | null => {
    if (tabId === 'chain' && drillProgress['crimson-toll'] !== undefined) return `${drillProgress['crimson-toll']}%`
    if (tabId === 'attack' && drillProgress['attack-map'] !== undefined) return `${drillProgress['attack-map']}%`
    if (tabId === 'diamond' && drillProgress['diamond-vertex'] !== undefined) return `${drillProgress['diamond-vertex']}%`
    if (tabId === 'pyramid' && drillProgress['pyramid-rotation'] !== undefined) return `${drillProgress['pyramid-rotation']}%`
    if (tabId === 'toolkit' && toolkitDone > 0) return `${toolkitDone}/${toolkitDrillIds.length}`
    return null
  }

  const toolkitTotal = useMemo(() => TOOLKIT_SECTIONS.reduce((n, s) => n + s.items.length, 0), [])
  const overallPct = Math.round((
    (progress.tabs.length / TABS.length) * 0.25
    + (progress.stages.length / KILL_CHAIN_STAGES.length) * 0.25
    + (Math.min(progress.toolkit.length, toolkitTotal) / Math.max(1, toolkitTotal)) * 0.25
    + (Math.min(progress.retools.length, 5) / 5) * 0.25
  ) * 100)

  const selectTab = (next: FrameworkTabId) => {
    setTab(next)
    setJumpTarget(undefined)
    if (progress.tabs.includes(next)) return
    const updated: FrameworksProgress = { ...progress, tabs: [...progress.tabs, next] }
    writeFrameworksProgress(updated)
  }

  const recordStage = (stageN: number) => {
    if (progress.stages.includes(stageN)) return
    const updated: FrameworksProgress = { ...progress, stages: [...progress.stages, stageN] }
    writeFrameworksProgress(updated)
  }

  const recordToolkit = (id: string) => {
    if (progress.toolkit.includes(id)) return
    const updated: FrameworksProgress = { ...progress, toolkit: [...progress.toolkit, id] }
    writeFrameworksProgress(updated)
  }

  const recordRetool = (moveId: string) => {
    if (progress.retools.includes(moveId)) return
    const updated: FrameworksProgress = { ...progress, retools: [...progress.retools, moveId] }
    writeFrameworksProgress(updated)
  }

  const handleJump = (entry: FrameworkSearchEntry) => {
    setTab(entry.tab)
    setJumpTarget(entry.target)
    setJumpSeq((n) => n + 1)
    let updated = progress
    let dirty = false
    if (!updated.tabs.includes(entry.tab)) {
      updated = { ...updated, tabs: [...updated.tabs, entry.tab] }
      dirty = true
    }
    if (entry.tab === 'chain' && entry.target) {
      const stageN = Number(entry.target)
      if (Number.isInteger(stageN) && stageN >= 1 && stageN <= 7 && !updated.stages.includes(stageN)) {
        updated = { ...updated, stages: [...updated.stages, stageN] }
        dirty = true
      }
    }
    if (entry.tab === 'toolkit' && entry.target && !updated.toolkit.includes(entry.target)) {
      updated = { ...updated, toolkit: [...updated.toolkit, entry.target] }
      dirty = true
    }
    if (dirty) writeFrameworksProgress(updated)
  }

  const resetProgress = () => {
    writeFrameworksProgress(emptyFrameworksProgress())
  }

  return (
    <div className="space-y-4">
      {/* clean header + 4-dimension mastery bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black tracking-tight text-sd-ink">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sd-cobalt-deep/15 shadow-sm">
              <Target className="h-4 w-4 text-sd-cobalt-text" />
            </span>
            Framework Library
          </h1>
          <p className="mt-0.5 max-w-2xl text-xs text-sd-sec">{active.blurb}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sd-line bg-sd-surface/60 px-2.5 py-1.5 text-[10px]">
          <span className="font-mono font-black text-sd-ink">{overallPct}%</span>
          <span className="h-1.5 w-16 overflow-hidden rounded-full bg-sd-base">
            <span className="block h-full rounded-full bg-sd-mint transition-all" style={{ width: `${overallPct}%` }} />
          </span>
          <span className="font-mono font-bold text-sd-cobalt-text">{progress.tabs.length}/{TABS.length}</span>
          <span className="text-sd-sec">tabs</span>
          <span className="text-sd-sec-dim">·</span>
          <span className="font-mono font-bold text-sd-mint-text">{progress.stages.length}/{KILL_CHAIN_STAGES.length}</span>
          <span className="text-sd-sec">stages</span>
          <span className="text-sd-sec-dim">·</span>
          <span className="font-mono font-bold text-sd-sevhigh">{progress.toolkit.length}/{toolkitTotal}</span>
          <span className="text-sd-sec">tools</span>
          <span className="text-sd-sec-dim">·</span>
          <span className="font-mono font-bold text-sd-cobalt-fixed-text">{progress.retools.length}/5</span>
          <span className="text-sd-sec">retools</span>
          <button
            type="button"
            onClick={resetProgress}
            title="Reset local Framework Library progress"
            aria-label="Reset Framework Library progress"
            className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full text-sd-sec-dim hover:bg-sd-base hover:text-sd-ink"
          >
            <RotateCcw className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>

      {/* global instant search across every framework (press / to focus) */}
      <GlobalFrameworkSearch onJump={handleJump} />

      {/* ONE unified framework selector (no duplicate rows) */}
      <div role="tablist" aria-label="Security frameworks" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {TABS.map((t) => {
          const meta = QUICK_MAP.find((m) => m.id === t.id)!
          const isCur = tab === t.id
          const badge = tabBadge(t.id)
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isCur}
              onClick={() => selectTab(t.id)}
              className={cn(
                'flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-all',
                isCur
                  ? 'border-sd-cobalt-btn bg-sd-cobalt-btn/10 ring-1 ring-sd-cobalt-btn/40'
                  : 'border-sd-line bg-sd-surface/50 hover:border-sd-cobalt/40 hover:bg-sd-surface',
              )}
            >
              <div className="flex w-full items-center gap-1.5">
                <t.icon className={cn('h-3.5 w-3.5 shrink-0', isCur ? 'text-sd-cobalt-text' : 'text-sd-sec-mid')} />
                <span className={cn('truncate text-[11px] font-bold', isCur ? 'text-sd-cobalt-text' : 'text-sd-ink')}>{t.label}</span>
                {badge ? (
                  <span className="ml-auto shrink-0 rounded bg-sd-mint/15 px-1 py-px font-mono text-[9px] font-bold text-sd-mint-text">
                    {badge}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[10px] leading-snug text-sd-sec">{meta.question}</p>
            </button>
          )
        })}
      </div>

      {/* compact 3-part intro for the selected framework */}
      <div className="grid gap-2 rounded-lg border border-sd-line bg-sd-surface/40 p-2.5 md:grid-cols-3">
        <div className="rounded-md bg-sd-cobalt/[0.04] px-2.5 py-2">
          <div className="flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-sd-cobalt-text"><Sparkles className="h-3 w-3" /> How it works</div>
          <p className="mt-0.5 text-[10.5px] leading-snug text-sd-sec-strong">{guide.how}</p>
        </div>
        <div className="rounded-md bg-sd-mint/[0.05] px-2.5 py-2">
          <div className="flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-sd-mint-text"><Play className="h-3 w-3" /> Quick example</div>
          <p className="mt-0.5 text-[10.5px] leading-snug text-sd-sec-strong">{guide.example}</p>
        </div>
        <div className="rounded-md bg-sd-sevhigh-btn/[0.04] px-2.5 py-2">
          <div className="flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-sd-sevhigh"><BookOpen className="h-3 w-3" /> Remember this</div>
          <p className="mt-0.5 text-[10.5px] leading-snug text-sd-sec-strong">{guide.remember}</p>
        </div>
      </div>

      {tab === 'chain' ? (
        <KillChainTab key={`chain-${jumpSeq}`} bestScore={drillProgress['crimson-toll']} onComplete={recordScore} onStageVisit={recordStage} initialStage={jumpTarget ? Number(jumpTarget) : undefined} />
      ) : tab === 'attack' ? (
        <AttackTab key={`attack-${jumpSeq}`} bestScore={drillProgress['attack-map']} onComplete={recordScore} initialTechId={jumpTarget} />
      ) : tab === 'diamond' ? (
        <DiamondTab bestScore={drillProgress['diamond-vertex']} onComplete={recordScore} />
      ) : tab === 'pyramid' ? (
        <PyramidTab bestScore={drillProgress['pyramid-rotation']} onComplete={recordScore} onTestRetool={recordRetool} />
      ) : tab === 'toolkit' ? (
        <ToolkitTab key={`toolkit-${jumpSeq}`} progress={drillProgress} onComplete={recordScore} onGoTab={selectTab} initialOpenId={jumpTarget} onOpenToolkit={recordToolkit} />
      ) : (
        <CompareTab />
      )}

      {/* footer note */}
      <p className="pb-2 text-center text-[9px] leading-snug text-sd-sec-dim">
        Sources, condensed for training: MITRE ATT&amp;CK Enterprise &amp; D3FEND (mitre.org) · Cyber Kill Chain, Lockheed Martin · Unified Kill Chain, Paul Pols (GPL) · Diamond Model, Caltagirone et al. · Pyramid of Pain &amp; HMM, David J. Bianco · NIST CSF 2.0 &amp; SP 800-61 · SANS PICERL · STRIDE, Microsoft · CVSS &amp; TLP 2.0, FIRST · PEAK, Splunk SURGe. Clicking Train on any alert opens that exact alert directly in {modeSpec('guided').name.toLowerCase()} mode ({difficultySpec('standard').name.toLowerCase()} · {lengthSpec('standard').name.toLowerCase()}).
      </p>
    </div>
  )
}
