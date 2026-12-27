// Voice teaching connected to every module + Training Lab fresher lessons.
import { FRESHER_LESSONS } from './training/fresher-path'
export interface VoiceModule { view:string; label:string; blurb:string }
export function teachModule(m:VoiceModule):string{
 return `${m.label}. What: this is where you ${m.blurb}. Why: it turns raw signals into proof you can act on. Where: say "open ${m.label}" and I will take you there, or use the left navigation names. How: start with what fired or what you need, check baseline and business context, pivot on user, host, IP, domain or hash, pin proof for, against and unknown, then verdict with confidence. When: use it during triage, before escalation, and again in closure notes so another analyst can audit your decision. Ask me any part and I will teach it step by step.`
}
export function readLessonWordForWord(query:string):string|null{
 const q=query.toLowerCase()
 const lesson=FRESHER_LESSONS.find(l=>q.includes(l.title.toLowerCase())||q.includes(l.id.replace(/-/g,' ')))
 if(!lesson) return null
 return `${lesson.title}. ${lesson.plain} Why it matters: ${lesson.why} Steps: ${lesson.clickSteps.join('. ')}. Proof to collect: ${lesson.proof.join(', ')}. Common mistakes: ${lesson.mistakes.join('; ')}. ${lesson.voiceScript}`
}
export type VoiceSessionState={active:boolean;last:string;topic:string}
export function voiceSessionStep(s:VoiceSessionState,cmd:string,answer=''):VoiceSessionState{
 const c=cmd.trim().toLowerCase()
 if(/^(stop|pause|quiet)\b/.test(c)) return {...s,active:false}
 if(/^(repeat|say again)\b/.test(c)) return {...s,active:true}
 if(/^(clarify|explain simpler|i don.t understand)\b/.test(c)) return {...s,active:true,last:`Simpler: ${s.last}`}
 return {active:true,last:answer||s.last,topic:cmd}
}
export function guideOffVoiceRefusal(mode:string,activeCase:boolean):string|null{
 const off=['solo','off','guide-off','global-off','certification','cert','exam','review'].includes(mode.trim().toLowerCase())
 return off&&activeCase?'Guide is off for this active case, so I cannot hint, suggest actions, or coach the verdict. I can still teach general SOC topics, navigate modules, repeat, clarify general concepts, or stop. After you submit, I will debrief expert versus your reasoning.':null
}
export function providerLabel(provider?:string,model?:string):string{
 return provider&&model?`${provider} · ${model}`:'Browser speech fallback · Nemotron unavailable or not configured'
}
