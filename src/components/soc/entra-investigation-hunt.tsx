'use client'

// ============================================================
// Identity Vault v5 Interactive Blades:
//   • Live In-Blade KQL Hunt Console (runs against dossier tables)
//   • Cloud Mail Mailbox Rules & Forwarding Forensics
//   • Owned App Registrations & Credential Hygiene Card
//   • Cross-Queue Password Spray & Shared-Infrastructure Card
// Strictly uses sd-* tokens (zero hardcoded hex) & guided={false}.
// ============================================================

import { useMemo, useState } from 'react'
import {
  AlertTriangle, Download, KeyRound, Mail, Play, Radar, Terminal,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  ENTRA_KQL_STARTERS,
  analyzeTenantSpray,
  csvCell,
  runEntraKql,
  type EntraAlertInput,
  type EntraInvestigationDossier,
  type EntraOwnedApp,
} from '@/lib/soc/shared/entra-investigation'
import type { PivotKind } from '@/lib/soc/proof-board'
import { CopyMini, PinButtons, fmtUtc, type EvidenceStance } from './entra-investigation-views'

const AVAILABLE_TABLES = [
  'SigninLogs',
  'AADNonInteractiveUserSignInLogs',
  'AADServicePrincipalSignInLogs',
  'AADManagedIdentitySignInLogs',
  'AuditLogs',
  'AADUserRiskEvents',
  'OAuth2PermissionGrants',
  'OfficeActivity',
  'CloudAppEvents',
  'MailboxRules',
] as const

