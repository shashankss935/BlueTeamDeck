'use client'

// ============================================================
// Mail & Malware Triage view (v18)
// The email-borne intrusion path in one screen: a SEG-style
// mailbox queue (header authentication SPF/DKIM/DMARC + full
// RFC 5322 raw headers, attachment detonation verdicts, URL
// reputation, campaign peers) plus a malware bench with sandbox
// artifacts — process tree, dropped files, persistence, C2
// indicators and extracted IOCs. Every IOC pivots straight into
// the Threat Intel live lookup; rows link into the Alert Triage
// workspace for the graded investigation.
// ============================================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Mail, Bug, Loader2, ShieldAlert, ExternalLink, Paperclip, Link2, Users, Cpu, FileWarning, Braces, Globe, Workflow } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSoc } from '@/store/soc-client'

interface DetonationMini {
  deviceId: string
  os: string
  sandboxVerdict?: string
  processTree: Array<{ pid: number; name?: string; parent?: string; cmd?: string; verdict?: string; path?: string }>
}

interface MailRow {
  alertId: string
  chainId?: string
  severity: string
  status: string
  classification?: string
  receivedAt: string
  from: string
  replyTo?: string
  subject: string
  messageId: string
  recipients: string[]
  spf: string
  dkim: string
  dmarc: string
  deliveryStatus: string
  attachments: Array<{ name: string; type: string; size: string; sha256: string; sandboxVerdict: string }>
  urls: Array<{ url: string; verdict: string }>
  peers: Array<{ id: string; title: string; severity: string }>
  detonation?: DetonationMini
}

interface MalwareCase {
  alertId: string
  severity: string
  title: string
  type: string
  status: string
  hostname?: string
  user?: string
  createdAt: string
  deviceId: string
  os: string
  loggedInUser: string
  sandboxVerdict?: string
  attackId?: string
  attackName?: string
  processTree: Array<{ pid: number; name?: string; parent?: string; cmd?: string; verdict?: string; path?: string }>
  files: Array<{ path: string; sha256: string; verdict: string; action: string }>
  registry: Array<{ key: string; value: string; verdict: string }>
  persistence: string[]
  c2: string[]
  iocs: { hashes: string[]; domains: string[]; ips: string[] }
}

interface MailWire {
  mail: MailRow[]
  malware: MalwareCase[]
  stats: { messages: number; authFails: number; detonated: number; malwareCases: number; pool: number }
}

const authChip = (v: string) => {
  if (/^pass/i.test(v.trim())) return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
  if (/fail|none/i.test(v)) return 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
  return 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
}
const sevTone = (s: string) => (s === 'Critical' ? 'border-rose-500/50 text-rose-700 dark:text-rose-300' : s === 'High' ? 'border-amber-500/50 text-amber-700 dark:text-amber-300' : 'border-zinc-700 text-zinc-500')
const isBadVerdict = (v: string) => /malicious|ransom|crypto|phish|credential|c2/i.test(v)

