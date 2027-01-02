// ============================================================
// Per-track lazy loader for the Academy curriculum.
// Dynamically imports only the requested track's raw lessons,
// enrichment overlay, currency upgrade, and late additions —
// avoiding downloading all 7 courses (~3 MB) when opening one.
// Server routes and full-catalog audits continue using
// academy-curriculum.ts (single source of truth).
// ============================================================
import type { AcademyTrack } from './academy-types'
import type { TrackEnrichment } from './academy-enrich'
import type { TrackUpgrade } from './academy-upgrade/types'
import { attachLessonGlossary } from './academy-glossary-terms'
import { EXAM_READINESS_SECTIONS } from './academy-exam-readiness-overlay'

type TrackLoader = () => Promise<{
  track: AcademyTrack
  enrich: TrackEnrichment
  upgrade: TrackUpgrade
  late: TrackEnrichment
}>

const LOADERS: Record<string, TrackLoader> = {
  'SOC-101': async () => {
    const [t, e, u, m0, w] = await Promise.all([
      import('./academy-curriculum-l1'),
      import('./academy-enrich-l1'),
      import('./academy-upgrade/soc-101'),
      import('./academy-enrich-m0'),
      import('./academy-enrich-wave'),
    ])
    return { track: t.L1_TRACK, enrich: e.L1_ENRICH, upgrade: u.SOC101_UPGRADE, late: { ...m0.M0_ENRICH, ...w.SOC101_WAVE_ENRICH } }
  },
  'SOC-201': async () => {
    const [t, e, u, w] = await Promise.all([
      import('./academy-curriculum-l2'),
      import('./academy-enrich-l2'),
      import('./academy-upgrade/soc-201'),
      import('./academy-enrich-wave'),
    ])
    return { track: t.L2_TRACK, enrich: e.L2_ENRICH, upgrade: u.SOC201_UPGRADE, late: w.SOC201_WAVE_ENRICH }
  },
  'SOC-301': async () => {
    const [t, e, u, w] = await Promise.all([
      import('./academy-curriculum-l3'),
      import('./academy-enrich-l3'),
      import('./academy-upgrade/soc-301'),
      import('./academy-enrich-wave'),
    ])
    return { track: t.L3_TRACK, enrich: e.L3_ENRICH, upgrade: u.SOC301_UPGRADE, late: w.SOC301_WAVE_ENRICH }
  },
  'NET-401': async () => {
    const [t, e, u, w] = await Promise.all([
      import('./academy-curriculum-net'),
      import('./academy-enrich-net'),
      import('./academy-upgrade/net-401'),
      import('./academy-enrich-wave'),
    ])
    return { track: t.NET_TRACK, enrich: e.NET_ENRICH, upgrade: u.NET401_UPGRADE, late: w.NET401_WAVE_ENRICH }
  },
  'CLOUD-401': async () => {
    const [t, e, u, w] = await Promise.all([
      import('./academy-curriculum-cloud'),
      import('./academy-enrich-cloud'),
      import('./academy-upgrade/cloud-401'),
      import('./academy-enrich-wave'),
    ])
    return { track: t.CLOUD_TRACK, enrich: e.CLOUD_ENRICH, upgrade: u.CLOUD401_UPGRADE, late: w.CLOUD401_WAVE_ENRICH }
  },
  'DET-401': async () => {
    const [t, e, u, w] = await Promise.all([
      import('./academy-curriculum-det'),
      import('./academy-enrich-det'),
      import('./academy-upgrade/det-401'),
      import('./academy-enrich-wave'),
    ])
    return { track: t.DET_TRACK, enrich: e.DET_ENRICH, upgrade: u.DET401_UPGRADE, late: w.DET401_WAVE_ENRICH }
  },
  'CTI-401': async () => {
    const [t, e, u, w] = await Promise.all([
      import('./academy-curriculum-cti'),
      import('./academy-enrich-cti'),
      import('./academy-upgrade/cti-401'),
      import('./academy-enrich-wave'),
    ])
    return { track: t.CTI_TRACK, enrich: e.CTI_ENRICH, upgrade: u.CTI401_UPGRADE, late: w.CTI401_WAVE_ENRICH }
  },
}

