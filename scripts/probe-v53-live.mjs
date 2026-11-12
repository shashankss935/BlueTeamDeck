// Live probe of the v53 surfaces on the running dev server.
// Confirms: career certs serve 110 questions with 10 investigation
// case files, specialists serve 45 with 5, zero answer-key leakage,
// and the SPA shell renders.
const BASE = 'http://localhost:3000'

async function probeExam(id, expTotal, expCases, expPass) {
  const r = await fetch(`${BASE}/api/soc/academy/exam?id=${id}`, { signal: AbortSignal.timeout(30000) })
  const j = await r.json()
  const cases = j.questions.filter((q) => q.caseFile).length
  const leaks = j.questions.filter((q) => 'answer' in q || 'explain' in q).length
  const badCases = j.questions.filter((q) => q.caseFile && (!q.caseFile.scenario || !q.caseFile.artifacts?.length)).length
  const ok = r.status === 200 && j.total === expTotal && j.passMark === expPass
    && cases === expCases && leaks === 0 && badCases === 0 && Array.isArray(j.topics)
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: total=${j.total}/${expTotal} passMark=${j.passMark}/${expPass} caseFiles=${cases}/${expCases} leaks=${leaks} badCases=${badCases} topics=${j.topics.length}`)
  console.log(`     inv topics: ${j.topics.filter((t) => String(t).startsWith('Investigation —')).length}`)
  return ok
}

let all = true
all = (await probeExam('easy', 110, 10, 77)) && all
all = (await probeExam('medium', 110, 10, 77)) && all
all = (await probeExam('hard', 110, 10, 77)) && all
all = (await probeExam('wire', 45, 5, 32)) && all
all = (await probeExam('cloud', 45, 5, 32)) && all
all = (await probeExam('det', 45, 5, 32)) && all
all = (await probeExam('cti', 45, 5, 32)) && all

// SPA shell renders
const page = await fetch(BASE + '/', { signal: AbortSignal.timeout(30000) })
const html = await page.text()
const shellOk = page.status === 200 && html.includes('id="__next"') || html.includes('__next')
console.log(`${page.status === 200 ? 'PASS' : 'FAIL'} SPA shell: ${page.status}, ${html.length} bytes`)

// POST grading contract at the new length
const post = await fetch(`${BASE}/api/soc/academy/exam`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ id: 'cti', answers: new Array(45).fill(-1) }),
  signal: AbortSignal.timeout(30000),
})
const pj = await post.json()
const postOk = post.status === 200 && pj.ok && pj.total === 45 && pj.score === 0 && pj.results.length === 45
console.log(`${postOk ? 'PASS' : 'FAIL'} POST grading: status=${post.status} ok=${pj.ok} total=${pj.total} score=${pj.score}`)

console.log(all && postOk && page.status === 200 ? '\nALL LIVE PROBES GREEN' : '\nSOME PROBES FAILED')
process.exit(all && postOk && page.status === 200 ? 0 : 1)
