// ============================================================
// BlueTeamDeck SOC Simulator — v190 CERT READINESS drills (SERVER-SIDE)
//
// Assembles a domain-weighted practice paper for an external
// certification (academy-cert-catalog.ts) from the REAL internal
// banks — never invents questions. For each blueprint domain the
// cert maps to internal topics (the topic strings the banks
// actually grade by); the paper's share of questions per domain
// follows the published blueprint weight (or equal share when the
// vendor publishes none).
//
// Delivery + grading reuse the exam route's stripped-question
// contract: GET /api/soc/academy/exam?cert=<slug> serves the paper
// with answers/explanations removed; POST grades it against the
// same bank under the score key exam:cert:<slug>.
// ============================================================

import type { SocExam, ExamQuestion } from './academy-types'
import { BASE_BANKS } from './academy-banks-server'
import { certBySlug, CERT_EXAMS, type CertExam } from './academy-cert-catalog'

/** knowledge questions of a bank, mapped to a domain via topic map */
function bankKnowledge(source: string): ExamQuestion[] {
  return (BASE_BANKS[source] ?? { questions: [] }).questions.filter((q) => !q.caseFile)
}

/** build the drill for one cert: domain-weighted draw from the source bank */
export function certReadinessPaper(slug: string): SocExam | undefined {
  const cert = certBySlug(slug)
  if (!cert) return undefined
  const { source, level } = cert.readiness
  const bank = BASE_BANKS[source]
  if (!bank) return undefined
  const knowledge = bankKnowledge(source)

  // resolve each blueprint domain to matching topics in the bank —
  // the topics live ON the catalog domain (verified bank strings, no
  // slug-keyed indirection that can drift)
  const resolved = cert.domains.map((d) => {
    const topics = (d.topics ?? []).filter((t) => knowledge.some((q) => q.topic === t))
    return { d, topics }
  })

  // domain share: blueprint weight (normalized) or equal share
  const weights = resolved.map((r) => r.d.weight ?? 0)
  const hasWeights = weights.some((w) => w > 0)
  const share = resolved.map((r, i) =>
    hasWeights ? (weights[i] || 100 / resolved.length) / 100 : 1 / resolved.length)

  // knowledge budget: level-pitched sizes matching the program's papers
  const KNOW = level === 'L1' ? 50 : level === 'L2' ? 60 : 60
  const perDomain = resolved.map((r, i) => ({
    domain: r.d,
    topics: r.topics,
    // at least 1 if any topic matches, otherwise 0
    n: r.topics.length ? Math.max(2, Math.round(KNOW * share[i])) : 0,
  }))

  // draw without replacement per domain (deterministic order: bank order)
  const used = new Set<number>()
  const picked: Array<{ q: ExamQuestion; domain: string }> = []
  for (const pd of perDomain) {
    const pool = knowledge
      .map((q, i) => ({ q, i }))
      .filter((x) => pd.topics.includes(x.q.topic) && !used.has(x.i))
    const take = Math.min(pd.n, pool.length)
    for (let k = 0; k < take; k++) {
      used.add(pool[k].i)
      picked.push({ q: pool[k].q, domain: pd.domain.name })
    }
  }

  // hands-on part: the bank's own cases (up to 10 — drills emphasize
  // knowledge; the real cases stay in the certification papers)
  const cases = bank.questions.filter((q) => q.caseFile).slice(0, level === 'L1' ? 5 : 8)
  const questions: ExamQuestion[] = picked.map((p) => p.q).concat(cases)

  const name = `${cert.vendor} ${cert.name.split('(')[0].trim()} Readiness Drill`
  return {
    id: `cert:${slug}` as SocExam['id'],
    name,
    difficulty: 'Hard',
    tier: level ?? 'L2',
    blurb: `${cert.name} blueprint drill — ${picked.length} knowledge questions drawn domain-weighted from the ${
      source === 'easy' ? 'SOC-101' : source === 'medium' ? 'SOC-201' : source === 'hard' ? 'SOC-301' : source === 'wire' ? 'NET-401' : source === 'cloud' ? 'CLOUD-401' : source === 'det' ? 'DET-401' : 'CTI-401'
    } bank plus ${cases.length} hands-on investigation cases. A readiness check, not the vendor's exam — but the domain mix mirrors the published blueprint.`,
    passPct: 0.7,
    xpPerCorrect: level === 'L1' ? 3 : level === 'L2' ? 5 : 8,
    questions,
  }
}

/** every cert drill available (for the UI list + audits) */
export function certReadinessList(): Array<{ slug: string; name: string; count: number; level: string }> {
  return CERT_EXAMS.map((c) => {
    const paper = certReadinessPaper(c.slug)
    return { slug: c.slug, name: c.name, count: paper?.questions.length ?? 0, level: c.readiness.level ?? 'L2' }
  })
}

export type { CertExam }
