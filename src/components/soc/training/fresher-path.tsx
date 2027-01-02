'use client'
import { useEffect, useState } from 'react'
import {
  FRESHER_LESSONS, FRESHER_LEVEL_ORDER, LEVEL_LABELS, VISUAL_GLOSSARY, ALERT_PLAYBOOKS,
  FADING_STAGES, NOTE_PRACTICE, MISTAKE_NOTEBOOK_RULES, masteryMap, weakTopics,
  reviewDue, calibrationUpdate, calibrationReadout, expertDebrief, EMPTY_CALIBRATION,
  type CalibrationStats,
} from '@/lib/soc/training/fresher-path'

// Hydration-safe reads: SSR and first client render use matching defaults;
// saved browser progress loads after mount inside useEffect.
function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch { return fallback }
}
function writeJson(key: string, value: unknown) {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(key, JSON.stringify(value)) } catch { /* private mode */ }
}

const CONFIDENCE_PICKS = [
  { label: 'Guessing', value: 50 },
  { label: 'Fairly sure', value: 70 },
  { label: 'Sure', value: 90 },
]

export function FresherPath() {
  const [done, setDone] = useState<string[]>([])
  const [picked, setPicked] = useState<Record<string, number>>({})
  const [conf, setConf] = useState<Record<string, number>>({})
  const [wrong, setWrong] = useState<Record<string, number>>({})
  const [cal, setCal] = useState<CalibrationStats>(EMPTY_CALIBRATION)
  const [guideOff, setGuideOff] = useState<boolean>(false)
  const [lastId, setLastId] = useState<string>('')
  const [note, setNote] = useState('')

  useEffect(() => {
    setDone(readJson('btd-fresher-done', []))
    setPicked(readJson('btd-fresher-picked', {}))
    setConf(readJson('btd-fresher-conf', {}))
    setWrong(readJson('btd-fresher-wrong', {}))
    setCal(readJson('btd-fresher-cal', EMPTY_CALIBRATION))
    setGuideOff(readJson('btd-fresher-guide-off', false))
    setLastId(readJson('btd-fresher-last', ''))
  }, [])

  const toggleDone = (id: string) => {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id]
    setDone(next); writeJson('btd-fresher-done', next)
  }
  const visit = (id: string) => { setLastId(id); writeJson('btd-fresher-last', id) }
  const toggleGuide = () => { const next = !guideOff; setGuideOff(next); writeJson('btd-fresher-guide-off', next) }
  const chooseOption = (id: string, oi: number) => {
    const next = { ...picked, [id]: oi }; setPicked(next); writeJson('btd-fresher-picked', next)
  }
  const answerWithConfidence = (id: string, confidence: number) => {
    const lesson = FRESHER_LESSONS.find((l) => l.id === id)
    if (!lesson) return
    const correct = picked[id] === lesson.check.answer
    const nextWrong = { ...wrong }
    if (correct) delete nextWrong[id]; else nextWrong[id] = Date.now()
    setWrong(nextWrong); writeJson('btd-fresher-wrong', nextWrong)
    setConf({ ...conf, [id]: confidence }); writeJson('btd-fresher-conf', { ...conf, [id]: confidence })
    const nextCal = calibrationUpdate(cal, confidence, correct)
    setCal(nextCal); writeJson('btd-fresher-cal', nextCal)
  }
  const retryLesson = (id: string) => {
    const next = { ...picked }; delete next[id]
    setPicked(next); writeJson('btd-fresher-picked', next)
    document.getElementById(`lesson-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const dueToday = reviewDue(Object.entries(wrong).map(([id, ts]) => ({ id, daysSince: Math.floor((Date.now() - ts) / 86_400_000), correct: false })))
  const lastLesson = FRESHER_LESSONS.find((l) => l.id === lastId)
  const lessonIdSet = new Set(FRESHER_LESSONS.map((l) => l.id))
  const wrongList = Object.entries(wrong).filter(([id]) => lessonIdSet.has(id))
    .map(([id, ts]) => ({ lesson: FRESHER_LESSONS.find((l) => l.id === id)!, ts }))
    .sort((a, b) => b.ts - a.ts)

  return <div className="space-y-4" aria-label="Fresher to advanced SOC path">
   <section className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
    <h2 className="text-base font-bold text-sd-ink">Start Here: zero to SOC analyst</h2>
    <p className="mt-1 text-xs leading-relaxed text-sd-sec-mid">No prior knowledge assumed. Diagnostic first, then click-by-click lessons, worked example, guided, solo, certification. Guide OFF means zero help until you answer.</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {FADING_STAGES.map((s) => <span key={s.stage} className="rounded border border-sd-line px-2 py-1 text-[10px] text-sd-sec-mid"><b>{s.stage}</b>: {s.help}</span>)}
      <button type="button" onClick={toggleGuide} aria-pressed={guideOff} className="rounded border border-sd-cobalt/40 bg-sd-cobalt/10 px-3 py-1 text-[11px] font-bold text-sd-cobalt-text">
        Guide {guideOff ? 'OFF — no answers before you try' : 'ON — full teaching shown'}
      </button>
      {lastLesson ? <a href={`#lesson-${lastLesson.id}`} className="rounded border border-sd-line px-2 py-1 text-[10px] text-sd-sec-mid">Continue where you left off: {lastLesson.title}</a> : null}
    </div>
    <p className="mt-2 text-[11px] text-sd-sec-mid">Mastery {done.length}/{FRESHER_LESSONS.length}. Weak topics: {weakTopics(done).slice(0, 3).join(', ') || 'none'}.</p>
    {dueToday.length > 0 ? <p className="mt-1 text-[11px] font-semibold text-sd-cobalt-text">Review due today: {dueToday.map((id) => FRESHER_LESSONS.find((l) => l.id === id)?.title ?? id).join(' · ')}</p> : null}
    <div className="mt-2 grid gap-1 sm:grid-cols-5">{masteryMap(done).map((m) => <div key={m.id} className={`rounded p-2 text-[10px] ${m.mastered ? 'bg-sd-mint/15 text-sd-mint-text' : 'bg-sd-surface text-sd-sec-mid'}`}>{m.level.toUpperCase()} · {m.title}</div>)}</div>
   </section>
   <section className="rounded-lg border border-sd-line bg-sd-surface/40 p-4">
    <h3 className="text-sm font-bold text-sd-ink">Confidence calibration</h3>
    <p className="mt-1 text-[11px] text-sd-sec-mid">{calibrationReadout(cal)} Answer a check with a confidence pick and this mirror updates.</p>
   </section>
   <section className="grid gap-2 sm:grid-cols-3" aria-label="Visual glossary">{VISUAL_GLOSSARY.map((g) => <div key={g.term} className="rounded-lg border border-sd-line p-3"><b className="text-xs text-sd-ink">{g.term}</b><p className="text-[11px] text-sd-sec-mid">{g.plain}</p></div>)}</section>
   {FRESHER_LEVEL_ORDER.map((lvl) => <section key={lvl} aria-label={LEVEL_LABELS[lvl]}>
    <h3 className="mt-4 text-sm font-black tracking-tight text-sd-ink">{LEVEL_LABELS[lvl]}</h3>
    {FRESHER_LESSONS.filter((l) => l.level === lvl).map((l) => {
      const answered = picked[l.id] !== undefined && conf[l.id] !== undefined
      const correct = picked[l.id] === l.check.answer
      const showBody = !guideOff || answered
      return <article key={l.id} id={`lesson-${l.id}`} onClick={() => visit(l.id)} className="mt-2 rounded-lg border border-sd-line bg-sd-surface/50 p-4">
       <h4 className="text-sm font-bold text-sd-ink">{l.title} <span className="text-[10px] uppercase text-sd-sec-mid">{l.level}</span></h4>
       {showBody ? <>
        <p className="mt-1 text-xs leading-relaxed text-sd-sec-strong">{l.plain}</p>
        <p className="mt-1 text-xs text-sd-sec-mid"><b>Why:</b> {l.why}</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-sd-sec-mid">{l.clickSteps.map((s) => <li key={s}>{s}</li>)}</ol>
        <p className="mt-2 text-[11px] text-sd-sec-mid"><b>Proof:</b> {l.proof.join(' · ')}<br /><b>Mistakes:</b> {l.mistakes.join(' · ')}</p>
       </> : <p className="mt-1 text-xs text-sd-sec-mid italic">Guide OFF — answer the check to unlock this lesson's teaching.</p>}
       <fieldset className="mt-3"><legend className="text-xs font-semibold text-sd-ink">{l.check.q}</legend>
        <div className="mt-1 flex flex-wrap gap-2">{l.check.options.map((o, oi) => <button type="button" key={o} onClick={() => chooseOption(l.id, oi)} className="min-h-11 rounded border border-sd-line px-3 py-2 text-xs text-sd-sec-strong" aria-pressed={picked[l.id] === oi}>{o}</button>)}</div>
        {picked[l.id] !== undefined && conf[l.id] === undefined ? <div className="mt-1 flex flex-wrap gap-2 items-center">
          <span className="text-[11px] text-sd-sec-mid">Before you see the answer — how sure are you?</span>
          {CONFIDENCE_PICKS.map((c) => <button type="button" key={c.value} onClick={() => answerWithConfidence(l.id, c.value)} className="min-h-11 rounded border border-sd-cobalt/40 px-3 py-2 text-xs font-semibold text-sd-cobalt-text">{c.label}</button>)}
        </div> : null}
        {answered ? <div className="mt-1 text-[11px] text-sd-sec-mid">
          <p>{correct ? 'Correct. ' : 'Try again. '}{l.check.explain}</p>
          <p className="mt-1 text-sd-sec-strong">{expertDebrief(l, correct)}</p>
        </div> : null}
       </fieldset>
       <button type="button" onClick={() => toggleDone(l.id)} className="mt-3 min-h-11 rounded bg-sd-cobalt px-4 py-2 text-xs font-bold text-sd-base">{done.includes(l.id) ? 'Completed — tap to undo' : 'Mark lesson complete'}</button>
      </article>})}
   </section>)}
   {wrongList.length > 0 ? <section className="rounded-lg border border-sd-line p-4" aria-label="Mistake notebook">
    <h3 className="text-sm font-bold text-sd-ink">Mistake notebook</h3>
    <p className="mt-1 text-[11px] text-sd-sec-mid">{MISTAKE_NOTEBOOK_RULES.join(' · ')}</p>
    <ol className="mt-2 space-y-1 pl-5 list-decimal text-[11px] text-sd-sec-mid">{wrongList.map(({ lesson }) => <li key={lesson.id}>{lesson.title} — {lesson.check.q} <button type="button" onClick={() => retryLesson(lesson.id)} className="ml-2 rounded border border-sd-line px-2 py-1 text-[10px] font-bold">Practise again</button></li>)}</ol>
   </section> : null}
   <section className="rounded-lg border border-sd-line p-4"><h3 className="text-sm font-bold text-sd-ink">Per-alert-type playbooks</h3><div className="mt-2 grid gap-2 sm:grid-cols-2">{ALERT_PLAYBOOKS.map((p) => <div key={p.name} className="rounded border border-sd-line p-3 text-[11px] text-sd-sec-mid">
    <b className="text-sd-ink">{p.name}</b><br />Search first: {p.firstSearch}<br />Pivots: {p.pivots.join(', ')}<br />
    Proves TP: {p.tpProof}<br />Proves benign: {p.fpProof}<br />Flips the verdict: {p.flip}<br />
    Expert vs fresher: {p.expertVsFresher}<br />Closure: {p.closure}
   </div>)}</div></section>
   <section className="rounded-lg border border-sd-line p-4"><h3 className="text-sm font-bold text-sd-ink">Closure and escalation note practice</h3>
    <p className="mt-1 text-xs text-sd-sec-mid">{NOTE_PRACTICE.closure.prompt}<br />Example: {NOTE_PRACTICE.closure.example}<br />{NOTE_PRACTICE.escalation.prompt}<br />Example: {NOTE_PRACTICE.escalation.example}</p>
    <label className="mt-2 block text-xs text-sd-sec-mid" htmlFor="fresher-note">Your note<textarea id="fresher-note" value={note} onChange={(e) => setNote(e.target.value)} rows={4} className="mt-1 w-full rounded border border-sd-line bg-sd-surface p-2 text-xs text-sd-ink" placeholder="Verdict, proof FOR/AGAINST, scope, action, residual risk" /></label>
    <p className="mt-1 text-[11px] text-sd-sec-mid">{note.trim().length >= 80 ? 'Good length. Check proof, scope and residual risk are explicit.' : 'Write at least 80 characters with proof and scope.'}</p>
    <p className="mt-2 text-[11px] text-sd-sec-mid"><b>Interview readiness:</b> {NOTE_PRACTICE.interview.join(' · ')}</p>
   </section>
  </div>
}
