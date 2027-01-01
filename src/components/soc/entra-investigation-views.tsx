'use client'

import { useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Code2, Copy, Pin, ShieldCheck, Sliders } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  decodeEntraError,
  formatSignInRawJson,
  simulateConditionalAccess,
  type CaWhatIfOverrides,
  type EntityGraph,
  type EntraSignInEvent,
  type TravelLeg,
  type UnifiedTimelineEntry,
} from '@/lib/soc/shared/entra-investigation'

export type EvidenceStance = 'FOR' | 'AGAINST' | 'UNKNOWN'

export function fmtUtc(ts: string): string {
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ts
  return d.toISOString().replace('T', ' ').slice(0, 19) + 'Z'
}

export function CopyMini({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        void navigator.clipboard?.writeText(text).then(() => {
          setOk(true)
          window.setTimeout(() => setOk(false), 1200)
        }).catch(() => {})
      }}
      className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec hover:border-sd-line-hi hover:text-sd-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
      title={label}
    >
      {ok ? <Check className="h-2.5 w-2.5 text-sd-mint-text" aria-hidden /> : <Copy className="h-2.5 w-2.5" aria-hidden />}
      {ok ? 'Copied' : label}
    </button>
  )
}

export function RiskChip({ level }: { level: string }) {
  const l = level.toLowerCase()
  const cls =
    l === 'critical' || l === 'high'
      ? 'border-sd-sevcrit/35 bg-sd-sevcrit/10 text-sd-sevcrit'
      : l === 'medium'
        ? 'border-sd-sevmed/35 bg-sd-sevmed/10 text-sd-sevmed'
        : l === 'low'
          ? 'border-sd-cobalt/30 bg-sd-cobalt/10 text-sd-cobalt-text'
          : 'border-sd-line bg-sd-surface2 text-sd-sec-mid'
  return (
    <span className={cn('inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em]', cls)}>
      {level}
    </span>
  )
}

export function PinButtons({
  label,
  onPin,
}: {
  label: string
  onPin: (label: string, stance: EvidenceStance) => void
}) {
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[9px]">
      <Pin className="h-2.5 w-2.5 text-sd-sec-dim" aria-hidden />
      {(['FOR', 'AGAINST', 'UNKNOWN'] as const).map((st) => (
        <button
          key={st}
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onPin(label, st)
          }}
          className={cn(
            'rounded border px-1 py-0.5 font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt',
            st === 'FOR'
              ? 'border-sd-sevcrit/30 text-sd-sevcrit hover:bg-sd-sevcrit/10'
              : st === 'AGAINST'
                ? 'border-sd-mint/30 text-sd-mint-text hover:bg-sd-mint/10'
                : 'border-sd-line text-sd-sec-mid hover:bg-sd-surface2',
          )}
        >
          {st}
        </button>
      ))}
    </span>
  )
}

// ---------- Offline SVG world map ----------

const WORLD_LAND_PATHS = [
  'M 48,54 L 84,36 L 146,34 L 178,52 L 174,80 L 142,102 L 128,128 L 116,128 L 106,108 L 80,92 L 58,76 Z',
  'M 186,20 L 228,18 L 236,38 L 210,50 L 188,42 Z',
  'M 134,132 L 166,136 L 186,162 L 172,202 L 154,228 L 142,226 L 136,184 L 126,154 Z',
  'M 252,40 L 306,36 L 320,56 L 310,78 L 278,86 L 254,78 L 246,56 Z',
  'M 252,92 L 304,90 L 328,122 L 318,164 L 296,204 L 274,198 L 260,152 L 246,120 Z',
  'M 316,34 L 420,30 L 494,48 L 512,78 L 486,108 L 444,126 L 404,138 L 368,128 L 332,104 L 314,76 Z',
  'M 382,118 L 406,118 L 400,150 L 390,156 L 378,136 Z',
  'M 498,74 L 510,78 L 506,96 L 494,94 Z M 438,140 L 466,144 L 462,156 L 434,152 Z',
  'M 456,168 L 510,166 L 520,192 L 498,210 L 462,204 L 448,186 Z',
]