export function EntraKqlConsoleBlade({
  dossier,
  guided,
  onPin,
}: {
  dossier: EntraInvestigationDossier
  guided: boolean
  onPin: (label: string, stance: EvidenceStance, sourceKind: PivotKind) => void
}) {
  const [query, setQuery] = useState<string>('')
  const [executedQuery, setExecutedQuery] = useState<string>('')
  const [activeHint, setActiveHint] = useState<string>('')

  const result = useMemo(
    () => executedQuery.trim() ? runEntraKql(dossier, executedQuery) : null,
    [dossier, executedQuery],
  )

  const exportCsv = () => {
    if (!result || !result.ok || !result.rows.length) return
    const header = result.columns.map(csvCell).join(',')
    const lines = result.rows.map((r) => result.columns.map((c) => csvCell(r[c] ?? '')).join(','))
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'identity-vault-kql-results.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
            <Terminal className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> In-Blade KQL Hunt Console (SIMULATED)
          </span>
          <span className="font-mono text-[9.5px] text-sd-sec-dim">Ctrl/Cmd + Enter to run</span>
        </div>

        {/* Starter queries */}
        <div className="mb-2 flex flex-wrap gap-1">
          {ENTRA_KQL_STARTERS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setQuery(s.query)
                setExecutedQuery(s.query)
                setActiveHint(s.guideHint)
              }}
              className="rounded border border-sd-line bg-sd-surface2 px-2 py-0.5 font-mono text-[9.5px] text-sd-ink hover:border-sd-cobalt hover:text-sd-cobalt-text"
            >
              {s.label}
            </button>
          ))}
        </div>

        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault()
              setExecutedQuery(query)
            }
          }}
          rows={3}
          aria-label="KQL query editor"
          placeholder="Type a KQL query (e.g. SigninLogs | where city contains 'London' | take 15) or click a table/starter above…"
          spellCheck={false}
          className="w-full rounded-md border border-sd-line bg-sd-base p-2.5 font-mono text-[10.5px] leading-relaxed text-sd-ink placeholder:text-sd-sec-dim outline-none focus:border-sd-cobalt"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setExecutedQuery(query)}
              className="inline-flex items-center gap-1 rounded border border-sd-cobalt bg-sd-cobalt/12 px-2.5 py-1 font-mono text-[10px] font-semibold text-sd-cobalt-text hover:bg-sd-cobalt/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sd-cobalt"
            >
              <Play className="h-3 w-3" aria-hidden /> Run Query
            </button>
            <button
              type="button"
              disabled={!result || !result.ok || !result.rows.length}
              onClick={exportCsv}
              className="inline-flex items-center gap-1 rounded border border-sd-line bg-sd-surface2 px-2 py-1 font-mono text-[10px] text-sd-ink disabled:opacity-40"
            >
              <Download className="h-3 w-3" aria-hidden /> Export CSV
            </button>
          </div>
          {result && result.ok ? (
            <span className="font-mono text-[9.5px] text-sd-sec-mid">
              {result.rowCount} row{result.rowCount === 1 ? '' : 's'} · {result.tables.join(', ')} · {result.elapsedMs}ms
            </span>
          ) : null}
        </div>

        {guided && activeHint ? (
          <p className="mt-2 rounded border border-sd-cobalt/25 bg-sd-cobalt/5 px-2.5 py-1.5 text-[10.5px] text-sd-sec-strong">
            <strong className="text-sd-cobalt-text">Guide tip:</strong> {activeHint}
          </p>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[8.5px] text-sd-sec-dim">
          <span>Tables:</span>
          {AVAILABLE_TABLES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                const next = `${t} | take 15`
                setQuery(next)
                setExecutedQuery(next)
              }}
              className="rounded border border-sd-line-soft bg-sd-surface2/50 px-1.5 py-0.5 hover:border-sd-cobalt hover:text-sd-cobalt-text"
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Results table / honest error / empty state */}
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        {!result ? (
          <p className="py-4 text-center text-[11.5px] text-sd-sec-mid">No query executed yet. Enter a KQL query above or pick a starter/table pill to inspect logs.</p>
        ) : !result.ok ? (
          <div className="flex items-start gap-2 rounded border border-sd-sevcrit/35 bg-sd-sevcrit/5 p-2.5 text-[11px] text-sd-sevcrit">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{result.error}</span>
          </div>
        ) : !result.rows.length ? (
          <p className="text-[11px] text-sd-sec-mid">Query succeeded with 0 matching rows (honest empty result — adjust your filter or table).</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[10.5px]">
              <thead className="border-b border-sd-line font-mono text-[9px] uppercase text-sd-sec-dim">
                <tr>
                  <th className="py-1.5 pr-2">Pin</th>
                  {result.columns.map((c) => (
                    <th key={c} className="whitespace-nowrap py-1.5 pr-3">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-sd-line-soft font-mono text-[10px]">
                {result.rows.slice(0, 40).map((row, idx) => {
                  const summary = result.columns.slice(0, 4).map((c) => `${c}=${String(row[c] ?? '—')}`).join(' ')
                  return (
                    <tr key={idx} className="hover:bg-sd-surface2/40">
                      <td className="whitespace-nowrap py-1.5 pr-2">
                        <PinButtons sourceKind="siem" label={`KQL (${result.tables[0]}): ${summary}`} onPin={onPin} />
                      </td>
                      {result.columns.map((c) => (
                        <td key={c} className="max-w-[210px] truncate whitespace-nowrap py-1.5 pr-3 text-sd-ink" title={String(row[c] ?? '')}>
                          {String(row[c] ?? '—')}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export function EntraMailboxBlade({
  forensics,
  guided,
  onPin,
}: {
  forensics: EntraInvestigationDossier['mailboxForensics']
  guided: boolean
  onPin: (label: string, stance: EvidenceStance, sourceKind: PivotKind) => void
}) {
  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
            <Mail className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Cloud Mail Forwarding &amp; Audit Posture (SIMULATED)
          </span>
          <span className="rounded border border-sd-line bg-sd-surface2 px-1.5 py-0.5 font-mono text-[9px] uppercase text-sd-mint-text">
            Mailbox Audit: {forensics.auditEnabled ? 'Enabled' : 'Disabled'}
          </span>
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2 font-mono text-[10px]">
          <div className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2">
            <div className="text-[8.5px] uppercase text-sd-sec-dim">ForwardingSmtpAddress</div>
            <div className={cn('mt-0.5 font-semibold', forensics.forwardingSmtpAddress ? 'text-sd-sevcrit' : 'text-sd-ink')}>
              {forensics.forwardingSmtpAddress ?? 'None configured'}
            </div>
          </div>
          <div className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2">
            <div className="text-[8.5px] uppercase text-sd-sec-dim">DeliverToMailboxAndForward</div>
            <div className="mt-0.5 font-semibold text-sd-ink">{String(forensics.deliverToMailboxAndForward)}</div>
          </div>
        </div>
        {forensics.forwardingSmtpAddress ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-sd-sevcrit/35 bg-sd-sevcrit/5 px-2.5 py-1.5 text-[10.5px]">
            <span className="text-sd-ink">External SMTP forward set: <strong>{forensics.forwardingSmtpAddress}</strong></span>
            <PinButtons sourceKind="email" label={`Mailbox forwarding: ${forensics.forwardingSmtpAddress}`} onPin={onPin} />
          </div>
        ) : null}
      </div>

      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          Inbox Rules ({forensics.inboxRules.length})
        </div>
        <div className="space-y-1.5">
          {forensics.inboxRules.map((r) => (
            <div key={r.id} className={cn('rounded border p-2.5 text-[11px]', r.flagged ? 'border-sd-sevmed/40 bg-sd-sevmed/5' : 'border-sd-line-soft bg-sd-surface2/40')}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sd-ink">{r.name}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[9px] text-sd-sec-dim">{fmtUtc(r.createdAt)}</span>
                  <PinButtons sourceKind="email" label={`InboxRule "${r.name}": ${r.actions}`} onPin={onPin} />
                </div>
              </div>
              <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-mid">If: {r.conditions} → Do: {r.actions}</div>
              {guided && r.flagged ? (
                <p className="mt-1 text-[10px] text-sd-sec-strong">Review timing against sign-in IP — rules targeting invoice/payment keywords or RSS folders merit verification.</p>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
        <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
          Mailbox Delegates ({forensics.delegates.length})
        </div>
        <ul className="space-y-1.5">
          {forensics.delegates.map((d) => (
            <li key={`${d.user}-${d.permission}`} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface2/40 px-2.5 py-1.5 text-[11px]">
              <span className="font-mono text-[10px] text-sd-ink">{d.user}</span>
              <span className="font-mono text-[9.5px] text-sd-sec-mid">{d.permission} · granted {fmtUtc(d.grantedAt)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export function EntraOwnedAppsCard({
  ownedApps,
  guided,
}: {
  ownedApps: EntraOwnedApp[]
  guided: boolean
}) {
  return (
    <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
      <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
        <KeyRound className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Owned App Registrations &amp; Secret Hygiene ({ownedApps.length})
      </div>
      <div className="space-y-2">
        {ownedApps.map((app) => (
          <div key={app.appId} className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2.5 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-sd-ink">{app.displayName}</span>
                <span className="ml-2 font-mono text-[9px] text-sd-sec-dim">{app.signInAudience} · {app.publisherStatus}</span>
              </div>
              <span className={cn(
                'rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase',
                app.daysUntilExpiry <= 30 ? 'border-sd-sevmed/40 bg-sd-sevmed/10 text-sd-sevmed' : 'border-sd-mint/40 text-sd-mint-text',
              )}>
                {app.credentialType} · {app.daysUntilExpiry}d left
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[9.5px] text-sd-sec-mid">
              <span>AppId: {app.appId.slice(0, 18)}…</span>
              <CopyMini text={app.appId} label="AppId" />
              <span>Expires: {fmtUtc(app.secretExpiresAt)}</span>
            </div>
            {app.highPrivAppRoles.length ? (
              <div className="mt-1 flex flex-wrap gap-1 font-mono text-[9px]">
                {app.highPrivAppRoles.map((r) => (
                  <span key={r} className="rounded border border-sd-sevmed/35 bg-sd-sevmed/10 px-1.5 py-0.5 text-sd-sevmed">{r}</span>
                ))}
              </div>
            ) : null}
            {guided ? <p className="mt-1 text-[10px] text-sd-sec-mid">{app.note}</p> : null}
          </div>
        ))}
      </div>
    </div>
  )
}

export function EntraSprayCard({
  allAlerts,
  activeAlert,
  guided,
  onOpenAlert,
}: {
  allAlerts: Array<EntraAlertInput & { title?: string }>
  activeAlert: EntraAlertInput
  guided: boolean
  onOpenAlert?: (alertId: string) => void
}) {
  const clusters = useMemo(() => analyzeTenantSpray(allAlerts, activeAlert), [allAlerts, activeAlert])
  return (
    <div className="rounded-lg border border-sd-line bg-sd-surface p-3">
      <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-sd-sec-strong">
        <Radar className="h-3.5 w-3.5 text-sd-cobalt" aria-hidden /> Cross-Queue Spray &amp; Shared-Infra Signals ({clusters.length})
      </div>
      {!clusters.length ? (
        <p className="text-[11px] text-sd-sec-mid">No multi-user IP, host, or MITRE burst clusters detected across the current queue.</p>
      ) : (
        <div className="space-y-1.5">
          {clusters.map((c) => (
            <div key={`${c.kind}-${c.indicator}`} className="rounded border border-sd-line-soft bg-sd-surface2/40 p-2.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold text-sd-ink">{c.kind}: {c.indicator}</span>
                <span className="font-mono text-[9.5px] text-sd-sevmed">{c.distinctUsers.length} users · {c.alertCount} alerts</span>
              </div>
              {guided ? <p className="mt-0.5 text-[10px] text-sd-sec-mid">{c.summary}</p> : null}
              <div className="mt-1.5 flex flex-wrap gap-1">
                {c.alertIds.slice(0, 6).map((id) => onOpenAlert ? (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onOpenAlert(id)}
                    className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-cobalt-text hover:border-sd-cobalt"
                  >
                    {id}
                  </button>
                ) : (
                  <span key={id} className="rounded border border-sd-line bg-sd-surface px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-mid">{id}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
