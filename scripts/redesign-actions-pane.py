#!/usr/bin/env python3
"""v66 — ActionsPane redesign: the flat 1·Investigate / 2·Classify /
3·Escalate / 4·Resolve stack becomes a state-aware workflow stepper.
Every existing action (investigate, checklist, classify+confidence,
severity adjust, containment, escalation, closure, notes) is preserved
verbatim — the change is structure + state awareness + hierarchy."""

P = 'src/components/soc/triage-view.tsx'
s = open(P).read()

START = "function ActionsPane({ alert: a }: { alert: AlertView }) {"
END = "// ---------------- v13 level coach + practice entry ----------------"
i = s.find(START)
j = s.find(END)
assert i != -1 and j != -1 and j > i, "anchors not found"

NEW = '''// ---------------- v66 ACTIONS WORKFLOW — the redesigned stepper ----------------
// The four phases (Investigate → Classify → Escalate → Resolve) now render
// as ONE state-aware workflow: a numbered rail with per-step status chips
// (checklist progress, disposition, containment count, closure), an
// auto-following "you are here" recommendation, and collapsible steps so
// the pane shows where you ARE instead of fourteen equal boxes. Every
// action and grading rule is unchanged — this is structure, not rules.

type StepState = 'done' | 'active' | 'available'

const STEP_TONE: Record<StepState, { ring: string; dot: string; label: string }> = {
  done: { ring: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', dot: 'bg-emerald-400', label: 'text-emerald-300' },
  active: { ring: 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300', dot: 'bg-cyan-400', label: 'text-cyan-200' },
  available: { ring: 'border-zinc-700 bg-zinc-900/60 text-zinc-500', dot: 'bg-zinc-600', label: 'text-zinc-400' },
}

function ActionsPane({ alert: a }: { alert: AlertView }) {
  const { act } = useSoc()
  const [tier, setTier] = useState('1')
  const [note, setNote] = useState('')
  const [newSev, setNewSev] = useState<string>('unchanged')
  const [sevJust, setSevJust] = useState('')
  const [summary, setSummary] = useState('')
  const [conf, setConf] = useState(75) // v30 #10 — pre-disposition confidence
  const [busy, setBusy] = useState(false)
  // v66: which step the analyst pinned open (null = follow the workflow)
  const [pinned, setPinned] = useState<number | null>(null)

  const done = a.status === 'Resolved'
  const escalated = a.status === 'Escalated'
  const checklistTotal = a.evidence?.checklist?.length ?? 0
  const checklistDone = a.checklistDone.length
  const containmentDone = a.containment.length
  const containmentTotal = a.evidence?.response?.contain?.length ?? 0

  async function run(action: Record<string, unknown>) {
    if (busy) return
    setBusy(true)
    await act(action)
    setBusy(false)
  }

  async function runSeverity() {
    if (busy || newSev === 'unchanged') return
    setBusy(true)
    const r = await act({ type: 'adjust-severity', alertId: a.id, severity: newSev, justification: sevJust })
    if (r?.ok) { setNewSev('unchanged'); setSevJust('') }
    setBusy(false)
  }

  // workflow position: what the alert state says the analyst is doing now
  const stepId = done ? 4 : escalated ? 4 : a.classification ? 3 : a.status !== 'New' ? 2 : 1
  const expanded = pinned ?? stepId

  const steps: Array<{ id: number; title: string; icon: typeof FileSearch; state: StepState; chip?: string }> = [
    {
      id: 1, title: 'Investigate', icon: FileSearch,
      state: a.status !== 'New' ? 'done' : 'active',
      chip: a.status !== 'New' && checklistTotal ? `checklist ${checklistDone}/${checklistTotal}` : undefined,
    },
    {
      id: 2, title: 'Classify', icon: Radar,
      state: a.classification ? 'done' : a.status !== 'New' ? 'active' : 'available',
      chip: a.classification,
    },
    {
      id: 3, title: 'Escalate', icon: ArrowUpRight,
      state: escalated ? 'done' : a.classification ? 'active' : 'available',
      chip: escalated ? 'escalated' : containmentDone ? `${containmentDone}/${containmentTotal} contained` : undefined,
    },
    {
      id: 4, title: 'Resolve', icon: CheckCircle2,
      state: done ? 'done' : 'available',
      chip: done ? 'closed' : undefined,
    },
  ]
  const finished = steps.filter((x) => x.state === 'done').length

  function stepShell(id: number, title: string, icon: typeof FileSearch, state: StepState, chip: string | undefined, hint: string, children: React.ReactNode) {
    const tone = STEP_TONE[state]
    const open = expanded === id
    const Icon = icon
    return (
      <div className={cn('overflow-hidden rounded-lg border transition-colors', open ? 'border-zinc-700 bg-zinc-900/60' : 'border-zinc-800 bg-zinc-900/30')}>
        <button
          onClick={() => setPinned(pinned === id ? null : id)}
          aria-expanded={open}
          className="flex w-full items-center gap-2 px-2.5 py-2 text-left transition-colors hover:bg-zinc-800/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
        >
          <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-bold', tone.ring)}>
            {state === 'done' ? <CheckCircle2 className="h-3 w-3" /> : id}
          </span>
          <Icon className={cn('h-3.5 w-3.5 shrink-0', tone.label)} />
          <span className={cn('text-xs font-semibold', open ? 'text-zinc-100' : 'text-zinc-400')}>{title}</span>
          {chip ? (
            <span className="rounded border border-zinc-700 bg-zinc-950/60 px-1.5 py-0.5 font-mono text-[9px] text-zinc-300">{chip}</span>
          ) : null}
          <span className="ml-auto flex items-center gap-1.5">
            {state === 'active' && !open ? <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} /> : null}
            {open ? <ChevronUp className="h-3 w-3 text-zinc-600" /> : <ChevronDown className="h-3 w-3 text-zinc-600" />}
          </span>
        </button>
        {open ? (
          <div className="border-t border-zinc-800 px-3 py-2.5">
            {hint ? <p className="mb-2 text-[10px] leading-relaxed text-zinc-600">{hint}</p> : null}
            {children}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* workflow header: practice entry + live position in the 4-phase run */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Response workflow</div>
            <div className="text-xs font-semibold text-zinc-200">
              {done ? 'Workflow complete — review the scorecard below' : `Step ${stepId} of 4 · ${steps[stepId - 1]!.title}`}
            </div>
          </div>
          <span className="font-mono text-[10px] text-zinc-500">{finished}/4 done</span>
        </div>
        <div className="mt-2 flex gap-1" aria-hidden>
          {steps.map((x) => (
            <div key={x.id} className={cn('h-1 flex-1 rounded-full', x.state === 'done' ? 'bg-emerald-500/70' : x.id === stepId ? 'bg-cyan-500/80' : 'bg-zinc-800')} />
          ))}
        </div>
        <div className="mt-2"><PracticeButton alertId={a.id} /></div>
      </div>

      {/* 1 · investigate */}
      {stepShell(1, 'Investigate', FileSearch, steps[0]!.state, steps[0]!.chip,
        'Work the checklist against the evidence tabs — every tab you open is scored.',
        <>
          <Button
            variant="outline" size="sm" disabled={busy || done || a.status !== 'New'}
            className="h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-yellow-500/50 hover:text-yellow-300"
            onClick={() => void run({ type: 'investigate', alertId: a.id })}
          >
            <FileSearch className="h-3.5 w-3.5" /> {a.status === 'New' ? 'Begin investigation' : 'Investigation started'}
          </Button>
          {a.status !== 'New' ? (
            <div className="mt-2">
              <ChecklistPanel a={a} onToggle={(item) => void run({ type: 'check-item', alertId: a.id, item })} />
            </div>
          ) : null}
        </>,
      )}

      {/* 2 · classify (+ severity adjustment — disposition work) */}
      {stepShell(2, 'Classify', Radar, steps[1]!.state, steps[1]!.chip,
        'Your disposition + stated confidence feed the calibration report (Career view).',
        <>
          {!a.classification ? (
            <div className="mb-2 rounded-md border border-zinc-800 bg-zinc-900/50 px-2.5 py-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-zinc-400">Your confidence</span>
                <span className={cn('font-mono text-[11px] font-bold tabular-nums', conf >= 90 ? 'text-amber-300' : 'text-cyan-300')}>{conf}%</span>
              </div>
              <input
                type="range" min={50} max={100} step={5} value={conf}
                aria-label="Confidence in your disposition"
                onChange={(e) => setConf(Number(e.target.value))}
                className="mt-1 h-1 w-full cursor-pointer appearance-none rounded-full bg-zinc-700 accent-cyan-400"
              />
              <p className="mt-1 text-[9px] leading-snug text-zinc-600">Stated before you see the verdict — accuracy vs confidence is your calibration report (Career view).</p>
            </div>
          ) : null}
          <div className="space-y-1.5">
            {(['True Positive', 'False Positive', 'Benign True Positive'] as GroundTruth[]).map((g) => (
              <Button
                key={g} variant="outline" size="sm" disabled={busy || done || !!a.classification}
                className={cn(
                  'h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs',
                  g === 'True Positive' && 'hover:border-red-500/60 hover:text-red-300',
                  g === 'False Positive' && 'hover:border-zinc-400/60 hover:text-zinc-200',
                  g === 'Benign True Positive' && 'hover:border-teal-500/60 hover:text-teal-300',
                )}
                onClick={() => void run({ type: 'classify', alertId: a.id, classification: g, confidence: conf })}
              >
                {g === 'True Positive' ? <Radar className="h-3.5 w-3.5 text-red-400" /> : g === 'False Positive' ? <CheckCircle2 className="h-3.5 w-3.5 text-zinc-400" /> : <BookOpen className="h-3.5 w-3.5 text-teal-400" />}
                {g}
              </Button>
            ))}
          </div>
          {a.classification ? (
            <div className="mt-1.5 rounded border border-zinc-800 bg-zinc-900/50 px-2 py-1.5 text-[10px] text-zinc-500">
              Classified: <span className="font-semibold text-zinc-300">{a.classification}</span>
            </div>
          ) : null}

          {/* severity adjustment — part of the disposition, not a loose box */}
          <div className="mt-3 border-t border-zinc-800 pt-2">
            <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-zinc-600">
              <SlidersHorizontal className="h-3 w-3" /> Severity adjustment
            </div>
            {a.severityAdjust ? (
              <div className="rounded border border-zinc-800 bg-zinc-900/50 px-2 py-1.5 text-[10px] text-zinc-400">
                {a.severityAdjust.from} → <span className="font-semibold text-zinc-200">{a.severityAdjust.to}</span> — {a.severityAdjust.justification}
              </div>
            ) : (
              <>
                <Select value={newSev} onValueChange={setNewSev} disabled={busy || done}>
                  <SelectTrigger className="h-8 w-full border-zinc-700 bg-zinc-900 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent className="border-zinc-700 bg-zinc-900">
                    <SelectItem value="unchanged" className="text-xs">Keep {a.severity}</SelectItem>
                    {SEV_ORDER.filter((s) => s !== a.severity).map((s) => (
                      <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Textarea
                  value={sevJust} onChange={(e) => setSevJust(e.target.value)} rows={2}
                  placeholder="Justification (required) — e.g. 'asset is a lab VM, no prod data'"
                  className="mt-1.5 border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-600"
                />
                <Button
                  variant="outline" size="sm" disabled={busy || done || newSev === 'unchanged' || sevJust.trim().length < 10}
                  onClick={() => void runSeverity()}
                  className="mt-1.5 h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-amber-500/60 hover:text-amber-300"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" /> Apply severity change
                </Button>
              </>
            )}
          </div>
        </>,
      )}

      {/* 3 · escalate (+ containment — the response actions) */}
      {stepShell(3, 'Escalate', ArrowUpRight, steps[2]!.state, steps[2]!.chip,
        'Containment on a false positive costs XP — verify first, then act. Escalating a Critical TP to IR/CSIRT earns bonus XP; over-escalating benign noise burns emergency capacity.',
        <>
          {a.evidence && !done ? (
            <div className="mb-3">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600">Containment (simulated)</div>
              <div className="space-y-1">
                {a.evidence.response.contain.map((c, i) => {
                  const executed = a.containment.includes(c)
                  return (
                    <button
                      key={i}
                      disabled={busy || done || executed}
                      onClick={() => void run({ type: 'contain', alertId: a.id, action: c })}
                      className={cn(
                        'flex w-full items-start gap-2 rounded border px-2.5 py-1.5 text-left text-[11px] leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70',
                        executed ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-300' : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-orange-500/50 hover:text-orange-200',
                      )}
                    >
                      {executed ? <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" /> : <Crosshair className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />}
                      <span>{c}</span>
                      {executed ? <span className="ml-auto shrink-0 font-mono text-[9px] uppercase">done</span> : null}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
          <Select value={tier} onValueChange={setTier} disabled={busy || done}>
            <SelectTrigger className="h-8 w-full border-zinc-700 bg-zinc-900 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent className="border-zinc-700 bg-zinc-900">
              <SelectItem value="1" className="text-xs">Tier 2 — Senior Analyst</SelectItem>
              <SelectItem value="2" className="text-xs">Tier 3 — IR Team (opens incident)</SelectItem>
              <SelectItem value="3" className="text-xs">CSIRT — Emergency (opens incident)</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline" size="sm" disabled={busy || done} onClick={() => void run({ type: 'escalate', alertId: a.id, tier: parseInt(tier) })}
            className="mt-1.5 h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-orange-500/60 hover:text-orange-300"
          >
            <ArrowUpRight className="h-3.5 w-3.5" /> {escalated ? 'Escalated' : 'Escalate'}
          </Button>
        </>,
      )}

      {/* 4 · resolve */}
      {stepShell(4, 'Resolve', CheckCircle2, steps[3]!.state, steps[3]!.chip,
        'Closures without disposition destroy triage-quality data — classify first.',
        <>
          {!done ? (
            <>
              <Textarea
                value={summary} onChange={(e) => setSummary(e.target.value)} rows={3}
                placeholder="Closure summary (30+ chars): what happened, what you did, outcome."
                className="border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-600"
              />
              <Button
                variant="outline" size="sm" disabled={busy || !a.classification || summary.trim().length < 30}
                onClick={() => void run({ type: 'closure-summary', alertId: a.id, summary })}
                className="mt-1.5 h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs hover:border-zinc-400 hover:text-zinc-100"
              >
                <StickyNote className="h-3.5 w-3.5" /> Save closure summary
              </Button>
            </>
          ) : null}
          <Button
            variant="outline" size="sm" disabled={busy || done || !a.classification} onClick={() => void run({ type: 'resolve', alertId: a.id })}
            className={cn('h-8 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-xs', !done && 'hover:border-emerald-500/60 hover:text-emerald-300')}
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> {done ? 'Resolved' : 'Mark resolved'}
          </Button>
          {!a.classification && !done ? (
            <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">Requires classification first.</p>
          ) : null}
          {done ? <div className="mt-2"><ScoreCard a={a} /></div> : null}
        </>,
      )}

      {/* analyst notes — always available, not part of the phase flow */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/30 px-3 py-2.5">
        <div className="mb-1.5 flex items-center gap-1.5">
          <StickyNote className="h-3 w-3 text-zinc-500" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">Analyst notes</span>
          <span className="ml-auto font-mono text-[9px] text-zinc-600">{a.triageNotes.length} logged</span>
        </div>
        <Textarea
          id="triage-note-input"
          value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="What did you check? (e.g. '0 successful logins from src, IP on AbuseIPDB')"
          className="border-zinc-700 bg-zinc-900 text-xs placeholder:text-zinc-600"
        />
        <Button
          variant="outline" size="sm" disabled={busy || !note.trim()} onClick={() => { void run({ type: 'note', alertId: a.id, text: note.trim() }); setNote('') }}
          className="mt-1.5 h-7 w-full justify-start gap-2 border-zinc-700 bg-zinc-900 text-[11px] hover:border-zinc-400 hover:text-zinc-100"
        >
          <StickyNote className="h-3 w-3" /> Save note (+1 XP)
        </Button>
      </div>
    </div>
  )
}

'''

s = s[:i] + NEW + s[j:]
open(P, 'w').write(s)
print('ActionsPane redesigned')