function project(lat: number, lon: number): { x: number; y: number } {
  return { x: Number((((lon + 180) / 360) * 560).toFixed(1)), y: Number((((90 - lat) / 180) * 260).toFixed(1)) }
}

export function GeoTravelMap({
  home,
  events,
  legs,
}: {
  home: { city: string; countryCode: string; lat: number; lon: number }
  events: EntraSignInEvent[]
  legs: TravelLeg[]
}) {
  const uniquePins = useMemo(() => {
    const map = new Map<string, { label: string; lat: number; lon: number; isAlert: boolean; isHome: boolean; count: number }>()
    map.set(`${home.city}|${home.countryCode}`, { label: `${home.city}, ${home.countryCode} (home)`, lat: home.lat, lon: home.lon, isAlert: false, isHome: true, count: 0 })
    for (const ev of events) {
      const k = `${ev.city}|${ev.countryCode}`
      const existing = map.get(k)
      if (existing) {
        existing.count += 1
        if (ev.isCurrentAlert) existing.isAlert = true
      } else {
        map.set(k, { label: `${ev.city}, ${ev.countryCode}`, lat: ev.lat, lon: ev.lon, isAlert: ev.isCurrentAlert, isHome: false, count: 1 })
      }
    }
    return [...map.values()]
  }, [home, events])

  const arcs = legs.filter((l) => l.distanceKm >= 50).map((l) => {
    const fromEv = events.find((e) => e.id === l.fromEventId)
    const toEv = events.find((e) => e.id === l.toEventId)
    if (!fromEv || !toEv) return null
    const p1 = project(fromEv.lat, fromEv.lon)
    const p2 = project(toEv.lat, toEv.lon)
    const midX = (p1.x + p2.x) / 2
    const midY = Math.min(p1.y, p2.y) - Math.min(48, Math.max(16, Math.abs(p2.x - p1.x) * 0.16))
    return { key: `${l.fromEventId}-${l.toEventId}`, d: `M ${p1.x} ${p1.y} Q ${midX} ${midY} ${p2.x} ${p2.y}`, assessment: l.assessment }
  }).filter(Boolean) as Array<{ key: string; d: string; assessment: string }>

  return (
    <div className="overflow-hidden rounded-lg border border-sd-line bg-sd-base p-2">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          Sign-in geography &amp; travel arcs (offline SVG plot)
        </span>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[9.5px] text-sd-sec-mid">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sd-mint" /> Home</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sd-cobalt" /> Baseline</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sd-sevcrit" /> Alert</span>
        </div>
      </div>
      <svg viewBox="0 0 560 260" className="h-44 w-full sm:h-56" role="img" aria-label="Employee sign-in location map">
        {[65, 130, 195].map((y) => (
          <line key={y} x1="0" y1={y} x2="560" y2={y} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" className="text-sd-line" />
        ))}
        {[140, 280, 420].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="260" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" className="text-sd-line" />
        ))}
        {WORLD_LAND_PATHS.map((d, i) => (
          <path key={i} d={d} className="fill-sd-surface2 stroke-sd-line" strokeWidth="0.9" />
        ))}
        {arcs.map((a) => (
          <path
            key={a.key}
            d={a.d}
            fill="none"
            strokeWidth={a.assessment === 'impossible' ? 2 : 1.4}
            strokeDasharray={a.assessment === 'impossible' ? '4 3' : '2 2'}
            className={a.assessment === 'impossible' ? 'stroke-sd-sevcrit' : a.assessment === 'borderline' ? 'stroke-sd-sevmed' : 'stroke-sd-cobalt'}
          />
        ))}
        {uniquePins.map((p) => {
          const pt = project(p.lat, p.lon)
          const colorCls = p.isAlert ? 'fill-sd-sevcrit' : p.isHome ? 'fill-sd-mint' : 'fill-sd-cobalt'
          return (
            <g key={p.label}>
              {p.isAlert ? <circle cx={pt.x} cy={pt.y} r="9" className="fill-sd-sevcrit/20" /> : null}
              <circle cx={pt.x} cy={pt.y} r={p.isAlert || p.isHome ? 4.5 : 3.5} className={cn(colorCls, 'stroke-sd-base')} strokeWidth="1.2" />
              <text x={Math.min(460, pt.x + 7)} y={Math.max(12, pt.y + 3)} className="fill-sd-ink font-mono text-[8.5px] font-medium">
                {p.label}{p.count > 0 ? ` (${p.count})` : ''}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

// ---------- Interactive SVG Entity Blast-Radius Graph ----------

const NODE_POS: Record<string, { x: number; y: number }> = {
  'n-ip': { x: 80, y: 65 },
  'n-dev': { x: 80, y: 175 },
  'n-user': { x: 280, y: 120 },
  'n-role': { x: 480, y: 40 },
  'n-oauth': { x: 480, y: 95 },
  'n-group': { x: 480, y: 150 },
  'n-app': { x: 480, y: 205 },
}

export function BlastRadiusGraph({ graph }: { graph: EntityGraph }) {
  const [selectedId, setSelectedId] = useState('n-user')
  const selected = graph.nodes.find((n) => n.id === selectedId) ?? graph.nodes[0]!

  return (
    <div className="space-y-2.5">
      <div className="overflow-hidden rounded-lg border border-sd-line bg-sd-base p-2">
        <svg viewBox="0 0 560 245" className="h-56 w-full" role="img" aria-label="Identity entity blast-radius graph">
          {graph.edges.map((e) => {
            const p1 = NODE_POS[e.from] ?? { x: 280, y: 120 }
            const p2 = NODE_POS[e.to] ?? { x: 280, y: 120 }
            const mx = (p1.x + p2.x) / 2
            const my = (p1.y + p2.y) / 2
            const active = e.from === selectedId || e.to === selectedId
            return (
              <g key={`${e.from}-${e.to}`}>
                <line
                  x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                  className={active ? 'stroke-sd-cobalt' : 'stroke-sd-line'}
                  strokeWidth={active ? 1.8 : 1.1}
                />
                <text x={mx} y={my - 4} textAnchor="middle" className="fill-sd-sec-dim font-mono text-[8px]">
                  {e.relation}
                </text>
              </g>
            )
          })}
          {graph.nodes.map((n) => {
            const p = NODE_POS[n.id] ?? { x: 280, y: 120 }
            const isSel = n.id === selectedId
            return (
              <g
                key={n.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedId(n.id)}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault()
                    setSelectedId(n.id)
                  }
                }}
                className="cursor-pointer outline-none"
              >
                <rect
                  x={p.x - 66} y={p.y - 20} width="132" height="40" rx="6"
                  className={cn(
                    isSel ? 'fill-sd-cobalt/15 stroke-sd-cobalt' : n.elevated ? 'fill-sd-sevcrit/10 stroke-sd-sevcrit/50' : 'fill-sd-surface stroke-sd-line',
                  )}
                  strokeWidth={isSel ? 1.8 : 1.1}
                />
                <text x={p.x} y={p.y - 4} textAnchor="middle" className="fill-sd-sec-dim font-mono text-[7.5px] uppercase">
                  {n.kind}
                </text>
                <text x={p.x} y={p.y + 9} textAnchor="middle" className="fill-sd-ink font-mono text-[9.5px] font-semibold">
                  {n.label.length > 20 ? n.label.slice(0, 19) + '…' : n.label}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="rounded-lg border border-sd-line bg-sd-surface px-3 py-2 text-[11px]">
        <span className="font-mono text-[9.5px] uppercase text-sd-sec-dim">{selected.kind} · </span>
        <span className="font-semibold text-sd-ink">{selected.label}</span>
        <span className="ml-2 font-mono text-[10px] text-sd-sec-mid">{selected.sub}</span>
        {selected.elevated ? (
          <span className="ml-2 rounded border border-sd-sevmed/40 bg-sd-sevmed/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-sd-sevmed">
            Review scope
          </span>
        ) : null}
      </div>
    </div>
  )
}

// ---------- Sign-In Row Detail (Structured ↔ Raw JSON + CA Simulator) ----------

export function SignInDetail({
  ev,
  upn,
  guided,
  hasPhishingResistantMfa,
  onPin,
}: {
  ev: EntraSignInEvent
  upn: string
  guided: boolean
  hasPhishingResistantMfa: boolean
  onPin: (label: string, stance: EvidenceStance) => void
}) {
  const [rawView, setRawView] = useState(false)
  const [showCaSim, setShowCaSim] = useState(false)
  const [overrides, setOverrides] = useState<CaWhatIfOverrides>({
    enforceLegacyBlock: true,
    enforceCompliantDevice: true,
    enforcePhishingResistantMfa: true,
    enforceTokenProtection: false,
  })
  const err = decodeEntraError(ev.errorCode)
  const sim = useMemo(() => simulateConditionalAccess(ev, overrides, hasPhishingResistantMfa), [ev, overrides, hasPhishingResistantMfa])

  return (
    <div className="mt-2 space-y-2.5 border-t border-sd-line-soft pt-2.5 text-[11px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRawView((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[9.5px]',
              rawView ? 'border-sd-cobalt bg-sd-cobalt/12 text-sd-cobalt-text' : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink',
            )}
          >
            <Code2 className="h-2.5 w-2.5" aria-hidden /> {rawView ? 'Structured view' : 'Raw Sentinel JSON'}
          </button>
          <button
            type="button"
            onClick={() => setShowCaSim((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[9.5px]',
              showCaSim ? 'border-sd-cobalt bg-sd-cobalt/12 text-sd-cobalt-text' : 'border-sd-line bg-sd-surface text-sd-sec hover:text-sd-ink',
            )}
          >
            <Sliders className="h-2.5 w-2.5" aria-hidden /> CA What-If Simulator
          </button>
        </div>
        <PinButtons label={`${ev.logTable} ${fmtUtc(ev.ts)} ${ev.ipAddress} (${ev.city}) code=${ev.errorCode}`} onPin={onPin} />
      </div>

      {rawView ? (
        <div className="space-y-1.5">
          <div className="flex justify-end">
            <CopyMini text={formatSignInRawJson(ev, upn)} label="Copy JSON" />
          </div>
          <pre className="max-h-72 overflow-auto rounded-md border border-sd-line bg-sd-base p-2.5 font-mono text-[10px] leading-relaxed text-sd-ink">
            {formatSignInRawJson(ev, upn)}
          </pre>
        </div>
      ) : (
        <>
          <div className="grid gap-1.5 sm:grid-cols-3">
            <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
              <div className="font-mono text-[9.5px] uppercase text-sd-sec-dim">Correlation / Token ID</div>
              <div className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[10px] text-sd-ink">
                <span className="truncate">{ev.correlationId}</span>
                <CopyMini text={ev.correlationId} label="ID" />
              </div>
              <div className="mt-0.5 truncate font-mono text-[9.5px] text-sd-sec-mid">utk: {ev.uniqueTokenIdentifier}</div>
              <div className="font-mono text-[9.5px] text-sd-sec-mid">flow: {ev.originalTransferMethod} · cae: {ev.caeStatus}</div>
            </div>
            <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
              <div className="font-mono text-[9.5px] uppercase text-sd-sec-dim">Device &amp; Posture</div>
              <div className="mt-0.5 font-mono text-[10.5px] text-sd-ink">{ev.deviceDisplayName} · {ev.deviceTrust}</div>
              <div className="mt-0.5 text-[10px] text-sd-sec-mid">
                {ev.deviceOs} · {ev.deviceBrowser} · compliant: {String(ev.deviceCompliant)} · managed: {String(ev.deviceManaged)}
              </div>
            </div>
            <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
              <div className="font-mono text-[9.5px] uppercase text-sd-sec-dim">Auth &amp; MFA Detail</div>
              <div className="mt-0.5 font-mono text-[10px] text-sd-ink">{ev.incomingTokenType} · {ev.authRequirement}</div>
              <div className="mt-0.5 text-[10px] text-sd-sec-mid">{ev.mfaDetail}</div>
            </div>
          </div>

          <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[9.5px] uppercase text-sd-sec-dim">
                Error Code {err.code} ({err.short}) — {err.category}
              </span>
              <span className="font-mono text-[9.5px] text-sd-sec-mid">Issuer: {ev.tokenIssuerDisplay}</span>
            </div>
            <p className="mt-1 text-[11px] text-sd-ink">{err.meaning}</p>
            {guided ? (
              <p className="mt-0.5 text-[10.5px] text-sd-sec-mid"><strong className="text-sd-sec-strong">Analyst check:</strong> {err.analystCheck}</p>
            ) : null}
          </div>

          <div className="grid gap-1 sm:grid-cols-2">
            {ev.caPolicies.map((p) => (
              <div key={p.name} className="rounded border border-sd-line-soft bg-sd-surface px-2 py-1.5 font-mono text-[10px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-sd-ink">{p.name}</span>
                  <span className={cn(
                    'shrink-0 font-semibold uppercase',
                    p.result === 'success' ? 'text-sd-mint-text' : p.result === 'failure' ? 'text-sd-sevcrit' : 'text-sd-sevmed',
                  )}>
                    {p.result}
                  </span>
                </div>
                <div className="text-[9px] text-sd-sec-dim">
                  grant: {p.grantControls} · satisfied: {p.conditionsSatisfied}
                </div>
                {p.sessionControls.length ? (
                  <div className="text-[9px] text-sd-sec-mid">session: {p.sessionControls.join(', ')}</div>
                ) : null}
              </div>
            ))}
          </div>
        </>
      )}

      {showCaSim ? (
        <div className="rounded-lg border border-sd-cobalt/35 bg-sd-cobalt/5 p-2.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-sd-cobalt-text">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Conditional Access What-If Policy Simulator
            </span>
          </div>
          <div className="mb-2 flex flex-wrap gap-2 font-mono text-[9.5px]">
            {([
              ['enforceLegacyBlock', 'Block Legacy / DeviceCode'],
              ['enforceCompliantDevice', 'Require Compliant Device'],
              ['enforcePhishingResistantMfa', 'Require FIDO2 / WHfB'],
              ['enforceTokenProtection', 'Enforce Token Binding'],
            ] as Array<[keyof CaWhatIfOverrides, string]>).map(([k, label]) => (
              <label key={k} className="inline-flex cursor-pointer items-center gap-1 rounded border border-sd-line bg-sd-surface px-2 py-0.5 text-sd-ink">
                <input
                  type="checkbox"
                  checked={overrides[k]}
                  onChange={(e) => setOverrides((prev) => ({ ...prev, [k]: e.target.checked }))}
                  className="h-3 w-3"
                />
                {label}
              </label>
            ))}
          </div>
          <div className="space-y-1">
            {sim.map((row) => (
              <div key={row.policy} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 font-mono text-[10px]">
                <div className="min-w-0">
                  <span className="font-semibold text-sd-ink">{row.policy}</span>
                  <div className="text-[9.5px] text-sd-sec-mid">{row.reason}</div>
                </div>
                <span className="shrink-0 flex items-center gap-1.5 uppercase">
                  <span className="text-sd-sec-dim">{row.baseline}</span>
                  <span className="text-sd-sec-dim">→</span>
                  <span className={row.simulated === 'block' ? 'font-bold text-sd-sevcrit' : row.simulated === 'pass' ? 'font-bold text-sd-mint-text' : 'text-sd-sec-mid'}>
                    {row.simulated}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ---------- Unified Chronological Timeline Playback ----------

export function TimelinePlayback({
  timeline,
  onPin,
}: {
  timeline: UnifiedTimelineEntry[]
  onPin: (label: string, stance: EvidenceStance) => void
}) {
  const [sourceFilter, setSourceFilter] = useState<'all' | UnifiedTimelineEntry['source']>('all')
  const [cursor, setCursor] = useState<number>(Math.max(0, timeline.length - 1))

  const visible = useMemo(() => {
    if (sourceFilter === 'all') return timeline
    return timeline.filter((t) => t.source === sourceFilter)
  }, [timeline, sourceFilter])

  const clamped = Math.min(Math.max(0, cursor), Math.max(0, visible.length - 1))
  const active = visible[clamped]

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sd-line bg-sd-surface p-2.5">
        <div className="flex flex-wrap gap-1">
          {(['all', 'SigninLogs', 'NonInteractive', 'AuditLogs', 'RiskEvents', 'OAuth', 'OfficeActivity'] as const).map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => {
                setSourceFilter(src)
                setCursor(0)
              }}
              className={cn(
                'rounded border px-2 py-0.5 font-mono text-[9.5px]',
                sourceFilter === src ? 'border-sd-cobalt bg-sd-cobalt/12 font-semibold text-sd-cobalt-text' : 'border-sd-line bg-sd-surface2 text-sd-sec hover:text-sd-ink',
              )}
            >
              {src}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px]">
          <button
            type="button"
            disabled={clamped <= 0}
            onClick={() => setCursor((c) => Math.max(0, c - 1))}
            className="rounded border border-sd-line px-1.5 py-0.5 text-sd-ink disabled:opacity-40"
            aria-label="Previous timeline event"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="tabular-nums text-sd-sec-strong">
            {visible.length ? `${clamped + 1} / ${visible.length}` : '0 / 0'}
          </span>
          <button
            type="button"
            disabled={clamped >= visible.length - 1}
            onClick={() => setCursor((c) => Math.min(visible.length - 1, c + 1))}
            className="rounded border border-sd-line px-1.5 py-0.5 text-sd-ink disabled:opacity-40"
            aria-label="Next timeline event"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {active ? (
        <div className="rounded-lg border border-sd-cobalt/35 bg-sd-cobalt/5 p-3 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold text-sd-cobalt-text">
              {active.relativeLabel} · {fmtUtc(active.ts)} · {active.source}
            </span>
            <PinButtons label={`${active.source} (${active.relativeLabel}): ${active.title}`} onPin={onPin} />
          </div>
          <div className="mt-1 text-[12.5px] font-semibold text-sd-ink">{active.title}</div>
          <div className="mt-0.5 font-mono text-[10px] text-sd-sec-mid">{active.summary} · actor: {active.actor} · ip: {active.ip}</div>
        </div>
      ) : null}

      <div className="space-y-1">
        {visible.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCursor(idx)}
            className={cn(
              'flex w-full flex-wrap items-center gap-2 rounded border px-2.5 py-1.5 text-left text-[11px] transition-colors',
              idx === clamped
                ? 'border-sd-cobalt bg-sd-cobalt/10'
                : item.tone === 'alert'
                  ? 'border-sd-sevcrit/30 bg-sd-sevcrit/5 hover:border-sd-sevcrit/60'
                  : item.tone === 'warn'
                    ? 'border-sd-sevmed/30 bg-sd-sevmed/5 hover:border-sd-sevmed/60'
                    : 'border-sd-line-soft bg-sd-surface hover:border-sd-line-hi',
            )}
          >
            <span className="w-12 shrink-0 font-mono text-[9.5px] font-semibold tabular-nums text-sd-sec-strong">{item.relativeLabel}</span>
            <span className="rounded border border-sd-line-soft bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-strong">{item.source}</span>
            <span className="min-w-0 flex-1 truncate font-medium text-sd-ink">{item.title}</span>
            <span className="font-mono text-[9.5px] text-sd-sec-dim">{item.ip}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
