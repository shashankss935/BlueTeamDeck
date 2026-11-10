// Report enrichment gaps per lesson (baseline rows <3, interview <3, thin summary, cross-course prereqs)
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
for (const t of ACADEMY_TRACKS) {
  for (const l of t.lessons) {
    const gaps: string[] = []
    const bl = l.baseline?.length ?? 0
    const iv = l.interview?.length ?? 0
    if (bl > 0 && bl < 3) gaps.push(`baseline +${3 - bl}`)
    if (iv > 0 && iv < 3) gaps.push(`interview +${3 - iv}`)
    if (l.summary && l.summary.keyPoints.length < 3) gaps.push(`keyPoints +${3 - l.summary.keyPoints.length}`)
    const xp = (l.prereqs ?? []).filter((p) => /^[a-z]+-\d+$/.test(p) && !t.lessons.some((x) => x.id === p))
    if (xp.length) gaps.push(`crossCoursePrereq:${xp.join(',')}`)
    if (gaps.length) console.log(`${t.code} ${l.id} (${l.title.slice(0, 45)}): ${gaps.join(', ')}`)
  }
}
