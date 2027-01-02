// ============================================================
// Antigravity 2 — Learning, Spoiler Stripping & Exam Lock Tests
//
// Verifies all 5 scope items:
//   1. redactAlert pre-verdict spoiler stripping (absent keys,
//      empty actions, no evidence.response / scenario / triageGuide /
//      groundTruth / why / templateKey / verdict-predicting fields)
//      and post-verdict debrief retention.
//   2. Exam banner honesty & real practice/cert overlap audit.
//   3. Server-side certification lock (deadline, reused window,
//      Guide OFF enforced server-side, voice/AI/vision locked).
//   4. Topbar Guide banner Solo sync (guideMode/localStorage solo
//      must never render Guide ON).
//   5. Plain fresher-friendly wording in ExamRunner & Conclusion Lab.
// ============================================================
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { redactAlert, type PlatformAlert } from '../src/lib/soc/store'
import { serverGuideGate } from '../src/lib/soc/server-guide-gate'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { pbqBankFor } from '../src/lib/soc/pbq'
import { modeSeparation, MCQ_MODE_SPLIT_MIN, PBQ_MODE_SPLIT_MIN } from '../src/lib/soc/pbq/serve'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

function buildRichAlert(classification?: PlatformAlert['classification']): PlatformAlert {
  return {
    id: 'ALR-AG2-001',
    title: 'Suspicious OAuth grant on finance mailbox',
    type: 'Cloud Compromise',
    severity: 'High',
    status: classification ? 'Resolved' : 'New',
    source: 'IAM',
    srcIP: '198.51.100.42',
    dstIP: '10.0.1.5',
    dstPort: 443,
    protocol: 'HTTPS',
    hostname: 'fin-wks-02',
    username: 'alex.patel',
    rawLog: 'ts=2027-01-01 oauth grant=Mail.ReadWrite verdict=malicious groundTruth=tp disposition=revoke benign=false',
    createdAt: '2027-01-01T00:00:00Z',
    templateKey: 'cloud-suspicious-login',
    variantKey: 'cloud-suspicious-login#v2',
    variantTell: 'secret-tell',
    eventKind: 'attack-single',
    groundTruth: 'True Positive',
    why: 'Revoked refresh token did not stop new OAuth grant.',
    triageGuide: 'This is a confirmed compromise — revoke OAuth grants immediately and close as True Positive.',
    actions: ['Revoke OAuth grant', 'Reset password', 'Notify SOC lead'],
    detectionConfidence: 97,
    expectedVerdict: 'True Positive',
    isTruePositive: true,
    verdictLabel: 'malicious',
    classificationReason: 'pre-seeded hint',
    ...(classification ? { classification } : {}),
    evidence: {
      logs: [{ source: 'IAM', ts: '2027-01-01T00:00:00Z', text: 'grant created verdict=malicious' }],
      events: [],
      attackTimeline: [],
      mitre: [],
      response: {
        investigate: ['Check inbox rules'],
        contain: ['Revoke all sessions'],
        eradicate: ['Remove app registration'],
        recover: ['Re-enroll MFA'],
        escalate: 'Escalate to L2',
        closure: 'Document grant ID',
      },
      checklist: [],
      corp: {
        hr: { employee: 'Alex Patel', title: 'Analyst', department: 'Finance', manager: 'Sam', site: 'HQ', hireDate: '2024-01-01', status: 'active', flags: [] },
        changes: [{ id: 'CHG-9', title: 'App rollout', window: 'Mon', requester: 'ops', approver: 'cab', covers: true, note: 'note' }],
        asset: { name: 'fin-wks-02', role: 'wks', criticality: 'Tier-2', businessOwner: 'Fin', itOwner: 'IT', dataClassification: 'Internal', environment: 'Production', exposure: 'internal', patchedWithin: '5d', notes: [] },
        priors: [],
      },
    },
  } as unknown as PlatformAlert
}

describe('AG2 Item 1: redactAlert pre-verdict spoiler stripping & post-verdict debrief', () => {
  test('pre-verdict payload omits all spoiler and verdict-predicting keys entirely', () => {
    const out = redactAlert(buildRichAlert()) as unknown as Record<string, unknown>
    for (const key of [
      'templateKey', 'variantKey', 'variantTell', 'eventKind',
      'groundTruth', 'why', 'triageGuide',
      'detectionConfidence', 'expectedVerdict', 'isTruePositive',
      'verdictLabel', 'classificationReason',
    ]) {
      expect(key in out).toBe(false)
      expect(out[key]).toBeUndefined()
    }
    const sc = out.scenario as Record<string, unknown> | undefined
    expect(sc).toBeDefined()
    expect(typeof sc?.question).toBe('string')
    expect('explains' in sc!).toBe(false)
    expect('investigation' in sc!).toBe(false)
    expect('spl' in sc!).toBe(false)
    expect('kql' in sc!).toBe(false)
    expect(out.actions).toEqual([])
    const ev = out.evidence as Record<string, unknown>
    expect('response' in ev).toBe(false)
    expect(ev.response).toBeUndefined()
    expect(out.rawLog).not.toMatch(/verdict=|groundTruth=|disposition=|benign=/i)
    expect(JSON.stringify(out)).not.toContain('confirmed compromise')
    expect(JSON.stringify(out)).not.toContain('Revoke all sessions')
  })

  test('post-verdict payload retains debrief fields while still hiding internal generator keys', () => {
    const out = redactAlert(buildRichAlert('True Positive')) as unknown as Record<string, unknown>
    expect('templateKey' in out).toBe(false)
    expect('variantKey' in out).toBe(false)
    expect('variantTell' in out).toBe(false)
    expect('eventKind' in out).toBe(false)
    expect(out.groundTruth).toBe('True Positive')
    expect(out.why).toContain('OAuth grant')
    expect(out.triageGuide).toContain('revoke OAuth grants')
    expect(Array.isArray(out.actions) && out.actions.length).toBe(3)
    const ev = out.evidence as Record<string, unknown>
    expect(ev.response).toBeDefined()
    expect(out.scenario).toBeDefined()
  })
})

