// v197 AUDIT — exact gap map: every cert, every domain, depth + what's missing
const { CERT_EXAMS, certCoverage, certCoverageScore } = await import('../src/lib/soc/academy-cert-catalog')
const { ACADEMY_MODULES } = await import('../src/lib/soc/academy-modules')

console.log('=== COVERAGE SCORES ===')
for (const c of CERT_EXAMS) {
  const cov = certCoverage(c)
  const score = certCoverageScore(c)
  console.log(`${c.slug.padEnd(22)} ${String(score).padStart(3)}%  full ${cov.full}/${cov.total}`)
}

console.log('\n=== PARTIAL/GAP DOMAINS (the lessons to add) ===')
for (const c of CERT_EXAMS) {
  for (const d of c.domains) {
    if (d.depth !== 'full') {
      console.log(`${c.slug} [${c.readiness.level}] :: ${d.name} — depth=${d.depth}, modules=${d.modules.join(',') || 'NONE'}, topics=${(d.topics ?? []).join(' | ')}`)
    }
  }
}

console.log('\n=== MODULE/LESSON INVENTORY ===')
for (const [code, tx] of Object.entries(ACADEMY_MODULES)) {
  console.log(`${code}: ${tx.modules.length} modules, ${tx.modules.reduce((s, m) => s + m.lessons.length, 0)} lessons`)
}
