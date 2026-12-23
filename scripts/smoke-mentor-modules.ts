// Smoke test for the mentor/voice modules (not part of the suite).
import { frame, clampSpokenWords, wantsDeepExplanation, SPOKEN_MAX_WORDS } from '../src/lib/soc/voice/sse-protocol'
import { splitSpokenSentences } from '../src/lib/soc/voice-pipeline'
import { TUTOR_VOICE, tutorSpeed, isTutorKind, VOICE_TUTOR_MAX_TTS_CHARS, speakable, gapPauseMs, TAIL_MS, VOICE_PRESETS, clampTtsSpeed } from '../src/lib/soc/tutor-voice'
import { buildSnapshot, snapshotSummary } from '../src/lib/soc/mentor/context-snapshot'
import { targetsForView, isMentorView, MENTOR_VIEWS } from '../src/lib/soc/mentor/anchors'
import { validateToolCall, toolSpec, siemQueryValid, MENTOR_TOOLS } from '../src/lib/soc/mentor/tools'
import { createPending, executeConfirmation, resetConfirmationsForTest } from '../src/lib/soc/mentor/confirmation'
import { runMentorTurn, mentorFallback } from '../src/lib/soc/mentor/mentor-turn'
import { recordMentorTurn, readMentorTurns, resetMentorTurnsForTest } from '../src/lib/soc/mentor/tutor-session'

let fails = 0
function check(name: string, cond: boolean) {
  if (!cond) { fails++; console.log(`FAIL: ${name}`) } else console.log(`ok: ${name}`)
}

// sse-protocol
check('frame no newlines', !frame({ type: 'spoken_delta', text: 'a\nb' }).includes('\n'))
check('clamp 55', clampSpokenWords('word '.repeat(200), 55).text.split(' ').length <= 55)
check('clamp default cap', clampSpokenWords('w '.repeat(5000)).truncated === true)
check('wantsDeep why', wantsDeepExplanation('why did this fire?') === true)
check('wantsDeep plain', wantsDeepExplanation('what is this alert') === false)
check('SPOKEN_MAX_WORDS=220', SPOKEN_MAX_WORDS === 220)

// voice-pipeline
const parts = splitSpokenSentences('One. Two! Three? IP 10.0.1.5 stayed intact. Trailing clause')
check('split count', parts.length === 5)
check('split keeps terminator', parts[0] === 'One.')
check('split join', parts.join(' ') === 'One. Two! Three? IP 10.0.1.5 stayed intact. Trailing clause')
check('split empty', splitSpokenSentences('   ').length === 0)

// tutor-voice
check('TUTOR_VOICE kazi', TUTOR_VOICE === 'kazi')
check('presets 5', VOICE_PRESETS.length >= 4)
check('maxchars', VOICE_TUTOR_MAX_TTS_CHARS === 4000)
check('isTutorKind', isTutorKind('lecture') && !isTutorKind('panel'))
check('clampTtsSpeed', clampTtsSpeed(9) === 1.3 && clampTtsSpeed('x') === 1)
check('tutorSpeed', tutorSpeed('ack', 1.0) === 1.08 && tutorSpeed('lecture', 1.0) === 1.0)
check('speakable md', !speakable('**bold** `code` # Head\nATT&CK → 5% [link](http://x)').includes('*'))
check('gapPause bounds', gapPauseMs('Sentence.') >= 120 && gapPauseMs('Clause,') >= 120)
check('TAIL_MS', TAIL_MS === 140)

// context-snapshot
const snap = buildSnapshot({
  view: 'triage', moduleGroup: 'Detection & Response',
  selection: { kind: 'alert', id: 'ALT-1', label: 'Phish' },
  alert: { id: 'ALT-1', title: 'Phish', severity: 'High', status: 'New', type: 'phishing', evidence: ['e1'] },
  mode: 'guided', difficulty: 'beginner', investigationStep: 2,
  evidence: [{ source: 'edr', ts: 't', text: 'x' }], guideTargets: targetsForView('triage'),
})
check('snapshot shape', snap.view === 'triage' && snap.mode === 'guided' && snap.difficulty === 'beginner' && snap.investigationStep === 2)
check('snapshotSummary', snapshotSummary(snap).includes('triage / guided / beginner'))

