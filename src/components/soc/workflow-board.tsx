'use client'

// ============================================================
// v50x Part C — the L1→L2 Workflow Desk.
//
// The missing UI for the Part 3 workflow engine: the learner works a
// real SOC queue end to end —
//   L1: intake → baseline/business context → evidence pivots →
//       enrichment → scope → verdict + confidence → raise to L2 with
//       the full evidence packet
//   L2: validate the L1 packet → deeper pivots (band-visible bundle) →
//       falsification (out-of-band verification) → containment
//       recommendation (impact + completeness checks) → accept /
//       return-with-deficiencies / reject / downgrade / request
//       evidence / confirm incident
//   shift end: handover save/resolve + QA feedback panel
//
// Contract notes:
//   * self-contained: talks ONLY to /api/soc/workflow (session cookie
//     does the auth). No store, no module registry — it can mount
//     inside the shell or standalone at /workflow.
//   * no L1→L3 jump exists: the engine forbids it (v50x P0), and this
//     desk simply offers no such button.
//   * Guide OFF safe: every text here is workflow chrome or the
//     learner's OWN work product — never verdict coaching.
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ThemeToggle } from './theme-toggle'

// ---------------- shared types (server payload shapes) ----------------

interface IntakeRow { family: string; label: string; familyBand: string; seed: number; severity: string }
interface QueueRow {
  alertId: string; status: string; version: number; severity: string
  returnCount: number; returnCodes: string[]; raisePacket: Record<string, unknown> | null; closedReason: string | null
}
interface BundleEvent {
  event_id: string; event_ts: string; source_index?: string; action?: string
  user?: string | null; host?: string | null; domain?: string | null
  src_ip?: string | null; dst_ip?: string | null; cmd_line?: string | null
  mail_oauth?: string | null; process?: string | null; outcome?: string | null
}
interface BundleCtx {
  cmdb: Array<{ asset: string; role: string; tier: string; zone: string }>
  hr: Array<{ user: string; role: string; status: string }>
  changeTickets: Array<{ id: string; text: string; coversEntities: string[] }>
  baseline30d: string[]
  approvedTools: string[]
}
interface BundleView {
  family: string; seed: number; band: string; events: BundleEvent[]; context: BundleCtx
  hypotheses: Array<{ id: string; text: string; discriminating: string }> | null
  scopeCandidates: Array<{ entity: string; kind: string; note: string }> | null
}
interface QA { alertId: string; verdict: string; feedback: string | null }
interface Handover { fromSeat: string; toSeat: string; items: Array<{ alertId: string; state: string; note: string; accepted: null | string }>; open?: boolean }
interface ExpertDiffData {
  yourPivots: string[]
  seniorPivots: string[]
  decisiveMissed: string[]
  noiseTimeMin: number
  fastestQuery: string
}

// ---------------- fetch helpers ----------------

async function wfGet(view: string, params: Record<string, string> = {}) {
  const qs = new URLSearchParams({ view, ...params })
  const r = await fetch(`/api/soc/workflow?${qs}`, { headers: { 'cache-control': 'no-cache' } })
  return r.json().catch(() => null)
}
async function wfPost(body: Record<string, unknown>) {
  const r = await fetch('/api/soc/workflow', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: r.status, data: await r.json().catch(() => null) }
}

const SEV_TONE: Record<string, string> = {
  Critical: 'text-sd-sevcrit border-sd-sevcrit/45 bg-sd-sevcrit/12',
  High: 'text-sd-sevhigh border-sd-sevhigh/45 bg-sd-sevhigh/12',
  Medium: 'text-sd-orange-text border-sd-orange-btn/45 bg-sd-orange-btn/10',
  Low: 'text-sd-sevlow border-sd-sevlow/40 bg-sd-surface2',
}
const ARCHIVE_STATUSES = ['CLOSED', 'POST_INCIDENT_REVIEW', 'L1_CLOSED_FP', 'L1_CLOSED_BTP', 'REJECTED', 'DOWNGRADED'] as const
const statusTone = (s: string) =>
  s === 'PENDING_L2' || s === 'TRIAGING_L2' ? 'text-sd-cobalt-text border-sd-cobalt-dim/50 bg-sd-cobalt-wash'
  : s === 'CLOSED' || s === 'L1_CLOSED_FP' || s === 'L1_CLOSED_BTP' || s === 'REJECTED' || s === 'DOWNGRADED' || s === 'ACCEPTED'
    ? 'text-sd-mint-text border-sd-mint/45 bg-sd-mint-wash'
  : 'text-sd-sec-mid border-sd-line-soft bg-sd-surface2'

const btn = 'rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed min-h-[34px]'
const btnGhost = `${btn} border-sd-line-soft bg-sd-surface text-sd-sec-strong hover:border-sd-line hover:text-sd-ink`
const btnAct = `${btn} border-sd-cobalt-deep/60 bg-sd-cobalt/10 text-sd-cobalt-btn-deep dark:text-sd-cobalt-text hover:bg-sd-cobalt-btn hover:text-sd-on-cobalt`
const card = 'rounded-lg border border-sd-line-soft bg-sd-surface p-3.5'

// ---------------- the component ----------------

type Tab = 'l1' | 'l2' | 'archive' | 'flow'

