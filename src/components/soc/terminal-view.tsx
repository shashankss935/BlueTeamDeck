'use client'

// ============================================================
// SOC Simulator — SIEM query terminal (interactive console)
// ============================================================

import { useEffect, useRef, useState } from 'react'
import { useSoc } from '@/store/soc-client'
import { MITRE_LOOKUP, IOCS } from '@/lib/soc/intel'
import { levelFor } from '@/lib/soc/academy'
import { ACADEMY_TRACKS } from '@/lib/soc/academy-curriculum'
import { SOC_EXAMS, examKey, isExamPassed, passMark } from '@/lib/soc/academy-exams'
import { FIELD_GLOSSARY } from '@/lib/soc/academy-glossary'
import { TerminalSquare } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PlatformAlert } from '@/lib/soc/store'

interface Line { kind: 'in' | 'out' | 'err' | 'sys'; text: string }

const HELP = `SOC query terminal — available commands:

  help                        this help
  alerts [flags]              list alerts
      --sev <Critical|High|Medium|Low|Info>
      --status <New|Investigating|Classified|Escalated|Resolved>
      -n <count>              limit (default 15)
  search <indicator>          search alerts by IP / user / host / hash / keyword
  incidents                   list incidents with phase progress
  stats                       queue + performance statistics
  geoip <ip>                  geolocate an IP (enrichment)
  whois <domain>              domain age/reputation summary
  vt <hash>                   simulated VirusTotal lookup
  ioc <value>                 search the intel IOC database
  mitre <technique>           ATT&CK technique reference (e.g. mitre T1110)
  academy                     your SOC Academy curriculum progress
  glossary [term]             search the field glossary (e.g. glossary dcsync)
  level                       your analyst standing
  clear                       clear the screen

Try:  search 10.0.2.55  |  alerts --sev Critical  |  mitre T1486  |  glossary aitm`

