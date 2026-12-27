import { describe, expect, test } from 'bun:test'
import { teachModule, readLessonWordForWord, voiceSessionStep, guideOffVoiceRefusal, providerLabel } from '../src/lib/soc/voice-teaching'
describe('voice teaching all modules',()=>{
 test('5W module teaching',()=>{const s=teachModule({view:'triage',label:'Alert Triage',blurb:'work alerts'}); for(const w of ['What:','Why:','Where:','How:','When:']) expect(s).toContain(w)})
 test('word-for-word fresher lesson',()=>expect(readLessonWordForWord('read What is a SOC?')).toContain('control room'))
 test('continuous controls',()=>{let s=voiceSessionStep({active:false,last:'hello',topic:''},'teach phishing','answer'); expect(s.active).toBe(true); s=voiceSessionStep(s,'repeat'); expect(s.last).toBe('answer'); s=voiceSessionStep(s,'stop'); expect(s.active).toBe(false)})
 test('guide off zero active help',()=>expect(guideOffVoiceRefusal('solo',true)).toContain('cannot hint'))
 test('honest provider label',()=>expect(providerLabel()).toContain('Browser speech fallback'))
})
