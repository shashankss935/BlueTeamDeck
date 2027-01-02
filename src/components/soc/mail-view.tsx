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

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Mail, Bug, Loader2, ShieldAlert, ExternalLink, Paperclip, Link2, Users, Cpu, FileWarning, Braces, Globe, Workflow, Search, Flag, ShieldQuestion, AlignLeft, ShieldBan, Undo2, Trash2, RefreshCw, CheckCircle2, Info, Copy, Check, Download, ArrowRight, ShieldCheck, AlertTriangle, Code2, BookOpen, FlaskConical, EyeOff, ChevronDown, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useShallow } from 'zustand/react/shallow'
import { useSoc } from '@/store/soc-client'
import { useWire, wireFailed, WireError } from './wire-gate' // v211: honest error/retry contract
import { AiButton, AiPanel, useAiTask } from './ai/ai-kit'
import type { MailAnalystData } from '@/lib/soc/ai-task-types'
import type { MailMessage } from '@/lib/soc/shared/mail-message'
import { ProofBoardPanel } from './proof-board'
import { evaluateProofGate, type ProofSubmission } from '@/lib/soc/proof-board'
import { MALWARE_ROADMAP, ROADMAP_GAP_NOTE, roadmapFor } from '@/lib/soc/malware-roadmap'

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
  phishReported?: boolean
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
  senderIp?: string | null
  senderGeo?: string | null
  senderAsn?: string | null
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
  productVendor?: string
  productName?: string
  detectionRule?: string
  agentVersion?: string
  status: string
  classification?: string | null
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

type ProcNode = { pid: number; name?: string; parent?: string; cmd?: string; verdict?: string; path?: string }
interface FlatProcNode { proc: ProcNode; depth: number; isLast: boolean; parentLabel: string | null }
interface ReceivedHop {
  index: number
  fromHost: string
  fromIp: string | null
  byHost: string
  protocol: string | null
  queueId: string | null
  timestamp: string | null
  delaySec: number | null
  raw: string
}

const sevTone = (s: string) => (s === 'Critical' ? 'border-sd-sevcrit-btn/50 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft' : s === 'High' ? 'border-sd-orange-btn/50 text-sd-orange-ink' : 'border-sd-line-soft text-sd-sec-mid')
const isBadVerdict = (v: string) => /malicious|ransom|crypto|phish|credential|c2|suspicious|tamper|persist/i.test(v)
const isAnalystQuarantined = (deliveryStatus: string) => /quarantined by analyst/i.test(deliveryStatus)
const isAnyQuarantined = (deliveryStatus: string) => /quarantin/i.test(deliveryStatus)

