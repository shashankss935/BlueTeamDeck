'use client'

// ============================================================
// BlueTeamDeck SOC Simulator — SIEM alert record (v108)
//
// THE ALERT RECORD — what a real SIEM/XDR gives you when you
// open an alert, modeled on the industry standard layouts:
//   · the incident header (Microsoft Sentinel "alert detail"):
//     alert ID, status, severity, risk score, detection rule +
//     confidence, product line, first/last activity, MITRE tactic
//   · the entities table (Defender XDR "assets involved"):
//     typed entities — click to pivot: account → Entra user panel,
//     host → endpoint, ip/domain → network, file/process → logs
//   · the event fields (Splunk event view): parsed key-value
//     fields extracted from the raw event
//   · raw event + recommended actions (productIncident response)
//
// Used by the training scenario workspace overview tab and the
// triage alert view. Parsing helpers are exported for tests.
// ============================================================

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { AlertEntity, AlertEvidence, EngineAlert } from '@/lib/soc/shared/ids'
import {
  Activity, Bug, Clock, Cloud, FileBox, Globe, HardDrive, Mail, Monitor,
  Network, Radio, Server, ShieldAlert, UserRound, Workflow,
} from 'lucide-react'

/* ---------------- parsing helpers (tested) ---------------- */

export interface ParsedField { key: string; value: string }

/** Splunk-style field extraction from a raw log line: `k="v"`,
 *  `k=v`, `k=v k2=v2` space-separated tokens. */
export function parseRawLogFields(rawLog: string, maxFields = 18): ParsedField[] {
  const out: ParsedField[] = []
  const seen = new Set<string>()
  const re = /([a-zA-Z_][\w.-]*)=("[^"]*"|[^\s]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(rawLog)) !== null && out.length < maxFields) {
    const key = m[1]
    if (seen.has(key)) continue
    seen.add(key)
    const v = m[2].startsWith('"') ? m[2].slice(1, -1) : m[2]
    if (v) out.push({ key, value: v })
  }
  return out
}

/** The structured fields a SIEM always surfaces, before raw parsing. */
export function structuredFields(a: EngineAlert): ParsedField[] {
  const f: ParsedField[] = [
    { key: 'src_ip', value: a.srcIP },
    { key: 'dst_ip', value: a.dstIP },
    { key: 'src_host', value: a.hostname },
    { key: 'user', value: a.username },
  ]
  if (a.srcPort) f.push({ key: 'src_port', value: String(a.srcPort) })
  if (a.dstPort) f.push({ key: 'dst_port', value: String(a.dstPort) })
  if (a.protocol) f.push({ key: 'protocol', value: a.protocol })
  if (a.networkZone) f.push({ key: 'network_zone', value: a.networkZone })
  if (a.deviceInfo) f.push({ key: 'device', value: a.deviceInfo })
  return f.filter((x) => x.value && x.value !== '—' && x.value !== '' && !/^null/i.test(x.value))
}

/** Entities with the alert's own user/host appended if absent. */
export function alertEntities(a: EngineAlert): AlertEntity[] {
  const base = a.entities ?? []
  const hasUser = base.some((e) => e.type === 'account' && e.value === a.username)
  const hasHost = base.some((e) => e.type === 'host' && e.value === a.hostname)
  const out = [...base]
  if (a.username && !hasUser) out.push({ type: 'account', value: a.username, role: 'subject' })
  if (a.hostname && !hasHost) out.push({ type: 'host', value: a.hostname, role: 'source host' })
  return out
}

/* ---------------- entity → tab routing (Defender pivot model) ---------------- */

export type PivotTarget = { kind: 'user' } | { kind: 'tab'; tab: string }