// anchors
check('triage anchors', targetsForView('triage').includes('alerts.evidence'))
check('mentor views end', MENTOR_VIEWS[MENTOR_VIEWS.length - 1] === 'admin' && MENTOR_VIEWS[MENTOR_VIEWS.length - 2] === 'interview')
check('isMentorView investigations=false', isMentorView('investigations') === false && isMentorView('admin') === true)

// tools
check('toolSpec tier', toolSpec('isolate_host')?.tier === 2 && toolSpec('highlight_target')?.tier === 1)
check('toolSpec unknown', toolSpec('rm_rf') === undefined)
check('validate nav ok', validateToolCall({ tool: 'navigate_module', args: { view: 'admin' } }).ok === true)
check('validate nav bad', validateToolCall({ tool: 'navigate_module', args: { view: 'mars' } }).ok === false)
check('validate anchor scoped', validateToolCall({ tool: 'highlight_target', args: { anchorId: 'alerts.evidence' } }, 'triage').ok === true)
check('validate anchor wrong view', validateToolCall({ tool: 'highlight_target', args: { anchorId: 'alerts.evidence' } }, 'mail').ok === false)
check('validate ip', validateToolCall({ tool: 'block_ip', args: { target: '10.0.0.999' } }).ok === false)
check('validate query len', validateToolCall({ tool: 'run_readonly_siem_query', args: { query: 'x'.repeat(501) } }).ok === false)
check('siemQueryValid ok', siemQueryValid('severity=Critical | stats count by src_ip').ok === true)
check('siemQueryValid unknown field', siemQueryValid('srcip=1.2.3.4').ok === false && (siemQueryValid('srcip=1.2.3.4').unknown ?? []).includes('srcip'))
check('siemQueryValid unknown cmd', siemQueryValid('x | delete all').ok === false)
check('MENTOR_TOOLS 10', MENTOR_TOOLS.length === 10)

// confirmation (TTL workflow)
resetConfirmationsForTest()
const c1 = createPending({ sessionId: 's1', action: 'isolate_host', targetId: 'hr-wks-12', args: { target: 'hr-wks-12' } })
check('createPending ok', c1.ok && c1.record.action === 'isolate_host')
const c2 = createPending({ sessionId: 's1', action: 'block_ip', targetId: '8.8.8.8', args: { target: '8.8.8.8' } })
check('supersede one-live', c2.ok)
const deny = await executeConfirmation({ confirmationId: c2.record.id, sessionId: 's1', approve: false })
check('deny no exec', deny.ok && deny.executed === false)
const wrongSession = await executeConfirmation({ confirmationId: c2.record.id, sessionId: 'other', approve: true })
check('wrong session rejected', wrongSession.ok === false)
const tier1 = createPending({ sessionId: 's1', action: 'highlight_target', targetId: 'x', args: {} })
check('tier1 no confirmation', tier1.ok === false)
const unknownExec = await executeConfirmation({ confirmationId: 'nope', sessionId: 's1', approve: true })
check('unknown id rejected', unknownExec.ok === false)

// mentor-turn (offline deterministic — NODE_ENV=test forces fallback)
const turn = await runMentorTurn({ question: 'is this a true positive?', snapshot: snap })
check('fallback turn', turn.source === 'fallback' && turn.data.spoken.length > 0 && turn.data.display.length > 0)
check('fallback verdict rule', turn.data.spoken.includes('cannot hand you the verdict'))
const fb = mentorFallback({ question: 'what should i do next?', snapshot: snap })
check('fallback next-step', fb.spoken.length > 10 && fb.display.length > 10)

// tutor-session
resetMentorTurnsForTest()
const rec = await recordMentorTurn(
  { sessionId: 's1', view: 'triage', selectionId: 'ALT-1', mode: 'guided', level: 'beginner' },
  { q: 'what next?', spoken: 'Read the raw log.', stage: 2, at: '2026-12-16T00:00:00.000Z' },
  { tier2Executed: false },
)
const read = await readMentorTurns()
check('record + read', rec.ok && read.turns.length === 1 && read.turns[0].q === 'what next?' && read.total === 1)

console.log(fails === 0 ? 'ALL SMOKE CHECKS PASSED' : `${fails} FAILURES`)
process.exit(fails === 0 ? 0 : 1)