describe('AG2 Item 2: exam banner honesty matches real bank separation', () => {
  test('exam-runner removes unconditional Separate questions claim', () => {
    const runner = read('src/components/soc/academy/exam-runner.tsx')
    expect(runner).not.toContain('Separate questions.')
    expect(runner).toContain('separate question banks')
    expect(runner).not.toContain('same question pool')
    expect(runner).toContain('modeSeparated')
  })

  test('modeSeparation honestly reports current catalogue depth for all 7 exams', () => {
    expect(SOC_EXAMS.length).toBe(7)
    for (const exam of SOC_EXAMS) {
      const pbq = pbqBankFor(exam.id) ?? []
      const sep = modeSeparation(exam.questions.length, pbq.length)
      expect(sep.mcq).toBe(Math.floor(exam.questions.length / 2) >= MCQ_MODE_SPLIT_MIN)
      expect(sep.pbq).toBe(Math.floor(pbq.length / 2) >= PBQ_MODE_SPLIT_MIN)
    }
  })
})

describe('AG2 Item 3: certification lock enforcement', () => {
  test('serverGuideGate enforces Guide OFF on solo/certification signals and never trusts client flags', async () => {
    const solo = await serverGuideGate({ clientMode: 'solo' })
    expect(solo.off).toBe(true)
    expect(solo.reason).toBe('guide-off')
    const cert = await serverGuideGate({ clientMode: 'certification' })
    expect(cert.off).toBe(true)
    expect(cert.reason).toBe('guide-off')
    // Alert unclassified => still off even with alertId
    const pre = await serverGuideGate({
      clientMode: 'off',
      alertId: 'ALR-1',
      alertClassified: async () => false,
    })
    expect(pre.off).toBe(true)
    expect(pre.postVerdict).toBe(false)
    // Classified alert => server-verified postVerdict unlocks debrief
    const post = await serverGuideGate({
      clientMode: 'off',
      alertId: 'ALR-1',
      alertClassified: async () => true,
    })
    expect(post.off).toBe(false)
    expect(post.postVerdict).toBe(true)
  })

  test('all voice, vision, AI, and exam-attempt endpoints enforce cert lock server-side', () => {
    for (const p of [
      'src/app/api/soc/ai/route.ts',
      'src/app/api/soc/tutor/ask/route.ts',
      'src/app/api/soc/tutor/voice/route.ts',
      'src/app/api/soc/vision/route.ts',
      'src/app/api/soc/interview/voice/route.ts',
      'src/app/api/soc/interview/transcribe/route.ts',
    ]) {
      const src = read(p)
      expect(src).toContain('serverGuideGate')
      expect(src).toContain('certification')
    }
    const examGet = read('src/app/api/soc/academy/exam/route.ts')
    expect(examGet).toContain('remainingSec')
    expect(examGet).toContain('reused')
    const examAttempt = read('src/app/api/soc/academy/exam-attempt/route.ts')
    expect(examAttempt).toContain('CERT_DEADLINE_GRACE_SEC')
    expect(examAttempt).toContain('cert-deadline')
  })

  test('UI hides VoiceHub and CopilotDrawer during live exam and keeps cert review locked with timer', () => {
    const copilot = read('src/components/soc/ai/copilot.tsx')
    expect(copilot).toContain('data-session-live')
    expect(copilot).toContain('if (examLive) return null')
    const voice = read('src/components/soc/ai/voice-hub.tsx')
    expect(voice).toContain('data-session-live')
    expect(voice).toContain('examLive')
    const runner = read('src/components/soc/academy/exam-runner.tsx')
    expect(runner).toContain("if (phase !== 'running' && phase !== 'review') return")
    expect(runner).toContain("exam.mode === 'cert' ? 'fixed inset-0 z-50")
  })
})

describe('AG2 Item 4: topbar Guide banner Solo sync', () => {
  test('GuidePin, GuideOverlay, GuideHint, and palette toggle all respect guideMode solo/review', () => {
    const ov = read('src/components/soc/guide-overlay.tsx')
    expect(ov).toContain("guideMode === 'solo' || guideMode === 'review'")
    expect(ov).toContain("setGuideMode(v ? 'guided' : 'solo')")
    const app = read('src/components/soc/soc-app.tsx')
    expect(app).toContain("guideMode !== 'solo' && guideMode !== 'review'")
    expect(app).toContain("setGuideMode(next ? 'guided' : 'solo')")
  })
})

describe('AG2 Item 5: plain fresher-friendly wording', () => {
  test('Conclusion Lab removes internal Batch label and uses plain tags', () => {
    const lab = read('src/components/soc/module-conclusion-lab.tsx')
    expect(lab).not.toContain('Batch {lab.batch}')
    expect(lab).toContain('practice data')
    expect(lab).toContain('check proof before you decide')
  })

  test('ExamRunner removes dense insider jargon from start screen', () => {
    const runner = read('src/components/soc/academy/exam-runner.tsx')
    expect(runner).not.toContain('disjoint halves')
    expect(runner).not.toContain('catalogues deep enough')
    expect(runner).toContain('hands-on tasks')
    expect(runner).toContain('multiple-choice questions')
  })
})