export function entityPivotTarget(e: AlertEntity, ev?: AlertEvidence): PivotTarget {
  switch (e.type) {
    case 'account':
      return { kind: 'user' }
    case 'host':
      return { kind: 'tab', tab: ev?.endpoint ? 'endpoint' : ev?.corp ? 'context' : 'overview' }
    case 'ip':
    case 'domain':
      return { kind: 'tab', tab: ev?.network ? 'network' : 'logs' }
    case 'mailbox':
      return { kind: 'tab', tab: ev?.email ? 'email' : 'logs' }
    case 'cloud-account':
    case 'container':
      return { kind: 'tab', tab: ev?.cloud ? 'cloud' : 'logs' }
    case 'file':
    case 'process':
    default:
      return { kind: 'tab', tab: 'logs' }
  }
}

/* ---------------- presentation ---------------- */

const ENTITY_META: Record<string, { icon: React.ComponentType<{ className?: string }>; label: string; tone: string }> = {
  account: { icon: UserRound, label: 'Account', tone: 'text-sd-sevlow-deep border-sd-sevlow/30 bg-sd-sevlow/10' },
  host: { icon: Monitor, label: 'Host', tone: 'text-sd-cobalt-mid border-sd-cobalt/30 bg-sd-cobalt/10' },
  ip: { icon: Network, label: 'IP', tone: 'text-sd-orange-btn border-sd-orange-btn/30 bg-sd-orange-btn/10' },
  domain: { icon: Globe, label: 'Domain', tone: 'text-sd-cobalt-deep border-sd-cobalt/30 bg-sd-cobalt/10' },
  file: { icon: FileBox, label: 'File', tone: 'text-sd-sevhigh border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/10' },
  process: { icon: Bug, label: 'Process', tone: 'text-sd-sevcrit border-sd-sevcrit-btn/30 bg-sd-sevcrit-btn/10' },
  mailbox: { icon: Mail, label: 'Mailbox', tone: 'text-sd-mint border-sd-mint/30 bg-sd-mint/10' },
  'cloud-account': { icon: Cloud, label: 'Cloud account', tone: 'text-sd-cobalt-text border-sd-cobalt-deep/30 bg-sd-cobalt-deep/10' },
  container: { icon: Server, label: 'Container', tone: 'text-sd-cobalt-mid border-sd-cobalt/30 bg-sd-cobalt/10' },
}

const SEV_TONE: Record<string, string> = {
  Critical: 'border-sd-sevcrit-btn-soft/50 bg-sd-sevcrit-btn-soft/15 text-sd-sevcrit shadow-[0_0_12px_rgba(239,68,68,0.25)]',
  High: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
  Medium: 'border-sd-sevhigh-btn-yellow/40 bg-sd-sevhigh-btn-yellow/10 text-sd-sevhigh',
  Low: 'border-sd-sec-dim bg-sd-line text-sd-sec',
}

const STATUS_TONE: Record<string, string> = {
  New: 'border-sd-sevlow/40 bg-sd-sevlow/10 text-sd-sevlow',
  Investigating: 'border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 text-sd-sevhigh',
  Classified: 'border-sd-mint-btn/40 bg-sd-mint-btn/10 text-sd-mint-deep dark:text-sd-mint-text',
  Escalated: 'border-sd-sevcrit-btn-soft/40 bg-sd-sevcrit-btn-soft/10 text-sd-sevcrit',
  Resolved: 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text',
}

function FieldRow({ f }: { f: ParsedField }) {
  return (
    <div className="flex gap-1 border-b border-sd-line/60 py-1 last:border-b-0">
      <span className="w-28 shrink-0 truncate font-mono text-[9px] font-bold text-sd-cobalt-deep" title={f.key}>{f.key}</span>
      <span className="min-w-0 flex-1 break-all font-mono text-[9px] text-sd-sec-strong">{f.value}</span>
    </div>
  )
}

export interface SIEMAlertRecordProps {
  a: EngineAlert
  status?: 'New' | 'Investigating' | 'Classified' | 'Escalated' | 'Resolved'
  ev?: AlertEvidence
  onOpenUser?: (username: string, entity?: AlertEntity) => void
  onOpenTab?: (tab: string) => void
}

