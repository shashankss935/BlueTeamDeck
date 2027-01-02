'use client'

// ============================================================
// BlueTeamDeck — Interactive Advanced Frameworks Widgets
//   • CrossFrameworkMapper ("One Attack Through Every Lens")
//   • PyramidRetoolSimulator (live Breaks vs Survives rotation)
//   • CvssPriorityCalculator (CVSS + Exposure + Criticality + EPSS + KEV)
//
// Strictly uses semantic sd-* tokens (zero hardcoded hex colors).
// ============================================================

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { useSoc } from '@/store/soc-client'
import { metaForKey } from '@/lib/soc/shared/evidence'
import { levelsForKey } from '@/lib/soc/shared/level-fit'
import { TRAINING_CATEGORIES } from '@/lib/soc/training/types'
import type { AnalystLevel, TrainingSelection } from '@/lib/soc/training/types'
import { launchTrainingScenario } from '@/lib/soc/training/launch-client'
import { PYRAMID_LEVELS } from '@/lib/soc/frameworks-extra'
import {
  CROSS_MAP_SCENARIOS,
  PYRAMID_RETOOL_EVENTS,
  evaluatePyramidRotation,
  computeRiskPriority,
  type ExposureLevel,
  type AssetCriticality,
} from '@/lib/soc/frameworks-advanced'
import {
  Play, Loader2, ShieldAlert, ShieldCheck, Layers, SlidersHorizontal,
  RefreshCw, ArrowRight,
} from 'lucide-react'

