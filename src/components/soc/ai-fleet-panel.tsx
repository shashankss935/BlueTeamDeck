'use client'

import { useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface FleetProbeRow {
  id: string
  ok: boolean
  ms: number
  status: number
  note: string
}

interface PartnerRow {
  provider: string
  configured: boolean
  route: string
  model: string
  authEnv: string | null
  note: string
}

interface FleetReport {
  configured: boolean
  reason?: string
  probedAt?: string
  partners?: Record<string, PartnerRow>
  probe?: FleetProbeRow[]
}

export function AiFleetPanel() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [report, setReport] = useState<FleetReport | null>(null)

  const runProbe = async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await fetch('/api/soc/admin/ai-fleet', { cache: 'no-store' })
      const j = (await r.json().catch(() => null)) as FleetReport | { error?: string } | null
      if (!r.ok) {
        setError((j && 'error' in j && j.error) ? String(j.error) : `HTTP ${r.status}`)
      } else {
        setReport(j as FleetReport)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Probe failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-lg border border-sd-line-soft bg-sd-surface2/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-sd-sec">
            Live AI fleet probe
            <span className="ml-2 font-mono text-[9px] font-normal normal-case tracking-normal text-sd-sec-dim">
              on-demand · admin-only · rate-limited 3/min · env names only
            </span>
          </h4>
        </div>
        <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={loading} onClick={() => void runProbe()}>
          {loading ? <Loader2 className="mr-1.5 h-3 w-3 animate-spin" aria-hidden /> : <RefreshCw className="mr-1.5 h-3 w-3" aria-hidden />}
          {loading ? 'Probing…' : 'Probe AI fleet'}
        </Button>
      </div>

      {error ? <p className="mt-2 font-mono text-[10.5px] text-sd-sevcrit">Probe error: {error}</p> : null}

      {report ? (
        <div className="mt-3 space-y-2.5">
          {!report.configured ? (
            <p className="font-mono text-[10.5px] text-sd-sec-mid">{report.reason ?? 'No AI provider key configured.'}</p>
          ) : null}

          {report.partners ? (
            <div className="grid gap-1.5 sm:grid-cols-3">
              {Object.values(report.partners).map((p) => (
                <div key={p.provider} className="rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 font-mono text-[10px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold uppercase text-sd-ink">{p.provider}</span>
                    <span className={p.configured ? 'text-sd-mint-text' : 'text-sd-sec-dim'}>
                      {p.configured ? p.route : 'unset'}
                    </span>
                  </div>
                  <div className="truncate text-[9.5px] text-sd-sec-mid">{p.model}</div>
                  <div className="truncate text-[9px] text-sd-sec-dim">{p.authEnv ?? 'no key set'}</div>
                </div>
              ))}
            </div>
          ) : null}

          {report.probe?.length ? (
            <ul className="space-y-1">
              {report.probe.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 font-mono text-[10px]">
                  <code className="text-sd-ink">{row.id}</code>
                  <span className="flex items-center gap-2">
                    <span className="tabular-nums text-sd-sec-dim">{row.ms}ms</span>
                    <span className={row.ok ? 'font-bold text-sd-mint-text' : 'text-sd-sevcrit'}>
                      {row.ok ? 'OK' : `FAIL (${row.status})`}
                    </span>
                    <span className="max-w-[260px] truncate text-[9.5px] text-sd-sec-mid">{row.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {report.probedAt ? (
            <p className="font-mono text-[9px] text-sd-sec-dim">Last probed: {new Date(report.probedAt).toLocaleString()}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
