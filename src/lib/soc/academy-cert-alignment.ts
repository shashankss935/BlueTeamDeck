// ============================================================
// BlueTeamDeck SOC Simulator — v194 CERT-COURSE ALIGNMENT
//
// The learn-model upgrade, corrected per the learner's intent:
// the CORE courses are the learn model. Every chapter of every
// course carries the certifications that chapter's craft serves,
// at the rung (L1/L2/L3) it serves them — so completing the
// course at its levels is SUFFICIENT for the certs it covers.
//
// This file maps module ids → cert slugs + rung. It is CLIENT-SAFE
// (no answer data) and derived from CERT_EXAMS' domain coverage:
// a module serves a cert when the cert's blueprint references it
// (modules array). The rung comes from the cert's own readiness
// level — the level the exam sits at.
//
// v193's separate CERT-* course shells are retired: the same
// alignment now rides ON the core courses (CourseCard cert chips,
// chapter rows in the studio, Cert Prep deep-links into core
// lessons, Exam Center cert coverage).
// ============================================================
import { CERT_EXAMS, type CertExam } from './academy-cert-catalog'

export type CertRung = 'L1' | 'L2' | 'L3'

/** One certification a module serves, at the rung it serves it. */
export interface ModuleCert {
  slug: string
  /** display name, e.g. 'CompTIA Network+ (N10-009)' */
  name: string
  /** the rung of the exam (from its readiness level) */
  rung: CertRung
}

/** Module id → the certs that module's craft serves. */
const MODULE_CERTS: Record<string, ModuleCert[]> = {}
const TRACK_CERTS: Record<string, ModuleCert[]> = {}
const MODULE_BY_ID = new Map<string, { track: string; certs: ModuleCert[] }>()

function buildIndex(): void {
  if (MODULE_BY_ID.size > 0) return
  for (const exam of CERT_EXAMS as CertExam[]) {
    const rung = (exam.readiness.level ?? 'L2') as CertRung
    const entry: ModuleCert = { slug: exam.slug, name: exam.name, rung }
    for (const trackCode of exam.tracks) {
      const list = (TRACK_CERTS[trackCode] ??= [])
      if (!list.some((c) => c.slug === exam.slug)) list.push(entry)
    }
    for (const domain of exam.domains) {
      for (const moduleId of domain.modules) {
        const list = (MODULE_CERTS[moduleId] ??= [])
        if (!list.some((c) => c.slug === exam.slug)) list.push(entry)
        // the track a module belongs to (module ids embed the track)
        MODULE_BY_ID.set(moduleId, {
          track: trackCodeFromModuleId(moduleId, exam.tracks),
          certs: MODULE_CERTS[moduleId] ?? [],
        })
      }
    }
  }
}

/** soc101-m2 → 'SOC-101' (the track the module id belongs to). */
function trackCodeFromModuleId(moduleId: string, tracks: string[]): string {
  const prefix = moduleId.split('-')[0] ?? ''
  if (prefix === 'soc101') return 'SOC-101'
  if (prefix === 'soc201') return 'SOC-201'
  if (prefix === 'soc301') return 'SOC-301'
  if (prefix === 'net401') return 'NET-401'
  if (prefix === 'cloud401') return 'CLOUD-401'
  if (prefix === 'det401') return 'DET-401'
  if (prefix === 'cti401') return 'CTI-401'
  // unknown prefix (e.g. a module id from a splice layer): the cert's
  // first track is the honest answer
  return tracks[0] ?? 'SOC-101'
}

/** The certs a module's craft serves (empty array when none are mapped). */
export function certsForModule(moduleId: string): ModuleCert[] {
  buildIndex()
  return MODULE_CERTS[moduleId] ?? []
}

/** The certs a core course serves, deduped, rung-labeled. */
export function certsForTrack(trackCode: string): ModuleCert[] {
  buildIndex()
  return TRACK_CERTS[trackCode] ?? []
}

/** All modules across the seven courses that serve this cert slug. */
export function modulesForCert(slug: string): Array<{ id: string; track: string; rung: CertRung }> {
  buildIndex()
  const out: Array<{ id: string; track: string; rung: CertRung }> = []
  for (const [id, info] of Object.entries(MODULE_CERTS)) {
    const hit = info.find((c) => c.slug === slug)
    if (hit) out.push({ id, track: MODULE_BY_ID.get(id)?.track ?? 'SOC-101', rung: hit.rung })
  }
  // keep blueprint order: walk the cert's domains in sequence
  const exam = CERT_EXAMS.find((c) => c.slug === slug)
  const order: string[] = exam ? exam.domains.flatMap((d) => d.modules) : []
  out.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  return out
}

/** The rung an exam sits at (from its readiness level). */
export function certRung(slug: string): CertRung | undefined {
  const exam = CERT_EXAMS.find((c) => c.slug === slug)
  if (!exam) return undefined
  return (exam.readiness.level ?? 'L2') as CertRung
}

/**
 * v194: which real-world certifications an INTERNAL exam's course proves
 * knowledge toward, grouped by rung — for the Exam Center's coverage line.
 * The internal paper certifies the course; the real certs listed are the
 * ones whose blueprints that course's chapters carry (readiness drills
 * then drill each cert's own blueprint — Cert Prep runs those).
 */
export function certCoverageForExamId(examId: string): { track: string; certs: ModuleCert[] } | undefined {
  const TRACK_FOR_EXAM: Record<string, string> = {
    easy: 'SOC-101', medium: 'SOC-201', hard: 'SOC-301',
    wire: 'NET-401', cloud: 'CLOUD-401', det: 'DET-401', cti: 'CTI-401',
  }
  const track = TRACK_FOR_EXAM[examId]
  if (!track) return undefined
  return { track, certs: certsForTrack(track) }
}

