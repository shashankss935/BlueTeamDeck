// Unified assistant: one router opens every module and answers
// anything; Guide OFF refuses only active-case coaching.
import { describe, test, expect } from 'bun:test'
import {
  ASSISTANT_MODULES, routeAssistant, findAssistantModule,
  assistantGuideDecision, deterministicAssistantAnswer,
} from '../src/lib/soc/assistant-router'
import { routeVoiceCommand } from '../src/lib/soc/voice-intents'

describe('open all modules', () => {
  test('every module opens by label from voice and text router', () => {
    for (const m of ASSISTANT_MODULES) {
      const r = routeAssistant(`open ${m.label}`)
      expect(r.intent).toBe('navigate')
      expect(r.module?.view).toBe(m.view)
      const v = routeVoiceCommand(`open ${m.label}`, [])
      expect(v.intent).toBe('navigate')
      expect(v.target).toBe(m.view)
      expect(v.ack).toContain(m.label)
    }
  })
  test('exact commands Shashank named + aliases/fuzzy', () => {
    const cases: Array<[string, string]> = [
      ['open Alert Triage', 'triage'], ['open Academy', 'academy'],
      ['open Interview', 'interview'], ['open Network Monitor', 'network'],
      ['open Mail', 'mail'], ['open Sigma', 'sigma'], ['open Hunt', 'hunt'],
      ['open Vulnerabilities', 'vulns'], ['open Playbooks', 'playbooks'],
      ['open Terminal', 'terminal'], ['open Frameworks', 'frameworks'],
      ['open Career', 'career'], ['open Profile', 'profile'],
      ['open Admin', 'admin'], ['open Command Center', 'dashboard'],
      ['open IOA', 'detections'], ['open Threat Intel', 'intel'],
      ['open Cold Cases', 'coldcase'], ['open Link Analysis', 'incidents'],
      ['open acadamy', 'academy'], ['go to triag', 'triage'],
      ['show me vulnrabilities', 'vulns'],
    ]
    for (const [say, view] of cases) {
      expect(routeAssistant(say).module?.view).toBe(view)
      expect(routeVoiceCommand(say, []).target).toBe(view)
    }
    expect(findAssistantModule('sigma console')?.view).toBe('sigma')
  })
})

describe('answer anything', () => {
  test('intents route across topics/modules/career/interview', () => {
    expect(routeAssistant('can you hear me').intent).toBe('conversational')
    expect(routeAssistant("I'm a fresher, where do I start").intent).toBe('fresher-roadmap')
    expect(routeAssistant('teach me how to investigate L1 alerts').intent).toBe('teach-investigation')
    expect(routeAssistant('what is DNS tunneling').intent).toBe('learn-topic')
    expect(routeAssistant('how do I pass an interview panel').intent).toBe('interview')
    expect(routeAssistant('how do I get promoted in my career').intent).toBe('career')
    expect(routeAssistant('how does Sigma work').intent).toBe('module-question')
    expect(routeAssistant('what is quantum key distribution').intent).toBe('learn-topic')
  })
  test('deterministic fallback never dead-ends', () => {
    for (const q of ['what is DNS tunneling', 'explain zero trust', 'how do I read a pcap', 'what is a SOC', 'tell me about quantum computers']) {
      const a = deterministicAssistantAnswer(q)
      expect(a.length).toBeGreaterThan(80)
      expect(a.toLowerCase()).not.toContain('no matching lesson')
      expect(a.toLowerCase()).not.toContain('could not reach')
    }
  })
})

describe('guide off', () => {
  test('active case refused, general learning allowed', () => {
    const ctx = { view: 'triage', guideMode: 'solo', alertId: 'A1' }
    expect(assistantGuideDecision('help me with this alert, is it a true positive?', ctx).refuse).toBeTrue()
    expect(assistantGuideDecision('teach me how to investigate L1 alerts in general', ctx).refuse).toBeFalse()
    expect(assistantGuideDecision("I'm a fresher, where do I start", ctx).refuse).toBeFalse()
    expect(assistantGuideDecision('what is phishing', ctx).refuse).toBeFalse()
    expect(assistantGuideDecision('help me with this alert', { ...ctx, postVerdict: true }).refuse).toBeFalse()
  })
})
