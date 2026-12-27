'use client'
import { useState } from 'react'
import { FRESHER_LESSONS, VISUAL_GLOSSARY, ALERT_PLAYBOOKS, FADING_STAGES, NOTE_PRACTICE, MISTAKE_NOTEBOOK_RULES, masteryMap, weakTopics } from '@/lib/soc/training/fresher-path'

// hydration-safe lazy read (same pattern as readVoiceSettings in tutor-voice.ts):
// SSR renders zero mastery; the client picks up saved progress on first paint.
function readFresherDone(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem('btd-fresher-done')
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch { return [] }
}

export function FresherPath(){
 const [done,setDone]=useState<string[]>(()=>readFresherDone()); const [picked,setPicked]=useState<Record<string,number>>({}); const [note,setNote]=useState('')
 const toggle=(id:string)=>{const next=done.includes(id)?done.filter(x=>x!==id):[...done,id];setDone(next);localStorage.setItem('btd-fresher-done',JSON.stringify(next))}
 return <div className="space-y-4" aria-label="Fresher to advanced SOC path">
  <section className="rounded-lg border border-sd-line bg-sd-surface/60 p-4">
   <h2 className="text-base font-bold text-sd-ink">Start Here: zero to SOC analyst</h2>
   <p className="mt-1 text-xs leading-relaxed text-sd-sec-mid">No prior knowledge assumed. Diagnostic first, then click-by-click lessons, worked example, guided, solo, certification. Guide OFF means zero help until debrief.</p>
   <div className="mt-3 flex flex-wrap gap-2">{FADING_STAGES.map(s=><span key={s.stage} className="rounded border border-sd-line px-2 py-1 text-[10px] text-sd-sec-mid"><b>{s.stage}</b>: {s.help}</span>)}</div>
   <p className="mt-2 text-[11px] text-sd-sec-mid">Mastery {done.length}/{FRESHER_LESSONS.length}. Weak topics: {weakTopics(done).slice(0,3).join(', ')||'none'}</p>
   <div className="mt-2 grid gap-1 sm:grid-cols-5">{masteryMap(done).map(m=><div key={m.id} className={`rounded p-2 text-[10px] ${m.mastered?'bg-sd-mint/15 text-sd-mint-text':'bg-sd-surface text-sd-sec-mid'}`}>{m.level.toUpperCase()} · {m.title}</div>)}</div>
  </section>
  <section className="grid gap-2 sm:grid-cols-3" aria-label="Visual glossary">{VISUAL_GLOSSARY.map(g=><div key={g.term} className="rounded-lg border border-sd-line p-3"><b className="text-xs text-sd-ink">{g.term}</b><p className="text-[11px] text-sd-sec-mid">{g.plain}</p></div>)}</section>
  {FRESHER_LESSONS.map((l,i)=><article key={l.id} className="rounded-lg border border-sd-line bg-sd-surface/50 p-4">
   <h3 className="text-sm font-bold text-sd-ink">{i+1}. {l.title} <span className="text-[10px] uppercase text-sd-sec-mid">{l.level}</span></h3>
   <p className="mt-1 text-xs leading-relaxed text-sd-sec-strong">{l.plain}</p><p className="mt-1 text-xs text-sd-sec-mid"><b>Why:</b> {l.why}</p>
   <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-sd-sec-mid">{l.clickSteps.map(s=><li key={s}>{s}</li>)}</ol>
   <p className="mt-2 text-[11px] text-sd-sec-mid"><b>Proof:</b> {l.proof.join(' · ')}<br/><b>Mistakes:</b> {l.mistakes.join(' · ')}<br/><b>Voice teaching:</b> {l.voiceScript}</p>
   <fieldset className="mt-3"><legend className="text-xs font-semibold text-sd-ink">{l.check.q}</legend>
    <div className="mt-1 flex flex-wrap gap-2">{l.check.options.map((o,oi)=><button key={o} onClick={()=>setPicked({...picked,[l.id]:oi})} className="min-h-11 rounded border border-sd-line px-3 py-2 text-xs text-sd-sec-strong" aria-pressed={picked[l.id]===oi}>{o}</button>)}</div>
    {picked[l.id]!==undefined?<p className="mt-1 text-[11px] text-sd-sec-mid">{picked[l.id]===l.check.answer?'Correct. ':'Try again. '}{l.check.explain}</p>:null}</fieldset>
   <button onClick={()=>toggle(l.id)} className="mt-3 min-h-11 rounded bg-sd-cobalt px-4 py-2 text-xs font-bold text-sd-base">{done.includes(l.id)?'Completed — tap to undo':'Mark lesson complete'}</button>
  </article>)}
  <section className="rounded-lg border border-sd-line p-4"><h3 className="text-sm font-bold text-sd-ink">Per-alert-type playbooks</h3><div className="mt-2 grid gap-2 sm:grid-cols-2">{ALERT_PLAYBOOKS.map(p=><div key={p.name} className="rounded border border-sd-line p-3 text-[11px] text-sd-sec-mid"><b className="text-sd-ink">{p.name}</b><br/>{p.firstSearch}<br/>Pivots: {p.pivots.join(', ')}<br/>{p.closure}</div>)}</div></section>
  <section className="rounded-lg border border-sd-line p-4"><h3 className="text-sm font-bold text-sd-ink">Closure and escalation note practice</h3>
   <p className="mt-1 text-xs text-sd-sec-mid">{NOTE_PRACTICE.closure.prompt}<br/>Example: {NOTE_PRACTICE.closure.example}<br/>{NOTE_PRACTICE.escalation.prompt}<br/>Example: {NOTE_PRACTICE.escalation.example}</p>
   <label className="mt-2 block text-xs text-sd-sec-mid">Your note<textarea value={note} onChange={e=>setNote(e.target.value)} rows={4} className="mt-1 w-full rounded border border-sd-line bg-sd-surface p-2 text-xs text-sd-ink" placeholder="Verdict, proof FOR/AGAINST, scope, action, residual risk"/></label>
   <p className="mt-1 text-[11px] text-sd-sec-mid">{note.trim().length>=80?'Good length. Check proof, scope and residual risk are explicit.':'Write at least 80 characters with proof and scope.'}</p>
   <p className="mt-2 text-[11px] text-sd-sec-mid"><b>Mistake notebook:</b> {MISTAKE_NOTEBOOK_RULES.join(' · ')}<br/><b>Interview readiness:</b> {NOTE_PRACTICE.interview.join(' · ')}</p>
  </section>
 </div>
}