export function SIEMAlertRecord({ a, status = 'New', ev, onOpenUser, onOpenTab }: SIEMAlertRecordProps) {
  const entities = alertEntities(a)
  const fields = [...structuredFields(a), ...parseRawLogFields(a.rawLog)]
  const sfields = structuredFields(a)
  const rawParsed = parseRawLogFields(a.rawLog).filter((f) => !sfields.some((sf) => sf.key === f.key))
  const allFields = [...sfields, ...rawParsed]

  function pivot(e: AlertEntity) {
    const t = entityPivotTarget(e, ev)
    if (t.kind === 'user') onOpenUser?.(a.username, e)
    else onOpenTab?.(t.tab)
  }

  return (
    <div className="animate-fade-up space-y-3 rounded-lg border border-sd-line-soft/60 bg-sd-base/70 p-3">
      {/* ============ incident header (Sentinel alert detail) ============ */}
      <div className="flex flex-wrap items-center gap-2 border-b border-sd-line pb-2.5">
        <span className="rounded bg-sd-line px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sec">Alert</span>
        <span className="font-mono text-sm font-bold text-sd-sevhigh">{a.id}</span>
        <span className={cn('rounded border px-1.5 py-0.5 text-[10px] font-bold', STATUS_TONE[status] ?? STATUS_TONE.New)}>{status}</span>
        <span
          className={cn('rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide', SEV_TONE[a.severity] ?? SEV_TONE.Low, a.severity === 'Critical' && 'sev-pulse')}
          style={a.severity === 'Critical' ? ({ '--sev-critical': 'rgb(239 68 68)' } as React.CSSProperties) : undefined}
        >severity: {a.severity}</span>
        {a.riskScore !== undefined ? (
          <span className="flex items-center gap-1.5 rounded border border-sd-line-soft bg-sd-surface px-1.5 py-0.5 font-mono text-[10px] text-sd-sec-strong">
            risk
            <span className="flex h-1.5 w-14 overflow-hidden rounded-full bg-sd-line">
              <span className={cn('h-full', a.riskScore >= 80 ? 'bg-sd-sevcrit-btn-soft' : a.riskScore >= 50 ? 'bg-sd-sevhigh' : 'bg-sd-mint')} style={{ width: `${a.riskScore}%` }} />
            </span>
            {a.riskScore}/100
          </span>
        ) : null}
        <div className="ml-auto text-right">
          <div className="font-mono text-[9px] text-sd-sec-mid">first activity {(a.eventTime ?? a.createdAt).slice(0, 19).replace('T', ' ')} UTC</div>
          <div className="font-mono text-[9px] text-sd-sec-dim">last update {(a.lastUpdated ?? a.createdAt).slice(0, 19).replace('T', ' ')} UTC</div>
        </div>
      </div>

      {/* title + product + rule line */}
      <div>
        <div className="text-sm font-bold leading-snug text-sd-ink">{a.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[9px] text-sd-sec-mid">
          <span className="flex items-center gap-1"><Radio className="h-2.5 w-2.5 text-sd-mint/70" />{a.productName ?? a.source}{a.productVendor ? ` (${a.productVendor})` : ''}</span>
          {a.detectionRule ? <span className="flex items-center gap-1"><Workflow className="h-2.5 w-2.5" />rule: {a.detectionRule}{a.detectionConfidence ? ` · ${a.detectionConfidence} confidence` : ''}</span> : null}
          <span className="flex items-center gap-1"><Clock className="h-2.5 w-2.5" />detected {a.createdAt.slice(0, 16).replace('T', ' ')}</span>
        </div>
        {/* MITRE tactic row */}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="rounded border border-sd-line-soft bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-sec-strong">{a.mitreTactic}</span>
          <span className="rounded bg-sd-mint/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-mint-text">{a.mitreId}</span>
          <span className="text-[10px] text-sd-sec-mid">{a.mitreName}</span>
        </div>
      </div>

      {/* description */}
      <p className="rounded-md border border-sd-line bg-sd-surface/50 px-3 py-2 text-xs leading-relaxed text-sd-sec-strong">{a.description}</p>

      {/* ============ entities table (Defender assets involved) ============ */}
      <div>
        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
          <ShieldAlert className="h-3.5 w-3.5" /> Entities involved ({entities.length}) <span className="font-normal normal-case text-sd-sec-dim">— click to pivot, standard XDR behavior</span>
        </div>
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {entities.map((e, i) => {
            const meta = ENTITY_META[e.type] ?? { icon: Activity, label: e.type, tone: 'border-sd-line-soft bg-sd-surface text-sd-sec' }
            const Icon = meta.icon
            return (
              <button key={`${e.type}-${e.value}-${i}`}
                onClick={() => pivot(e)}
                className="card-hover press group flex items-center gap-2 rounded-md border border-sd-line bg-sd-surface/60 p-2 text-left transition-colors hover:border-sd-mint/40"
                style={{ animation: `fade-up 0.3s cubic-bezier(0.22,1,0.36,1) ${i * 45}ms both` }}>
                <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded border', meta.tone)}><Icon className="h-3 w-3" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[10px] font-bold text-sd-ink-2">{e.value}</span>
                  <span className="block truncate text-[9px] text-sd-sec-dim">{meta.label}{e.role ? ` · ${e.role}` : ''}{e.detail ? ` · ${e.detail}` : ''}</span>
                </span>
                <span className="shrink-0 font-mono text-[9px] font-bold uppercase text-sd-sec-dim dark:text-sd-sec-strong  group-hover:text-sd-mint">pivot →</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* ============ event fields (Splunk field view) ============ */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Event fields ({allFields.length})</div>
          <div className="max-h-52 overflow-y-auto rounded-md border border-sd-line bg-sd-base/70 px-2.5 py-1">
            {allFields.map((f, i) => <FieldRow key={`${f.key}-${i}`} f={f} />)}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Raw event</div>
          <pre className="crt max-h-52 overflow-auto whitespace-pre-wrap rounded-md border border-sd-line px-3 py-2 font-mono text-[10px] leading-relaxed text-sd-sec">{a.rawLog}</pre>
        </div>
      </div>

      {/* ============ recommended actions (product response) ============ */}
      {a.actions?.length ? (
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><HardDrive className="h-3.5 w-3.5" /> Recommended actions</div>
          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {a.actions.slice(0, 4).map((act, i) => (
              <li key={i} className="rounded-md border border-sd-line bg-sd-surface/50 px-2 py-1.5 text-[10px] leading-snug text-sd-sec">
                <span className="mr-1 font-mono text-[9px] text-sd-mint/80">{i + 1}.</span>{act}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* the SIEM-toolbar row */}
      <div className="flex flex-wrap items-center gap-2 border-t border-sd-line pt-2">
        <span className="font-mono text-[9px] text-sd-sec-dim">{a.source} · {a.type}{a.assetRole ? ` · ${a.assetRole}` : ''}</span>
        <div className="ml-auto flex flex-wrap gap-1.5">
          {onOpenTab ? (
            <Button size="sm" variant="outline" className="h-6 border-sd-line-soft bg-sd-surface px-2 text-[9px] font-semibold text-sd-sec hover:border-sd-mint/50 hover:text-sd-mint-text" onClick={() => onOpenTab('entities')}>
              full entity map →
            </Button>
          ) : null}
          {onOpenUser ? (
            <Button size="sm" variant="outline" className="h-6 border-sd-sevlow/40 bg-sd-sevlow/10 px-2 text-[9px] font-semibold text-sd-sevlow hover:bg-sd-sevlow/20" onClick={() => onOpenUser(a.username, entities.find((e) => e.type === 'account'))}>
              open user in Entra panel →
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
