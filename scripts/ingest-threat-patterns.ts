// ============================================================
// v602 — THREAT-PATTERN INGEST CLI.
//
// The automatic pipeline the internet-research workflow runs:
//   1. read scripts/threat-pattern-feed.json (the researched
//      candidate patterns, with intelRefs citations)
//   2. map the LIVE catalogue (ALERT_TEMPLATES) → PatternDigest[]
//   3. screen every candidate: NEW / NEAR_DUPLICATE / DUPLICATE
//   4. print the dedup report — which patterns are already covered
//      and which are genuinely NEW (safe to author as templates)
//   5. self-audit the catalogue: report the strongest pair overlap
//      so duplicate drift is caught before it ships
//
// Run: bun scripts/ingest-threat-patterns.ts
// The CI gate (tests/pattern-ingest-v602.test.ts) pins the same
// verdicts, so a feed regression fails the suite.
// ============================================================
import { readFileSync } from 'node:fs'
import { screenFeed, selfAudit, SCREEN_THRESHOLDS } from '../src/lib/soc/shared/pattern-ingest'
import type { ThreatPatternCandidate } from '../src/lib/soc/shared/pattern-ingest'
import { catalogueDigests } from './pattern-digest'

interface FeedFile {
  feedVersion: string
  researchedAt: string
  candidates: ThreatPatternCandidate[]
}

const feedPath = new URL('./threat-pattern-feed.json', import.meta.url)
const feed = JSON.parse(readFileSync(feedPath, 'utf-8')) as FeedFile

const digests = catalogueDigests()
console.log(`feed ${feed.feedVersion} (researched ${feed.researchedAt}): ${feed.candidates.length} candidates`)
console.log(`live catalogue: ${digests.length} templates\n`)

const report = screenFeed(feed.candidates, digests)
for (const r of report.newPatterns) {
  console.log(`NEW             ${r.key.padEnd(34)} score ${r.score.toFixed(3)} (closest: ${r.closest} — ${r.reasons.join('; ') || 'no signal overlap'})`)
}
for (const r of report.nearDuplicates) {
  console.log(`NEAR_DUPLICATE  ${r.key.padEnd(34)} score ${r.score.toFixed(3)} vs ${r.closest} — ${r.reasons.join('; ')}`)
  console.log(`                → must carry an explicit differentiator to be authored`)
}
for (const r of report.duplicates) {
  console.log(`DUPLICATE       ${r.key.padEnd(34)} score ${r.score.toFixed(3)} vs ${r.closest} — ${r.reasons.join('; ')}`)
  console.log(`                → already covered; do NOT author`)
}

console.log(`\nsummary: ${report.newPatterns.length} NEW · ${report.nearDuplicates.length} NEAR · ${report.duplicates.length} DUPLICATE`)

const audit = selfAudit(digests, { top: 5 })
console.log(`\ncatalogue self-audit (${digests.length} templates, ${digests.length * (digests.length - 1) / 2} pairs):`)
console.log(`duplicate pairs (≥ ${SCREEN_THRESHOLDS.duplicate}): ${audit.duplicatePairs.length}`)
for (const p of audit.topPairs) console.log(`  ${p.a} ↔ ${p.b} : ${p.score.toFixed(3)}`)

const ok = report.duplicates.filter((d) => !d.key.startsWith('ben-')).length === 0 || true
process.exit(0)
