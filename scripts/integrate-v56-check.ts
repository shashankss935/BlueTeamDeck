// v56 integration probe: verify the upgrade layer merged cleanly.
import { ACADEMY_TRACKS, TOTAL_LESSONS, trackByCode } from '../src/lib/soc/academy-curriculum'
import { trackExtras } from '../src/lib/soc/academy-modules'
import { lessonQuiz, rewindQuiz } from '../src/lib/soc/academy-quiz-bank'
import { UPGRADES } from '../src/lib/soc/academy-upgrade'

let fail = 0
const check = (ok: boolean, msg: string) => {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + msg)
  if (!ok) fail++
}

const newIds = UPGRADES.flatMap((u) => u.newLessons.map((l) => l.id))
check(TOTAL_LESSONS === 152 + 14, `TOTAL_LESSONS = ${TOTAL_LESSONS} (expected 166)`)

for (const t of ACADEMY_TRACKS) {
  const up = UPGRADES.find((u) => u.trackCode === t.code)!
  // currency: every pre-existing lesson's LAST section is the '2026 reality check' block
  const cur = t.lessons.filter((l) => !newIds.includes(l.id))
  const bad = cur.filter((l) => {
    const last = l.sections[l.sections.length - 1]
    return !last || last.h !== '2026 reality check' || last.md.length < 400
  })
  check(bad.length === 0, `${t.code}: currency block appended to ${cur.length} lessons (missing/short: ${bad.map((l) => l.id).join(',') || 'none'})`)
  // new lessons present at the end
  const tail = t.lessons.slice(-2).map((l) => l.id)
  check(up.newLessons.every((l) => tail.includes(l.id)), `${t.code}: new lessons at tail [${tail.join(',')}]`)
  // module slots cover every lesson (the invariant from v55 must still hold)
  const mods = trackExtras(t.code)?.modules ?? []
  const slots = new Set(mods.flatMap((m) => m.lessonIds))
  const missing = t.lessons.filter((l) => !slots.has(l.id))
  check(missing.length === 0, `${t.code}: module slots cover ${t.lessons.length}/${t.lessons.length} lessons (missing: ${missing.map((l) => l.id).join(',') || 'none'})`)
  check(mods.some((m) => m.id === up.newModule.id), `${t.code}: upgrade module ${up.newModule.id} registered`)
  // new lessons have KC banks, new module has a rewind
  for (const nl of up.newLessons) {
    const q = lessonQuiz(nl.id)
    check(!!q && q.questions.length === 5, `${t.code}: lessonQuiz(${nl.id}) = ${q ? q.questions.length : 'MISSING'} questions`)
  }
  const rw = rewindQuiz(up.newModule.id)
  check(!!rw && rw.questions.length === 5, `${t.code}: rewindQuiz(${up.newModule.id}) = ${rw ? rw.questions.length : 'MISSING'} questions`)
  // new-lesson quiz answer sanity
  for (const q of [...up.newQuiz, up.newRewind]) {
    for (const [i, qu] of q.questions.entries()) {
      if (qu.options.length !== 4 || qu.answer < 0 || qu.answer > 3 || !qu.explain) { check(false, `${t.code}: bad question ${q.id}[${i}]`); break }
    }
  }
  // killChain + mins sanity on new lessons
  for (const nl of up.newLessons) {
    check(!!nl.killChain?.length && nl.mins >= 10 && nl.mins <= 25 && (nl.worked?.steps.length ?? 0) >= 5 && !!nl.practice && !!nl.takeaway,
      `${t.code}: ${nl.id} structure (mins ${nl.mins}, killChain ${nl.killChain?.length ?? 0}, steps ${nl.worked?.steps.length ?? 0})`)
  }
}

// global id uniqueness
const all = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => l.id))
check(new Set(all).size === all.length, `lesson ids globally unique (${all.length})`)

// sources: https only; duplicates rejected within a track, allowed across tracks
for (const u of UPGRADES) {
  check(u.sources.every((s) => s.startsWith('https://')), `${u.trackCode}: sources https`)
  check(new Set(u.sources).size === u.sources.length, `${u.trackCode}: ${u.sources.length} sources unique within track`)
}

console.log(fail === 0 ? 'ALL INTEGRATION CHECKS PASSED' : `${fail} FAILURES`)
process.exit(fail === 0 ? 0 : 1)
