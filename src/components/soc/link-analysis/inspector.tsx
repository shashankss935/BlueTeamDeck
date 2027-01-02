'use client'

// ============================================================
// CyberRange SOC — v45: link-analysis INSPECTOR (right pane).
// The standard "click to inspect" panel of commercial graph
// tools: the full record lives HERE, never only on the canvas.
//   · entity → full value, degree, first/last seen, incident
//     exposure, co-occurring entities, every linked alert
//     (click → triage), one-click investigate / pivot / path
//   · alert → severity + status + title + MITRE + its entity
//     chips, open-in-triage primary action
//   · empty → quick guide + the strongest shared entities
// ============================================================

import { useMemo } from 'react'
import { Crosshair, Link2, Search, X, ExternalLink, ChevronRight, Boxes } from 'lucide-react'
import type { EntityIndex, EntityRecord } from '@/lib/soc/entity-graph-model'
import { entitiesOf } from '@/lib/soc/entity-graph-model'
import type { AlertView } from '@/lib/soc/store'
import { SeverityBadge, timeAgo } from '../bits'
import { entityColor, IN_INCIDENT } from './palette'
import { cn } from '@/lib/utils'

export interface InspectorProps {
  index: EntityIndex
  selected: { kind: 'entity' | 'alert'; key: string } | null
  topEntities: Array<{ type: string; value: string; degree: number }>
  onClose: () => void
  onSelectEntity: (key: string) => void
  onOpenAlert: (id: string) => void
  onPivotEntity: (value: string) => void
  onInvestigate: (key: string) => void
  onFindPathFrom: (key: string) => void
}

export function Inspector({
  index, selected, topEntities, onClose, onSelectEntity, onOpenAlert, onPivotEntity, onInvestigate, onFindPathFrom,
}: InspectorProps) {
  const record = selected?.kind === 'entity' ? index.byKey.get(selected.key) ?? null : null
  const alert = selected?.kind === 'alert' ? index.alertsById.get(selected.key) ?? null : null

  return (
    <div className="flex h-full min-h-0 flex-col" data-link-inspector>
      <div className="flex shrink-0 items-center gap-1.5 border-b border-sd-line px-2 py-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Inspector</span>
        <span className="flex-1" />
        <button onClick={onClose} className="press rounded p-1 text-sd-sec-mid transition-colors hover:text-sd-ink-2" aria-label="Close inspector">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
        {record ? (
          <EntityInspector
            record={record} index={index}
            onSelectEntity={onSelectEntity} onOpenAlert={onOpenAlert} onPivotEntity={onPivotEntity}
            onInvestigate={onInvestigate} onFindPathFrom={onFindPathFrom}
          />
        ) : alert ? (
          <AlertInspector alert={alert} index={index} onSelectEntity={onSelectEntity} onOpenAlert={onOpenAlert} />
        ) : (
          <EmptyInspector topEntities={topEntities} onPivotEntity={onPivotEntity} onInvestigate={onInvestigate} />
        )}
      </div>
    </div>
  )
}

/* ---------------- entity ---------------- */