export function TerminalView() {
  const { alerts, incidents, metrics, progress } = useSoc()
  const [lines, setLines] = useState<Line[]>([
    { kind: 'sys', text: 'CyberRange SOC — query console v1.0' },
    { kind: 'sys', text: 'Type "help" for commands. Query the live alert store just like Splunk/Sentinel.' },
  ])
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [hIdx, setHIdx] = useState(-1)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [lines.length])
  useEffect(() => { inputRef.current?.focus() }, [])

  function out(text: string, kind: Line['kind'] = 'out') {
    setLines((l) => [...l, { kind, text }])
  }

  function printAlert(a: PlatformAlert): string {
    const cls = a.classification ? ` class=${a.classification}` : ''
    const esc = a.escalationTier ? ` esc=T${a.escalationTier}` : ''
    return `${a.id}  [${a.severity.toUpperCase().padEnd(8)}] ${a.status.padEnd(13)} ${a.srcIP} -> ${a.dstIP}:${a.dstPort ?? '-'}  ${a.type}${cls}${esc}\n      ${a.title}`
  }

  function exec(cmdline: string) {
    const cmd = cmdline.trim()
    if (!cmd) return
    setLines((l) => [...l, { kind: 'in', text: cmd }])
    setHistory((h) => [cmd, ...h].slice(0, 50))
    setHIdx(-1)

    const [name, ...args] = cmd.split(/\s+/)
    const rest = args.join(' ')

    switch (name.toLowerCase()) {
      case 'help':
      case '?':
        out(HELP)
        break

      case 'clear':
        setLines([])
        break

      case 'alerts': {
        let sev = '', status = '', n = 15
        for (let i = 0; i < args.length; i++) {
          if (args[i] === '--sev') sev = (args[i + 1] ?? '').toLowerCase()
          else if (args[i] === '--status') status = (args[i + 1] ?? '').toLowerCase()
          else if (args[i] === '-n') n = parseInt(args[i + 1] ?? '15') || 15
        }
        let list = alerts
        if (sev) list = list.filter((a) => a.severity.toLowerCase() === sev)
        if (status) list = list.filter((a) => a.status.toLowerCase() === status)
        if (!list.length) { out('No alerts match the filter.', 'err'); break }
        out(`Showing ${Math.min(n, list.length)} of ${list.length} matching alerts:\n`)
        list.slice(0, n).forEach((a) => out(printAlert(a)))
        break
      }

      case 'search': {
        if (!rest) { out('Usage: search <ip|user|host|keyword>', 'err'); break }
        const q = rest.toLowerCase()
        const hits = alerts.filter((a) => {
          const hay = [a.srcIP, a.dstIP, a.username, a.hostname, a.title, a.type, a.rawLog, a.mitreId].join(' ').toLowerCase()
          return hay.includes(q)
        })
        if (!hits.length) { out(`No alerts match "${rest}". Note: search covers the live session's alert store.`, 'err'); break }
        out(`${hits.length} alert(s) match "${rest}":\n`)
        hits.slice(0, 20).forEach((a) => out(printAlert(a)))
        if (hits.length > 20) out(`… and ${hits.length - 20} more (refine with search + alerts flags)`)
        break
      }

      case 'incidents': {
        if (!incidents.length) { out('No incidents. Escalate a Critical/High true positive to Tier 3 or CSIRT to open one.', 'err'); break }
        incidents.forEach((i) => {
          const steps = i.phases.reduce((s, p) => s + p.steps.length, 0)
          const done = i.phases.reduce((s, p) => s + p.steps.filter((x) => x.done).length, 0)
          out(`${i.id}  [${i.severity}]  ${i.status.padEnd(11)} phase: ${i.phases[i.phaseIdx]?.name ?? '—'} (${done}/${steps} steps)\n      ${i.title}`)
        })
        break
      }

      case 'stats': {
        const by = metrics?.bySeverity ?? {}
        out(
          `Queue: ${metrics?.openAlerts ?? 0} open / ${alerts.length} total\n` +
          `  Critical: ${by.Critical ?? 0}  High: ${by.High ?? 0}  Medium: ${by.Medium ?? 0}  Low: ${by.Low ?? 0}  Info: ${by.Info ?? 0}\n` +
          `Performance:\n` +
          `  Triage accuracy : ${metrics?.accuracy ?? 0}% (${progress?.correctTriages ?? 0}/${progress?.totalTriages ?? 0})\n` +
          `  MTTD            : ${metrics?.mttdSec != null ? `${Math.round((metrics!.mttdSec) / 60)}m ${metrics!.mttdSec % 60}s` : 'n/a'}\n` +
          `  MTTR            : ${metrics?.mttrSec != null ? `${Math.round((metrics!.mttrSec) / 60)}m ${metrics!.mttrSec % 60}s` : 'n/a'}\n` +
          `  Escalations     : ${progress?.escalations ?? 0}\n` +
          `  Incidents closed: ${progress?.incidentsClosed ?? 0}\n` +
          `  XP / streak     : ${progress?.xp ?? 0} / ${progress?.streak ?? 0}`
        )
        break
      }

      case 'geoip': {
        if (!rest) { out('Usage: geoip <ip>', 'err'); break }
        const a = alerts.find((x) => x.srcIP === rest || x.dstIP === rest)
        const geo = a?.enrichment
        if (geo) {
          out(`${rest}\n  geo : ${geo.srcGeo}\n  ASN : ${geo.srcASN}\n  intel: ${geo.intelHits.map((h) => `${h.source}=${h.verdict}`).join('; ')}`)
        } else {
          const hit = IOCS.find((i) => i.value === rest)
          out(hit
            ? `${rest} — known-bad (${hit.tags.join(', ')}) · source ${hit.source} · campaign ${hit.campaign}`
            : `${rest} — no session data. Search it first ("search ${rest}") or try the Threat Intel lookup.`, 'err')
        }
        break
      }

      case 'whois': {
        if (!rest) { out('Usage: whois <domain>', 'err'); break }
        const hit = IOCS.find((i) => i.type === 'Domain' && i.value.includes(rest))
        out(hit
          ? `${hit.value}\n  registrar data: flagged by ${hit.source} (${hit.confidence} confidence)\n  tags: ${hit.tags.join(', ')}\n  campaign: ${hit.campaign}\n  note: ${hit.notes}`
          : `${rest} — not in local intel. Young domains (<30d) with no intel are themselves a risk signal.`, 'err')
        break
      }

      case 'vt': {
        if (!rest) { out('Usage: vt <hash-substring>', 'err'); break }
        const a = alerts.find((x) => x.rawLog.toLowerCase().includes(rest.toLowerCase()))
        if (a) {
          // v13: verdict-neutral pre-classification — multi-engine consensus is
          // only revealed once the analyst has committed a disposition.
          const detections = a.classification
            ? (a.classificationCorrect ? '42/72 — MALICIOUS' : '0/72 — no consensus on this sample')
            : 'analysis queued across 72 engines — consensus pending (re-run after disposition)'
          out(`${rest} (from ${a.id})\n  detections: ${detections}\n  family: ${a.type}\n  first seen: today (this session)\n  related alert: ${a.id} — ${a.title}`)
        } else {
          out(`${rest} — hash not observed in this session's telemetry.`, 'err')
        }
        break
      }

      case 'ioc': {
        if (!rest) { out('Usage: ioc <value>', 'err'); break }
        const q = rest.toLowerCase()
        const hits = IOCS.filter((i) => i.value.toLowerCase().includes(q) || i.tags.some((t) => t.toLowerCase().includes(q)))
        if (!hits.length) { out(`No IOCs match "${rest}".`, 'err'); break }
        hits.forEach((h) => out(`${h.value.padEnd(30)} [${h.type}] ${h.tags.join(',')} — ${h.notes} (${h.campaign})`))
        break
      }

      case 'mitre': {
        const id = rest.toUpperCase()
        const t = MITRE_LOOKUP[id]
        if (!t) { out(`Unknown technique "${rest}". Try T1110, T1566, T1078, T1059, T1071, T1048, T1486, T1046, T1190, T1047, T1021, T1558, T1548, T1528, T1552, T1052, T1195, T1498, T1611.`, 'err'); break }
        const related = alerts.filter((a) => a.mitreId === id || a.mitreId.startsWith(id))
        out(`${id} — ${t.name}\n  tactic: ${t.tactic}\n  ${t.description}`)
        if (related.length) {
          out(`\n  Observed in this session (${related.length} alert${related.length > 1 ? 's' : ''}):`)
          related.slice(0, 5).forEach((a) => out(`    ${a.id} [${a.severity}] ${a.title}`))
        }
        break
      }

      case 'academy': {
        if (!progress) { out('Progress not loaded yet.', 'err'); break }
        const totalLessons = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.length, 0)
        const read = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.filter((l) => progress.lessonsDone.includes(l.id)).length, 0)
        const certs = SOC_EXAMS.filter((e) => isExamPassed(e, progress.quizScores[examKey(e)])).length
        out('SOC Academy — career curriculum (L1 Foundations → L2 Investigation → L3 Hunting):')
        ACADEMY_TRACKS.forEach((t) => {
          const r = t.lessons.filter((l) => progress.lessonsDone.includes(l.id)).length
          out(`  ${t.code.padEnd(8)} ${t.name.padEnd(46)} lessons ${r}/${t.lessons.length}`)
        })
        out('\nCertification exams (Exam Center, 100 questions each, pass at 70%):')
        SOC_EXAMS.forEach((e) => {
          const best = progress.quizScores[examKey(e)]
          const cert = isExamPassed(e, best)
          out(`  ${e.difficulty.padEnd(7)} ${e.name.padEnd(28)} ${cert ? 'CERTIFIED' : best != null ? `best ${best}/${e.questions.length} (need ${passMark(e)})` : `not attempted (need ${passMark(e)}/${e.questions.length})`}`)
        })
        out(`\nOverall: ${read}/${totalLessons} lessons read · ${certs}/3 certifications earned · open the Academy view to study and take exams.`)
        break
      }

      case 'exams': {
        if (!progress) { out('Progress not loaded yet.', 'err'); break }
        out('Certification exam program — one exam per level, 100 questions each:')
        SOC_EXAMS.forEach((e) => {
          const best = progress.quizScores[examKey(e)]
          const cert = isExamPassed(e, best)
          out(`  ${e.difficulty.padEnd(7)} ${e.name} — ${e.questions.length} questions · pass ${passMark(e)} · ${cert ? `CERTIFIED (best ${best}/${e.questions.length})` : best != null ? `best ${best}/${e.questions.length}` : 'not attempted'}`)
        })
        out('Take exams in the Academy view → Exam Center.')
        break
      }

      case 'glossary':
      case 'gloss': {
        const q = rest.trim().toLowerCase()
        const hits = q ? FIELD_GLOSSARY.filter((g) => (g.term + ' ' + g.def).toLowerCase().includes(q)) : FIELD_GLOSSARY.slice(0, 10)
        if (!hits.length) { out(`No glossary terms match "${rest}".`, 'err'); break }
        if (!q) out(`Field glossary — ${FIELD_GLOSSARY.length} terms. Usage: glossary <term> (e.g. glossary dcsync). First 10:`)
        hits.forEach((g) => out(`  ${g.term}\n      ${g.def}`))
        break
      }

      case 'level':
      case 'whoami': {
        if (!progress) { out('Progress not loaded yet.', 'err'); break }
        const lv = levelFor(progress.xp)
        out(`Analyst: you (Tier 1 trainee)\n  rank : ${lv.name}${lv.next ? ` — ${lv.next.min - progress.xp} XP to ${lv.next.name}` : ' (top rank)'}\n  XP   : ${progress.xp}\n  triage: ${progress.correctTriages}/${progress.totalTriages} correct · streak ${progress.streak}\n  achievements: ${progress.achievements.length}`)
        break
      }

      default:
        out(`Unknown command "${name}". Type "help".`, 'err')
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-zinc-100">
          <TerminalSquare className="h-5 w-5 text-amber-400" /> SIEM Terminal
        </h1>
        <p className="text-xs text-zinc-500">Query the live alert store the way you would query Splunk (SPL) or Sentinel (KQL) — filter, pivot, enrich.</p>
      </div>

      <div
        className="flex h-[calc(100vh-220px)] min-h-[420px] flex-col overflow-hidden rounded-lg border border-zinc-800 bg-black/70"
        onClick={() => inputRef.current?.focus()}
      >
        <div className="flex items-center gap-2 border-b border-zinc-800 bg-zinc-900/80 px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
          <span className="ml-2 font-mono text-[10px] text-zinc-500">soc-query — session live</span>
        </div>
        <div className="flex-1 overflow-y-auto p-3 font-mono text-[12px] leading-relaxed">
          {lines.map((l, i) => (
            <div key={i} className={cn(
              'whitespace-pre-wrap break-all',
              l.kind === 'in' ? 'text-amber-300' : l.kind === 'err' ? 'text-red-400' : l.kind === 'sys' ? 'text-zinc-600' : 'text-zinc-300',
            )}>
              {l.kind === 'in' ? '➜ ' : ''}{l.text}
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div className="flex items-center gap-2 border-t border-zinc-800 bg-zinc-900/60 px-3 py-2">
          <span className="font-mono text-xs text-amber-400">soc➜</span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { exec(input); setInput('') }
              else if (e.key === 'ArrowUp') {
                e.preventDefault()
                const ni = Math.min(hIdx + 1, history.length - 1)
                if (ni >= 0) { setHIdx(ni); setInput(history[ni]) }
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                const ni = hIdx - 1
                setHIdx(ni)
                setInput(ni >= 0 ? history[ni] : '')
              }
            }}
            className="flex-1 bg-transparent font-mono text-xs text-zinc-100 outline-none placeholder:text-zinc-700"
            placeholder='try: help · search <ip> · alerts --sev Critical · stats · mitre T1110'
            spellCheck={false}
            autoComplete="off"
            aria-label="SIEM query input"
          />
        </div>
      </div>
    </div>
  )
}