const domainOf = (url: string) => /(?:h?xxps?:\/\/)?([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/i.exec(url)?.[1] ?? url
const extractAddr = (raw: string): string => {
  const m = /<([^>]+)>/.exec(raw)
  return (m ? m[1] : raw).trim()
}
const extractEmailDomain = (raw: string): string => {
  const addr = extractAddr(raw)
  const at = /@([a-z0-9.-]+\.[a-z]{2,})/i.exec(addr)
  return (at ? at[1] : domainOf(addr)).toLowerCase()
}

/** Defang an IOC (URL, domain, or IPv4) for safe sharing in tickets/notes. */
function defangIndicator(value: string): string {
  const trimmed = value.trim()
  if (/^[a-f0-9]{32,64}$/i.test(trimmed)) return trimmed
  return trimmed
    .replace(/^https:\/\//i, 'hxxps://')
    .replace(/^http:\/\//i, 'hxxp://')
    .replace(/\./g, '[.]')
}

/** Refang a defanged IOC string. */
function refangIndicator(value: string): string {
  return value
    .replace(/hxxps:\/\//gi, 'https://')
    .replace(/hxxp:\/\//gi, 'http://')
    .replace(/\[\.\]/g, '.')
    .replace(/\[dot\]/gi, '.')
}

/** Pull a clean pivotable IOC (IPv4, domain, or hash) out of a free-form C2 traffic line. */
function extractPivotFromC2(line: string): string {
  const refanged = refangIndicator(line)
  const ip = /\b(\d{1,3}(?:\.\d{1,3}){3})\b/.exec(refanged)
  if (ip) return ip[1]
  const url = /https?:\/\/([a-z0-9][a-z0-9.-]+\.[a-z]{2,})/i.exec(refanged)
  if (url) return url[1]
  const dom = /\b([a-z0-9][a-z0-9-]*\.(?:[a-z0-9-]+\.)*[a-z]{2,})\b/i.exec(refanged)
  if (dom) return dom[1]
  return line.trim()
}

/** Download raw RFC 5322 source as a real .eml file. */
function downloadEmlFile(alertId: string, raw: string): void {
  const safeName = `${alertId.replace(/[^a-zA-Z0-9_-]/g, '_') || 'message'}.eml`
  const blob = new Blob([raw], { type: 'message/rfc822;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = safeName
  a.click()
  URL.revokeObjectURL(url)
}

/** Parse RFC 5322 Received: headers (folded lines included) into origin -> destination hops. */
function parseReceivedHops(rawSource: string): ReceivedHop[] {
  const head = rawSource.split(/\r?\n\r?\n/, 1)[0] ?? rawSource
  const rawLines = head.split(/\r?\n/)
  const unfolded: string[] = []
  for (const line of rawLines) {
    if (/^[ \t]+/.test(line) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] = `${unfolded[unfolded.length - 1]} ${line.trim()}`
    } else {
      unfolded.push(line)
    }
  }
  const receivedLines = unfolded
    .filter((l) => /^Received:/i.test(l))
    .map((l) => l.replace(/^Received:\s*/i, '').trim())
    // RFC 5322 prepends Received headers (top = final hop, bottom = origin)
    .reverse()

  const parsed: ReceivedHop[] = receivedLines.map((raw, idx) => {
    const fromMatch = /\bfrom\s+([^\s(;]+)/i.exec(raw)
    const ipMatch = /\[(\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f:]{3,})\]/i.exec(raw)
    const byMatch = /\bby\s+([^\s(;]+)/i.exec(raw)
    const protoMatch = /\bwith\s+([A-Z0-9_-]+)/i.exec(raw)
    const idMatch = /\bid\s+([A-Za-z0-9._-]+)/i.exec(raw)
    const semiIdx = raw.lastIndexOf(';')
    let timestamp: string | null = null
    if (semiIdx >= 0) {
      const tail = raw.slice(semiIdx + 1).replace(/\([^)]*\)\s*$/, '').trim()
      if (tail) timestamp = tail
    }
    return {
      index: idx + 1,
      fromHost: fromMatch?.[1] ?? 'unknown',
      fromIp: ipMatch?.[1] ?? null,
      byHost: byMatch?.[1] ?? 'unknown',
      protocol: protoMatch?.[1] ?? null,
      queueId: idMatch?.[1] ?? null,
      timestamp,
      delaySec: null,
      raw,
    }
  })

  for (let i = 1; i < parsed.length; i++) {
    const prev = parsed[i - 1].timestamp ? Date.parse(parsed[i - 1].timestamp!) : NaN
    const cur = parsed[i].timestamp ? Date.parse(parsed[i].timestamp!) : NaN
    if (Number.isFinite(prev) && Number.isFinite(cur)) {
      parsed[i].delaySec = Math.round((cur - prev) / 1000)
    }
  }
  return parsed
}

/** Extract Return-Path address from an RFC 5322 source header block. */
function parseReturnPath(rawSource: string): string | null {
  const m = /^Return-Path:\s*<?([^>\r\n]+)>?/im.exec(rawSource)
  return m ? m[1].trim() : null
}

/** Build an indented parent -> child process tree, safe against cycles and orphan parents. */
function buildProcessHierarchy(procs: ProcNode[]): FlatProcNode[] {
  if (!procs.length) return []
  const byPid = new Map<number, ProcNode>()
  const byName = new Map<string, ProcNode>()
  for (const p of procs) {
    byPid.set(p.pid, p)
    if (p.name) {
      const base = p.name.split(/[\\/]/).pop()?.toLowerCase() ?? p.name.toLowerCase()
      if (!byName.has(base)) byName.set(base, p)
    }
  }

  const childrenMap = new Map<number, ProcNode[]>()
  const hasParentPid = new Set<number>()
  for (const p of procs) {
    if (!p.parent) continue
    const rawParent = p.parent.trim()
    let parentNode: ProcNode | undefined
    const pidMatch = /^#?(\d+)$/.exec(rawParent)
    if (pidMatch) parentNode = byPid.get(Number(pidMatch[1]))
    if (!parentNode) {
      const base = rawParent.split(/[\\/]/).pop()?.toLowerCase() ?? rawParent.toLowerCase()
      parentNode = byName.get(base)
    }
    if (parentNode && parentNode.pid !== p.pid) {
      const list = childrenMap.get(parentNode.pid) ?? []
      list.push(p)
      childrenMap.set(parentNode.pid, list)
      hasParentPid.add(p.pid)
    }
  }

  const roots = procs.filter((p) => !hasParentPid.has(p.pid))
  const out: FlatProcNode[] = []
  const visited = new Set<number>()

  const walk = (node: ProcNode, depth: number, isLast: boolean, parentLabel: string | null) => {
    if (visited.has(node.pid)) return
    visited.add(node.pid)
    out.push({ proc: node, depth, isLast, parentLabel })
    const kids = childrenMap.get(node.pid) ?? []
    kids.forEach((k, idx) => walk(k, depth + 1, idx === kids.length - 1, node.name ?? `#${node.pid}`))
  }

  roots.forEach((r, idx) => walk(r, 0, idx === roots.length - 1, r.parent ?? null))
  // Safety net for pure cycles with no roots
  for (const p of procs) {
    if (!visited.has(p.pid)) walk(p, 0, true, p.parent ?? null)
  }
  return out
}

/** Map a MalwareCase to MALWARE_ROADMAP tags. */
function tagsForMalwareCase(c: MalwareCase): string[] {
  const blob = [
    c.title, c.type, c.sandboxVerdict ?? '', c.attackName ?? '', c.detectionRule ?? '',
    ...c.processTree.map((p) => `${p.name ?? ''} ${p.cmd ?? ''} ${p.path ?? ''}`),
    ...c.files.map((f) => `${f.path} ${f.action}`),
    ...c.registry.map((r) => `${r.key} ${r.value}`),
    ...c.persistence,
  ].join(' ').toLowerCase()

  const tags = new Set<string>(['triage', 'detonation'])
  if (/powershell|pwsh|-enc|frombase64|script|jscript|wscript|mshta|vbs/.test(blob)) tags.add('powershell').add('script-malware').add('deobfuscation')
  if (/macro|winword|excel|docm|xlsm|onenote|\.one\b/.test(blob)) tags.add('macros').add('onenote').add('maldocs')
  if (/\.iso\b|\.img\b|\.lnk\b|\.svg\b|clickfix/.test(blob)) tags.add('iso').add('lnk').add('svg').add('clickfix')
  if (/stealer|infostealer|credential|lsass|wallet|cookie/.test(blob)) tags.add('infostealer')
  if (/driver|byovd|kernel|sys\b|service/.test(blob)) tags.add('byovd').add('os-internals')
  if (/pack|upx|anti-vm|anti-debug|sandbox|evasion|obfuscat|encrypt/.test(blob)) tags.add('packing').add('anti-vm').add('anti-analysis').add('encryption')
  if (/memory|inject|hollow|reflective|volatility/.test(blob)) tags.add('memory-forensics').add('volatility')
  if (/\.apk\b|android|dex|jadx/.test(blob)) tags.add('android').add('apk').add('jadx')
  if (/\.exe\b|\.dll\b|pe\b|rundll32|regsvr32/.test(blob)) tags.add('pe-format').add('ghidra')
  if (/yara/.test(blob)) tags.add('yara')
  return [...tags]
}

/** Decode obfuscated strings (Base64 UTF-8 / UTF-16LE, Hex, URL, Defang/Refang). */
function runDeobfuscator(input: string, mode: 'b64-utf8' | 'b64-utf16le' | 'hex' | 'url' | 'defang' | 'refang'): { output: string; error: string | null } {
  const trimmed = input.trim()
  if (!trimmed) return { output: '', error: null }
  try {
    if (mode === 'defang') return { output: defangIndicator(trimmed), error: null }
    if (mode === 'refang') return { output: refangIndicator(trimmed), error: null }
    if (mode === 'url') return { output: decodeURIComponent(trimmed), error: null }
    if (mode === 'hex') {
      const clean = trimmed.replace(/(?:0x|\\x|[\s,:;-])/gi, '')
      if (!/^[0-9a-f]+$/i.test(clean) || clean.length % 2 !== 0) {
        return { output: '', error: 'Input must contain an even number of hexadecimal digits.' }
      }
      const bytes = new Uint8Array(clean.length / 2)
      for (let i = 0; i < clean.length; i += 2) bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16)
      return { output: new TextDecoder('utf-8', { fatal: false }).decode(bytes), error: null }
    }
    // Base64 modes
    const cleanB64 = trimmed.replace(/\s+/g, '')
    const bin = atob(cleanB64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const encoding = mode === 'b64-utf16le' ? 'utf-16le' : 'utf-8'
    return { output: new TextDecoder(encoding, { fatal: false }).decode(bytes), error: null }
  } catch (err) {
    return { output: '', error: err instanceof Error ? err.message : 'Decode failed — verify input encoding.' }
  }
}

/** Extract IPv4s, domains, and SHA-256 hashes from decoded text. */
function extractDecodedIocs(text: string): Array<{ kind: 'ip' | 'domain' | 'hash'; value: string }> {
  const found: Array<{ kind: 'ip' | 'domain' | 'hash'; value: string }> = []
  const seen = new Set<string>()
  const refanged = refangIndicator(text)
  for (const m of refanged.matchAll(/\b([a-f0-9]{64})\b/gi)) {
    const v = m[1].toLowerCase()
    if (!seen.has(v)) { seen.add(v); found.push({ kind: 'hash', value: v }) }
  }
  for (const m of refanged.matchAll(/\b(\d{1,3}(?:\.\d{1,3}){3})\b/g)) {
    const v = m[1]
    if (!seen.has(v)) { seen.add(v); found.push({ kind: 'ip', value: v }) }
  }
  for (const m of refanged.matchAll(/\b([a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|xyz|top|ru|cn|info|biz|example|local|cc|tk|pw|su|zip|mov|click|online|site))\b/gi)) {
    const v = m[1].toLowerCase()
    if (!seen.has(v)) { seen.add(v); found.push({ kind: 'domain', value: v }) }
  }
  return found.slice(0, 12)
}

/** Reusable indented process-tree view. */
function ProcessTreeView({ procs, showVerdictPill = false }: { procs: ProcNode[]; showVerdictPill?: boolean }) {
  const flat = useMemo(() => buildProcessHierarchy(procs), [procs])
  if (!flat.length) return <div className="font-mono text-[10px] text-sd-sec-dim">No process events captured.</div>
  return (
    <div className="space-y-1">
      {flat.map(({ proc: p, depth, isLast, parentLabel }) => {
        const bad = Boolean(p.verdict && isBadVerdict(p.verdict))
        return (
          <div key={`${p.pid}-${depth}`} className="flex items-start gap-2 font-mono text-[10px] leading-relaxed" style={{ paddingLeft: `${Math.min(depth, 5) * 16}px` }}>
            {depth > 0 ? (
              <span className="shrink-0 select-none text-sd-sec-dim" title={parentLabel ? `child of ${parentLabel}` : 'child process'}>
                {isLast ? '└─' : '├─'}
              </span>
            ) : (
              <span className="shrink-0 select-none text-sd-cobalt-dim">●</span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="shrink-0 text-sd-sec-mid">#{p.pid}</span>
                <span className={cn('shrink-0 font-bold', bad ? 'text-sd-sevcrit-btn dark:text-sd-sevcrit-soft' : 'text-sd-cobalt-btn-deep dark:text-sd-cobalt-pale/80')}>
                  {p.name ?? '?'}
                </span>
                {depth === 0 && parentLabel ? (
                  <span className="shrink-0 text-[9px] text-sd-sec-dim">← {parentLabel}</span>
                ) : null}
                {showVerdictPill && p.verdict && bad ? (
                  <span className="ml-auto shrink-0 rounded border border-sd-sevcrit-btn/40 px-1 text-[8.5px] font-bold uppercase text-sd-sevcrit-btn dark:text-sd-sevcrit-soft">{p.verdict}</span>
                ) : null}
              </div>
              {p.cmd ? (
                <div className="truncate text-[9.5px] text-sd-sec-mid" title={p.cmd}>{p.cmd}</div>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** v198: the auth-summary rows with their guide anchors — From carries
 *  mail.sender, Reply-To carries mail.reply-to (literal ids so the
 *  registry↔render contract stays statically checkable). */
function AUTH_ROWS(m: { from: string; replyTo?: string | null; messageId: string; deliveryStatus: string; spf: string; dkim: string; dmarc: string }): Array<[string, string | null, string]> {
  return [
    ['From', 'mail.sender', m.from],
    ['Reply-To', 'mail.reply-to', m.replyTo ?? '— (none set)'],
    ['Message-ID', null, m.messageId],
    ['Delivery', null, m.deliveryStatus],
    ['SPF', null, m.spf],
    ['DKIM', null, m.dkim],
    ['DMARC', null, m.dmarc],
  ]
}

export function MailView() {
  const { setView, selectAlert, setIntelSeed, alerts, guideMode } = useSoc(useShallow((s) => ({ setView: s.setView, selectAlert: s.selectAlert, setIntelSeed: s.setIntelSeed, alerts: s.alerts, guideMode: s.guideMode })))
  // v211: the mailbox wire moves to the shared useWire gate
  const mailWire = useWire<MailWire>('/api/soc/mail', { intervalMs: 20_000, timeoutMs: 14_000 })
  const wire = mailWire.data
  const load = mailWire.refresh
  const [tab, setTab] = useState<'mail' | 'malware'>('mail')
  const [selId, setSelId] = useState<string | null>(null)
  const [caseId, setCaseId] = useState<string | null>(null)
  const [showRaw, setShowRaw] = useState(false)
  // v22: graded disposition without leaving the mailbox
  const [dispoBusy, setDispoBusy] = useState(false)
  const [dispoMsg, setDispoMsg] = useState<string | null>(null)
  const [proof, setProof] = useState<ProofSubmission | null>(null)
  const [proofConf, setProofConf] = useState(75)
  // v24: mailbox search + triage filters; bench search
  const [q, setQ] = useState('')
  const [mailFilter, setMailFilter] = useState<'all' | 'dmarc-fail' | 'attachments' | 'campaign' | 'detonated' | 'untriaged'>('all')
  const [caseQ, setCaseQ] = useState('')
  // v33: bulk gateway operations — select messages, act on all of them
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  // v80: the message itself — inbox-style body + raw source, fetched on demand
  const [viewMode, setViewMode] = useState<'analysis' | 'message'>('analysis')
  const [message, setMessage] = useState<MailMessage | null>(null)
  const [msgBusy, setMsgBusy] = useState(false)
  const [msgErr, setMsgErr] = useState<string | null>(null)
  // v81: guidance collapsed by default
  const [showHelp, setShowHelp] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  // Malware Bench: Static Triage / Deobfuscator & YARA-lite tester + Roadmap toggle
  const [benchTool, setBenchTool] = useState<'deob' | 'yara'>('deob')
  const [deobInput, setDeobInput] = useState('')
  const [deobMode, setDeobMode] = useState<'b64-utf8' | 'b64-utf16le' | 'hex' | 'url' | 'defang' | 'refang'>('b64-utf16le')
  const [yaraPatterns, setYaraPatterns] = useState('powershell\n/https?:\\/\\//i\nrun\n')
  const [yaraMatchAll, setYaraMatchAll] = useState(false)
  const [yaraCaseInsensitive, setYaraCaseInsensitive] = useState(true)
  const [showRoadmapAll, setShowRoadmapAll] = useState(false)
  const [showBenchTools, setShowBenchTools] = useState(true)

  const msgAbortRef = useRef<AbortController | null>(null)
  const msgSeqRef = useRef(0)

  const copyText = useCallback((txt: string, key: string) => {
    void navigator.clipboard?.writeText(txt).then(() => {
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800)
    }).catch(() => {})
  }, [])
  const copyRaw = useCallback((txt: string) => copyText(txt, 'raw'), [copyText])

  // Abort any in-flight message fetch on unmount
  useEffect(() => () => { msgAbortRef.current?.abort() }, [])

  // Reset transient triage state whenever selecting a new malware case
  useEffect(() => {
    setDispoMsg(null)
    setProof(null)
    setShowRaw(false)
    setDeobInput('')
  }, [caseId])

  // Reset transient disposition state when selecting a new mail message
  useEffect(() => {
    setDispoMsg(null)
    setProof(null)
    setShowRaw(false)
  }, [selId])

  const fetchMessage = useCallback(async (alertId: string, switchToMessageTab: boolean) => {
    msgAbortRef.current?.abort()
    const ac = new AbortController()
    msgAbortRef.current = ac
    const seq = ++msgSeqRef.current
    setMsgBusy(true)
    setMsgErr(null)
    setMessage(null)
    if (switchToMessageTab) setViewMode('message')
    try {
      const res = await fetch(`/api/soc/mail/${alertId}`, { cache: 'no-store', signal: ac.signal })
      if (!res.ok) throw new Error(`render failed (${res.status})`)
      const data = (await res.json()) as MailMessage
      if (seq !== msgSeqRef.current) return
      setMessage(data)
    } catch (err) {
      if (ac.signal.aborted || seq !== msgSeqRef.current) return
      setMsgErr(err instanceof Error ? err.message : 'message unavailable')
    } finally {
      if (seq === msgSeqRef.current) setMsgBusy(false)
    }
  }, [])

  const openMessage = useCallback((alertId: string) => fetchMessage(alertId, true), [fetchMessage])

  // v42: AI email analyst — per selected message, verdict-safe by contract
  const analyst = useAiTask<MailAnalystData>('mail-analyst')

  const sel = useMemo(() => wire?.mail.find((m) => m.alertId === selId) ?? null, [wire, selId])
  const selDetail = useMemo(() => (sel && message && message.alertId === sel.alertId ? message : null), [sel, message])
  const selCase = useMemo(() => wire?.malware.find((m) => m.alertId === caseId) ?? null, [wire, caseId])

  // v24: filtered mailbox
  const mailList = useMemo(() => {
    if (!wire) return []
    const needle = q.trim().toLowerCase()
    return wire.mail.filter((m) => {
      if (mailFilter === 'dmarc-fail' && !/^fail/i.test(m.dmarc.trim())) return false
      if (mailFilter === 'attachments' && m.attachments.length === 0) return false
      if (mailFilter === 'campaign' && m.peers.length === 0) return false
      if (mailFilter === 'detonated' && !m.detonation) return false
      if (mailFilter === 'untriaged' && (m.classification || m.status === 'Resolved')) return false
      if (needle && !`${m.subject} ${m.from} ${m.messageId} ${m.recipients.join(' ')}`.toLowerCase().includes(needle)) return false
      return true
    })
  }, [wire, q, mailFilter])

  const caseList = useMemo(() => {
    if (!wire) return []
    const needle = caseQ.trim().toLowerCase()
    if (!needle) return wire.malware
    return wire.malware.filter((c) => `${c.title} ${c.hostname ?? ''} ${c.deviceId} ${c.loggedInUser} ${c.sandboxVerdict ?? ''} ${c.attackId ?? ''} ${c.attackName ?? ''}`.toLowerCase().includes(needle))
  }, [wire, caseQ])

  const deobResult = useMemo(() => runDeobfuscator(deobInput, deobMode), [deobInput, deobMode])
  const decodedIocs = useMemo(() => (deobResult.output ? extractDecodedIocs(deobResult.output) : []), [deobResult.output])

  const caseCorpus = useMemo(() => {
    if (!selCase) return [] as Array<{ label: string; text: string }>
    const rows: Array<{ label: string; text: string }> = [
      { label: 'title', text: selCase.title },
      ...(selCase.detectionRule ? [{ label: 'rule', text: selCase.detectionRule }] : []),
      ...selCase.processTree.map((p) => ({ label: `proc #${p.pid} ${p.name ?? ''}`.trim(), text: [p.name, p.path, p.cmd].filter(Boolean).join(' ') })),
      ...selCase.files.map((f, i) => ({ label: `file #${i + 1}`, text: `${f.path} ${f.sha256} ${f.action} ${f.verdict}` })),
      ...selCase.registry.map((r, i) => ({ label: `reg #${i + 1}`, text: `${r.key} = ${r.value} [${r.verdict}]` })),
      ...selCase.persistence.map((p, i) => ({ label: `persist #${i + 1}`, text: p })),
      ...selCase.c2.map((c, i) => ({ label: `c2 #${i + 1}`, text: c })),
      ...selCase.iocs.hashes.map((h) => ({ label: 'ioc.hash', text: h })),
      ...selCase.iocs.domains.map((d) => ({ label: 'ioc.domain', text: d })),
      ...selCase.iocs.ips.map((ip) => ({ label: 'ioc.ip', text: ip })),
    ]
    return rows.filter((r) => r.text.trim().length > 0)
  }, [selCase])

  const yaraResults = useMemo(() => {
    const lines = yaraPatterns.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    if (!lines.length || !caseCorpus.length) return { matched: false, items: [] as Array<{ pattern: string; error: string | null; hits: Array<{ label: string; snippet: string }> }> }
    const items = lines.map((pattern) => {
      let matcher: ((text: string) => boolean) | null = null
      let error: string | null = null
      if (pattern.startsWith('/') && pattern.lastIndexOf('/') > 0) {
        const lastSlash = pattern.lastIndexOf('/')
        const body = pattern.slice(1, lastSlash)
        const rawFlags = pattern.slice(lastSlash + 1).replace(/[^ims]/g, '')
        const flags = yaraCaseInsensitive && !rawFlags.includes('i') ? `${rawFlags}i` : rawFlags
        if (body.length > 160) {
          error = 'Regex too long (max 160 chars)'
        } else {
          try {
            const re = new RegExp(body, flags)
            matcher = (text: string) => re.test(text)
          } catch (e) {
            error = e instanceof Error ? e.message : 'Invalid regex'
          }
        }
      } else {
        const needle = yaraCaseInsensitive ? pattern.toLowerCase() : pattern
        matcher = (text: string) => (yaraCaseInsensitive ? text.toLowerCase() : text).includes(needle)
      }
      const hits: Array<{ label: string; snippet: string }> = []
      if (matcher) {
        for (const row of caseCorpus) {
          if (matcher(row.text)) {
            hits.push({ label: row.label, snippet: row.text.slice(0, 140) })
          }
        }
      }
      return { pattern, error, hits }
    })
    const valid = items.filter((it) => !it.error)
    const matched = valid.length > 0 && (yaraMatchAll ? valid.every((it) => it.hits.length > 0) : valid.some((it) => it.hits.length > 0))
    return { matched, items }
  }, [yaraPatterns, caseCorpus, yaraMatchAll, yaraCaseInsensitive])

  const caseRoadmap = useMemo(() => (selCase ? roadmapFor(tagsForMalwareCase(selCase), 3) : []), [selCase])

  if (wireFailed(mailWire)) {
    return (
      <WireError
        label="Mail & Malware"
        error={mailWire.error ?? 'mailbox service unreachable'}
        onRetry={mailWire.retry}
        note="The mailbox service did not answer — usually a cold serverless start on the first visit of a while. Auto-retries are already running; Retry now forces one immediately."
      />
    )
  }

  if (!wire) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sd-sec-mid">
        <Loader2 className="h-7 w-7 animate-spin text-sd-cobalt-mid" />
        <p className="text-sm">Pulling mailbox + sandbox records from the live estate…</p>
      </div>
    )
  }

  const openInTriage = (alertId: string) => { selectAlert(alertId); setView('triage') }
  const pivotIntel = (value: string) => { setIntelSeed({ value, from: sel?.alertId ?? selCase?.alertId ?? 'mail' }); setView('intel') }

  const proofPanelFor = (alertId: string) => {
    const a = alerts.find((x) => x.id === alertId)
    if (!a) return <p className="mt-1 text-[10px] text-sd-sec-mid">Proof gate: open this alert in Alert Triage to pin evidence before filing a verdict.</p>
    const gate = evaluateProofGate(proof ? { ...proof, confidence: proofConf } : null, a.severity)
    return (
      <div className="mt-2 w-full space-y-1">
        <label className="flex items-center gap-2 text-[10px] text-sd-sec">Confidence {proofConf}%
          <input type="range" min={50} max={100} step={5} value={proofConf} aria-label="Confidence" onChange={(e) => setProofConf(Number(e.target.value))} className="h-1 flex-1 accent-sd-cobalt-deep" />
        </label>
        <ProofBoardPanel key={alertId} alert={a as unknown as Record<string, any>} guideMode={guideMode || 'guided'} confidence={proofConf} disabled={dispoBusy} onChange={setProof} />
        {!gate.ok ? <p className="text-[10px] text-sd-sevhigh-text">Verdict locked until proof gate met: {gate.missing[0]}</p> : null}
      </div>
    )
  }
  // v22: file the disposition straight from the mail workbench — same graded
  // classify pipeline as Alert Triage (XP, accuracy and streaks all count).
  const classify = async (alertId: string, classification: 'True Positive' | 'False Positive' | 'Benign True Positive') => {
    setDispoBusy(true)
    setDispoMsg(null)
    try {
      const r = await fetch('/api/soc/action', { method: 'POST', headers: { 'content-type': 'application/json', 'x-btd-guide-mode': guideMode || 'guided' }, body: JSON.stringify({ type: 'classify', alertId, classification, confidence: proofConf, guideMode: guideMode || 'guided', proof: proof ? { ...proof, confidence: proofConf } : null }) })
      const j = (await r.json()) as { ok: boolean; message: string }
      setDispoMsg(j.message)
      await load()
    } catch {
      setDispoMsg('Classification failed — the action API did not respond.')
    } finally {
      setDispoBusy(false)
    }
  }

  // v24: SEG phish report — graded server action (+2 XP, timeline record,
  // gateway campaign pull). The button stays truthful: disabled while busy.
  const reportPhish = async (alertId: string) => {
    setDispoBusy(true)
    setDispoMsg(null)
    try {
      const r = await fetch('/api/soc/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'report-phish', alertId }) })
      const j = (await r.json()) as { ok: boolean; message: string }
      setDispoMsg(j.message)
      await load()
    } catch {
      setDispoMsg('Phish report failed — the action API did not respond.')
    } finally {
      setDispoBusy(false)
    }
  }

  // v25: SEG mailbox actions — quarantine / release / purge, graded against
  // ground truth server-side. The gateway state the phish-report message always
  // promised now actually changes here.
  const segAction = async (alertId: string, action: 'quarantine' | 'release' | 'purge') => {
    setDispoBusy(true)
    setDispoMsg(null)
    try {
      const r = await fetch('/api/soc/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'mail-gw', alertId, action }) })
      const j = (await r.json()) as { ok: boolean; message: string }
      setDispoMsg(j.message)
      await load()
    } catch {
      setDispoMsg('Gateway action failed — the action API did not respond.')
    } finally {
      setDispoBusy(false)
    }
  }

  // v33: bulk gateway operations — the incident-responders' move when a wave
  // lands: select the campaign, quarantine/purge all of it in one sweep.
  // Every message is still graded individually; the summary tells the truth.
  const bulkSeg = async (action: 'quarantine' | 'release' | 'purge') => {
    if (!wire || bulkBusy) return
    const selectedIds = [...checked]
    let skippedNotQuarantined = 0
    let skippedAlreadyQuarantined = 0
    let skippedUnclassified = 0
    const targets: string[] = []
    for (const id of selectedIds) {
      const m = wire.mail.find((x) => x.alertId === id)
      if (!m) continue
      if (action === 'quarantine') {
        if (isAnalystQuarantined(m.deliveryStatus)) { skippedAlreadyQuarantined += 1; continue }
      } else {
        if (!isAnyQuarantined(m.deliveryStatus)) { skippedNotQuarantined += 1; continue }
      }
      if (!m.classification) { skippedUnclassified += 1; continue }
      targets.push(id)
    }
    const skipParts: string[] = []
    if (skippedNotQuarantined) skipParts.push(`${skippedNotQuarantined} not quarantined`)
    if (skippedAlreadyQuarantined) skipParts.push(`${skippedAlreadyQuarantined} already quarantined`)
    if (skippedUnclassified) skipParts.push(`${skippedUnclassified} unclassified (classify first)`)

    if (!targets.length) {
      setDispoMsg(`Bulk ${action} skipped — 0/${selectedIds.length} eligible${skipParts.length ? ` (${skipParts.join(', ')})` : ''}.`)
      return
    }
    setBulkBusy(true)
    setDispoMsg(null)
    let ok = 0
    let failed = 0
    for (const id of targets) {
      try {
        const r = await fetch('/api/soc/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'mail-gw', alertId: id, action }) })
        const j = (await r.json()) as { ok: boolean }
        if (j.ok) ok += 1
        else failed += 1
      } catch {
        failed += 1
      }
    }
    setBulkBusy(false)
    setChecked(new Set())
    const notes = [...skipParts]
    if (failed) notes.push(`${failed} rejected by gateway`)
    setDispoMsg(`Bulk ${action} complete — ${ok}/${targets.length} applied${notes.length ? ` · skipped/failed: ${notes.join(', ')}` : ''}. Each message was graded individually; open one to read its verdict.`)
    await load()
  }

  function toggleChecked(id: string) {
    setChecked((cur) => {
      const n = new Set(cur)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  // RFC 5322 view — built from the alert's REAL telemetry (sender IP, geo/ASN
  // enrichment, gateway verdict) so the analyst reads the message the way the
  // SEG logged it. v25: no more "gateway-logged — see delivery log" placeholders.
  const rawHeaders = (m: MailRow) => {
    const dom = domainOf(m.from)
    const ip = m.senderIp || 'unresolved'
    const qid = m.messageId.replace(/[<>.]/g, '').slice(0, 10).toUpperCase()
    const dmarcTok = m.dmarc.startsWith('fail') ? 'fail' : m.dmarc.split(' ')[0]
    const compAuth = dmarcTok === 'pass' ? 'pass reason=100' : dmarcTok === 'softfail' ? 'softfail reason=201' : 'fail reason=001'
    const isInternal = /(^|\.)corp\.example$/i.test(dom)
    return [
      `Return-Path: <${m.from.replace(/^.*</, '').replace(/>.*$/, '')}>`,
      `Delivered-To: ${m.recipients[0] ?? 'user@corp.example'}`,
      `Received: from seg01.corp.example (seg01.corp.example [10.0.1.8])`,
      `\tby mbx04.corp.example with ESMTPS id ${qid}B;`,
      `\t${new Date(m.receivedAt).toUTCString()}`,
      `Received: from mail-out.${dom} (mail-out.${dom} [${ip}])`,
      `\tby seg01.corp.example with ESMTPS id ${qid};`,
      `\t${new Date(Date.parse(m.receivedAt) - 60_000).toUTCString()}`,
      `\t(${[m.senderGeo ?? 'unknown geo', m.senderAsn ?? 'unknown ASN'].join(', ')})`,
      `ARC-Message-Signature: i=1; a=rsa-sha256; d=corp.example; s=arcselector1;`,
      `Authentication-Results: seg01.corp.example; spf=${m.spf.split(' ')[0]} smtp.mailfrom=${dom} dkim=${m.dkim.split(' ')[0]} dmarc=${dmarcTok} policy.dmarc=${/p=(reject|quarantine|none)/i.exec(m.dmarc)?.[1] ?? 'none'} compauth=${compAuth}`,
      `X-Originating-IP: [${ip}]`,
      `From: ${m.from}`,
      m.replyTo ? `Reply-To: ${m.replyTo}` : null,
      `To: ${m.recipients.slice(0, 3).join(', ')}${m.recipients.length > 3 ? `, +${m.recipients.length - 3} more` : ''}`,
      `Subject: ${m.subject}`,
      `Message-ID: ${m.messageId}`,
      `Date: ${new Date(m.receivedAt).toUTCString()}`,
      `MIME-Version: 1.0`,
      `X-MS-Exchange-Organization-AuthAs: ${isInternal ? 'Internal' : 'Anonymous'}`,
      `X-MS-Exchange-Organization-SCL: ${dmarcTok === 'fail' ? '5' : dmarcTok === 'softfail' ? '3' : isInternal ? '-1' : '1'}`,
      `X-SEG-Disposition: ${m.deliveryStatus}`,
      m.attachments.length ? `X-Attachments: ${m.attachments.map((a) => a.name).join(', ')}` : null,
    ].filter(Boolean).join('\n')
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-sd-ink"><Mail className="h-5 w-5 text-sd-cobalt-btn dark:text-sd-cobalt-text" /> Mail & Malware Triage</h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-sd-sec-mid">
            The phishing-to-payload path in one screen: gateway authentication (SPF/DKIM/DMARC + raw headers), attachment detonation, URL reputation and campaign peers — then the malware bench with sandbox artifacts, C2 indicators and extracted IOCs that pivot into Threat Intel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-2 font-mono text-[10px]">
            <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-1 text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">{wire.stats.messages} messages</span>
            <span className="rounded border border-sd-line-soft bg-sd-line/40 px-2 py-1 text-sd-sec-mid">{wire.stats.authFails} auth anomalies</span>
            <span className="rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-2 py-1 text-sd-sevhigh-text dark:text-sd-sevhigh">{wire.stats.detonated} attachments queued</span>
            <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-1 text-sd-cobalt-dim dark:text-sd-cobalt-fixed-text">{wire.stats.malwareCases} malware cases</span>
          </div>
          {/* v25: live queue — auto-polls every 20s; manual refresh + last-read stamp */}
          <button onClick={() => void load()} disabled={dispoBusy}
            className="inline-flex items-center gap-1 rounded border border-sd-line-soft px-2 py-1 font-mono text-[10px] text-sd-sec-mid transition-colors hover:border-sd-cobalt/50 hover:text-sd-cobalt-btn-deep dark:hover:text-sd-cobalt-text disabled:opacity-40"
            title="Refresh mailbox + bench from the live estate">
            <RefreshCw className={cn('h-3 w-3', dispoBusy && 'animate-spin')} /> refresh{mailWire.updatedAt ? ` · ${new Date(mailWire.updatedAt).toLocaleTimeString([], { hour12: false })}` : ''}
          </button>
        </div>
      </header>

      <div className="flex gap-1.5">
        {([['mail', 'Mailbox queue', Mail], ['malware', 'Malware bench', Bug]] as const).map(([id, label, Icon]) => (
          <button key={id} onClick={() => setTab(id)}
            className={cn('inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide transition-colors',
              tab === id ? 'border-sd-cobalt bg-sd-cobalt-btn-deep text-sd-on-cobalt shadow-sm' : 'border-sd-line-soft text-sd-sec-mid hover:border-sd-sec-mid')}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* ---------------- mailbox queue ---------------- */}
      {tab === 'mail' ? (
        wire.mail.length === 0 ? (
          <div className="rounded-xl border border-sd-line bg-sd-surface/50 p-10 text-center text-sm text-sd-sec-mid">No email-borne detections in the current pool — phishing waves, BEC lures and mail noise cycle through the rolling 100-alert queue; new mail streams in within a minute or two.</div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
            {/* list */}
            <div className="min-w-0">
              {/* v24: search + triage filters */}
              <div className="relative mb-1.5">
                <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search subject, sender, recipient, Message-ID…"
                  className="h-8 w-full rounded border border-sd-line-soft bg-sd-surface pl-7 pr-2 text-xs text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none" />
              </div>
              <div className="mb-2 flex flex-wrap gap-1">
                {/* v80: filter labels stay neutral — "auth anomalies" / "with endpoint
                    follow-up" describe the slice without announcing the verdict */}
                {([['all', 'All'], ['dmarc-fail', 'Auth anomalies'], ['attachments', 'Attachments'], ['campaign', 'Campaign'], ['detonated', 'Endpoint follow-up'], ['untriaged', 'Untriaged']] as const).map(([id, label]) => (
                  <button key={id} onClick={() => setMailFilter(id)}
                    className={cn('rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide transition-colors',
                      mailFilter === id ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-btn-deep dark:text-sd-cobalt-pale' : 'border-sd-line-soft text-sd-sec-mid hover:border-sd-sec-mid')}>
                    {label}
                  </button>
                ))}
              </div>
              <div data-soc-guide="mail.queue" className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
                {/* v33: bulk gateway bar */}
                {checked.size ? (
                  <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-lg border border-sd-cobalt/30 bg-sd-cobalt/[0.07] px-2.5 py-2 backdrop-blur">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-fixed-text">{checked.size} selected</span>
                    <button disabled={bulkBusy} onClick={() => void bulkSeg('quarantine')}
                      className="rounded border border-sd-sevcrit-btn/50 px-2 py-0.5 text-[10px] font-bold text-sd-sevcrit-btn transition-colors hover:bg-sd-sevcrit-btn/15 disabled:opacity-40 dark:text-sd-sevcrit-soft">
                      {bulkBusy ? '…' : 'Quarantine all'}
                    </button>
                    <button disabled={bulkBusy} onClick={() => void bulkSeg('release')}
                      className="rounded border border-sd-mint/50 px-2 py-0.5 text-[10px] font-bold text-sd-mint-text transition-colors hover:bg-sd-mint/15 disabled:opacity-40 dark:text-sd-mint-text">
                      {bulkBusy ? '…' : 'Release all'}
                    </button>
                    <button disabled={bulkBusy} onClick={() => void bulkSeg('purge')}
                      className="rounded border border-sd-cobalt/50 px-2 py-0.5 text-[10px] font-bold text-sd-cobalt-dim transition-colors hover:bg-sd-cobalt/15 disabled:opacity-40 dark:text-sd-cobalt-fixed-text">
                      {bulkBusy ? '…' : 'Purge all'}
                    </button>
                    <button onClick={() => setChecked(new Set())} className="ml-auto text-[10px] text-sd-sec-mid hover:text-sd-ink-2">clear</button>
                  </div>
                ) : null}
                {mailList.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-sd-line p-6 text-center text-xs text-sd-sec-mid">No messages match this search/filter — clear it or switch intensity; the engine streams new waves continuously.</div>
                ) : mailList.map((m) => (
                  <div key={m.alertId} className={cn('relative rounded-lg border p-3 transition-colors',
                    selId === m.alertId ? 'border-sd-cobalt/50 bg-sd-cobalt/10' : 'border-sd-line bg-sd-surface/50 hover:border-sd-sec-mid dark:hover:border-sd-sec-dim')}>
                    {/* v33: bulk-select checkbox (span nests legally in the row) */}
                    <span
                      role="checkbox"
                      aria-checked={checked.has(m.alertId)}
                      aria-label={`Select ${m.subject} for bulk gateway action`}
                      tabIndex={0}
                      onClick={(e) => { e.stopPropagation(); toggleChecked(m.alertId) }}
                      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggleChecked(m.alertId) } }}
                      className={cn('absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded border transition-colors',
                        checked.has(m.alertId) ? 'border-sd-cobalt-mid bg-sd-cobalt-mid/90 text-sd-base' : 'border-sd-sec-dim bg-sd-surface/80 text-transparent hover:border-sd-cobalt-mid/60')}
                    >
                      <CheckCircle2 className="h-2.5 w-2.5" aria-hidden />
                    </span>
                    <button onClick={() => { setSelId(m.alertId); setShowRaw(false); analyst.clear(); void openMessage(m.alertId) }} className="w-full pr-6 text-left">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12px] font-semibold text-sd-ink-2">{m.subject}</span>
                        <span className="shrink-0 rounded border border-sd-line-soft px-1 py-0.5 font-mono text-[8px] font-bold uppercase text-sd-sec-mid">{m.severity}</span>
                      </div>
                      <div className="mt-1 truncate font-mono text-[10px] text-sd-sec-mid">{m.from}</div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {/* v80: neutral metadata only — no auth verdicts, no detonation/
                            reported flags. The verdict lives INSIDE the message: open it,
                            read it, then check the analysis tab. */}
                        <span className="rounded border border-sd-line-soft px-1 py-0.5 font-mono text-[8px] text-sd-sec-mid">{new Date(m.receivedAt).toTimeString().slice(0, 5)}</span>
                        {m.attachments.length ? <span className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft px-1 py-0.5 font-mono text-[8px] text-sd-sec-mid"><Paperclip className="h-2.5 w-2.5" />{m.attachments.length} attach</span> : null}
                        {m.urls.length ? <span className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft px-1 py-0.5 font-mono text-[8px] text-sd-sec-mid"><Link2 className="h-2.5 w-2.5" />{m.urls.length} link{m.urls.length > 1 ? 's' : ''}</span> : null}
                        {m.peers.length ? <span className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft px-1 py-0.5 font-mono text-[8px] text-sd-sec-mid"><Users className="h-2.5 w-2.5" />×{m.peers.length + 1} peers</span> : null}
                      </div>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* detail */}
            {sel ? (
              <div className="max-h-[560px] space-y-4 overflow-y-auto rounded-xl border border-sd-line bg-sd-surface/50 p-5 dark:border-sd-line">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 data-soc-guide="mail.subject" className="text-[15px] font-bold text-sd-ink">{sel.subject}</h2>
                    <div className="mt-0.5 font-mono text-[10px] text-sd-sec-mid">{sel.alertId} · received {new Date(sel.receivedAt).toLocaleTimeString([], { hour12: false })} · status {sel.status}{sel.classification ? ` · ${sel.classification}` : ''}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {/* v81: the Message/Analysis switch, tucked into the toolbar — a
                        small muted segmented pill instead of a loud tab row, so the
                        detail pane reads like a mailbox, not a navigation. Active
                        state stays visible so it's always discoverable. */}
                    <div className="flex items-center gap-0.5 rounded-md border border-sd-line/80 bg-sd-surface/60 p-0.5"
                      title="Message — read the mail exactly as the recipient saw it · Analysis — gateway telemetry: auth, detonation, URLs, blast radius">
                      {([['message', 'Message', Mail], ['analysis', 'Analysis', ShieldQuestion]] as const).map(([id, label, Icon]) => (
                        <button key={id} onClick={() => setViewMode(id)}
                          title={id === 'message' ? 'Read the mail exactly as the recipient saw it' : 'Gateway analysis: authentication, detonation, URLs, blast radius'}
                          className={cn('inline-flex items-center gap-1 rounded px-2 py-1 text-[9px] font-semibold uppercase tracking-wide transition-colors',
                            viewMode === id ? 'bg-sd-line-soft/60 text-sd-ink-2' : 'text-sd-sec-mid hover:text-sd-sec-strong')}>
                          <Icon className="h-3 w-3" /> {label}
                        </button>
                      ))}
                    </div>
                    <AiButton onClick={() => void analyst.run({ alertId: sel.alertId })} busy={analyst.busy} label="AI email analyst" className="h-7" />
                    <Button size="sm" variant="outline" className="text-[10px]" onClick={() => openInTriage(sel.alertId)}>
                      <ExternalLink className="mr-1 h-3 w-3" /> Investigate in Alert Triage
                    </Button>
                  </div>
                </div>

                {viewMode === 'message' ? (
                  /* ---------------- the message itself (webmail style) ---------------- */
                  msgBusy ? (
                    <div className="flex items-center justify-center gap-2 rounded-lg border border-sd-line bg-sd-surface/50 p-10 text-sm text-sd-sec-mid"><Loader2 className="h-4 w-4 animate-spin" /> rendering message…</div>
                  ) : msgErr ? (
                    <div className="rounded-lg border border-sd-line bg-sd-surface/50 p-8 text-center text-sm text-sd-sec-mid">{msgErr} — close and reopen the message, or use the Analysis tab.</div>
                  ) : message ? (
                    <div className="space-y-3">
                      {/* webmail-style envelope header */}
                      <div className="rounded-lg border border-sd-line bg-sd-base/40 px-4 py-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sd-cobalt/30 bg-sd-cobalt/10 text-[11px] font-bold uppercase text-sd-cobalt-btn-deep dark:text-sd-cobalt-text" aria-hidden>
                              {message.fromName.replace(/[^A-Za-z0-9 ]/g, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('') || 'M'}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[15px] font-bold leading-snug text-sd-ink">{message.subject}</div>
                              <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[11px] text-sd-sec">
                                <span className="font-semibold text-sd-ink-2">{message.fromName}</span>
                                <span className="font-mono text-[10px] text-sd-sec-mid">&lt;{message.from.replace(/^.*<|>.*$/g, '')}&gt;</span>
                                {message.externalSender ? (
                                  <span className="rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1 py-0.5 font-mono text-[8.5px] font-bold uppercase text-sd-sevhigh-text">External</span>
                                ) : null}
                              </div>
                              <div className="mt-0.5 space-y-0.5 font-mono text-[10px] text-sd-sec-mid">
                                <div>to {message.to.slice(0, 4).join(', ')}{message.to.length > 4 ? `, +${message.to.length - 4} more` : ''}{message.cc?.length ? ` · cc ${message.cc.join(', ')}` : ''}</div>
                                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[9.5px] text-sd-sec-dim">
                                  <span>{new Date(message.date).toUTCString()}</span>
                                  {message.replyTo ? <span>reply-to: {message.replyTo}</span> : null}
                                  {message.returnPath && message.returnPath.toLowerCase() !== message.from.replace(/^.*<|>.*$/g, '').trim().toLowerCase() ? (
                                    <span>return-path: {message.returnPath}</span>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                        {(message.xMailer || message.inReplyTo || message.listUnsubscribe || message.autoSubmitted || message.simCampaign) ? (
                          <div className="mt-2 flex flex-wrap gap-1 border-t border-sd-line/60 pt-2 font-mono text-[9px] text-sd-sec-dim">
                            {message.xMailer ? <span className="rounded border border-sd-line-soft bg-sd-surface/60 px-1.5 py-0.5">X-Mailer: {message.xMailer}</span> : null}
                            {message.inReplyTo ? <span className="rounded border border-sd-line-soft bg-sd-surface/60 px-1.5 py-0.5">In-Reply-To thread</span> : null}
                            {message.listUnsubscribe ? <span className="rounded border border-sd-line-soft bg-sd-surface/60 px-1.5 py-0.5">List-Unsubscribe</span> : null}
                            {message.autoSubmitted ? <span className="rounded border border-sd-line-soft bg-sd-surface/60 px-1.5 py-0.5">Auto-Submitted: {message.autoSubmitted}</span> : null}
                            {message.simCampaign ? <span className="rounded border border-sd-cobalt/30 bg-sd-cobalt/10 px-1.5 py-0.5 text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">X-Sim-Campaign: {message.simCampaign}</span> : null}
                          </div>
                        ) : null}
                      </div>
                      {/* v222 P1-11: the 3-pill auth strip — the gateway's first read
                          (pass/fail at a glance) without opening the raw source. Auth
                          alone is never a verdict (forwarded mail fails SPF too); the
                          drill-down stays in the Analysis tab, one click away. */}
                      <div className="flex flex-wrap items-center gap-1.5" data-soc-guide="mail.auth-strip">
                        {([['SPF', sel.spf], ['DKIM', sel.dkim], ['DMARC', sel.dmarc]] as const).map(([label, v]) => {
                          const s = String(v).trim().toLowerCase()
                          const pass = s.startsWith('pass')
                          const fail = s.startsWith('fail') || s.startsWith('softfail')
                          return (
                            <span key={label} title={`${label}: ${v}`}
                              className={cn('inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase',
                                pass ? 'border-sd-mint/50 bg-sd-mint/10 text-sd-mint-text'
                                  : fail ? 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 text-sd-sevcrit dark:text-sd-sevcrit-soft'
                                    : 'border-sd-line-soft bg-sd-line/30 text-sd-sec-mid')}>
                              {label} {pass ? '✓ pass' : fail ? '✕ fail' : '· none'}
                            </span>
                          )
                        })}
                        <button className="text-[8.5px] text-sd-sec-dim underline decoration-dotted underline-offset-2 transition-colors hover:text-sd-sec-mid" onClick={() => setViewMode('analysis')}
                          title="Authentication alone is not a verdict — forwarded mail fails SPF too. The full drill-down lives in the Analysis tab.">auth ≠ verdict — drill-down in Analysis</button>
                      </div>
                      {/* body — reads like the inbox, not like a SOC verdict */}
                      <div className="space-y-3 rounded-lg border border-sd-line bg-sd-surface/40 px-4 py-4">
                        {message.body.map((b, i) => {
                          if (b.kind === 'link') {
                            return (
                              <div key={i}>
                                <div className="text-[12.5px] leading-relaxed text-sd-ink-2">{b.text}</div>
                                <a href={b.url} onClick={(ev) => { ev.preventDefault(); pivotIntel(domainOf(b.url ?? '')) }} className="mt-1 inline-block font-mono text-[11px] text-sd-cobalt-btn-deep underline decoration-sd-cobalt/40 hover:decoration-sd-cobalt-deep dark:text-sd-cobalt-text" title="Pivot this domain in Threat Intel (the link does NOT open)">{b.url}</a>
                              </div>
                            )
                          }
                          if (b.kind === 'note') return <div key={i} className="whitespace-pre-line rounded border-l-2 border-sd-sec-dim bg-sd-line/30 px-3 py-2 font-mono text-[10.5px] leading-relaxed text-sd-sec">{b.text}</div>
                          if (b.kind === 'quote') return <div key={i} className="whitespace-pre-line rounded border-l-2 border-sd-line-soft bg-sd-line/20 px-3 py-2 text-[11px] italic leading-relaxed text-sd-sec-mid">{b.text}</div>
                          if (b.kind === 'signature') return <div key={i} className="mt-2 whitespace-pre-line border-t border-sd-line pt-2 text-[10.5px] leading-relaxed text-sd-sec-mid">{b.text}</div>
                          return <p key={i} className="whitespace-pre-line text-[12.5px] leading-relaxed text-sd-ink-2">{b.text}</p>
                        })}
                      </div>
                      {/* attachments as a mail client shows them */}
                      {message.attachments.length ? (
                        <div className="flex flex-wrap gap-2">
                          {message.attachments.map((a) => (
                            <div key={a.name} className="flex items-center gap-2 rounded-lg border border-sd-line bg-sd-base/40 px-3 py-2">
                              <Paperclip className="h-3.5 w-3.5 text-sd-sec-mid" />
                              <div>
                                <div className="text-[11px] font-medium text-sd-ink-2">{a.name}</div>
                                <div className="font-mono text-[9px] text-sd-sec-mid">{a.type} · {a.size}{a.mimeType ? ` · ${a.mimeType.split(';')[0]}` : ''}</div>
                              </div>
                            </div>
                          ))}
                          <span className="self-center text-[9px] text-sd-sec-dim">attachment content is not opened here — verdicts and hashes live in the Analysis tab</span>
                        </div>
                      ) : null}
                      {/* v81: quiet footer — raw-source toggle + copy + collapsible guidance */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-sd-line/60 pt-2">
                        <button className="inline-flex items-center gap-1 text-[9.5px] font-medium text-sd-sec-mid transition-colors hover:text-sd-cobalt-btn-deep dark:hover:text-sd-cobalt-text/80" onClick={() => setShowRaw((v) => !v)}
                          title="The full RFC 5322 + MIME message as the gateway received it — Received chain, Authentication-Results, base64 parts">
                          <Braces className="h-3 w-3" /> {showRaw ? 'hide' : 'show'} original source
                        </button>
                        {showRaw ? (
                          <>
                            <button className="inline-flex items-center gap-1 text-[9.5px] font-medium text-sd-sec-mid transition-colors hover:text-sd-cobalt-btn-deep dark:hover:text-sd-cobalt-text/80" onClick={() => copyRaw(message.rawSource)}>
                              {copiedKey === 'raw' ? <Check className="h-3 w-3 text-sd-mint-text" /> : <Copy className="h-3 w-3" />} {copiedKey === 'raw' ? 'copied' : 'copy .eml source'}
                            </button>
                            <button className="inline-flex items-center gap-1 text-[9.5px] font-medium text-sd-sec-mid transition-colors hover:text-sd-cobalt-btn-deep dark:hover:text-sd-cobalt-text/80" onClick={() => downloadEmlFile(message.alertId, message.rawSource)}>
                              <Download className="h-3 w-3" /> download .eml
                            </button>
                          </>
                        ) : null}
                        <button className="inline-flex items-center gap-1 text-[9.5px] font-medium text-sd-sec-mid transition-colors hover:text-sd-sec-strong" onClick={() => setShowHelp((v) => !v)}>
                          <Info className="h-3 w-3" /> {showHelp ? 'hide' : 'how this view works'}
                        </button>
                      </div>
                      {showHelp ? (
                        <p className="rounded border border-sd-line/60 bg-sd-surface/40 px-3 py-2 text-[9.5px] leading-relaxed text-sd-sec-mid">The body renders what a recipient saw in webmail — the pretext, links, thread quotes, and signature. Inspect the full multi-hop RFC 5322 source headers (Return-Path, Reply-To, Received chain, X-Mailer, Authentication-Results) and switch to Analysis for detonation, URL reputation, and recipient scope.</p>
                      ) : null}
                      {showRaw ? (
                        <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded border border-sd-line bg-sd-base/70 p-3 font-mono text-[9.5px] leading-relaxed text-sd-sec dark:border-sd-line">{message.rawSource}</pre>
                      ) : null}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-sd-line bg-sd-surface/50 p-8 text-center text-sm text-sd-sec-mid">Message not loaded — reopen it from the queue.</div>
                  )
                ) : (
                  <div className="hidden" />
                )}

                {viewMode === 'analysis' ? (<>
                {/* v22: graded disposition — the verdict, without leaving the mailbox */}
                <div className="rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.04] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span data-soc-guide="malware.verdict" className="text-[10px] font-bold uppercase tracking-wider text-sd-sec">Disposition</span>
                    {sel.classification ? (
                      <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-0.5 font-mono text-[10px] font-bold text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">filed: {sel.classification}</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {([['True Positive', 'border-sd-sevcrit-btn/50 text-sd-sevcrit-btn hover:bg-sd-sevcrit-btn/15 dark:text-sd-sevcrit-soft'], ['False Positive', 'border-sd-mint/50 text-sd-mint-text hover:bg-sd-mint/15 dark:text-sd-mint-text'], ['Benign True Positive', 'border-sd-sevhigh-btn/50 text-sd-sevhigh-text hover:bg-sd-sevhigh-btn/15 dark:text-sd-sevhigh']] as const).map(([label, tone]) => (
                          <button key={label} disabled={dispoBusy || !evaluateProofGate(proof ? { ...proof, confidence: proofConf } : null, sel?.severity ?? selCase?.severity ?? 'Medium').ok}
                            className={cn('rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors disabled:opacity-50', tone)}
                            onClick={() => void classify(sel.alertId, label)}>
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {!sel.classification ? proofPanelFor(sel.alertId) : null}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {sel.phishReported ? (
                      <span className="inline-flex items-center gap-1 rounded border border-sd-mint/40 bg-sd-mint/10 px-2 py-1 text-[10px] font-bold text-sd-mint-text"><Flag className="h-3 w-3" /> reported to SEC — gateway campaign pull filed</span>
                    ) : (
                      <Button size="sm" variant="outline" className="h-7 border-sd-sevhigh-btn/50 px-2 text-[10px] font-bold text-sd-sevhigh-text hover:bg-sd-sevhigh-btn/15 dark:text-sd-sevhigh" disabled={dispoBusy}
                        onClick={() => void reportPhish(sel.alertId)} title="Submit this message to the secure email gateway: pulls matching messages from every mailbox, burns URLs at the proxy, feeds TI. +2 XP">
                        <Flag className="mr-1 h-3 w-3" /> Report phish to SEC
                      </Button>
                    )}
                    {/* v25: SEG mailbox actions — the gateway state actually changes */}
                    <span className="mx-1 hidden h-4 w-px bg-sd-line-soft sm:block" />
                    {(() => {
                      const analystQuarantined = isAnalystQuarantined(sel.deliveryStatus)
                      const anyQuarantined = isAnyQuarantined(sel.deliveryStatus)
                      const gatewayHeld = anyQuarantined && !analystQuarantined
                      return (
                        <>
                          <Button size="sm" variant="outline" className="h-7 border-sd-sevcrit-btn/50 px-2 text-[10px] font-bold text-sd-sevcrit-btn hover:bg-sd-sevcrit-btn/15 dark:text-sd-sevcrit-soft" disabled={dispoBusy || analystQuarantined}
                            onClick={() => void segAction(sel.alertId, 'quarantine')} title="Pull this message from every recipient mailbox (graded — wrong pulls cost trust/XP)">
                            <ShieldBan className="mr-1 h-3 w-3" /> Quarantine
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 border-sd-mint/50 px-2 text-[10px] font-bold text-sd-mint-text hover:bg-sd-mint/15 dark:text-sd-mint-text" disabled={dispoBusy || !anyQuarantined}
                            onClick={() => void segAction(sel.alertId, 'release')} title={gatewayHeld ? 'Release gateway-quarantined mail back to the mailbox (graded)' : 'Release held mail back to the mailbox (graded — releasing a live phish is expensive)'}>
                            <Undo2 className="mr-1 h-3 w-3" /> Release
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 border-sd-cobalt/50 px-2 text-[10px] font-bold text-sd-cobalt-dim hover:bg-sd-cobalt/15 dark:text-sd-cobalt-fixed-text" disabled={dispoBusy || !anyQuarantined}
                            onClick={() => void segAction(sel.alertId, 'purge')} title={gatewayHeld ? 'Estate-wide purge of the gateway-quarantined message (graded)' : 'Estate-wide purge of the quarantined message (graded)'}>
                            <Trash2 className="mr-1 h-3 w-3" /> Purge
                          </Button>
                          {gatewayHeld ? (
                            <span className="rounded border border-sd-sevhigh-btn/40 bg-sd-sevhigh-btn/10 px-1.5 py-0.5 font-mono text-[9px] text-sd-sevhigh-text">
                              gateway-quarantined — Release/Purge available
                            </span>
                          ) : null}
                        </>
                      )
                    })()}
                  </div>
                  <p className="mt-1 text-[9px] leading-relaxed text-sd-sec-dim">Graded exactly like Alert Triage — evidence-first: authentication alone is not a verdict (SPF fails on forwarded mail too); let the attachment detonation, URL reputation and recipient scope decide.</p>
                  {dispoMsg ? <p className="mt-1 text-[10px] font-semibold text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">{dispoMsg}</p> : null}
                </div>

                {/* v42: AI email analyst — header/auth/URL/detonation coaching */}
                {analyst.data || analyst.error ? (
                  <AiPanel
                    title="AI email analyst"
                    busy={analyst.busy}
                    error={analyst.error}
                    source={analyst.source}
                    onRetry={() => void analyst.run({ alertId: sel.alertId })}
                    onClose={analyst.clear}
                    note="verdict-safe — it teaches the decision path"
                  >
                    {analyst.data ? (
                      <div className="space-y-2.5">
                        <p className="text-[11.5px] leading-relaxed text-sd-sec-strong">{analyst.data.read}</p>
                        <div className="rounded border border-sd-line-soft/70 bg-sd-surface/60 px-2.5 py-1.5">
                          <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">auth story</span>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-sd-sec">{analyst.data.authStory}</p>
                        </div>
                        {analyst.data.indicators.length ? (
                          <div className="space-y-1.5">
                            {analyst.data.indicators.map((ind, i) => (
                              <div key={i} className="rounded border border-sd-line-soft/70 bg-sd-surface/40 px-2.5 py-1.5">
                                <div className="text-[11px] font-semibold text-sd-ink-2">{ind.what}</div>
                                <div className="mt-0.5 text-[10.5px] leading-relaxed text-sd-sec-mid">{ind.why}</div>
                              </div>
                            ))}
                          </div>
                        ) : null}
                        {analyst.data.nextSteps.length ? (
                          <ul className="space-y-1">
                            {analyst.data.nextSteps.map((s, i) => (
                              <li key={i} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-sd-sec">
                                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-sd-cobalt-deep" /> {s}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    ) : null}
                  </AiPanel>
                ) : null}

                {/* header authentication + spoofing alignment + Received hop chain */}
                {(() => {
                  const effectiveRaw = selDetail?.rawSource ?? rawHeaders(sel)
                  const isServerSource = Boolean(selDetail?.rawSource)
                  const fromAddr = extractAddr(sel.from)
                  const fromDom = extractEmailDomain(sel.from)
                  const replyAddr = sel.replyTo ? extractAddr(sel.replyTo) : null
                  const replyDom = replyAddr ? extractEmailDomain(replyAddr) : null
                  const returnPathAddr = selDetail?.returnPath ? extractAddr(selDetail.returnPath) : parseReturnPath(effectiveRaw)
                  const returnPathDom = returnPathAddr ? extractEmailDomain(returnPathAddr) : null
                  const replyMismatch = Boolean(replyDom && replyDom !== fromDom)
                  const returnPathMismatch = Boolean(returnPathDom && returnPathDom !== fromDom)
                  const hops = parseReceivedHops(effectiveRaw)
                  const spfPass = /^pass/i.test(sel.spf.trim())
                  const dkimPass = /^pass/i.test(sel.dkim.trim())
                  const dmarcPass = /^pass/i.test(sel.dmarc.trim())
                  const signals: Array<{ good: boolean; text: string }> = []
                  signals.push(spfPass
                    ? { good: true, text: `SPF pass — the sending IP is authorized by ${fromDom} (or a forwarder added it).` }
                    : { good: false, text: `SPF ${sel.spf.split(' ')[0]} — sending IP not authorized for ${fromDom}. Legitimate on forwarded mail; damning on direct delivery (${sel.deliveryStatus}).` })
                  signals.push(dkimPass
                    ? { good: true, text: 'DKIM pass — valid cryptographic signature; the message was not modified in transit.' }
                    : { good: false, text: 'DKIM fail/missing — no verifiable signature. Normal for spoofed mail; legitimate bulk mail almost always signs.' })
                  signals.push(dmarcPass
                    ? { good: true, text: 'DMARC pass — SPF or DKIM aligned with the From domain. Authentication alone is still not a verdict — lookalike domains pass everything.' }
                    : { good: false, text: `DMARC ${sel.dmarc.split(' ')[0]} — neither mechanism aligned with ${fromDom}. Policy: ${/p=reject/i.test(sel.dmarc) ? 'p=reject — the gateway should refuse delivery' : /p=quarantine/i.test(sel.dmarc) ? 'p=quarantine — spam folder, not inbox' : 'monitor-only — reaching the inbox is NOT a safety signal'}.` })
                  if (replyMismatch) signals.push({ good: false, text: `Reply-To mismatch — replies go to ${replyDom}, not ${fromDom}. Classic reply-to swap for BEC payoff.` })
                  else signals.push({ good: true, text: 'Reply-To aligned with From (or absent) — no reply-to hijack on this message.' })
                  if (returnPathMismatch) signals.push({ good: false, text: `Return-Path mismatch — bounce envelope ${returnPathDom} differs from header From ${fromDom} (SPF checks Return-Path, not From).` })
                  if (sel.recipients.length >= 3) signals.push({ good: false, text: `Blast radius — ${sel.recipients.length} recipients${sel.peers.length ? ` + ${sel.peers.length} campaign peers` : ''}: this is a spray, not correspondence.` })

                  return (
                    <div className="space-y-3">
                      <div>
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <h3 data-soc-guide="mail.spf-dkim-dmarc" className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Header authentication (RFC 7601)</h3>
                          <div className="flex flex-wrap items-center gap-2">
                            {!isServerSource ? (
                              <button
                                disabled={msgBusy}
                                className="inline-flex items-center gap-1 rounded border border-sd-line-soft px-1.5 py-0.5 font-mono text-[9px] text-sd-sec-mid transition-colors hover:border-sd-cobalt/50 hover:text-sd-cobalt-btn-deep disabled:opacity-40 dark:hover:text-sd-cobalt-text"
                                onClick={() => void fetchMessage(sel.alertId, false)}
                                title="Fetch the full server-rendered RFC 5322 + MIME source without leaving Analysis"
                              >
                                {msgBusy ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <RefreshCw className="h-2.5 w-2.5" />}
                                load full MIME
                              </button>
                            ) : (
                              <span className="rounded border border-sd-mint/40 bg-sd-mint/10 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-sd-mint-text">server MIME</span>
                            )}
                            <button className="inline-flex items-center gap-1 text-[10px] font-medium text-sd-sec-mid transition-colors hover:text-sd-cobalt-btn-deep dark:hover:text-sd-cobalt-text/80" onClick={() => copyText(effectiveRaw, 'analysis-raw')}>
                              {copiedKey === 'analysis-raw' ? <Check className="h-3 w-3 text-sd-mint-text" /> : <Copy className="h-3 w-3" />} {copiedKey === 'analysis-raw' ? 'copied' : 'copy'}
                            </button>
                            <button className="inline-flex items-center gap-1 text-[10px] font-semibold text-sd-cobalt-btn-deep transition-colors hover:text-sd-cobalt-btn dark:text-sd-cobalt-text/80" onClick={() => downloadEmlFile(sel.alertId, effectiveRaw)}>
                              <Download className="h-3 w-3" /> .eml
                            </button>
                            <button data-soc-guide="mail.headers" className="inline-flex items-center gap-1 text-[10px] font-semibold text-sd-cobalt-btn-deep hover:text-sd-cobalt-btn dark:text-sd-cobalt-text/80" onClick={() => setShowRaw((v) => !v)}>
                              <Braces className="h-3 w-3" /> {showRaw ? 'hide' : 'show'} raw headers (RFC 5322)
                            </button>
                          </div>
                        </div>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {/* v198: literal anchors for the two dynamic rows so the
                              registry↔render contract stays statically checkable. */}
                          <span data-soc-guide="mail.sender" className="hidden" aria-hidden="true" />
                          <span data-soc-guide="mail.reply-to" className="hidden" aria-hidden="true" />
                          {AUTH_ROWS(sel).map(([k, guide, v]) => (
                            <div key={k} {...(guide ? { 'data-soc-guide': guide } : {})} className="rounded border border-sd-line bg-sd-base/50 px-2.5 py-1.5 dark:border-sd-line">
                              <div className="font-mono text-[8px] uppercase tracking-wider text-sd-sec-mid">{k}</div>
                              <div className={cn('truncate font-mono text-[11px]', /fail|none/i.test(v) && k !== 'Reply-To' ? 'text-sd-sevcrit-btn dark:text-sd-sevcrit-soft' : 'text-sd-sec-strong')} title={v}>{v}</div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Spoofing Alignment Diff (From vs Reply-To vs Return-Path) */}
                      <div className="rounded-lg border border-sd-line bg-sd-base/40 p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-sd-sec-mid">
                            {replyMismatch || returnPathMismatch ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft" />
                            ) : (
                              <ShieldCheck className="h-3.5 w-3.5 text-sd-mint-text" />
                            )}
                            Spoofing alignment — From vs Reply-To vs Return-Path
                          </span>
                          <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase',
                            replyMismatch || returnPathMismatch
                              ? 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft'
                              : 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text')}>
                            {replyMismatch || returnPathMismatch ? 'domain mismatch' : 'aligned'}
                          </span>
                        </div>
                        <div className="grid gap-1.5 sm:grid-cols-3">
                          {[
                            { label: 'Header From', addr: fromAddr, dom: fromDom, status: 'anchor' as const },
                            { label: 'Reply-To', addr: replyAddr ?? '— (none set)', dom: replyDom, status: !replyDom ? ('absent' as const) : replyMismatch ? ('mismatch' as const) : ('match' as const) },
                            { label: 'Return-Path (Envelope)', addr: returnPathAddr ?? '— (not parsed)', dom: returnPathDom, status: !returnPathDom ? ('absent' as const) : returnPathMismatch ? ('mismatch' as const) : ('match' as const) },
                          ].map((row) => (
                            <div key={row.label} className={cn('rounded border px-2.5 py-2',
                              row.status === 'mismatch' ? 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10' : 'border-sd-line-soft bg-sd-surface/60')}>
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono text-[8px] uppercase tracking-wider text-sd-sec-mid">{row.label}</span>
                                <span className={cn('font-mono text-[8px] font-bold uppercase',
                                  row.status === 'mismatch' ? 'text-sd-sevcrit-btn dark:text-sd-sevcrit-soft'
                                    : row.status === 'match' ? 'text-sd-mint-text'
                                      : 'text-sd-sec-dim')}>
                                  {row.status === 'anchor' ? 'baseline' : row.status === 'match' ? 'aligned' : row.status === 'mismatch' ? 'mismatch' : 'none'}
                                </span>
                              </div>
                              <div className="mt-1 truncate font-mono text-[10px] text-sd-ink-2" title={row.addr}>{row.addr}</div>
                              {row.dom ? <div className="mt-0.5 font-mono text-[9px] text-sd-sec-mid">@{row.dom}</div> : null}
                            </div>
                          ))}
                        </div>
                        {!isServerSource ? (
                          <p className="mt-1.5 text-[9px] text-sd-sec-dim">Using synthesized header preview until full server MIME is loaded — click <span className="font-semibold">load full MIME</span> to verify the envelope Return-Path.</p>
                        ) : null}
                      </div>

                      {/* Received-Hop Chain Visualizer */}
                      {hops.length > 0 ? (
                        <div className="rounded-lg border border-sd-line bg-sd-base/40 p-3">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-sd-sec-mid">
                              <Workflow className="h-3.5 w-3.5 text-sd-cobalt-btn-deep dark:text-sd-cobalt-text" />
                              Received-hop chain ({hops.length} {hops.length === 1 ? 'hop' : 'hops'} · origin → mailbox)
                            </span>
                            <span className="font-mono text-[8.5px] text-sd-sec-dim">{isServerSource ? 'parsed from server rawSource' : 'parsed from preview headers'}</span>
                          </div>
                          <div className="space-y-1.5">
                            {hops.map((h) => (
                              <div key={h.index} className="relative flex items-start gap-2.5 rounded border border-sd-line-soft bg-sd-surface/60 px-2.5 py-1.5">
                                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-sd-cobalt/40 bg-sd-cobalt/10 font-mono text-[9px] font-bold text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">
                                  {h.index}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                                    <span className="font-semibold text-sd-ink-2">{h.fromHost}</span>
                                    {h.fromIp ? (
                                      <button
                                        onClick={() => pivotIntel(h.fromIp!)}
                                        className="rounded border border-sd-cobalt/35 bg-sd-cobalt/10 px-1 py-0 text-[9px] text-sd-cobalt-btn-deep transition-colors hover:bg-sd-cobalt/20 dark:text-sd-cobalt-text"
                                        title="Pivot sender IP in Threat Intel"
                                      >
                                        [{h.fromIp}]
                                      </button>
                                    ) : null}
                                    <ArrowRight className="h-3 w-3 shrink-0 text-sd-sec-dim" />
                                    <span className="text-sd-sec-strong">{h.byHost}</span>
                                    {h.protocol ? <span className="rounded bg-sd-line/60 px-1 py-0 text-[8.5px] text-sd-sec-mid">{h.protocol}</span> : null}
                                    {h.delaySec !== null ? (
                                      <span className={cn('ml-auto rounded px-1 py-0 text-[8.5px] font-bold',
                                        h.delaySec > 300 || h.delaySec < 0 ? 'bg-sd-sevhigh-btn/15 text-sd-sevhigh-text' : 'bg-sd-line/50 text-sd-sec-mid')}>
                                        {h.delaySec >= 0 ? `+${h.delaySec}s` : `${h.delaySec}s skew`}
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 font-mono text-[9px] text-sd-sec-dim">
                                    {h.timestamp ? <span>{h.timestamp}</span> : null}
                                    {h.queueId ? <span>id {h.queueId}</span> : null}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      <div className="rounded border border-sd-cobalt/25 bg-sd-cobalt/[0.04] p-2.5">
                        <div className="mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-sd-cobalt-btn-deep dark:text-sd-cobalt-text"><AlignLeft className="h-3 w-3" /> auth analysis — this message</div>
                        <ul className="space-y-1">
                          {signals.map((s, i) => (
                            <li key={i} className="flex items-start gap-1.5 text-[10.5px] leading-relaxed">
                              <span className={cn('mt-1 h-1.5 w-1.5 shrink-0 rounded-full', s.good ? 'bg-sd-mint' : 'bg-sd-sevcrit')} />
                              <span className="text-sd-sec-strong">{s.text}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <p className="text-[9.5px] leading-relaxed text-sd-sec-dim">
                        SPF fails when the sending IP is not authorized for the From domain; DKIM missing means no cryptographic signature to verify; DMARC is the policy that ties both — fail + p=quarantine/reject is the gateway&apos;s strongest signal, yet none of it is proof: lookalike domains pass everything, and forwarded mail fails SPF legitimately. Align the verdict with the payload and URL evidence below.
                      </p>
                      {showRaw ? (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between font-mono text-[9px] text-sd-sec-dim">
                            <span>{isServerSource ? 'Showing full server RFC 5322 + MIME source' : 'Showing synthetic header preview (load full MIME for server source)'}</span>
                            <button className="inline-flex items-center gap-1 text-sd-cobalt-btn-deep hover:underline dark:text-sd-cobalt-text" onClick={() => downloadEmlFile(sel.alertId, effectiveRaw)}>
                              <Download className="h-2.5 w-2.5" /> download .eml
                            </button>
                          </div>
                          <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded border border-sd-line bg-sd-base/70 p-3 font-mono text-[9.5px] leading-relaxed text-sd-sec dark:border-sd-line">{effectiveRaw}</pre>
                        </div>
                      ) : null}
                    </div>
                  )
                })()}

                {/* attachments — detonation */}
                {sel.attachments.length > 0 && (
                  <div>
                    <h3 data-soc-guide="mail.attachments" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><FileWarning className="h-3 w-3" /> Attachments — sandbox detonation</h3>
                    <div className="space-y-1.5">
                      {sel.attachments.map((a, i) => (
                        <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line bg-sd-base/50 px-3 py-2 dark:border-sd-line">
                          <div className="min-w-0">
                            <div className="truncate text-[12px] font-medium text-sd-ink-2">{a.name} <span className="font-mono text-[9px] text-sd-sec-mid">({a.type} · {a.size})</span></div>
                            <button className="truncate font-mono text-[9px] text-sd-cobalt-dim hover:underline dark:text-sd-cobalt-fixed-text/80" title="Pivot this hash in Threat Intel" onClick={() => pivotIntel(a.sha256)}>
                              sha256 {a.sha256}
                            </button>
                          </div>
                          <span className={cn('rounded border px-2 py-0.5 font-mono text-[9px] font-bold uppercase', isBadVerdict(a.sandboxVerdict) ? 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft' : 'border-sd-mint/40 bg-sd-mint/10 text-sd-mint-text')}>{a.sandboxVerdict}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* inline detonation cross-link (endpoint evidence on the same alert) */}
                {sel.detonation ? (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <h3 className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-sevcrit-btn dark:text-sd-sevcrit-soft"><Workflow className="h-3 w-3" /> Payload detonation — executed on an endpoint</h3>
                      <button className="text-[10px] font-semibold text-sd-cobalt-btn-deep hover:text-sd-cobalt-btn dark:text-sd-cobalt-text/80" onClick={() => { setCaseId(sel.alertId); setTab('malware') }}>
                        open full sandbox case →
                      </button>
                    </div>
                    <div className="space-y-1.5 rounded border border-sd-sevcrit-btn/30 bg-sd-sevcrit-btn/5 p-2.5">
                      <div className="font-mono text-[9px] text-sd-sec-mid">{sel.detonation.deviceId} ({sel.detonation.os}) · verdict {sel.detonation.sandboxVerdict ?? 'pending'}</div>
                      <ProcessTreeView procs={sel.detonation.processTree} />
                    </div>
                  </div>
                ) : null}

                {/* URLs */}
                {sel.urls.length > 0 && (
                  <div>
                    <h3 data-soc-guide="mail.urls" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Link2 className="h-3 w-3" /> URLs — reputation</h3>
                    <div className="space-y-1.5">
                      {sel.urls.map((u, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 rounded border border-sd-line bg-sd-base/50 px-3 py-1.5 dark:border-sd-line">
                          <button className="truncate font-mono text-[10px] text-sd-cobalt-btn-deep hover:underline dark:text-sd-cobalt-pale/80" title="Pivot this domain in Threat Intel" onClick={() => pivotIntel(domainOf(u.url))}>
                            {u.url}
                          </button>
                          <span className={cn('shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase', isBadVerdict(u.verdict) ? 'border-sd-sevcrit-btn/50 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft' : 'border-sd-mint/40 text-sd-mint-text')}>{u.verdict}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* recipients + campaign peers */}
                <div>
                  <h3 data-soc-guide="mail.recipients" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Users className="h-3 w-3" /> Recipients & campaign blast radius</h3>
                  <div className="flex flex-wrap gap-1">
                    {sel.recipients.map((r) => <span key={r} className="rounded bg-sd-line/70 px-1.5 py-0.5 font-mono text-[10px] text-sd-sec-strong">{r}</span>)}
                  </div>
                  {sel.peers.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {sel.peers.map((p) => (
                        <button key={p.id} onClick={() => openInTriage(p.id)} className="flex w-full items-center justify-between gap-2 rounded border border-sd-cobalt/30 bg-sd-cobalt/5 px-2.5 py-1.5 text-left transition-colors hover:bg-sd-cobalt/15">
                          <span className="truncate text-[11px] text-sd-cobalt-dim dark:text-sd-cobalt-text">{p.title}</span>
                          <span className={cn('shrink-0 rounded border px-1 py-0.5 font-mono text-[8px] font-bold uppercase', sevTone(p.severity))}>{p.severity}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                </>) : null}
              </div>
            ) : (
              <div className="flex max-h-[560px] items-center justify-center rounded-xl border border-dashed border-sd-line text-sm text-sd-sec-mid"><ShieldAlert className="mr-2 h-4 w-4" /> Select a message to inspect headers, detonation and blast radius.</div>
            )}
          </div>
        )
      ) : (
        /* ---------------- malware bench ---------------- */
        wire.malware.length === 0 ? (
          <div className="rounded-xl border border-sd-line bg-sd-surface/50 p-10 text-center text-sm text-sd-sec-mid">No endpoint/sandbox cases in the current pool yet.</div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
            <div className="min-w-0">
              {/* v24: bench search */}
              <div className="relative mb-2">
                <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sd-sec-dim" />
                <input value={caseQ} onChange={(e) => setCaseQ(e.target.value)} placeholder="Search host, verdict, ATT&CK, user…"
                  className="h-8 w-full rounded border border-sd-line-soft bg-sd-surface pl-7 pr-2 text-xs text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none" />
              </div>
              <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1">
                {caseList.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-sd-line p-6 text-center text-xs text-sd-sec-mid">No cases match this search — clear it to see the full bench.</div>
                ) : caseList.map((c) => (
                <button key={c.alertId} onClick={() => setCaseId(c.alertId)}
                  className={cn('w-full rounded-lg border p-3 text-left transition-colors', caseId === c.alertId ? 'border-sd-cobalt/50 bg-sd-cobalt/10' : 'border-sd-line bg-sd-surface/50 hover:border-sd-sec-mid dark:hover:border-sd-sec-dim')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] font-semibold text-sd-ink-2">{c.title}</span>
                    <span className={cn('shrink-0 rounded border px-1 py-0.5 font-mono text-[8px] font-bold uppercase', sevTone(c.severity))}>{c.severity}</span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-sd-sec-mid">{c.hostname ?? c.deviceId} · {c.user ?? c.loggedInUser}</div>
                  {c.productVendor || c.detectionRule ? <div className="mt-0.5 truncate font-mono text-[9px] text-sd-sec-dim">{[c.productVendor, c.detectionRule].filter(Boolean).join(' · ')}</div> : null}
                  {c.sandboxVerdict ? (
                    <div className={cn('mt-1 truncate font-mono text-[9px]', /pending/i.test(c.sandboxVerdict) ? 'text-sd-sec-dim' : 'text-sd-sevcrit-btn dark:text-sd-sevcrit-soft/80')}>
                      {c.sandboxVerdict}
                    </div>
                  ) : null}
                </button>
              ))}
              </div>
            </div>
            {selCase ? (
              <div className="max-h-[560px] space-y-4 overflow-y-auto rounded-xl border border-sd-line bg-sd-surface/50 p-5 dark:border-sd-line">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-bold text-sd-ink">{selCase.title}</h2>
                    <div className="mt-0.5 font-mono text-[10px] text-sd-sec-mid">{selCase.alertId} · {selCase.deviceId} ({selCase.os}{selCase.agentVersion ? ` · ${selCase.agentVersion}` : ''}) · user {selCase.loggedInUser}</div>
                    {(selCase.productName || selCase.detectionRule) ? (
                      <div className="mt-0.5 font-mono text-[9.5px] text-sd-sec-dim">{[selCase.productName, selCase.detectionRule].filter(Boolean).join(' · ')}</div>
                    ) : null}
                    {selCase.attackId ? (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sd-cobalt-dim dark:text-sd-cobalt-fixed-text">ATT&CK {selCase.attackId}</span>
                        {selCase.attackName ? <span className="text-[10px] text-sd-sec-mid">{selCase.attackName}</span> : null}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {selCase.sandboxVerdict ? (
                      <span className={cn('rounded border px-2 py-0.5 font-mono text-[9px] font-bold uppercase',
                        /pending/i.test(selCase.sandboxVerdict)
                          ? 'border-sd-line-soft bg-sd-line/40 text-sd-sec-mid'
                          : 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft')}>
                        {selCase.sandboxVerdict}
                      </span>
                    ) : null}
                    <Button size="sm" variant="outline" className="text-[10px]" onClick={() => openInTriage(selCase.alertId)}>
                      <ExternalLink className="mr-1 h-3 w-3" /> Investigate
                    </Button>
                  </div>
                </div>

                {/* v22: graded disposition on the bench too */}
                <div className="rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.04] px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec">Disposition</span>
                    {/* v25 fix: gate on classification (survives Escalated/Resolved),
                        not status — buttons used to resurrect after hand-off and
                        the API then rejected the re-classify. */}
                    {selCase.classification ? (
                      <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-2 py-0.5 font-mono text-[10px] font-bold text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">filed — {selCase.classification} · see Alert Triage</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {([['True Positive', 'border-sd-sevcrit-btn/50 text-sd-sevcrit-btn hover:bg-sd-sevcrit-btn/15 dark:text-sd-sevcrit-soft'], ['False Positive', 'border-sd-mint/50 text-sd-mint-text hover:bg-sd-mint/15 dark:text-sd-mint-text'], ['Benign True Positive', 'border-sd-sevhigh-btn/50 text-sd-sevhigh-text hover:bg-sd-sevhigh-btn/15 dark:text-sd-sevhigh']] as const).map(([label, tone]) => (
                          <button key={label} disabled={dispoBusy || !evaluateProofGate(proof ? { ...proof, confidence: proofConf } : null, selCase.severity ?? 'Medium').ok}
                            className={cn('rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors disabled:opacity-50', tone)}
                            onClick={() => void classify(selCase.alertId, label)}>
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {!selCase.classification ? proofPanelFor(selCase.alertId) : null}
                  {dispoMsg ? <p className="mt-1 text-[10px] font-semibold text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">{dispoMsg}</p> : null}
                </div>

                {/* process tree — indented parent → child hierarchy */}
                <div>
                  <h3 data-soc-guide="malware.process-tree" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Cpu className="h-3 w-3" /> Process tree (parent → child hierarchy)</h3>
                  <div className="rounded border border-sd-line bg-sd-base/50 p-2.5 dark:border-sd-line">
                    <ProcessTreeView procs={selCase.processTree} showVerdictPill />
                  </div>
                </div>

                {/* C2 / network indicators — clickable pivots + copy/defang */}
                {selCase.c2.length > 0 && (
                  <div>
                    <h3 data-soc-guide="malware.network" className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid"><Globe className="h-3 w-3" /> Network indicators (sandbox traffic)</h3>
                    <div className="space-y-1">
                      {selCase.c2.map((c, i) => {
                        const pivotVal = extractPivotFromC2(c)
                        const copyId = `c2-${i}`
                        const defangId = `c2-df-${i}`
                        return (
                          <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-sevcrit-btn/30 bg-sd-sevcrit-btn/5 px-2.5 py-1.5">
                            <button
                              onClick={() => pivotIntel(pivotVal)}
                              className="min-w-0 flex-1 truncate text-left font-mono text-[9.5px] text-sd-sevcrit-btn hover:underline dark:text-sd-sevcrit-soft/90"
                              title={`Pivot ${pivotVal} in Threat Intel`}
                            >
                              {c}
                            </button>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                onClick={() => pivotIntel(pivotVal)}
                                className="rounded border border-sd-cobalt/35 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase text-sd-cobalt-btn-deep hover:bg-sd-cobalt/20 dark:text-sd-cobalt-text"
                                title={`Open ${pivotVal} in Threat Intel`}
                              >
                                intel
                              </button>
                              <button
                                onClick={() => copyText(c, copyId)}
                                className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[8.5px] text-sd-sec-mid hover:text-sd-ink-2"
                                title="Copy raw indicator"
                              >
                                {copiedKey === copyId ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <Copy className="h-2.5 w-2.5" />}
                                copy
                              </button>
                              <button
                                onClick={() => copyText(defangIndicator(pivotVal), defangId)}
                                className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft bg-sd-surface/70 px-1.5 py-0.5 font-mono text-[8.5px] text-sd-sec-mid hover:text-sd-ink-2"
                                title={`Copy defanged: ${defangIndicator(pivotVal)}`}
                              >
                                {copiedKey === defangId ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <EyeOff className="h-2.5 w-2.5" />}
                                defang
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* dropped files — clickable sha256 pivot + copy */}
                {selCase.files.length > 0 && (
                  <div>
                    <h3 data-soc-guide="malware.file-metadata" className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Dropped files & actions</h3>
                    <div className="space-y-1">
                      {selCase.files.map((f, i) => {
                        const copyId = `file-sha-${i}`
                        return (
                          <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-line bg-sd-base/50 px-2.5 py-1.5 dark:border-sd-line">
                            <span className="truncate font-mono text-[10px] text-sd-sec-strong" title={f.path}>{f.path}</span>
                            <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                              {f.sha256 ? (
                                <>
                                  <button
                                    onClick={() => pivotIntel(f.sha256)}
                                    className="break-all text-left font-mono text-[9px] text-sd-cobalt-dim hover:underline dark:text-sd-cobalt-text/85"
                                    title="Pivot file SHA-256 in Threat Intel"
                                  >
                                    {f.sha256}
                                  </button>
                                  <button
                                    onClick={() => copyText(f.sha256, copyId)}
                                    className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft bg-sd-surface/70 px-1 py-0.5 font-mono text-[8px] text-sd-sec-mid hover:text-sd-ink-2"
                                    title="Copy SHA-256"
                                  >
                                    {copiedKey === copyId ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <Copy className="h-2.5 w-2.5" />}
                                  </button>
                                </>
                              ) : null}
                              {f.verdict ? <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase', isBadVerdict(f.verdict) ? 'border-sd-sevcrit-btn/40 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft' : 'border-sd-line-soft text-sd-sec-mid')}>{f.verdict}</span> : null}
                              <span className="rounded bg-sd-line px-1.5 py-0.5 font-mono text-[8px] text-sd-sec">{f.action}</span>
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* persistence + registry verdicts */}
                {(selCase.persistence.length > 0 || selCase.registry.length > 0) && (
                  <div>
                    <h3 data-soc-guide="malware.registry" className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Persistence established</h3>
                    <ul className="space-y-1 text-[11px] text-sd-sec-strong">
                      {selCase.persistence.map((p, i) => <li key={i} className="rounded border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/5 px-2 py-1">⚓ {p}</li>)}
                      {selCase.registry.map((r, i) => (
                        <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded border border-sd-sevhigh-btn/30 bg-sd-sevhigh-btn/5 px-2 py-1 font-mono text-[10px]">
                          <span className="min-w-0 break-all">⚓ {r.key} = {r.value}</span>
                          {r.verdict ? (
                            <span className={cn('shrink-0 rounded border px-1.5 py-0.5 text-[8px] font-bold uppercase',
                              isBadVerdict(r.verdict)
                                ? 'border-sd-sevcrit-btn/45 bg-sd-sevcrit-btn/10 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft'
                                : 'border-sd-line-soft bg-sd-surface/60 text-sd-sec-mid')}>
                              {r.verdict}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Extracted IOCs — pivot + copy/defang */}
                <div>
                  <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">Extracted IOCs — pivot in Threat Intel, copy, or defang</h3>
                  <div className="space-y-1.5">
                    {selCase.iocs.hashes.map((h) => (
                      <div key={h} className="flex items-center justify-between gap-2 rounded border border-sd-line bg-sd-base/50 px-2 py-1 dark:border-sd-line">
                        <button className="min-w-0 flex-1 truncate text-left font-mono text-[9.5px] text-sd-cobalt-dim hover:underline dark:text-sd-cobalt-text/80" onClick={() => pivotIntel(h)}>
                          sha256 · {h}
                        </button>
                        <button className="inline-flex shrink-0 items-center gap-0.5 rounded border border-sd-line-soft px-1.5 py-0.5 font-mono text-[8px] text-sd-sec-mid hover:text-sd-ink-2" onClick={() => copyText(h, `ioc-h-${h}`)}>
                          {copiedKey === `ioc-h-${h}` ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <Copy className="h-2.5 w-2.5" />} copy
                        </button>
                      </div>
                    ))}
                    {selCase.iocs.domains.map((d) => (
                      <div key={d} className="flex items-center justify-between gap-2 rounded border border-sd-line bg-sd-base/50 px-2 py-1 dark:border-sd-line">
                        <button className="min-w-0 flex-1 truncate text-left font-mono text-[9.5px] text-sd-cobalt-btn-deep hover:underline dark:text-sd-cobalt-pale/80" onClick={() => pivotIntel(d)}>
                          domain · {d}
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <button className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft px-1.5 py-0.5 font-mono text-[8px] text-sd-sec-mid hover:text-sd-ink-2" onClick={() => copyText(d, `ioc-d-${d}`)}>
                            {copiedKey === `ioc-d-${d}` ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <Copy className="h-2.5 w-2.5" />} copy
                          </button>
                          <button className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft px-1.5 py-0.5 font-mono text-[8px] text-sd-sec-mid hover:text-sd-ink-2" onClick={() => copyText(defangIndicator(d), `ioc-dd-${d}`)}>
                            {copiedKey === `ioc-dd-${d}` ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <EyeOff className="h-2.5 w-2.5" />} defang
                          </button>
                        </div>
                      </div>
                    ))}
                    {selCase.iocs.ips.map((ip) => (
                      <div key={ip} className="flex items-center justify-between gap-2 rounded border border-sd-line bg-sd-base/50 px-2 py-1 dark:border-sd-line">
                        <button className="min-w-0 flex-1 truncate text-left font-mono text-[9.5px] text-sd-sevhigh-text hover:underline dark:text-sd-sevhigh-text/80" onClick={() => pivotIntel(ip)}>
                          ip · {ip}
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <button className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft px-1.5 py-0.5 font-mono text-[8px] text-sd-sec-mid hover:text-sd-ink-2" onClick={() => copyText(ip, `ioc-ip-${ip}`)}>
                            {copiedKey === `ioc-ip-${ip}` ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <Copy className="h-2.5 w-2.5" />} copy
                          </button>
                          <button className="inline-flex items-center gap-0.5 rounded border border-sd-line-soft px-1.5 py-0.5 font-mono text-[8px] text-sd-sec-mid hover:text-sd-ink-2" onClick={() => copyText(defangIndicator(ip), `ioc-ipd-${ip}`)}>
                            {copiedKey === `ioc-ipd-${ip}` ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <EyeOff className="h-2.5 w-2.5" />} defang
                          </button>
                        </div>
                      </div>
                    ))}
                    {selCase.iocs.hashes.length + selCase.iocs.domains.length + selCase.iocs.ips.length === 0 ? (
                      <p className="text-[11px] italic text-sd-sec-mid">No well-formed IOCs extracted from this case — check the process tree and network evidence manually.</p>
                    ) : null}
                  </div>
                </div>

                {/* Static Triage: Deobfuscator & YARA-lite Pattern Tester */}
                <div className="rounded-lg border border-sd-line bg-sd-base/40">
                  <button
                    onClick={() => setShowBenchTools((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left"
                  >
                    <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
                      <FlaskConical className="h-3.5 w-3.5 text-sd-cobalt-btn-deep dark:text-sd-cobalt-text" />
                      Static Triage — Deobfuscator & YARA-lite Pattern Tester
                    </span>
                    {showBenchTools ? <ChevronDown className="h-3.5 w-3.5 text-sd-sec-dim" /> : <ChevronRight className="h-3.5 w-3.5 text-sd-sec-dim" />}
                  </button>
                  {showBenchTools ? (
                    <div className="space-y-3 border-t border-sd-line-soft p-3">
                      <div className="flex flex-wrap items-center gap-1">
                        {([['deob', 'Deobfuscator', Code2], ['yara', 'YARA-lite Tester', Search]] as const).map(([id, label, Icon]) => (
                          <button
                            key={id}
                            onClick={() => setBenchTool(id)}
                            className={cn('inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition-colors',
                              benchTool === id
                                ? 'border-sd-cobalt bg-sd-cobalt/15 text-sd-cobalt-btn-deep dark:text-sd-cobalt-pale'
                                : 'border-sd-line-soft text-sd-sec-mid hover:text-sd-ink-2')}
                          >
                            <Icon className="h-3 w-3" /> {label}
                          </button>
                        ))}
                      </div>

                      {benchTool === 'deob' ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1">
                            {([
                              ['b64-utf16le', 'Base64 → UTF-16LE (-enc)'],
                              ['b64-utf8', 'Base64 → UTF-8'],
                              ['hex', 'Hex → ASCII'],
                              ['url', 'URL Decode'],
                              ['defang', 'Defang IOC'],
                              ['refang', 'Refang IOC'],
                            ] as const).map(([m, label]) => (
                              <button
                                key={m}
                                onClick={() => setDeobMode(m)}
                                className={cn('rounded border px-1.5 py-0.5 font-mono text-[9px] transition-colors',
                                  deobMode === m
                                    ? 'border-sd-cobalt/60 bg-sd-cobalt/15 font-bold text-sd-cobalt-btn-deep dark:text-sd-cobalt-text'
                                    : 'border-sd-line-soft bg-sd-surface/60 text-sd-sec-mid hover:text-sd-ink-2')}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          {(() => {
                            const candidates: Array<{ label: string; value: string; mode: 'b64-utf16le' | 'b64-utf8' | 'hex' | 'url' | 'defang' | 'refang' }> = []
                            for (const p of selCase.processTree) {
                              if (!p.cmd) continue
                              const encMatch = /-(?:e|en|enc|encodedcommand)\s+([A-Za-z0-9+/=]{12,})/i.exec(p.cmd)
                              if (encMatch) candidates.push({ label: `proc #${p.pid} -enc`, value: encMatch[1], mode: 'b64-utf16le' })
                              const b64Call = /FromBase64String\(\s*['"]([A-Za-z0-9+/=]{12,})['"]\s*\)/i.exec(p.cmd)
                              if (b64Call) candidates.push({ label: `proc #${p.pid} FromBase64`, value: b64Call[1], mode: 'b64-utf8' })
                            }
                            if (selCase.c2[0]) candidates.push({ label: 'first C2 (defang)', value: selCase.c2[0], mode: 'defang' })
                            if (!candidates.length) return null
                            return (
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="font-mono text-[8.5px] uppercase text-sd-sec-dim">Load from case:</span>
                                {candidates.slice(0, 4).map((cand, idx) => (
                                  <button
                                    key={idx}
                                    onClick={() => { setDeobInput(cand.value); setDeobMode(cand.mode) }}
                                    className="rounded border border-sd-cobalt/35 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[8.5px] text-sd-cobalt-btn-deep hover:bg-sd-cobalt/20 dark:text-sd-cobalt-text"
                                  >
                                    {cand.label}
                                  </button>
                                ))}
                              </div>
                            )
                          })()}
                          <textarea
                            value={deobInput}
                            onChange={(e) => setDeobInput(e.target.value)}
                            placeholder="Paste Base64 (e.g. PowerShell -enc payload), hex bytes, URL-encoded string, or IOC to defang/refang…"
                            className="h-20 w-full rounded border border-sd-line-soft bg-sd-surface p-2 font-mono text-[10px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none"
                          />
                          {deobResult.error ? (
                            <p className="rounded border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-2 py-1 font-mono text-[9.5px] text-sd-sevcrit-btn dark:text-sd-sevcrit-soft">{deobResult.error}</p>
                          ) : deobResult.output ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between font-mono text-[9px] text-sd-sec-dim">
                                <span>Decoded output ({deobResult.output.length} chars)</span>
                                <button
                                  onClick={() => copyText(deobResult.output, 'deob-out')}
                                  className="inline-flex items-center gap-0.5 text-sd-cobalt-btn-deep hover:underline dark:text-sd-cobalt-text"
                                >
                                  {copiedKey === 'deob-out' ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <Copy className="h-2.5 w-2.5" />}
                                  {copiedKey === 'deob-out' ? 'copied' : 'copy output'}
                                </button>
                              </div>
                              <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all rounded border border-sd-line bg-sd-surface p-2 font-mono text-[9.5px] text-sd-ink-2">{deobResult.output}</pre>
                              {decodedIocs.length > 0 ? (
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="font-mono text-[8.5px] uppercase text-sd-sec-dim">Extracted IOCs:</span>
                                  {decodedIocs.map((ioc) => (
                                    <button
                                      key={ioc.value}
                                      onClick={() => pivotIntel(ioc.value)}
                                      className="rounded border border-sd-cobalt/35 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[8.5px] text-sd-cobalt-btn-deep hover:bg-sd-cobalt/20 dark:text-sd-cobalt-text"
                                      title={`Pivot ${ioc.kind}: ${ioc.value} in Threat Intel`}
                                    >
                                      {ioc.kind}: {ioc.value.slice(0, 32)}{ioc.value.length > 32 ? '…' : ''}
                                    </button>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-[9px] text-sd-sec-dim">One literal substring or <span className="text-sd-sec">/regex/flags</span> per line — scans {caseCorpus.length} case artifact{caseCorpus.length === 1 ? '' : 's'}</span>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setYaraMatchAll((v) => !v)}
                                className={cn('rounded border px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase',
                                  yaraMatchAll ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-btn-deep dark:text-sd-cobalt-text' : 'border-sd-line-soft text-sd-sec-mid')}
                              >
                                {yaraMatchAll ? 'all (AND)' : 'any (OR)'}
                              </button>
                              <button
                                onClick={() => setYaraCaseInsensitive((v) => !v)}
                                className={cn('rounded border px-1.5 py-0.5 font-mono text-[8.5px] font-bold uppercase',
                                  yaraCaseInsensitive ? 'border-sd-cobalt/60 bg-sd-cobalt/15 text-sd-cobalt-btn-deep dark:text-sd-cobalt-text' : 'border-sd-line-soft text-sd-sec-mid')}
                              >
                                nocase {yaraCaseInsensitive ? 'on' : 'off'}
                              </button>
                            </div>
                          </div>
                          <textarea
                            value={yaraPatterns}
                            onChange={(e) => setYaraPatterns(e.target.value)}
                            placeholder={'powershell\n/https?:\\/\\//i\nVirtualAlloc'}
                            className="h-20 w-full rounded border border-sd-line-soft bg-sd-surface p-2 font-mono text-[10px] text-sd-ink-2 placeholder:text-sd-sec-dim focus:border-sd-cobalt/60 focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className={cn('rounded border px-2 py-0.5 font-mono text-[9px] font-bold uppercase',
                              yaraResults.matched
                                ? 'border-sd-sevcrit-btn/50 bg-sd-sevcrit-btn/10 text-sd-sevcrit-btn dark:text-sd-sevcrit-soft'
                                : 'border-sd-line-soft bg-sd-surface text-sd-sec-mid')}>
                              {yaraResults.matched ? 'rule match' : 'no match'}
                            </span>
                            <button
                              onClick={() => {
                                const ruleName = `btd_${selCase.alertId.replace(/[^a-zA-Z0-9]/g, '_')}`
                                const strings = yaraResults.items
                                  .filter((it) => !it.error)
                                  .map((it, idx) => `    $s${idx + 1} = ${it.pattern.startsWith('/') ? it.pattern : `"${it.pattern.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`}${!it.pattern.startsWith('/') && yaraCaseInsensitive ? ' nocase' : ''}`)
                                  .join('\n')
                                const stub = `rule ${ruleName} {\n  meta:\n    case_id = "${selCase.alertId}"\n    description = "${selCase.title.replace(/"/g, '\\"')}"\n  strings:\n${strings || '    $s1 = "replace_me" nocase'}\n  condition:\n    ${yaraMatchAll ? 'all of them' : 'any of them'}\n}`
                                copyText(stub, 'yara-stub')
                              }}
                              className="inline-flex items-center gap-1 rounded border border-sd-cobalt/35 bg-sd-cobalt/10 px-2 py-0.5 font-mono text-[9px] font-bold text-sd-cobalt-btn-deep hover:bg-sd-cobalt/20 dark:text-sd-cobalt-text"
                            >
                              {copiedKey === 'yara-stub' ? <Check className="h-2.5 w-2.5 text-sd-mint-text" /> : <Copy className="h-2.5 w-2.5" />}
                              {copiedKey === 'yara-stub' ? 'copied YARA rule' : 'copy starter YARA'}
                            </button>
                          </div>
                          <div className="space-y-1">
                            {yaraResults.items.map((it, idx) => (
                              <div key={idx} className="rounded border border-sd-line-soft bg-sd-surface/70 px-2 py-1.5">
                                <div className="flex items-center justify-between gap-2 font-mono text-[9.5px]">
                                  <span className="truncate font-semibold text-sd-ink-2">{it.pattern}</span>
                                  {it.error ? (
                                    <span className="text-sd-sevcrit-btn dark:text-sd-sevcrit-soft">{it.error}</span>
                                  ) : (
                                    <span className={cn('shrink-0 rounded px-1.5 py-0 text-[8.5px] font-bold uppercase',
                                      it.hits.length ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-line/50 text-sd-sec-dim')}>
                                      {it.hits.length} hit{it.hits.length === 1 ? '' : 's'}
                                    </span>
                                  )}
                                </div>
                                {it.hits.slice(0, 3).map((hit, hi) => (
                                  <div key={hi} className="mt-1 truncate font-mono text-[8.5px] text-sd-sec-mid" title={hit.snippet}>
                                    <span className="text-sd-cobalt-dim dark:text-sd-cobalt-text">[{hit.label}]</span> {hit.snippet}
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>

                {/* MALWARE_ROADMAP curated learning recommendations */}
                <div className="rounded-lg border border-sd-cobalt/25 bg-sd-cobalt/[0.03] p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">
                      <BookOpen className="h-3.5 w-3.5" /> Malware Analysis Roadmap — matched to this case
                    </span>
                    <button
                      onClick={() => setShowRoadmapAll((v) => !v)}
                      className="font-mono text-[9px] font-semibold text-sd-cobalt-btn-deep hover:underline dark:text-sd-cobalt-text"
                    >
                      {showRoadmapAll ? 'show matched only' : `view all ${MALWARE_ROADMAP.length} resources`}
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(showRoadmapAll ? MALWARE_ROADMAP : caseRoadmap).map((res) => (
                      <div key={res.key} className="rounded border border-sd-line-soft bg-sd-surface/70 p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-sd-cobalt-btn-deep dark:text-sd-cobalt-text">
                            #{String(res.order).padStart(2, '0')} · {res.key}
                          </span>
                          <span className="truncate font-mono text-[8.5px] text-sd-sec-dim">{res.provider}</span>
                        </div>
                        <div className="mt-1 text-[11px] font-semibold text-sd-ink-2">{res.title}</div>
                        <div className="mt-0.5 text-[9.5px] text-sd-sec-mid">Free: {res.freePart}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {res.youLearn.slice(0, 4).map((topic) => (
                            <span key={topic} className="rounded bg-sd-line/60 px-1.5 py-0.5 font-mono text-[8px] text-sd-sec">{topic}</span>
                          ))}
                        </div>
                        <div className="mt-1 text-[9px] italic text-sd-sec-dim">Catch: {res.catch}</div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-[9px] text-sd-sec-dim">{ROADMAP_GAP_NOTE}</p>
                </div>
              </div>
            ) : (
              <div className="flex max-h-[560px] items-center justify-center rounded-xl border border-dashed border-sd-line text-sm text-sd-sec-mid"><Bug className="mr-2 h-4 w-4" /> Select a case for the sandbox artifact panel.</div>
            )}
          </div>
        )
      )}
    </div>
  )
}