export function WorkflowBoard() {
  const [tab, setTab] = useState<Tab>('l1')
  const [intake, setIntake] = useState<IntakeRow[]>([])
  const [queue, setQueue] = useState<QueueRow[]>([])
  const [qa, setQa] = useState<QA[]>([])
  const [handover, setHandover] = useState<Handover | null>(null)
  const [busy, setBusy] = useState('')
  const [flash, setFlash] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)

  // the alert currently being worked (L1 raise form / L2 validation).
  // family + seed travel IN the minted alert id (`WF-<family>-s<seed>-<nonce>`)
  // so both desks regenerate the same bundle instance without any schema change.
  const [active, setActive] = useState<QueueRow | null>(null)
  const [bundle, setBundle] = useState<BundleView | null>(null)

  const say = (tone: 'ok' | 'err', text: string) => { setFlash({ tone, text }); setTimeout(() => setFlash(null), 9000) }

  const refresh = useCallback(async () => {
    setBusy('refresh')
    const [q, i] = await Promise.all([wfGet('queue'), wfGet('intake', { band: 'L1' })])
    if (q?.ok) { setQueue(q.queue); setQa(q.qa ?? []); setHandover(q.handover) }
    if (i?.ok) setIntake(i.intake)
    setBusy('')
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const mintAlertId = (row: IntakeRow) =>
    `WF-${row.family}-s${row.seed}-${Date.now().toString(36)}${Math.floor(Math.random() * 997).toString(36)}`

  /** claim straight from intake: mints a per-instance alert id */
  const claimIntake = async (row: IntakeRow) => {
    setBusy(`claim:${row.family}`)
    const alertId = mintAlertId(row)
    const { data } = await wfPost({ op: 'transition', alertId, via: 'claim', severity: row.severity })
    setBusy('')
    if (!data?.ok) return say('err', `Claim failed: ${data?.code ?? 'unknown error'}`)
    say('ok', `Claimed “${row.label}”. Start triage from your queue.`)
    await refresh()
  }

  /** generic transition on a queue row */
  const hop = async (row: QueueRow, via: string, extra: Record<string, unknown> = {}) => {
    setBusy(`${via}:${row.alertId}`)
    const { data } = await wfPost({ op: 'transition', alertId: row.alertId, via, expectedVersion: row.version, ...extra })
    setBusy('')
    if (!data?.ok && data?.code !== 'QA_RETURNED') {
      if (data?.code === 'RETURNED_BY_L2' || data?.code === 'QA_RETURNED') {
        say('err', data.validationSummary ?? `${data.code}: ${(data.returnCodes ?? []).join(', ')}`)
      } else {
        return say('err', `${via} failed: ${data?.code ?? 'unknown error'}`)
      }
    } else if (data?.code === 'QA_RETURNED') {
      say('err', data.validationSummary ?? 'QA returned this closure — add the discriminating evidence and re-classify.')
    } else {
      say('ok', `${via} → ${data?.status ?? ''}`)
    }
    await refresh()
    // keep the open panel in lockstep with the row's new state + version —
    // a stale active would bounce the next hop with STALE_VERSION
    if (data?.ok && active && active.alertId === row.alertId) {
      setActive({ ...active, status: data.status ?? active.status, version: data.version ?? active.version })
    }
  }

  // ---------- the L1 raise packet form ----------
  const [why, setWhy] = useState('')
  const [scope, setScope] = useState('')
  const [contra, setContra] = useState('')
  const [falsif, setFalsif] = useState('')
  const [containment, setContainment] = useState('none — monitoring only, no containment action taken yet')
  const [confidence, setConfidence] = useState(70)
  const [requested, setRequested] = useState('L2 validation + containment decision')
  const [pins, setPins] = useState<string[]>([])
  const [timeline, setTimeline] = useState<Array<{ at: string; text: string }>>([])

  const openRaiseForm = async (row: QueueRow) => {
    setActive(row)
    setPins([]); setTimeline([]); setWhy(''); setScope(''); setContra(''); setFalsif('')
    setConfidence(70); setRequested('L2 validation + containment decision')
    const fam = guessFamily(row.alertId)
    const seed = guessSeed(row.alertId)
    const b = await wfGet('bundle', { family: fam, seed: String(seed), band: 'L1' })
    if (b?.ok) {
      setBundle(b)
      const evs = b.events as BundleEvent[]
      if (evs.length >= 2) setTimeline([
        { at: evs[0]!.event_ts, text: 'first observed event in the visible window' },
        { at: evs[evs.length - 1]!.event_ts, text: 'last observed event in the visible window' },
      ])
    } else { setBundle(null); say('err', 'Could not load the alert bundle.') }
  }

  const submitRaise = async () => {
    if (!active) return
    if (why.trim().length < 30) return say('err', '“Why suspicious” needs at least 30 characters — the L2 needs your reasoning, not a hunch.')
    if (scope.trim().length < 20) return say('err', '“Scope conclusion” needs at least 20 characters — name the entities you believe are affected.')
    const packet = {
      iocs: [], affectedUsers: [], affectedAssets: [], pinnedEventIds: pins,
      actionsTaken: ['viewed the band-visible bundle', 'checked baseline + change tickets'],
      containmentState: containment,
      timeline, scopeCandidates: bundle?.scopeCandidates?.map((s) => s.entity) ?? [],
      whySuspicious: why, scopeConclusion: scope, contradictingEvidence: contra,
      falsification: falsif, confidence, unknowns: [], requestedAction: requested,
    }
    setBusy('raise')
    const { data } = await wfPost({
      op: 'transition', alertId: active.alertId, via: 'raise', expectedVersion: active.version,
      family: guessFamily(active.alertId), seed: guessSeed(active.alertId), band: 'L1',
      payload: { raisePacket: packet },
    })
    setBusy('')
    if (data?.ok) { say('ok', 'Raised to L2 — the validator accepted your packet. The L2 desk picks it up next.') ; setActive(null); setBundle(null) }
    else if (data?.code === 'RETURNED_BY_L2') {
      say('err', `Returned by the L2 validator: ${(data.returnCodes ?? []).join(', ')}. Fix the packet and re-raise.`)
      // the bounce incremented the row's version — adopt it or the retry
      // hops with a stale expectedVersion (STALE_VERSION loop)
      if (typeof data.version === 'number') setActive((a) => (a && a.alertId === active.alertId ? { ...a, version: data.version as number } : a))
    }
    else say('err', `Raise failed: ${data?.code ?? 'unknown error'}`)
    await refresh()
  }

  // ---------- the L2 desk ----------
  const openL2 = async (row: QueueRow) => {
    setActive(row)
    setOob(''); setL2note(''); setImpactOut(null); setContainOut(null); setContainSteps('')
    let cur = row
    if (row.status === 'PENDING_L2') {
      setBusy(`l2-pickup:${row.alertId}`)
      const { data } = await wfPost({ op: 'transition', alertId: row.alertId, via: 'l2-pickup', expectedVersion: row.version })
      setBusy('')
      if (data?.ok) {
        cur = { ...row, status: data.status ?? 'TRIAGING_L2', version: data.version ?? row.version }
        setActive(cur)
        say('ok', `l2-pickup → ${data.status ?? 'TRIAGING_L2'}`)
      } else {
        return say('err', `Pickup failed: ${data?.code ?? 'unknown error'}`)
      }
    }
    const fam = guessFamily(cur.alertId)
    const seed = guessSeed(cur.alertId)
    const b = await wfGet('bundle', { family: fam, seed: String(seed), band: 'L2' })
    if (b?.ok) setBundle(b); else setBundle(null)
  }
  const [oob, setOob] = useState('')
  const [l2note, setL2note] = useState('')
  const [closeNotes, setCloseNotes] = useState<Record<string, string>>({})
  const [impactTarget, setImpactTarget] = useState('host')
  const [impactId, setImpactId] = useState('')
  const [impactTier, setImpactTier] = useState<'Tier-2' | 'Tier-1' | 'Tier-0'>('Tier-2')
  const [impactShared, setImpactShared] = useState(false)
  const [impactOut, setImpactOut] = useState<string | null>(null)
  const [containSteps, setContainSteps] = useState('')
  const [containOut, setContainOut] = useState<string | null>(null)
  const [expandedDiffId, setExpandedDiffId] = useState<string | null>(null)
  const [expertDiffs, setExpertDiffs] = useState<Record<string, ExpertDiffData>>({})
  const [expertDiffErrs, setExpertDiffErrs] = useState<Record<string, string>>({})

  const loadExpertDiff = async (row: QueueRow) => {
    if (expandedDiffId === row.alertId) {
      setExpandedDiffId(null)
      return
    }
    setExpandedDiffId(row.alertId)
    if (expertDiffs[row.alertId]) return
    setBusy(`diff:${row.alertId}`)
    const via = Array.isArray(row.raisePacket?.actionsTaken) ? row.raisePacket.actionsTaken as string[] : []
    const pinnedEventIds = Array.isArray(row.raisePacket?.pinnedEventIds) ? row.raisePacket.pinnedEventIds as string[] : []
    const { data } = await wfPost({
      op: 'expert-diff',
      alertId: row.alertId,
      family: guessFamily(row.alertId),
      seed: guessSeed(row.alertId),
      via,
      pinnedEventIds,
    })
    setBusy('')
    if (data?.ok && data.diff) {
      setExpertDiffs((prev) => ({ ...prev, [row.alertId]: data.diff as ExpertDiffData }))
      setExpertDiffErrs((prev) => { const n = { ...prev }; delete n[row.alertId]; return n })
    } else {
      setExpertDiffErrs((prev) => ({ ...prev, [row.alertId]: String(data?.message ?? 'expert diff unavailable') }))
    }
  }

  const runOob = async (channel: 'user' | 'manager' | 'it') => {
    if (!active) return
    setBusy(`oob:${channel}`)
    const { data } = await wfPost({ op: 'oob-verify', alertId: active.alertId, channel, subject: 'verify the activity in this alert' })
    setBusy('')
    if (data?.ok) { setOob(data.outcome.response); if (data.outcome.contradicts) say('ok', 'This channel CONTRADICTS the alert story — weigh it in your falsification notes.') }
    else say('err', 'out-of-band check failed')
  }
  const runImpact = async () => {
    setBusy('impact')
    const tier = impactTarget === 'host' ? impactTier : undefined
    const shared = impactTarget === 'ip' ? impactShared : undefined
    const { data } = await wfPost({ op: 'impact-check', target: { kind: impactTarget, id: impactId || 'the proposed target', tier, shared } })
    setBusy('')
    if (data?.ok) setImpactOut(data.impact.penalty ? `⚠ ${data.impact.opsAlert}` : `No business-disruption penalty for ${impactTarget} “${impactId || 'the proposed target'}” (${impactTarget === 'host' ? impactTier : impactTarget === 'ip' ? (impactShared ? 'shared egress' : 'dedicated IP') : impactTarget}).`)
  }
  const runContainment = async () => {
    setBusy('containment')
    const steps = containSteps.split('\n').map((s) => s.trim()).filter(Boolean).map((action) => ({ action }))
    const { data } = await wfPost({ op: 'containment-check', steps })
    setBusy('')
    if (data?.ok) {
      const r = data.result
      setContainOut(r.complete ? '✓ Containment plan is complete.' : `⚠ Gap: ${r.gap} — the activity re-ignites.`)
    }
  }

  // ---------- handover & QA ----------
  const [fromSeat, setFromSeat] = useState('L1')
  const [toSeat, setToSeat] = useState('L2')
  const buildHandover = () => {
    const open = queue.filter((r) => !['CLOSED', 'L1_CLOSED_FP', 'L1_CLOSED_BTP', 'REJECTED', 'DOWNGRADED', 'ACCEPTED'].includes(r.status))
    return open.map((r) => ({ alertId: r.alertId, state: r.status, note: r.closedReason ?? `severity ${r.severity}, in ${r.status}`, accepted: null }))
  }
  const saveHandoverNow = async () => {
    setBusy('handover-save')
    const { data } = await wfPost({ op: 'handover-save', payload: { fromSeat, toSeat, items: buildHandover() } })
    setBusy('')
    if (data?.ok) say('ok', `Handover saved: ${buildHandover().length} item(s) handed to the ${toSeat} desk.`)
    else say('err', 'handover save failed')
    await refresh()
  }
  const resolveHandoverItem = async (alertId: string, resolution: 'accept' | 'question' | 'return') => {
    setBusy(`handover:${alertId}`)
    const { data } = await wfPost({ op: 'handover-resolve', alertId, resolution })
    setBusy('')
    if (data?.ok) { setHandover(data.handover) } else say('err', 'handover resolve failed')
  }

  const l1Rows = useMemo(() => queue.filter((r) => ['NEW', 'CLAIMED', 'TRIAGING_L1', 'RETURN_TO_L1', 'REQUEST_EVIDENCE'].includes(r.status)), [queue])
  const l2Rows = useMemo(() => queue.filter((r) => ['PENDING_L2', 'TRIAGING_L2', 'ACCEPTED', 'INCIDENT_L3', 'RESPONSE_ACTIVE', 'CONTAINED', 'ERADICATION', 'RECOVERY_VALIDATION', 'POST_INCIDENT_REVIEW'].includes(r.status)), [queue])
  const archiveRows = useMemo(() => queue.filter((r) => (ARCHIVE_STATUSES as readonly string[]).includes(r.status)), [queue])

  return (
    <div className="min-h-screen bg-sd-base text-sd-ink">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <header className="mb-4 flex flex-wrap items-center gap-3 border-b border-sd-line pb-3">
          <Link href="/" className="text-xs font-medium text-sd-sec-mid hover:text-sd-ink">← back to the workspace</Link>
          <span className="h-4 w-px bg-sd-line" aria-hidden />
          <h1 className="text-[16px] font-semibold tracking-tight text-sd-ink">L1 → L2 → L3 Workflow Desk</h1>
          <nav className="ml-auto flex flex-wrap gap-0.5 rounded-md border border-sd-line bg-sd-surface2 p-0.5" aria-label="workflow desks">
            {([['l1', `L1 Desk (${l1Rows.length})`], ['l2', `L2/L3 Desk (${l2Rows.length})`], ['archive', `Archive (${archiveRows.length})`], ['flow', 'Handover & QA']] as Array<[Tab, string]>).map(([id, label]) => (
              <button key={id} onClick={() => { setTab(id); setActive(null); setBundle(null) }}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${tab === id ? 'bg-sd-ink text-sd-base' : 'text-sd-sec-mid hover:text-sd-ink'}`}
                aria-current={tab === id ? 'page' : undefined}>{label}</button>
            ))}
          </nav>
          <ThemeToggle />
          <button onClick={() => void refresh()} className={btnGhost} disabled={busy === 'refresh'}>
            {busy === 'refresh' ? 'Refreshing…' : 'Refresh'}
          </button>
        </header>

        {/* the 8-stage loop — calm hairline strip */}
        <ol className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-sd-line-soft pb-3 text-[11px] text-sd-sec-dim" aria-label="the 8-stage workflow loop">
          {['1 Intake', '2 Baseline', '3 Pivots', '4 Enrichment', '5 Scope', '6 Verdict', '7 Raise incident', '8 Handover'].map((s, i) => (
            <li key={s} className={`font-mono ${tab === 'l1' && i <= 6 ? 'font-medium text-sd-ink' : tab === 'l2' && i >= 2 ? 'font-medium text-sd-ink' : ''}`}>{s}</li>
          ))}
        </ol>

        {flash && (
          <p role="status" className={`mb-3 rounded-lg border px-3 py-2 text-xs ${flash.tone === 'ok' ? 'border-sd-mint-deep bg-sd-mint-wash text-sd-mint-text' : 'border-sd-orange-btn bg-sd-surface text-sd-orange-text'}`}>
            {flash.text}
          </p>
        )}

        {/* ---------------- L1 DESK ---------------- */}
        {tab === 'l1' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className={card} aria-label="intake queue">
              <h2 className="mb-2 text-sm font-semibold text-sd-sec">Intake — the shared queue</h2>
              <p className="mb-2 text-[11px] text-sd-sec-dim">Deterministic per detection family. Claiming mints your instance; your queue is your own.</p>
              <ul className="max-h-72 space-y-1.5 overflow-auto pr-1">
                {intake.map((r) => (
                  <li key={r.family} className="flex items-center gap-2 rounded-md border border-sd-line-soft bg-sd-surface px-2.5 py-1.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs text-sd-sec">{r.label}</span>
                      <span className="text-[10px] text-sd-sec-dim">{r.family} · band {r.familyBand}</span>
                    </span>
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] ${SEV_TONE[r.severity] ?? ''}`}>{r.severity}</span>
                    <button className={btnAct} onClick={() => void claimIntake(r)} disabled={busy === `claim:${r.family}`}>Claim</button>
                  </li>
                ))}
              </ul>
            </section>

            <section className={card} aria-label="my queue">
              <h2 className="mb-2 text-sm font-semibold text-sd-sec">My queue — L1 lifecycle</h2>
              {l1Rows.length === 0 && <p className="text-xs text-sd-sec-dim">Nothing claimed yet. Claim an intake alert to start the 8-stage loop.</p>}
              <ul className="max-h-72 space-y-2 overflow-auto pr-1">
                {l1Rows.map((r) => (
                  <li key={r.alertId} className="rounded-md border border-sd-line-soft bg-sd-surface px-2.5 py-2">
                    <div className="flex items-center gap-2">
                      <code className="text-[10px] text-sd-sec-dim">{r.alertId}</code>
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] ${statusTone(r.status)}`}>{r.status}</span>
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] ${SEV_TONE[r.severity] ?? ''}`}>{r.severity}</span>
                    </div>
                    {r.returnCount > 0 && (
                      <p className="mt-1 text-[11px] text-sd-orange-text">Returned {r.returnCount}× — deficiencies: {r.returnCodes.join(', ') || 'see L2 note'}</p>
                    )}
                    {(r.status === 'RETURN_TO_L1' || r.status === 'REQUEST_EVIDENCE') && r.closedReason && (
                      <p className="mt-1 text-[11px] text-sd-orange-text">L2 note: {r.closedReason}</p>
                    )}
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {r.status === 'NEW' && <button className={btnAct} onClick={() => void hop(r, 'claim')} disabled={busy === `claim:${r.alertId}`}>Claim</button>}
                      {(r.status === 'CLAIMED' || r.status === 'RETURN_TO_L1' || r.status === 'REQUEST_EVIDENCE') && (
                        <button className={btnAct} onClick={() => void hop(r, 'start-triage')} disabled={busy === `start-triage:${r.alertId}`}>
                          {r.status === 'CLAIMED' ? 'Start triage' : 'Resume triage'}
                        </button>
                      )}
                      {r.status === 'TRIAGING_L1' && (
                        <div className="flex w-full flex-col gap-1.5">
                          <div className="flex flex-wrap gap-1.5">
                            <button className={btnAct} onClick={() => void openRaiseForm(r)} disabled={busy === 'raise'}>Raise to L2…</button>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              value={closeNotes[r.alertId] ?? ''}
                              onChange={(e) => setCloseNotes((prev) => ({ ...prev, [r.alertId]: e.target.value }))}
                              placeholder="Closure note (required for FP/BTP)"
                              aria-label={`Closure note for ${r.alertId}`}
                              className="min-w-[160px] flex-1 rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1 text-[11px] text-sd-sec placeholder:text-sd-sec-dim"
                            />
                            <button
                              className={btnGhost}
                              onClick={() => {
                                const note = (closeNotes[r.alertId] ?? '').trim()
                                if (!note) return say('err', 'Enter a short analyst note explaining why this is a false positive.')
                                void hop(r, 'classify-fp', { payload: { note } })
                              }}
                              disabled={busy === `classify-fp:${r.alertId}`}
                            >
                              Classify FP
                            </button>
                            <button
                              className={btnGhost}
                              onClick={() => {
                                const note = (closeNotes[r.alertId] ?? '').trim()
                                if (!note) return say('err', 'Enter a short analyst note explaining why this is a benign true positive.')
                                void hop(r, 'classify-btp', { payload: { note } })
                              }}
                              disabled={busy === `classify-btp:${r.alertId}`}
                            >
                              Classify BTP
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* the raise packet drawer — stages 2..7 in one panel */}
            {active && bundle && (
              <section className={`${card} lg:col-span-2 border-sd-cobalt-deep/40`} aria-label="raise packet">
                <h2 className="mb-1 text-sm font-semibold text-sd-sec">Raise packet — {active.alertId}</h2>
                <p className="mb-2 text-[11px] text-sd-sec-dim">The L2 validator checks your packet against THIS bundle: pins must be real event ids, the timeline must cover the window, the scope must name a real chain entity, and the baseline (change tickets / HR) must be considered.</p>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <h3 className="mb-1 text-xs font-semibold text-sd-sec-mid">Evidence — pin what you pivoted on</h3>
                    <ul className="max-h-40 space-y-1 overflow-auto rounded-md border border-sd-line-soft bg-sd-surface p-2">
                      {bundle.events.map((e) => (
                        <li key={e.event_id}>
                          <label className="flex cursor-pointer items-start gap-2 text-[11px]">
                            <input type="checkbox" checked={pins.includes(e.event_id)} onChange={(ev) => setPins(ev.target.checked ? [...pins, e.event_id] : pins.filter((p) => p !== e.event_id))} className="mt-0.5" />
                            <span>
                              <code className="text-sd-sec-mid">{e.event_ts.replace('T', ' ').slice(0, 19)}</code>{' '}
                              <span className="text-sd-sec-dim">{e.action ?? 'event'}</span>{' '}
                              {e.user && <span className="text-sd-sec-dim">user={e.user}</span>}{' '}
                              {e.host && <span className="text-sd-sec-dim">host={e.host}</span>}{' '}
                              {e.domain && <span className="text-sd-sec-dim">domain={e.domain}</span>}
                              {e.cmd_line && <code className="block truncate text-[10px] text-sd-sec-dim">{e.cmd_line}</code>}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    <h3 className="mt-2 mb-1 text-xs font-semibold text-sd-sec-mid">Baseline & business context (stage 2)</h3>
                    <ul className="max-h-28 space-y-1 overflow-auto rounded-md border border-sd-line-soft bg-sd-surface p-2 text-[11px] text-sd-sec-dim">
                      {bundle.context.changeTickets.map((t) => <li key={t.id}>🎫 {t.id}: {t.text}</li>)}
                      {bundle.context.hr.map((h) => <li key={h.user}>👤 {h.user} — {h.role}, {h.status}</li>)}
                      {bundle.context.baseline30d.map((b) => <li key={b}>📈 {b}</li>)}
                      {bundle.context.approvedTools.length > 0 && <li>🛠 approved tooling: {bundle.context.approvedTools.join(', ')}</li>}
                    </ul>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[11px]"><span className="text-sd-sec-mid">Why suspicious (≥30 chars — stage 6 reasoning):</span>
                      <textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={3} className="mt-1 w-full rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1.5 text-xs text-sd-sec" placeholder="What in the evidence contradicts the baseline?" /></label>
                    <label className="block text-[11px]"><span className="text-sd-sec-mid">Scope conclusion (≥20 chars — stage 5):</span>
                      <textarea value={scope} onChange={(e) => setScope(e.target.value)} rows={2} className="mt-1 w-full rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1.5 text-xs text-sd-sec" placeholder="Name the users/hosts/domains you believe are in scope." /></label>
                    <label className="block text-[11px]"><span className="text-sd-sec-mid">Contradicting evidence you checked:</span>
                      <input value={contra} onChange={(e) => setContra(e.target.value)} className="mt-1 w-full rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1.5 text-xs text-sd-sec" placeholder="tickets / HR / manager checks — or 'none found'" /></label>
                    <label className="block text-[11px]"><span className="text-sd-sec-mid">Falsification — what would disprove your read:</span>
                      <input value={falsif} onChange={(e) => setFalsif(e.target.value)} className="mt-1 w-full rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1.5 text-xs text-sd-sec" placeholder="e.g. 'if this were the corporate VPN egress it would appear in the VPN log'" /></label>
                    <label className="block text-[11px]"><span className="text-sd-sec-mid">Containment state (stage 7):</span>
                      <input value={containment} onChange={(e) => setContainment(e.target.value)} className="mt-1 w-full rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1.5 text-xs text-sd-sec" /></label>
                    <label className="flex items-center gap-2 text-[11px]"><span className="text-sd-sec-mid">Confidence:</span>
                      <input type="range" min={0} max={100} value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} className="flex-1" />
                      <span className="w-8 text-right text-sd-sec">{confidence}</span></label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {timeline.map((t, i) => (
                        <input key={i} value={t.text} onChange={(e) => setTimeline(timeline.map((x, j) => j === i ? { ...x, text: e.target.value } : x))}
                          className="rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1 text-[10px] text-sd-sec" aria-label={`timeline entry ${i + 1}`} />
                      ))}
                    </div>
                    <div className="flex gap-1.5 pt-1">
                      <button className={btnAct} onClick={() => void submitRaise()} disabled={busy === 'raise'}>{busy === 'raise' ? 'raising…' : `Raise to L2 (pins: ${pins.length})`}</button>
                      <button className={btnGhost} onClick={() => { setActive(null); setBundle(null) }}>Cancel</button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {/* ---------------- L2 DESK ---------------- */}
        {tab === 'l2' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className={card} aria-label="L2 queue">
              <h2 className="mb-2 text-sm font-semibold text-sd-sec">L2 queue — escalations awaiting validation</h2>
              {l2Rows.length === 0 && <p className="text-xs text-sd-sec-dim">Nothing pending. Raise an alert from the L1 desk first.</p>}
              <ul className="space-y-2">
                {l2Rows.map((r) => (
                  <li key={r.alertId} className="rounded-md border border-sd-line-soft bg-sd-surface px-2.5 py-2">
                    <div className="flex items-center gap-2">
                      <code className="text-[10px] text-sd-sec-dim">{r.alertId}</code>
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] ${statusTone(r.status)}`}>{r.status}</span>
                      {r.returnCount > 0 && <span className="text-[10px] text-sd-orange-text">returned {r.returnCount}×</span>}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {r.status === 'PENDING_L2' && <button className={btnAct} onClick={() => void openL2(r)}>Pick up for validation</button>}
                      {r.status === 'TRIAGING_L2' && <button className={btnAct} onClick={() => void openL2(r)}>Open validation panel</button>}
                      {r.status === 'ACCEPTED' && (
                        <>
                          <button className={btnAct} onClick={() => void hop(r, 'confirm-incident', { payload: { note: 'confirmed — promoting to L3 incident' } })}>Confirm incident → L3</button>
                          <button className={btnGhost} onClick={() => void hop(r, 'close', { payload: { note: 'resolved at L2' } })}>Close</button>
                        </>
                      )}
                      {r.status === 'INCIDENT_L3' && <button className={btnAct} onClick={() => void hop(r, 'response-start', { payload: { note: 'L3 IR commander started active response' } })}>Start L3 response</button>}
                      {r.status === 'RESPONSE_ACTIVE' && <button className={btnAct} onClick={() => void hop(r, 'contain', { payload: { artefact: { kind: 'containment-proof', summary: 'Surgical containment verified' }, note: 'containment proof recorded' } })}>Record containment</button>}
                      {r.status === 'CONTAINED' && <button className={btnAct} onClick={() => void hop(r, 'eradicate', { payload: { artefact: { kind: 'eradication-proof', summary: 'Persistence removed and verified' }, note: 'eradication proof recorded' } })}>Record eradication</button>}
                      {r.status === 'ERADICATION' && <button className={btnAct} onClick={() => void hop(r, 'validate-recovery', { payload: { artefact: { kind: 'recovery-proof', summary: 'Host/service telemetry clean' }, note: 'recovery validated' } })}>Validate recovery</button>}
                      {r.status === 'RECOVERY_VALIDATION' && <button className={btnAct} onClick={() => void hop(r, 'pir', { payload: { note: 'entering post-incident review' } })}>Open PIR</button>}
                      {r.status === 'POST_INCIDENT_REVIEW' && <button className={btnAct} onClick={() => void hop(r, 'close', { payload: { note: 'PIR complete — closed' } })}>Close incident</button>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {active && (
              <section className={`${card} border-sd-cobalt-dim`} aria-label="L2 validation panel">
                <h2 className="mb-1 text-sm font-semibold text-sd-sec">Validating {active.alertId}</h2>
                {active.raisePacket ? (
                  <details open className="mb-2 rounded-md border border-sd-line-soft bg-sd-surface p-2 text-[11px] text-sd-sec-mid">
                    <summary className="cursor-pointer text-xs font-semibold">The L1's raise packet</summary>
                    <dl className="mt-1.5 space-y-1">
                      <dt className="text-sd-sec-dim">Why suspicious</dt><dd className="text-sd-sec">{String(active.raisePacket.whySuspicious ?? '')}</dd>
                      <dt className="text-sd-sec-dim">Scope</dt><dd className="text-sd-sec">{String(active.raisePacket.scopeConclusion ?? '')}</dd>
                      <dt className="text-sd-sec-dim">Contradicting evidence</dt><dd className="text-sd-sec">{String(active.raisePacket.contradictingEvidence ?? '')}</dd>
                      <dt className="text-sd-sec-dim">Falsification</dt><dd className="text-sd-sec">{String(active.raisePacket.falsification ?? '')}</dd>
                      <dt className="text-sd-sec-dim">Containment state</dt><dd className="text-sd-sec">{String(active.raisePacket.containmentState ?? '')}</dd>
                      <dt className="text-sd-sec-dim">Confidence</dt><dd className="text-sd-sec">{String(active.raisePacket.confidence ?? '')}</dd>
                      <dt className="text-sd-sec-dim">Requested action</dt><dd className="text-sd-sec">{String(active.raisePacket.requestedAction ?? '')}</dd>
                      <dt className="text-sd-sec-dim">Pinned events</dt><dd className="font-mono text-[10px] text-sd-sec-dim">{(active.raisePacket.pinnedEventIds as string[] | undefined)?.join(', ')}</dd>
                    </dl>
                  </details>
                ) : <p className="mb-2 text-[11px] text-sd-sec-dim">No raise packet stored.</p>}

                {active.raisePacket && bundle && (() => {
                  const pinned = (active.raisePacket!.pinnedEventIds as string[] | undefined) ?? []
                  const sliceIds = new Set((bundle.events ?? []).map((e) => e.event_id))
                  const holds = pinned.filter((id) => sliceIds.has(id))
                  const absent = pinned.filter((id) => !sliceIds.has(id))
                  const unpinned = (bundle.events ?? []).filter((e) => !pinned.includes(e.event_id))
                  return (
                    <div className="mb-2 rounded-md border border-sd-line-soft bg-sd-surface p-2 text-[11px]" data-testid="l2-evidence-contrast">
                      <h4 className="text-xs font-semibold text-sd-sec-mid">Evidence contrast — the L1&rsquo;s pins vs this deeper slice</h4>
                      <ul className="mt-1 space-y-0.5 text-sd-sec-dim">
                        <li data-testid="l2-contrast-holds">{holds.length} of {pinned.length} pinned events hold at L2 depth{pinned.length > 0 && holds.length === 0 ? ' — none of the L1&rsquo;s evidence survives this depth; weigh a return' : ''}</li>
                        {absent.length > 0 && <li className="text-sd-orange-text" data-testid="l2-contrast-absent">pinned but not in this slice: {absent.join(', ')}</li>}
                        <li data-testid="l2-contrast-unpinned">{unpinned.length} deeper-slice events the packet did not pin{unpinned.length > 0 ? ` — first: ${unpinned.slice(0, 3).map((e) => e.event_id).join(', ')}` : ''}</li>
                      </ul>
                    </div>
                  )
                })()}

                <h3 className="mb-1 text-xs font-semibold text-sd-sec-mid">Deeper pivots — the L2-visible slice</h3>
                <ul className="mb-2 max-h-36 space-y-1 overflow-auto rounded-md border border-sd-line-soft bg-sd-surface p-2 text-[11px] text-sd-sec-dim">
                  {(bundle?.events ?? []).map((e) => (
                    <li key={e.event_id}><code>{e.event_ts.slice(0, 19)}</code> {e.action} {e.user ? `user=${e.user}` : ''} {e.host ? `host=${e.host}` : ''} {e.domain ?? ''}</li>
                  ))}
                  {bundle?.hypotheses?.map((h) => <li key={h.id} className="text-sd-cobalt-text">hypothesis: {h.text} — discriminate via: {h.discriminating}</li>)}
                </ul>

                <h3 className="mb-1 text-xs font-semibold text-sd-sec-mid">Falsification — out-of-band checks</h3>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  <button className={btnGhost} onClick={() => void runOob('user')} disabled={busy.startsWith('oob:')}>Ask the user</button>
                  <button className={btnGhost} onClick={() => void runOob('manager')} disabled={busy.startsWith('oob:')}>Ask the manager</button>
                  <button className={btnGhost} onClick={() => void runOob('it')} disabled={busy.startsWith('oob:')}>Ask IT / helpdesk</button>
                </div>
                {oob && <p className="mb-2 rounded-md border border-sd-line-soft bg-sd-surface p-2 text-[11px] text-sd-sec-mid">📨 {oob}</p>}

                <h3 className="mb-1 text-xs font-semibold text-sd-sec-mid">Containment recommendation</h3>
                <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <select value={impactTarget} onChange={(e) => setImpactTarget(e.target.value)} className="rounded-md border border-sd-line-soft bg-sd-surface px-1.5 py-1 text-xs" aria-label="target kind">
                    <option value="host">host</option><option value="ip">ip</option><option value="account">account</option><option value="service-account">service-account</option>
                  </select>
                  <input value={impactId} onChange={(e) => setImpactId(e.target.value)} placeholder="target id" className="w-32 rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1 text-xs" />
                  {impactTarget === 'host' && (
                    <select
                      value={impactTier}
                      onChange={(e) => setImpactTier(e.target.value as 'Tier-2' | 'Tier-1' | 'Tier-0')}
                      className="rounded-md border border-sd-line-soft bg-sd-surface px-1.5 py-1 text-xs"
                      aria-label="host criticality tier"
                    >
                      <option value="Tier-2">Tier-2 (workstation)</option>
                      <option value="Tier-1">Tier-1 (app server)</option>
                      <option value="Tier-0">Tier-0 (DC / core DB)</option>
                    </select>
                  )}
                  {impactTarget === 'ip' && (
                    <label className="inline-flex items-center gap-1 rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1 text-[11px] text-sd-sec">
                      <input
                        type="checkbox"
                        checked={impactShared}
                        onChange={(e) => setImpactShared(e.target.checked)}
                      />
                      shared VPN/NAT egress
                    </label>
                  )}
                  <button className={btnGhost} onClick={() => void runImpact()} disabled={busy === 'impact'}>Impact check</button>
                  <button className={btnGhost} onClick={() => void runContainment()} disabled={busy === 'containment'}>Check plan completeness</button>
                </div>
                <textarea value={containSteps} onChange={(e) => setContainSteps(e.target.value)} rows={2} placeholder={'one containment step per line, e.g.\nreset-password for the affected account\nrevoke all sessions and refresh tokens'} className="mb-2 w-full rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1.5 text-[11px] text-sd-sec" />
                {impactOut && <p className="mb-1 text-[11px] text-sd-orange-text">{impactOut}</p>}
                {containOut && <p className="mb-2 text-[11px] text-sd-orange-text">{containOut}</p>}

                <h3 className="mb-1 text-xs font-semibold text-sd-sec-mid">The L2 decision</h3>
                <input value={l2note} onChange={(e) => setL2note(e.target.value)} placeholder="decision note (returned packets must say what's missing)" className="mb-1.5 w-full rounded-md border border-sd-line-soft bg-sd-surface px-2 py-1.5 text-[11px] text-sd-sec" />
                {active.status === 'TRIAGING_L2' && (
                  <div className="flex flex-wrap gap-1.5">
                    <button className={btnAct} onClick={() => void hop(active, 'accept', { payload: { note: l2note || 'packet validated by L2' } })} disabled={busy === `accept:${active.alertId}`}>Accept</button>
                    <button className={btnGhost} onClick={() => void hop(active, 'return-to-l1', { payload: { reason: l2note || 'insufficient discriminating evidence', note: l2note || 'insufficient discriminating evidence' } })} disabled={busy === `return-to-l1:${active.alertId}`}>Return to L1</button>
                    <button className={btnGhost} onClick={() => void hop(active, 'reject', { payload: { note: l2note || 'not a real detection' } })} disabled={busy === `reject:${active.alertId}`}>Reject</button>
                    <button className={btnGhost} onClick={() => void hop(active, 'downgrade', { payload: { note: l2note || 'downgraded after validation' } })} disabled={busy === `downgrade:${active.alertId}`}>Downgrade</button>
                    <button className={btnGhost} onClick={() => void hop(active, 'request-evidence', { payload: { note: l2note || 'need additional pivots from L1' } })} disabled={busy === `request-evidence:${active.alertId}`}>Request evidence</button>
                    <button className={btnAct} onClick={() => void hop(active, 'confirm-incident', { payload: { note: l2note || 'confirmed — opening the incident' } })} disabled={busy === `confirm-incident:${active.alertId}`}>Confirm incident → L3</button>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* ---------------- ARCHIVE / CLOSED & EXPERT DIFF ---------------- */}
        {tab === 'archive' && (
          <section className={card} aria-label="closed and archived cases">
            <h2 className="mb-1 text-sm font-semibold text-sd-sec">Closed &amp; archived cases</h2>
            <p className="mb-3 text-[11px] text-sd-sec-dim">
              Every closed, false-positive, benign-true-positive, rejected, downgraded, or post-incident-review case stays inspectable here. Expand Expert Diff to compare your pivots against the senior reference path.
            </p>
            {archiveRows.length === 0 ? (
              <p className="text-xs text-sd-sec-dim">No closed or archived cases yet. Close an alert from L1 or L2/L3 to inspect it here.</p>
            ) : (
              <ul className="space-y-2.5">
                {archiveRows.map((r) => {
                  const isOpen = expandedDiffId === r.alertId
                  const diff = expertDiffs[r.alertId]
                  const diffErr = expertDiffErrs[r.alertId]
                  return (
                    <li key={r.alertId} className="rounded-md border border-sd-line-soft bg-sd-surface px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="text-[11px] text-sd-ink-2">{r.alertId}</code>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] ${statusTone(r.status)}`}>{r.status}</span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] ${SEV_TONE[r.severity] ?? ''}`}>{r.severity}</span>
                        {r.returnCount > 0 && <span className="text-[10px] text-sd-orange-text">returned {r.returnCount}×</span>}
                        <button
                          className={`ml-auto ${btnAct}`}
                          onClick={() => void loadExpertDiff(r)}
                          disabled={busy === `diff:${r.alertId}`}
                        >
                          {busy === `diff:${r.alertId}` ? 'Loading diff…' : isOpen ? 'Hide Expert Diff' : 'Expert Diff'}
                        </button>
                      </div>
                      {r.closedReason && (
                        <p className="mt-1.5 text-[11px] text-sd-sec-mid">Note / reason: <span className="text-sd-sec-strong">{r.closedReason}</span></p>
                      )}
                      {r.returnCodes.length > 0 && (
                        <p className="mt-0.5 text-[10px] text-sd-orange-text">Return codes: {r.returnCodes.join(', ')}</p>
                      )}
                      {r.raisePacket && (
                        <details className="mt-2 rounded border border-sd-line-soft bg-sd-base/40 px-2.5 py-1.5 text-[11px]">
                          <summary className="cursor-pointer font-semibold text-sd-sec-mid">Submitted raise packet</summary>
                          <dl className="mt-1.5 space-y-1 text-sd-sec-dim">
                            {r.raisePacket.whySuspicious ? <><dt className="font-semibold text-sd-sec-mid">Why suspicious</dt><dd>{String(r.raisePacket.whySuspicious)}</dd></> : null}
                            {r.raisePacket.scopeConclusion ? <><dt className="font-semibold text-sd-sec-mid">Scope</dt><dd>{String(r.raisePacket.scopeConclusion)}</dd></> : null}
                            {Array.isArray(r.raisePacket.pinnedEventIds) && r.raisePacket.pinnedEventIds.length > 0 ? (
                              <><dt className="font-semibold text-sd-sec-mid">Pinned events</dt><dd className="font-mono text-[10px]">{(r.raisePacket.pinnedEventIds as string[]).join(', ')}</dd></>
                            ) : null}
                          </dl>
                        </details>
                      )}
                      {isOpen && (
                        <div className="mt-2.5 rounded-md border border-sd-cobalt-deep/35 bg-sd-cobalt/5 p-3 text-[11px]" data-testid="expert-diff-panel">
                          <h3 className="mb-2 text-xs font-semibold text-sd-cobalt-text">Expert Diff — {r.alertId}</h3>
                          {diffErr ? (
                            <p className="text-sd-orange-text">{diffErr}</p>
                          ) : !diff ? (
                            <p className="text-sd-sec-dim">Loading comparison against full L3 chain…</p>
                          ) : (
                            <div className="space-y-2">
                              <div className="grid gap-2 md:grid-cols-3">
                                <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
                                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Your pivots</div>
                                  {diff.yourPivots.length ? (
                                    <ul className="space-y-0.5 text-sd-sec">
                                      {diff.yourPivots.map((p, i) => <li key={i}>• {p}</li>)}
                                    </ul>
                                  ) : <span className="text-sd-sec-dim">None recorded</span>}
                                </div>
                                <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
                                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-mint-text">Senior pivots</div>
                                  {diff.seniorPivots.length ? (
                                    <ul className="space-y-0.5 text-sd-sec">
                                      {diff.seniorPivots.map((p, i) => <li key={i}>• {p}</li>)}
                                    </ul>
                                  ) : <span className="text-sd-sec-dim">None</span>}
                                </div>
                                <div className="rounded border border-sd-line-soft bg-sd-surface p-2">
                                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-sd-orange-text">Decisive missed</div>
                                  {diff.decisiveMissed.length ? (
                                    <ul className="space-y-0.5 text-sd-sec">
                                      {diff.decisiveMissed.map((p, i) => <li key={i}>• {p}</li>)}
                                    </ul>
                                  ) : <span className="text-sd-mint-text">None missed</span>}
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-sd-sec-mid">
                                <span>Estimated noise time: <strong className="font-mono text-sd-ink">{diff.noiseTimeMin}m</strong></span>
                              </div>
                              <div className="rounded border border-sd-line-soft bg-sd-base p-2">
                                <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-dim">Fastest query</div>
                                <code className="block break-all font-mono text-[10.5px] text-sd-cobalt-text">{diff.fastestQuery}</code>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}

        {/* ---------------- HANDOVER & QA ---------------- */}
        {tab === 'flow' && (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className={card} aria-label="handover">
              <h2 className="mb-2 text-sm font-semibold text-sd-sec">Shift handover</h2>
              <div className="mb-2 flex items-center gap-1.5 text-[11px]">
                <span className="text-sd-sec-dim">hand</span>
                <select value={fromSeat} onChange={(e) => setFromSeat(e.target.value)} className="rounded-md border border-sd-line-soft bg-sd-surface px-1.5 py-1 text-xs" aria-label="from seat">
                  <option value="L1">L1</option><option value="L2">L2</option><option value="L3">L3</option>
                </select>
                <span className="text-sd-sec-dim">to</span>
                <select value={toSeat} onChange={(e) => setToSeat(e.target.value)} className="rounded-md border border-sd-line-soft bg-sd-surface px-1.5 py-1 text-xs" aria-label="to seat">
                  <option value="L1">L1</option><option value="L2">L2</option><option value="L3">L3</option>
                </select>
                <button className={btnAct} onClick={() => void saveHandoverNow()} disabled={busy === 'handover-save'}>Save handover ({buildHandover().length} open)</button>
              </div>
              {handover?.open ? (
                <ul className="space-y-1.5">
                  <li className="text-[11px] text-sd-sec-dim">Incoming {handover.fromSeat} → {handover.toSeat}: {handover.items.length} item(s)</li>
                  {handover.items.map((i) => (
                    <li key={i.alertId} className="rounded-md border border-sd-line-soft bg-sd-surface px-2.5 py-1.5 text-[11px]">
                      <code className="text-sd-sec-dim">{i.alertId}</code> <span className="text-sd-sec-dim">{i.state}</span>
                      <span className="block text-sd-sec-mid">{i.note}</span>
                      <span className="mt-1 flex gap-1.5">
                        <button className={btnGhost} onClick={() => void resolveHandoverItem(i.alertId, 'accept')} disabled={busy === `handover:${i.alertId}`}>Accept</button>
                        <button className={btnGhost} onClick={() => void resolveHandoverItem(i.alertId, 'question')} disabled={busy === `handover:${i.alertId}`}>Question</button>
                        <button className={btnGhost} onClick={() => void resolveHandoverItem(i.alertId, 'return')} disabled={busy === `handover:${i.alertId}`}>Return</button>
                        {i.accepted && <span className="self-center text-[10px] text-sd-mint-text">resolved: {i.accepted}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-sd-sec-dim">No open handover.</p>}
            </section>

            <section className={card} aria-label="QA feedback">
              <h2 className="mb-2 text-sm font-semibold text-sd-sec">QA feedback on my closures</h2>
              {qa.length === 0 && <p className="text-xs text-sd-sec-dim">No QA samples yet — QA samples 10% of FP/BTP closures (all Critical FPs) and returns weak ones with feedback.</p>}
              <ul className="space-y-1.5">
                {qa.map((q, i) => (
                  <li key={`${q.alertId}-${i}`} className={`rounded-md border px-2.5 py-1.5 text-[11px] ${q.verdict === 'pass' ? 'border-sd-mint-deep bg-sd-mint-wash' : 'border-sd-orange-btn bg-sd-surface'}`}>
                    <code className="text-sd-sec-dim">{q.alertId}</code> — QA {q.verdict}
                    {q.feedback && <span className="block text-sd-sec-mid">{q.feedback}</span>}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

/** `WF-<family>-s<seed>-<nonce>` → the family the row was minted from.
 *  Family ids contain hyphens; the seed is always `s<digits>` and the
 *  nonce is base36, so the parse is unambiguous. */
function guessFamily(alertId: string): string {
  const m = /^WF-(.+)-s\d+-[0-9a-z]{6,}$/.exec(alertId)
  return m?.[1] ?? 'session-token-replay'
}

/** the instance seed minted at claim — both desks must regenerate the
 *  SAME bundle (the L2 sees a wider slice of the same chain). */
function guessSeed(alertId: string): number {
  const m = /-s(\d+)-[0-9a-z]{6,}$/.exec(alertId)
  return m ? Number(m[1]) : 7
}