const domainOf = (url: string) => /(?:h?xxps?:\/\/)?([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/i.exec(url)?.[1] ?? url

export function MailView() {
  const { setView, selectAlert, setIntelSeed } = useSoc()
  const [wire, setWire] = useState<MailWire | null>(null)
  const [tab, setTab] = useState<'mail' | 'malware'>('mail')
  const [selId, setSelId] = useState<string | null>(null)
  const [caseId, setCaseId] = useState<string | null>(null)
  const [showRaw, setShowRaw] = useState(false)
  // v22: graded disposition without leaving the mailbox
  const [dispoBusy, setDispoBusy] = useState(false)
  const [dispoMsg, setDispoMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/soc/mail', { cache: 'no-store' })
      if (res.ok) setWire(await res.json())
    } catch { /* retried on next open */ }
  }, [])

  useEffect(() => { void load() }, [load])

  const sel = useMemo(() => wire?.mail.find((m) => m.alertId === selId) ?? null, [wire, selId])
  const selCase = useMemo(() => wire?.malware.find((m) => m.alertId === caseId) ?? null, [wire, caseId])

  if (!wire) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-zinc-500">
        <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
        <p className="text-sm">Pulling mailbox + sandbox records from the live estate…</p>
      </div>
    )
  }

  const openInTriage = (alertId: string) => { selectAlert(alertId); setView('triage') }
  const pivotIntel = (value: string) => { setIntelSeed({ value, from: sel?.alertId ?? selCase?.alertId ?? 'mail' }); setView('intel') }

  // v22: file the disposition straight from the mail workbench — same graded
  // classify pipeline as Alert Triage (XP, accuracy and streaks all count).
  const classify = async (alertId: string, classification: 'True Positive' | 'False Positive' | 'Benign True Positive') => {
    setDispoBusy(true)
    setDispoMsg(null)
    try {
      const r = await fetch('/api/soc/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'classify', alertId, classification }) })
      const j = (await r.json()) as { ok: boolean; message: string }
      setDispoMsg(j.message)
      await load()
    } catch {
      setDispoMsg('Classification failed — the action API did not respond.')
    } finally {
      setDispoBusy(false)
    }
  }

  // RFC 5322 view — synthesized from the gateway-parsed fields so the analyst
  // sees the message the way the SEG did (Received chain + Authentication-Results).
  const rawHeaders = (m: MailRow) => {
    const dom = domainOf(m.from)
    return [
      `Received: from mail-out.${dom} (unknown [${m.dmarc.startsWith('pass') ? 'sender SPF range' : 'unlisted'}])`,
      `\tby seg01.corp.example with ESMTPS id ${m.messageId.replace(/[<>.]/g, '').slice(0, 10).toUpperCase()};`,
      `\t${new Date(m.receivedAt).toUTCString()}`,
      `Authentication-Results: seg01.corp.example; spf=${m.spf.split(' ')[0]} dkim=${m.dkim.split(' ')[0]} dmarc=${m.dmarc.startsWith('fail') ? 'fail' : m.dmarc.split(' ')[0]}`,
      `X-Originating-IP: [gateway-logged — see SEG delivery log in Alert Triage]`,
      `From: ${m.from}`,
      m.replyTo ? `Reply-To: ${m.replyTo}` : null,
      `To: ${m.recipients.slice(0, 3).join(', ')}${m.recipients.length > 3 ? `, +${m.recipients.length - 3} more` : ''}`,
      `Subject: ${m.subject}`,
      `Message-ID: ${m.messageId}`,
      `Date: ${new Date(m.receivedAt).toUTCString()}`,
      `X-SEG-Verdict: ${m.deliveryStatus}`,
      m.attachments.length ? `X-Attachments: ${m.attachments.map((a) => a.name).join(', ')}` : null,
    ].filter(Boolean).join('\n')
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100"><Mail className="h-5 w-5 text-cyan-600 dark:text-cyan-300" /> Mail & Malware Triage</h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-zinc-500">
            The phishing-to-payload path in one screen: gateway authentication (SPF/DKIM/DMARC + raw headers), attachment detonation, URL reputation and campaign peers — then the malware bench with sandbox artifacts, C2 indicators and extracted IOCs that pivot into Threat Intel.
          </p>
        </div>
        <div className="flex gap-2 font-mono text-[10px]">
          <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-cyan-700 dark:text-cyan-300">{wire.stats.messages} messages</span>
          <span className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-rose-700 dark:text-rose-300">{wire.stats.authFails} DMARC fail</span>
          <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-amber-700 dark:text-amber-300">{wire.stats.detonated} malicious attachments</span>
          <span className="rounded border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-violet-700 dark:text-violet-300">{wire.stats.malwareCases} malware cases</span>
        </div>
      </header>

      <div className="flex gap-1.5">
        {([['mail', 'Mailbox queue', Mail], ['malware', 'Malware bench', Bug]] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)}
            className={cn('inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide transition-colors',
              tab === id ? 'border-violet-500 bg-violet-600 text-white shadow-sm' : 'border-zinc-700 text-zinc-500 hover:border-zinc-500')}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* ---------------- mailbox queue ---------------- */}
      {tab === 'mail' ? (
        wire.mail.length === 0 ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-10 text-center text-sm text-zinc-500">No email-borne detections in the current pool — the engine streams phishing waves continuously; try BUSY or STORM intensity.</div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
            {/* list */}
            <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
              {wire.mail.map((m) => (
                <button key={m.alertId} onClick={() => { setSelId(m.alertId); setShowRaw(false) }}
                  className={cn('w-full rounded-lg border p-3 text-left transition-colors',
                    selId === m.alertId ? 'border-cyan-500/50 bg-cyan-500/10' : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-500 dark:hover:border-zinc-600')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] font-semibold text-zinc-200">{m.subject}</span>
                    <span className={cn('shrink-0 rounded border px-1 py-0.5 font-mono text-[8px] font-bold uppercase', sevTone(m.severity))}>{m.severity}</span>
                  </div>
                  <div className="mt-1 truncate font-mono text-[10px] text-zinc-500">{m.from}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className={cn('rounded border px-1 py-0.5 font-mono text-[8px] font-bold uppercase', authChip(m.spf))}>SPF {/^pass/i.test(m.spf.trim()) ? '✓' : /^softfail/i.test(m.spf.trim()) ? '~' : '✗'}</span>
                    <span className={cn('rounded border px-1 py-0.5 font-mono text-[8px] font-bold uppercase', authChip(m.dkim))}>DKIM {/^pass/i.test(m.dkim.trim()) ? '✓' : '✗'}</span>
                    <span className={cn('rounded border px-1 py-0.5 font-mono text-[8px] font-bold uppercase', authChip(m.dmarc))}>DMARC {/^pass/i.test(m.dmarc.trim()) ? '✓' : '✗'}</span>
                    {m.attachments.length ? <span className="inline-flex items-center gap-0.5 rounded border border-zinc-700 px-1 py-0.5 font-mono text-[8px] text-zinc-500"><Paperclip className="h-2.5 w-2.5" />{m.attachments.length}</span> : null}
                    {m.detonation ? <span className="rounded border border-rose-500/40 bg-rose-500/10 px-1 py-0.5 font-mono text-[8px] font-bold text-rose-700 dark:text-rose-300">detonated</span> : null}
                    {m.peers.length ? <span className="inline-flex items-center gap-0.5 rounded border border-violet-500/40 px-1 py-0.5 font-mono text-[8px] text-violet-700 dark:text-violet-300"><Users className="h-2.5 w-2.5" />campaign ×{m.peers.length + 1}</span> : null}
                  </div>
                </button>
              ))}
            </div>

            {/* detail */}
            {sel ? (
              <div className="max-h-[560px] space-y-4 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 dark:border-zinc-800">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-bold text-zinc-100">{sel.subject}</h2>
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-500">{sel.alertId} · received {new Date(sel.receivedAt).toLocaleTimeString([], { hour12: false })} · status {sel.status}{sel.classification ? ` · ${sel.classification}` : ''}</div>
                  </div>
                  <Button size="sm" variant="outline" className="text-[10px]" onClick={() => openInTriage(sel.alertId)}>
                    <ExternalLink className="mr-1 h-3 w-3" /> Investigate in Alert Triage
                  </Button>
                </div>

                {/* v22: graded disposition — the verdict, without leaving the mailbox */}
                <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/[0.04] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Disposition</span>
                    {sel.classification ? (
                      <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-700 dark:text-cyan-300">filed: {sel.classification}</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {([['True Positive', 'border-rose-500/50 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300'], ['False Positive', 'border-emerald-500/50 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300'], ['Benign True Positive', 'border-amber-500/50 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300']] as const).map(([label, tone]) => (
                          <button key={label} disabled={dispoBusy}
                            className={cn('rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors disabled:opacity-50', tone)}
                            onClick={() => void classify(sel.alertId, label)}>
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <p className="mt-1 text-[9px] leading-relaxed text-zinc-600">Graded exactly like Alert Triage — evidence-first: authentication alone is not a verdict (SPF fails on forwarded mail too); let the attachment detonation, URL reputation and recipient scope decide.</p>
                  {dispoMsg ? <p className="mt-1 text-[10px] font-semibold text-cyan-700 dark:text-cyan-300">{dispoMsg}</p> : null}
                </div>

                {/* header authentication */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Header authentication (RFC 7601)</h3>
                    <button className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-700 hover:text-cyan-600 dark:text-cyan-300/80" onClick={() => setShowRaw((v) => !v)}>
                      <Braces className="h-3 w-3" /> {showRaw ? 'hide' : 'show'} raw headers (RFC 5322)
                    </button>
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {[['From', sel.from], ['Reply-To', sel.replyTo ?? '— (none set)'], ['Message-ID', sel.messageId], ['Delivery', sel.deliveryStatus], ['SPF', sel.spf], ['DKIM', sel.dkim], ['DMARC', sel.dmarc]].map(([k, v]) => (
                      <div key={k} className="rounded border border-zinc-800 bg-zinc-950/50 px-2.5 py-1.5 dark:border-zinc-800">
                        <div className="font-mono text-[8px] uppercase tracking-wider text-zinc-500">{k}</div>
                        <div className={cn('truncate font-mono text-[11px]', /fail|none/i.test(v) && k !== 'Reply-To' ? 'text-rose-700 dark:text-rose-300' : 'text-zinc-300')} title={v}>{v}</div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[9.5px] leading-relaxed text-zinc-600">
                    <span className="font-bold uppercase tracking-wider">How to read it: </span>
                    SPF fails when the sending IP is not authorized for the From domain; DKIM missing means no cryptographic signature to verify; DMARC is the policy that ties both — fail + p=quarantine/reject is the gateway&apos;s strongest signal, yet none of it is proof: lookalike domains pass everything, and forwarded mail fails SPF legitimately. Align the verdict with the payload and URL evidence below.
                  </p>
                  {showRaw ? (
                    <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap rounded border border-zinc-800 bg-zinc-950/70 p-3 font-mono text-[9.5px] leading-relaxed text-zinc-400 dark:border-zinc-800">{rawHeaders(sel)}</pre>
                  ) : null}
                </div>

                {/* attachments — detonation */}
                {sel.attachments.length > 0 && (
                  <div>
                    <h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><FileWarning className="h-3 w-3" /> Attachments — sandbox detonation</h3>
                    <div className="space-y-1.5">
                      {sel.attachments.map((a, i) => (
                        <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-950/50 px-3 py-2 dark:border-zinc-800">
                          <div className="min-w-0">
                            <div className="truncate text-[12px] font-medium text-zinc-200">{a.name} <span className="font-mono text-[9px] text-zinc-500">({a.type} · {a.size})</span></div>
                            <button className="truncate font-mono text-[9px] text-violet-700 hover:underline dark:text-violet-300/80" title="Pivot this hash in Threat Intel" onClick={() => pivotIntel(a.sha256)}>
                              sha256 {a.sha256}
                            </button>
                          </div>
                          <span className={cn('rounded border px-2 py-0.5 font-mono text-[9px] font-bold uppercase', isBadVerdict(a.sandboxVerdict) ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300')}>{a.sandboxVerdict}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* inline detonation cross-link (endpoint evidence on the same alert) */}
                {sel.detonation ? (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <h3 className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300"><Workflow className="h-3 w-3" /> Payload detonation — executed on an endpoint</h3>
                      <button className="text-[10px] font-semibold text-cyan-700 hover:text-cyan-600 dark:text-cyan-300/80" onClick={() => { setCaseId(sel.alertId); setTab('malware') }}>
                        open full sandbox case →
                      </button>
                    </div>
                    <div className="space-y-1 rounded border border-rose-500/30 bg-rose-500/5 p-2.5">
                      <div className="font-mono text-[9px] text-zinc-500">{sel.detonation.deviceId} ({sel.detonation.os}) · verdict {sel.detonation.sandboxVerdict ?? 'pending'}</div>
                      {sel.detonation.processTree.map((p) => (
                        <div key={p.pid} className="flex items-baseline gap-2 font-mono text-[10px] leading-relaxed">
                          <span className="w-10 shrink-0 text-zinc-500">#{p.pid}</span>
                          <span className={cn('shrink-0 font-bold', p.verdict && isBadVerdict(p.verdict) ? 'text-rose-700 dark:text-rose-300' : 'text-cyan-700 dark:text-cyan-200/80')}>{p.name ?? '?'}</span>
                          {p.cmd ? <span className="truncate text-zinc-500" title={p.cmd}>{p.cmd}</span> : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* URLs */}
                {sel.urls.length > 0 && (
                  <div>
                    <h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Link2 className="h-3 w-3" /> URLs — reputation</h3>
                    <div className="space-y-1.5">
                      {sel.urls.map((u, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-950/50 px-3 py-1.5 dark:border-zinc-800">
                          <button className="truncate font-mono text-[10px] text-cyan-700 hover:underline dark:text-cyan-200/80" title="Pivot this domain in Threat Intel" onClick={() => pivotIntel(domainOf(u.url))}>
                            {u.url}
                          </button>
                          <span className={cn('shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase', isBadVerdict(u.verdict) ? 'border-rose-500/50 text-rose-700 dark:text-rose-300' : 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300')}>{u.verdict}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* recipients + campaign peers */}
                <div>
                  <h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Users className="h-3 w-3" /> Recipients & campaign blast radius</h3>
                  <div className="flex flex-wrap gap-1">
                    {sel.recipients.map((r) => <span key={r} className="rounded bg-zinc-800/70 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">{r}</span>)}
                  </div>
                  {sel.peers.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {sel.peers.map((p) => (
                        <button key={p.id} onClick={() => openInTriage(p.id)} className="flex w-full items-center justify-between gap-2 rounded border border-violet-500/30 bg-violet-500/5 px-2.5 py-1.5 text-left transition-colors hover:bg-violet-500/15">
                          <span className="truncate text-[11px] text-violet-700 dark:text-violet-200">{p.title}</span>
                          <span className={cn('shrink-0 rounded border px-1 py-0.5 font-mono text-[8px] font-bold uppercase', sevTone(p.severity))}>{p.severity}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex max-h-[560px] items-center justify-center rounded-xl border border-dashed border-zinc-800 text-sm text-zinc-500"><ShieldAlert className="mr-2 h-4 w-4" /> Select a message to inspect headers, detonation and blast radius.</div>
            )}
          </div>
        )
      ) : (
        /* ---------------- malware bench ---------------- */
        wire.malware.length === 0 ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-10 text-center text-sm text-zinc-500">No endpoint/sandbox cases in the current pool yet.</div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
            <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
              {wire.malware.map((c) => (
                <button key={c.alertId} onClick={() => setCaseId(c.alertId)}
                  className={cn('w-full rounded-lg border p-3 text-left transition-colors', caseId === c.alertId ? 'border-violet-500/50 bg-violet-500/10' : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-500 dark:hover:border-zinc-600')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] font-semibold text-zinc-200">{c.title}</span>
                    <span className={cn('shrink-0 rounded border px-1 py-0.5 font-mono text-[8px] font-bold uppercase', sevTone(c.severity))}>{c.severity}</span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-zinc-500">{c.hostname ?? c.deviceId} · {c.user ?? c.loggedInUser}</div>
                  {c.sandboxVerdict ? <div className="mt-1 truncate font-mono text-[9px] text-rose-700 dark:text-rose-300/80">{c.sandboxVerdict}</div> : null}
                </button>
              ))}
            </div>
            {selCase ? (
              <div className="max-h-[560px] space-y-4 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900/50 p-5 dark:border-zinc-800">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-bold text-zinc-100">{selCase.title}</h2>
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-500">{selCase.alertId} · {selCase.deviceId} ({selCase.os}) · user {selCase.loggedInUser}</div>
                    {selCase.attackId ? (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span className="rounded border border-violet-500/40 bg-violet-500/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-violet-700 dark:text-violet-300">ATT&CK {selCase.attackId}</span>
                        {selCase.attackName ? <span className="text-[10px] text-zinc-500">{selCase.attackName}</span> : null}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {selCase.sandboxVerdict ? <span className="rounded border border-rose-500/50 bg-rose-500/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-rose-700 dark:text-rose-300">{selCase.sandboxVerdict}</span> : null}
                    <Button size="sm" variant="outline" className="text-[10px]" onClick={() => openInTriage(selCase.alertId)}>
                      <ExternalLink className="mr-1 h-3 w-3" /> Investigate
                    </Button>
                  </div>
                </div>

                {/* v22: graded disposition on the bench too */}
                <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/[0.04] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Disposition</span>
                    {selCase.status === 'Classified' || (selCase as { classification?: string }).classification ? (
                      <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-700 dark:text-cyan-300">filed — see Alert Triage</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {([['True Positive', 'border-rose-500/50 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300'], ['False Positive', 'border-emerald-500/50 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300'], ['Benign True Positive', 'border-amber-500/50 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300']] as const).map(([label, tone]) => (
                          <button key={label} disabled={dispoBusy}
                            className={cn('rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors disabled:opacity-50', tone)}
                            onClick={() => void classify(selCase.alertId, label)}>
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {dispoMsg ? <p className="mt-1 text-[10px] font-semibold text-cyan-700 dark:text-cyan-300">{dispoMsg}</p> : null}
                </div>

                {/* process tree */}
                <div>
                  <h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Cpu className="h-3 w-3" /> Process tree (detonation timeline)</h3>
                  <div className="space-y-1 rounded border border-zinc-800 bg-zinc-950/50 p-2.5 dark:border-zinc-800">
                    {selCase.processTree.map((p) => (
                      <div key={p.pid} className="flex items-baseline gap-2 font-mono text-[10px] leading-relaxed">
                        <span className="w-10 shrink-0 text-zinc-500">#{p.pid}</span>
                        <span className={cn('shrink-0 font-bold', p.verdict && isBadVerdict(p.verdict) ? 'text-rose-700 dark:text-rose-300' : 'text-cyan-700 dark:text-cyan-200/80')}>{p.name ?? '?'}</span>
                        {p.cmd ? <span className="truncate text-zinc-500" title={p.cmd}>{p.cmd}</span> : null}
                        {p.verdict && isBadVerdict(p.verdict) ? <span className="ml-auto shrink-0 rounded border border-rose-500/40 px-1 font-bold uppercase text-rose-700 dark:text-rose-300">{p.verdict}</span> : null}
                      </div>
                    ))}
                  </div>
                </div>

                {/* C2 / network indicators */}
                {selCase.c2.length > 0 && (
                  <div>
                    <h3 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><Globe className="h-3 w-3" /> C2 & network indicators (sandbox traffic)</h3>
                    <div className="space-y-1">
                      {selCase.c2.map((c, i) => <div key={i} className="rounded border border-rose-500/30 bg-rose-500/5 px-2 py-1 font-mono text-[9.5px] text-rose-700 dark:text-rose-200/90">{c}</div>)}
                    </div>
                  </div>
                )}

                {/* dropped files */}
                {selCase.files.length > 0 && (
                  <div>
                    <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Dropped files & actions</h3>
                    <div className="space-y-1">
                      {selCase.files.map((f, i) => (
                        <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-950/50 px-2.5 py-1.5 dark:border-zinc-800">
                          <span className="truncate font-mono text-[10px] text-zinc-300">{f.path}</span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="font-mono text-[9px] text-zinc-500">{/^[a-f0-9]{64}$/i.test(f.sha256) ? `${f.sha256.slice(0, 16)}…` : f.sha256}</span>
                            <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase', isBadVerdict(f.verdict) ? 'border-rose-500/40 text-rose-700 dark:text-rose-300' : 'border-zinc-700 text-zinc-500')}>{f.verdict}</span>
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[8px] text-zinc-400">{f.action}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* persistence + IOCs */}
                {(selCase.persistence.length > 0 || selCase.registry.length > 0) && (
                  <div>
                    <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Persistence established</h3>
                    <ul className="space-y-1 text-[11px] text-zinc-300">
                      {selCase.persistence.map((p, i) => <li key={i} className="rounded border border-amber-500/30 bg-amber-500/5 px-2 py-1">⚓ {p}</li>)}
                      {selCase.registry.map((r, i) => <li key={i} className="rounded border border-amber-500/30 bg-amber-500/5 px-2 py-1 font-mono text-[10px]">⚓ {r.key} = {r.value}</li>)}
                    </ul>
                  </div>
                )}
                <div>
                  <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Extracted IOCs — click to pivot in Threat Intel</h3>
                  <div className="space-y-1.5">
                    {selCase.iocs.hashes.map((h) => (
                      <button key={h} className="block w-full truncate rounded border border-zinc-800 bg-zinc-950/50 px-2 py-1 text-left font-mono text-[9.5px] text-violet-700 transition-colors hover:border-violet-500/50 dark:border-zinc-800 dark:text-violet-200/80" onClick={() => pivotIntel(h)}>
                        sha256 · {h}
                      </button>
                    ))}
                    {selCase.iocs.domains.map((d) => (
                      <button key={d} className="block w-full rounded border border-zinc-800 bg-zinc-950/50 px-2 py-1 text-left font-mono text-[9.5px] text-cyan-700 transition-colors hover:border-cyan-500/50 dark:border-zinc-800 dark:text-cyan-200/80" onClick={() => pivotIntel(d)}>
                        domain · {d}
                      </button>
                    ))}
                    {selCase.iocs.ips.map((ip) => (
                      <button key={ip} className="block w-full rounded border border-zinc-800 bg-zinc-950/50 px-2 py-1 text-left font-mono text-[9.5px] text-amber-700 transition-colors hover:border-amber-500/50 dark:border-zinc-800 dark:text-amber-200/80" onClick={() => pivotIntel(ip)}>
                        ip · {ip}
                      </button>
                    ))}
                    {selCase.iocs.hashes.length + selCase.iocs.domains.length + selCase.iocs.ips.length === 0 ? (
                      <p className="text-[11px] italic text-zinc-500">No well-formed IOCs extracted from this case — check the process tree and network evidence manually.</p>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex max-h-[560px] items-center justify-center rounded-xl border border-dashed border-zinc-800 text-sm text-zinc-500"><Bug className="mr-2 h-4 w-4" /> Select a case for the sandbox artifact panel.</div>
            )}
          </div>
        )
      )}
    </div>
  )
}