function EntityInspector({
  record, index, onSelectEntity, onOpenAlert, onPivotEntity, onInvestigate, onFindPathFrom,
}: {
  record: EntityRecord
  index: EntityIndex
  onSelectEntity: (key: string) => void
  onOpenAlert: (id: string) => void
  onPivotEntity: (value: string) => void
  onInvestigate: (key: string) => void
  onFindPathFrom: (key: string) => void
}) {
  const linkedAlerts = useMemo(
    () => record.alertIds.map((id) => index.alertsById.get(id)).filter((a): a is AlertView => !!a),
    [record, index],
  )
  // co-occurring entities — what else rides along with this one
  const coOccurred = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of linkedAlerts) {
      for (const e of entitiesOf(a)) {
        const key = `${e.type}:${e.value}`
        if (key === record.key) continue
        counts.set(key, (counts.get(key) ?? 0) + 1)
      }
    }
    return [...counts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5)
  }, [linkedAlerts, record.key])

  return (
    <div className="space-y-3">
      <div>
        <span className="rounded border border-sd-line-soft/70 bg-sd-line/60 px-1 text-[9px] font-bold uppercase tracking-wide" style={{ color: entityColor(record.type) }}>
          {record.type}
        </span>
        <div className="mt-1 break-all font-mono text-[12px] font-bold leading-snug text-sd-ink">{record.value}</div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <Stat label="appears in" value={`${record.degree} alert${record.degree === 1 ? '' : 's'}`} accent={record.degree >= 3} />
        <Stat label="in incidents" value={record.incidentCount ? `${record.incidentCount} of ${record.degree}` : 'none yet'} accent={record.incidentCount > 0} accentColor={IN_INCIDENT} />
        <Stat label="first seen" value={timeAgo(record.firstSeen)} />
        <Stat label="last seen" value={timeAgo(record.lastSeen)} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => onInvestigate(record.key)}
          className="press inline-flex items-center gap-1 rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-1 text-[10px] font-semibold text-sd-cobalt-text transition-colors hover:border-sd-cobalt-deep/70 hover:bg-sd-cobalt/20"
        >
          <Crosshair className="h-3 w-3" /> Investigate from here
        </button>
        <button
          onClick={() => onPivotEntity(record.value)}
          title="Search the alert queue for this entity"
          className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-semibold text-sd-sec-strong transition-colors hover:border-sd-sevhigh/60 hover:text-sd-sevhigh"
        >
          <Search className="h-3 w-3" /> Pivot queue
        </button>
        <button
          onClick={() => onFindPathFrom(record.key)}
          title="Find how this entity connects to another (i2-style path)"
          className="press inline-flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] font-semibold text-sd-sec-strong transition-colors hover:border-sd-sevhigh/60 hover:text-sd-sevhigh"
        >
          <Link2 className="h-3 w-3" /> Find path…
        </button>
      </div>

      {coOccurred.length ? (
        <div>
          <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">co-occurring entities</div>
          <div className="flex flex-wrap gap-1">
            {coOccurred.map(([key, n]) => {
              const [type, ...rest] = key.split(':')
              return (
                <button
                  key={key}
                  onClick={() => onSelectEntity(key)}
                  title={`${rest.join(':')} — shares ${n} alert${n === 1 ? '' : 's'} with ${record.value}`}
                  className="press inline-flex items-center gap-1 rounded border border-sd-line-soft/70 bg-sd-line/50 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec-strong transition-colors hover:border-sd-sec-mid"
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: entityColor(type) }} />
                  {rest.join(':').length > 18 ? `${rest.join(':').slice(0, 17)}…` : rest.join(':')}
                  {n >= 2 ? <span className="font-bold text-sd-cobalt-text/80">×{n}</span> : null}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      <div>
        <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">linked alerts ({linkedAlerts.length})</div>
        <div className="space-y-1">
          {linkedAlerts.map((a) => (
            <button
              key={a.id}
              onClick={() => onOpenAlert(a.id)}
              className="flex w-full flex-wrap items-center gap-1.5 rounded border border-sd-line bg-sd-surface/50 px-2 py-1.5 text-left transition-colors hover:border-sd-cobalt/40 hover:bg-sd-cobalt/5"
            >
              <span className="font-mono text-[9px] text-sd-sec-mid">{a.id}</span>
              <SeverityBadge s={a.severity} />
              <span className="min-w-0 flex-1 truncate text-[10px] text-sd-sec-strong">{a.title}</span>
              <ChevronRight className="h-3 w-3 shrink-0 text-sd-sec-dim" />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ---------------- alert ---------------- */

function AlertInspector({
  alert, index, onSelectEntity, onOpenAlert,
}: {
  alert: AlertView
  index: EntityIndex
  onSelectEntity: (key: string) => void
  onOpenAlert: (id: string) => void
}) {
  const ents = entitiesOf(alert)
  return (
    <div className="space-y-3">
      <div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[11px] font-bold text-sd-ink-2">{alert.id}</span>
          <SeverityBadge s={alert.severity} />
          <span className="rounded border border-sd-line-soft bg-sd-line px-1 text-[9px] font-bold uppercase text-sd-sec">{alert.status}</span>
        </div>
        <div className="mt-1.5 text-[11.5px] font-semibold leading-snug text-sd-ink">{alert.title}</div>
      </div>

      <div className="space-y-1 text-[10px]">
        <MetaRow label="type" value={alert.type} />
        {alert.mitreId ? <MetaRow label="MITRE" value={`${alert.mitreId} · ${alert.mitreName}`} /> : null}
        <MetaRow label="detected" value={`${timeAgo(alert.createdAt)} · ${alert.source}`} />
        <MetaRow
          label="campaign"
          value={alert.chainId ? (alert.chainLabel ?? alert.chainId) : '—'}
        />
      </div>

      <div>
        <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">entities ({ents.length})</div>
        <div className="flex flex-wrap gap-1">
          {ents.map((e) => {
            const key = `${e.type}:${e.value}`
            const rec = index.byKey.get(key)
            return (
              <button
                key={key}
                onClick={() => onSelectEntity(key)}
                title={rec ? `appears in ${rec.degree} alert${rec.degree === 1 ? '' : 's'}` : undefined}
                className="press inline-flex items-center gap-1 rounded border border-sd-line-soft/70 bg-sd-line/50 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec-strong transition-colors hover:border-sd-sec-mid"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: entityColor(e.type) }} />
                {e.value.length > 18 ? `${e.value.slice(0, 17)}…` : e.value}
                {rec && rec.degree >= 2 ? <span className="font-bold text-sd-cobalt-text/80">×{rec.degree}</span> : null}
              </button>
            )
          })}
        </div>
      </div>

      <button
        onClick={() => onOpenAlert(alert.id)}
        className="press inline-flex w-full items-center justify-center gap-1.5 rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-1.5 text-[11px] font-semibold text-sd-cobalt-text transition-colors hover:border-sd-cobalt-deep/70 hover:bg-sd-cobalt/20"
      >
        <ExternalLink className="h-3.5 w-3.5" /> Open in Triage
      </button>
    </div>
  )
}

/* ---------------- empty ---------------- */

function EmptyInspector({
  topEntities, onPivotEntity, onInvestigate,
}: {
  topEntities: Array<{ type: string; value: string; degree: number }>
  onPivotEntity: (value: string) => void
  onInvestigate: (key: string) => void
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">
        <Boxes className="h-3.5 w-3.5" /> how to read this workbench
      </div>
      <ul className="space-y-1.5 text-[10px] leading-relaxed text-sd-sec">
        <li><b className="text-sd-ink-2">Click</b> any node or rail row — its full record opens here (values never truncate on this side).</li>
        <li><b className="text-sd-ink-2">Investigate mode</b> grows the graph from one focal entity, +/− per node — the Sentinel way.</li>
        <li><b className="text-sd-ink-2">Find path</b> answers “how are these two connected?” through shared alerts.</li>
        <li><b className="text-sd-ink-2">AI correlation</b> reads the board and names the clusters worth your time.</li>
        <li>Dashed cyan rings mark alerts already inside an incident — a big ring-less cluster is a campaign still brewing.</li>
      </ul>
      {topEntities.length ? (
        <div>
          <div className="mb-1 text-[9px] font-bold uppercase tracking-wider text-sd-sec-dim">strongest correlations</div>
          <div className="flex flex-wrap gap-1">
            {topEntities.map((e) => (
              <span key={`${e.type}:${e.value}`} className="inline-flex overflow-hidden rounded border border-sd-line-soft/70">
                <button
                  onClick={() => onInvestigate(`${e.type}:${e.value}`)}
                  className="press bg-sd-line/60 px-1.5 py-0.5 font-mono text-[9.5px] text-sd-sec-strong transition-colors hover:bg-sd-cobalt/15 hover:text-sd-cobalt-pale"
                  title={`Investigate from ${e.value}`}
                >
                  {e.value.length > 20 ? `${e.value.slice(0, 19)}…` : e.value}
                </button>
                <button
                  onClick={() => onPivotEntity(e.value)}
                  className="press bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-sd-cobalt-text transition-colors hover:bg-sd-cobalt/25"
                  title={`Pivot the queue to ${e.value}`}
                >
                  ×{e.degree}
                </button>
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}

/* ---------------- bits ---------------- */

function Stat({ label, value, accent, accentColor }: { label: string; value: string; accent?: boolean; accentColor?: string }) {
  return (
    <div className="rounded border border-sd-line bg-sd-surface/50 px-2 py-1.5">
      <div className="text-[8.5px] font-bold uppercase tracking-wider text-sd-sec-dim">{label}</div>
      <div className={cn('font-mono text-[11px] font-semibold', accent ? '' : 'text-sd-ink-2')} style={accent ? { color: accentColor ?? 'var(--la-expand)' } : undefined}>
        {value}
      </div>
    </div>
  )
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="w-14 shrink-0 text-[8.5px] font-bold uppercase tracking-wider text-sd-sec-dim">{label}</span>
      <span className="break-all text-sd-sec-strong">{value}</span>
    </div>
  )
}