function trainSelectionForScenario(key: string): TrainingSelection {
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

const PRIORITY_STYLE = {
  P0: 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft',
  P1: 'border-sd-sevhigh-btn/50 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
  P2: 'border-sd-cobalt/40 bg-sd-cobalt/10 text-sd-cobalt-text',
  P3: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
} as const

/* ---------------- 1. Cross-Framework Scenario Mapper ---------------- */

export function CrossFrameworkMapper() {
  const [selId, setSelId] = useState(CROSS_MAP_SCENARIOS[0]!.id)
  const [busy, setBusy] = useState(false)
  const setTrainingPreset = useSoc((s) => s.setTrainingPreset)
  const setView = useSoc((s) => s.setView)
  const pushNotif = useSoc((s) => s.pushNotif)

  const sc = CROSS_MAP_SCENARIOS.find((x) => x.id === selId) ?? CROSS_MAP_SCENARIOS[0]!

  return (
    <div className="space-y-3 rounded-xl border border-sd-cobalt/30 bg-sd-surface/70 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="h-4 w-4 text-sd-cobalt-text" />
            <h3 className="text-sm font-black text-sd-ink">One Attack Through Every Lens</h3>
            <span className="rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-cobalt-text">8 frameworks · 1 incident</span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-sd-sec">
            Pick one real-world attack pattern to see how every framework describes the exact same event — then launch it directly in the Training Lab.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true)
            void launchTrainingScenario(
              trainSelectionForScenario(sc.templateKey),
              { setTrainingPreset, setView, pushNotif, label: sc.title },
            ).finally(() => setBusy(false))
          }}
          className="press inline-flex shrink-0 items-center gap-1.5 rounded-md bg-sd-cobalt-btn px-3 py-1.5 text-[11px] font-bold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
          {busy ? 'Starting…' : 'Train this attack'}
        </button>
      </div>

      {/* scenario pill picker */}
      <div className="flex flex-wrap gap-1.5">
        {CROSS_MAP_SCENARIOS.map((item) => {
          const active = item.id === sc.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelId(item.id)}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-all',
                active
                  ? 'border-sd-cobalt-btn bg-sd-cobalt-btn text-sd-on-cobalt'
                  : 'border-sd-line bg-sd-base/60 text-sd-sec-strong hover:border-sd-cobalt/50 hover:text-sd-ink',
              )}
            >
              {item.title}
            </button>
          )
        })}
      </div>

      {/* selected attack summary + simulated log hint */}
      <div className="overflow-hidden rounded-lg border border-sd-line bg-sd-base/70">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sd-line/70 px-3 py-2">
          <p className="text-[11px] font-semibold text-sd-ink">{sc.summary}</p>
          <span className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-sec">{sc.level} focus · SIMULATED</span>
        </div>
        <div className="px-3 py-2 font-mono text-[10.5px] leading-relaxed text-sd-ink-2">{sc.logHint}</div>
      </div>

      {/* 8-lens grid */}
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-2.5">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-sd-mint-text">1 · Cyber Kill Chain</div>
          <div className="mt-1 text-[11px] font-bold text-sd-ink">Stage {sc.killChain.n}: {sc.killChain.stage}</div>
          <p className="mt-1 text-[10px] leading-snug text-sd-sec">{sc.killChain.note}</p>
        </div>

        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-2.5">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-sd-cobalt-text">2 · MITRE ATT&amp;CK v20.2</div>
          <div className="mt-1 space-y-1">
            {sc.attck.map((t) => (
              <div key={t.id} className="text-[10px] leading-snug text-sd-sec-strong">
                <span className="font-mono font-bold text-sd-cobalt-text">{t.id}</span> {t.name}
                <span className="block text-[9px] text-sd-sec-dim">{t.tactic}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-2.5">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-sd-cobalt-fixed-text">3 · Diamond Model</div>
          <dl className="mt-1 space-y-0.5 text-[10px] leading-snug">
            <div><dt className="inline font-bold text-sd-ink-2">Who: </dt><dd className="inline text-sd-sec">{sc.diamond.adversary}</dd></div>
            <div><dt className="inline font-bold text-sd-ink-2">Tool: </dt><dd className="inline text-sd-sec">{sc.diamond.capability}</dd></div>
            <div><dt className="inline font-bold text-sd-ink-2">Infra: </dt><dd className="inline text-sd-sec">{sc.diamond.infrastructure}</dd></div>
            <div><dt className="inline font-bold text-sd-ink-2">Victim: </dt><dd className="inline text-sd-sec">{sc.diamond.victim}</dd></div>
          </dl>
        </div>

        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-2.5">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-sd-sevhigh">4 · Pyramid of Pain</div>
          <div className="mt-1 text-[11px] font-bold text-sd-ink">Level {sc.pyramid.level}: {sc.pyramid.label}</div>
          <p className="mt-1 text-[10px] leading-snug text-sd-sec">{sc.pyramid.note}</p>
        </div>

        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-2.5">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-sd-mint-text">5 · MITRE D3FEND</div>
          <div className="mt-1 text-[11px] font-bold text-sd-ink"><span className="font-mono text-sd-mint-text">{sc.d3fend.id}</span> · {sc.d3fend.name}</div>
          <p className="mt-1 text-[10px] leading-snug text-sd-sec">{sc.d3fend.action}</p>
        </div>

        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-2.5">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-sd-cobalt-text">6 · SANS PICERL</div>
          <div className="mt-1 text-[11px] font-bold text-sd-ink">{sc.picerl.phase}</div>
          <p className="mt-1 text-[10px] leading-snug text-sd-sec">{sc.picerl.action}</p>
        </div>

        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-2.5">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-sd-sevhigh">7 · STRIDE</div>
          <div className="mt-1 text-[11px] font-bold text-sd-ink">{sc.stride.letter} — {sc.stride.property}</div>
          <p className="mt-1 text-[10px] leading-snug text-sd-sec">{sc.stride.note}</p>
        </div>

        <div className="rounded-lg border border-sd-line bg-sd-base/60 p-2.5">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-sd-sevcrit-soft">8 · TLP 2.0 Handling</div>
          <div className="mt-1 text-[11px] font-bold text-sd-ink">{sc.tlp.marking}</div>
          <p className="mt-1 text-[10px] leading-snug text-sd-sec">{sc.tlp.reason}</p>
        </div>
      </div>

      <div className="flex items-start gap-1.5 rounded-md border border-sd-mint/25 bg-sd-mint/[0.05] px-3 py-2 text-[10.5px] leading-snug text-sd-sec-strong">
        <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sd-mint-text" />
        <span><span className="font-bold text-sd-mint-text">Analyst pivot tip:</span> {sc.pivotTip}</span>
      </div>
    </div>
  )
}

/* ---------------- 2. Pyramid-of-Pain Retool Simulator ---------------- */

export function PyramidRetoolSimulator({ onTestMove }: { onTestMove?: (moveId: string) => void } = {}) {
  const [selectedId, setSelectedId] = useState<'hash' | 'ip' | 'domain' | 'tool' | 'c2'>('hash')
  const event = PYRAMID_RETOOL_EVENTS.find((e) => e.id === selectedId) ?? PYRAMID_RETOOL_EVENTS[0]!
  const statuses = evaluatePyramidRotation(event.breaksUpTo)

  return (
    <div className="space-y-3 rounded-lg border border-sd-sevhigh-btn/30 bg-sd-surface/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4 text-sd-sevhigh" />
          <h3 className="text-sm font-black text-sd-ink">Interactive Retool Simulator</h3>
        </div>
        <span className="rounded border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/10 px-2 py-0.5 font-mono text-[9.5px] font-bold text-sd-sevhigh">
          Cost: {event.attackerCost} · Time: {event.timeToRotate}
        </span>
      </div>
      <p className="text-[11px] leading-snug text-sd-sec">
        Click an attacker move below to simulate them rotating infrastructure or malware overnight — watch which detection layers <span className="font-bold text-sd-sevcrit-soft">break</span> and which <span className="font-bold text-sd-mint-text">survive</span>.
      </p>

      <div className="flex flex-wrap gap-1.5">
        {PYRAMID_RETOOL_EVENTS.map((ev) => {
          const active = ev.id === event.id
          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => { setSelectedId(ev.id); onTestMove?.(ev.id) }}
              className={cn(
                'rounded-md border px-2.5 py-1.5 text-left text-[10.5px] font-bold transition-all',
                active
                  ? 'border-sd-cobalt-btn bg-sd-cobalt-btn text-sd-on-cobalt'
                  : 'border-sd-line bg-sd-base/60 text-sd-ink hover:border-sd-sevhigh-btn/50',
              )}
            >
              <span>{ev.label}</span>
              <span className={cn('ml-1.5 font-mono text-[9px] font-normal', active ? 'text-sd-on-cobalt/80' : 'text-sd-sec-dim')}>
                ({ev.timeToRotate})
              </span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {[...statuses].reverse().map((st) => {
          const lvl = PYRAMID_LEVELS.find((l) => l.n === st.level)!
          const survives = st.status === 'survives'
          return (
            <div
              key={st.level}
              className={cn(
                'flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 transition-all',
                survives
                  ? 'border-sd-mint/40 bg-sd-mint/10'
                  : 'border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10',
              )}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[9.5px] font-black text-sd-ink-2">L{lvl.n}</span>
                  <span className="truncate text-[11px] font-bold text-sd-ink">{lvl.label}</span>
                </div>
                <span className="text-[9.5px] text-sd-sec">{lvl.pain} pain</span>
              </div>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9.5px] font-black uppercase',
                  survives ? 'bg-sd-mint/20 text-sd-mint-text' : 'bg-sd-sevcrit-btn/20 text-sd-sevcrit-soft',
                )}
              >
                {survives ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                {survives ? 'Survives' : 'Breaks'}
              </span>
            </div>
          )
        })}
      </div>

      <div className="rounded-md border border-sd-line bg-sd-base/60 px-3 py-2 text-[10.5px] leading-snug text-sd-sec-strong">
        <span className="font-bold text-sd-ink">{event.action}:</span> {event.lesson}
      </div>
    </div>
  )
}

/* ---------------- 3. CVSS + Exposure + Criticality + EPSS + KEV Calculator ---------------- */

export function CvssPriorityCalculator() {
  const [cvss, setCvss] = useState(7.1)
  const [exposure, setExposure] = useState<ExposureLevel>('internet')
  const [criticality, setCriticality] = useState<AssetCriticality>('crown')
  const [epssPct, setEpssPct] = useState(94)
  const [kev, setKev] = useState(true)

  const res = computeRiskPriority({
    cvss,
    exposure,
    criticality,
    epss: epssPct / 100,
    kev,
  })

  return (
    <div className="space-y-3 rounded-lg border border-sd-cobalt/30 bg-sd-base/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-sd-cobalt-text" />
          <span className="text-[11px] font-black text-sd-ink">Interactive Risk Priority Calculator</span>
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => { setCvss(7.1); setExposure('internet'); setCriticality('crown'); setEpssPct(94); setKev(true) }}
            className="rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-[9.5px] font-semibold text-sd-sec-strong hover:border-sd-cobalt/50"
          >
            Preset: 7.1 Internet KEV
          </button>
          <button
            type="button"
            onClick={() => { setCvss(9.8); setExposure('isolated'); setCriticality('lab'); setEpssPct(2); setKev(false) }}
            className="rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-[9.5px] font-semibold text-sd-sec-strong hover:border-sd-cobalt/50"
          >
            Preset: 9.8 Isolated Lab
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="space-y-1 text-[10px]">
          <span className="flex justify-between font-bold text-sd-ink-2">
            <span>Base CVSS</span>
            <span className="font-mono text-sd-cobalt-text">{cvss.toFixed(1)}</span>
          </span>
          <input
            type="range"
            min={0}
            max={10}
            step={0.1}
            value={cvss}
            onChange={(e) => setCvss(Number(e.target.value))}
            className="w-full accent-sd-cobalt-btn"
          />
        </label>

        <label className="space-y-1 text-[10px]">
          <span className="block font-bold text-sd-ink-2">Exposure</span>
          <select
            value={exposure}
            onChange={(e) => setExposure(e.target.value as ExposureLevel)}
            className="w-full rounded border border-sd-line bg-sd-surface px-2 py-1 text-[10.5px] text-sd-ink outline-none focus:border-sd-cobalt"
          >
            <option value="internet">Internet-facing</option>
            <option value="corp">Internal corp</option>
            <option value="isolated">Isolated / offline</option>
          </select>
        </label>

        <label className="space-y-1 text-[10px]">
          <span className="block font-bold text-sd-ink-2">Asset value</span>
          <select
            value={criticality}
            onChange={(e) => setCriticality(e.target.value as AssetCriticality)}
            className="w-full rounded border border-sd-line bg-sd-surface px-2 py-1 text-[10.5px] text-sd-ink outline-none focus:border-sd-cobalt"
          >
            <option value="crown">Crown jewel</option>
            <option value="standard">Standard</option>
            <option value="lab">Lab / test</option>
          </select>
        </label>

        <label className="space-y-1 text-[10px]">
          <span className="flex justify-between font-bold text-sd-ink-2">
            <span>EPSS (30-day)</span>
            <span className="font-mono text-sd-cobalt-text">{epssPct}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={epssPct}
            onChange={(e) => setEpssPct(Number(e.target.value))}
            className="w-full accent-sd-cobalt-btn"
          />
        </label>

        <div className="flex items-end">
          <button
            type="button"
            role="switch"
            aria-checked={kev}
            onClick={() => setKev((v) => !v)}
            className={cn(
              'w-full rounded border px-2 py-1.5 text-[10.5px] font-bold transition-all',
              kev
                ? 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/15 text-sd-sevcrit-soft'
                : 'border-sd-line bg-sd-surface text-sd-sec',
            )}
          >
            CISA KEV: {kev ? 'YES' : 'NO'}
          </button>
        </div>
      </div>

      {/* live output */}
      <div className={cn('rounded-md border p-3', PRIORITY_STYLE[res.priority])}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-black">{res.priority}</span>
            <span className="text-xs font-black">{res.label}</span>
          </div>
          <span className="font-mono text-[10px] font-bold">{res.sla} · Score {res.score}/100</span>
        </div>
        <ul className="mt-2 space-y-0.5 text-[10px] leading-snug text-sd-sec-strong">
          {res.reasons.map((r, i) => (
            <li key={i} className="flex gap-1.5">
              <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-current opacity-70" aria-hidden />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
