// sanity check: v124 band exports behave as designed
import {
  BAND_META, BANDS_BY_LEVEL, bandFor, buildBandProcess, buildProcess, mulberry32,
  type ExperienceBand,
} from '../src/lib/soc/interview-bank'

let fails = 0
const ok = (cond: boolean, msg: string) => { if (!cond) { fails++; console.log('FAIL:', msg) } }

// bandFor: valid values pass, unknown/cross-level fall back to level default
ok(bandFor('L1', 'junior') === 'junior', 'L1 junior passes')
ok(bandFor('L2', 'senior') === 'senior', 'L2 senior passes')
ok(bandFor('L3', 'mid') === 'mid', 'L3 mid passes')
ok(bandFor('L1', 'senior') === 'junior', 'cross-level L1 senior -> junior default')
ok(bandFor('L2', undefined) === 'mid', 'L2 missing -> mid default')
ok(bandFor('L3', 'garbage') === 'senior', 'L3 garbage -> senior default')
ok(bandFor('L1', 42) === 'junior', 'non-string -> default')

// BAND_META completeness
for (const b of ['junior', 'mid', 'senior'] as ExperienceBand[]) {
  ok(BAND_META[b].label.length > 0 && BAND_META[b].years.length > 0 && BAND_META[b].blurb.length > 40, `BAND_META.${b} filled`)
}

// buildBandProcess: structure identical to buildProcess, mix shifts by band
for (const level of ['L1', 'L2', 'L3'] as const) {
  for (const band of BANDS_BY_LEVEL[level]) {
    const p = buildBandProcess(level, 'standard', band, mulberry32(7))
    ok(p.rounds.length === 3, `${level}/${band}: 3 rounds`)
    ok(p.rounds.map((r) => r.kind).join() === 'knowledge,hands-on,capstone', `${level}/${band}: round kinds`)
    ok(new Set(p.questions.map((q) => q.id)).size === p.questions.length, `${level}/${band}: no dupes`)
    ok(p.questions.every((q) => q.level === level), `${level}/${band}: all questions level-correct`)
    ok(p.questions.length > 0, `${level}/${band}: non-empty`)
    // deterministic given the same seed
    const p2 = buildBandProcess(level, 'standard', band, mulberry32(7))
    ok(JSON.stringify(p.questions.map((q) => q.id)) === JSON.stringify(p2.questions.map((q) => q.id)), `${level}/${band}: seeded determinism`)
  }
}
// mid === default mix for a fixed seed
const mid = buildBandProcess('L2', 'deep', 'mid', mulberry32(3)).questions.map((q) => q.id)
const def = buildProcess('L2', 'deep', mulberry32(3)).questions.map((q) => q.id)
ok(JSON.stringify(mid) === JSON.stringify(def), 'mid band reproduces buildProcess exactly')

// junior leans easier, senior leans harder on the deep L2 lab+screen
const avgOrder = (qs: Array<{ difficulty: string }>) => qs.reduce((a, q) => a + (q.difficulty === 'basic' ? 0 : q.difficulty === 'intermediate' ? 1 : 2), 0) / qs.length
const jr = buildBandProcess('L2', 'deep', 'junior', mulberry32(9)).questions
const sr = buildBandProcess('L2', 'deep', 'senior', mulberry32(9)).questions
ok(avgOrder(jr) < avgOrder(sr), 'junior process leans easier than senior')

// rubricScoreBand: wraps, clamps, calibrates
import { rubricScore, rubricScoreBand } from '../src/lib/soc/interview-bank'
ok(rubricScoreBand(50, 'junior') === 54, 'junior +4')
ok(rubricScoreBand(50, 'mid') === 50, 'mid +0')
ok(rubricScoreBand(50, 'senior') === 46, 'senior -4')
ok(rubricScoreBand(99, 'junior') === 100, 'clamped at 100')
ok(rubricScoreBand(2, 'senior') === 0, 'clamped at 0')
ok(rubricScoreBand(Number.NaN, 'mid') === 0, 'NaN -> 0 defensively')

// readResume test gate (import fresh, NODE_ENV is 'test' under bun test)
process.env.NODE_ENV = 'test'
delete process.env.SOC_INTERVIEW_AI_TEST
const { readResume } = await import('../src/lib/soc/interview-resume-ai')
const r = await readResume('Jordan Reyes\nSOC Analyst II\n5+ years in incident response, Splunk, CISSP certified, threat hunting daily')
ok(r.mode === 'deterministic', 'readResume returns deterministic under NODE_ENV=test')
ok(r.profile.name === 'Jordan Reyes', 'readResume deterministic parse intact')

console.log(fails === 0 ? 'ALL SANITY CHECKS PASS' : `${fails} FAILURES`)
