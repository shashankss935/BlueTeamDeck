import { describe, expect, test } from 'bun:test'
import { teachModule, readLessonWordForWord, voiceSessionStep, guideOffVoiceRefusal, providerLabel } from '../src/lib/soc/voice-teaching'
describe('voice teaching all modules',()=>{
 test('5W module teaching',()=>{const s=teachModule({view:'triage',label:'Alert Triage',blurb:'work alerts'}); for(const w of ['What:','Why:','Where:','How:','When:']) expect(s).toContain(w)})
 test('word-for-word fresher lesson',()=>expect(readLessonWordForWord('read What is a SOC?')).toContain('control room'))
 test('continuous controls',()=>{let s=voiceSessionStep({active:false,last:'hello',topic:''},'teach phishing','answer'); expect(s.active).toBe(true); s=voiceSessionStep(s,'repeat'); expect(s.last).toBe('answer'); s=voiceSessionStep(s,'stop'); expect(s.active).toBe(false)})
 test('guide off zero active help',()=>expect(guideOffVoiceRefusal('solo',true)).toContain('cannot hint'))
 test('honest provider label',()=>expect(providerLabel()).toContain('Browser speech fallback'))
})
import { voiceFollowupAnswer } from '../src/lib/soc/voice-teaching'
describe('voice followup exact phrases',()=>{
 test('brief and more always answer',()=>{expect(voiceFollowupAnswer('explain me more briefly',{stage:1})).toContain('Briefly');expect(voiceFollowupAnswer('explain me more',{stage:1})).toContain('More detail')})
 test('current alert teaches safely, guide off refuses',()=>{expect(voiceFollowupAnswer('teach me about this incident or alert',{alertId:'A1'})).toContain('without jumping');expect(voiceFollowupAnswer('teach me about this alert',{alertId:'A1',guideMode:'solo'})).toContain('cannot hint')})
 test('next example quiz continue',()=>{for(const p of ['next','continue','example','quiz']) expect(voiceFollowupAnswer(p,{stage:1})).toBeTruthy()})
})
import { socTeachingAnswer } from '../src/lib/soc/voice-teaching'
describe('general SOC brain broad questions',()=>{
 test('answers many phrasings',()=>{for(const q of ['why is MFA fatigue dangerous','how do I hunt DNS tunneling','explain cloud IAM risk','what is Sigma','teach API security','bank payment fraud proof','interview me for SOC L1','random SOC question xyz']) expect(socTeachingAnswer(q).length).toBeGreaterThan(80)})
})