const ENRICH_FIELDS = ['intro', 'prereqs', 'baseline', 'evidence', 'interview', 'refs', 'summary'] as const

function mergeEnrich(track: AcademyTrack, enrich: TrackEnrichment): AcademyTrack {
  const lessons = track.lessons.map((l) => {
    const e = enrich[l.id]
    if (!e) return l
    const src = e as unknown as Record<string, unknown>
    const patch: Record<string, unknown> = {}
    for (const f of ENRICH_FIELDS) {
      if (src[f] !== undefined) patch[f] = src[f]
    }
    return { ...l, ...patch }
  })
  return { ...track, lessons }
}

const cache = new Map<string, AcademyTrack>()
const inflight = new Map<string, Promise<AcademyTrack | null>>()

/** Load and assemble a single enriched AcademyTrack on demand (cached). */
export async function loadAcademyTrack(code: string): Promise<AcademyTrack | null> {
  if (cache.has(code)) return cache.get(code)!
  const loader = LOADERS[code]
  if (!loader) return null
  if (inflight.has(code)) return inflight.get(code)!

  const DEPTH_LOADERS: Record<string, () => Promise<{ lessons: AcademyTrack['lessons'] }>> = {
    'SOC-101': async () => ({ lessons: (await import('./academy-depth/soc-101')).DEPTH_SOC101_LESSONS }),
    'SOC-201': async () => ({ lessons: (await import('./academy-depth/soc-201')).DEPTH_SOC201_LESSONS }),
    'SOC-301': async () => ({ lessons: [...(await import('./academy-depth/soc-301')).DEPTH_SOC301_LESSONS, ...(await import('./academy-depth/depth2')).DEPTH2_SOC301_LESSONS] }),
    'NET-401': async () => ({ lessons: (await import('./academy-depth/net-401')).DEPTH_NET401_LESSONS }),
    'CLOUD-401': async () => ({ lessons: [...(await import('./academy-depth/cloud-401')).DEPTH_CLOUD401_LESSONS, ...(await import('./academy-depth/depth2')).DEPTH2_CLOUD401_LESSONS] }),
    'DET-401': async () => ({ lessons: (await import('./academy-depth/depth2')).DEPTH2_DET401_LESSONS }),
    'CTI-401': async () => ({ lessons: [...(await import('./academy-depth/cti-401')).DEPTH_CTI401_LESSONS, ...(await import('./academy-depth/depth2')).DEPTH2_CTI401_LESSONS] }),
  }
  const p = Promise.all([loader(), DEPTH_LOADERS[code]?.() ?? Promise.resolve({ lessons: [] }), import('./academy-lesson-sequence')])
    .then(([{ track, enrich, upgrade, late }, depth, sequence]) => {
      const base = mergeEnrich(track, enrich)
      const upgradedLessons = base.lessons.map((l) => {
        const c = upgrade.currency[l.id]
        return c ? { ...l, sections: [...l.sections, { h: c.h, md: c.md }] } : l
      })
      const withNew = mergeEnrich({ ...base, lessons: [...upgradedLessons, ...upgrade.newLessons] }, late)
      // Sequence layer (2027-01-02): wire ghost lessons in, retire
      // thin depth duplicates, topical order — same as curriculum.ts,
      // then late enrichment for the wired lessons.
      const sequenced = sequence.applyLessonSequence([{ ...withNew, lessons: [...withNew.lessons, ...depth.lessons] }])[0]!
      const withDepth = mergeEnrich(sequenced, late).lessons
      const readiness = EXAM_READINESS_SECTIONS[code]
      const finalLessons = readiness
        ? withDepth.map((l) =>
            l.id === readiness.lessonId && !l.sections.some((s) => s.h === readiness.section.h)
              ? { ...l, sections: [...l.sections, readiness.section] }
              : l,
          )
        : withDepth
      const honest = sequence.honestMinutes([{ ...withNew, lessons: finalLessons }])[0]!
      attachLessonGlossary(honest.lessons)
      const assembled: AcademyTrack = honest
      cache.set(code, assembled)
      inflight.delete(code)
      return assembled
    })
    .catch((err) => {
      inflight.delete(code)
      throw err
    })

  inflight.set(code, p)
  return p
}

export function clearAcademyTrackCache(): void {
  cache.clear()
  inflight.clear()
}
