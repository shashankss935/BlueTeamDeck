// Lightweight Academy track metadata for non-Academy views (Training Lab,
// Career Progress, SIEM Terminal) so they never pull the 3+ MB enriched
// curriculum chunk into their bundles. Parity with ACADEMY_TRACKS is pinned
// by tests/module-loading-and-lag.test.ts.

export interface AcademyTrackMeta {
  code: string
  name: string
  lessonCount: number
}

export const ACADEMY_TRACK_META: readonly AcademyTrackMeta[] = [
  { code: 'SOC-101', name: 'SOC Analyst Level 1 — Foundations', lessonCount: 36 },
  { code: 'SOC-201', name: 'SOC Analyst Level 2 — Investigation & Response', lessonCount: 26 },
  { code: 'SOC-301', name: 'SOC Analyst Level 3 — Hunting, Forensics & Detection Engineering', lessonCount: 26 },
  { code: 'NET-401', name: 'Networking Mastery for SOC Analysts', lessonCount: 30 },
  { code: 'CLOUD-401', name: 'Cloud & Identity Security Operations', lessonCount: 20 },
  { code: 'DET-401', name: 'Detection Engineering & Threat Content', lessonCount: 19 },
  { code: 'CTI-401', name: 'Cyber Threat Intelligence Analyst', lessonCount: 18 },
] as const

export const TOTAL_LESSONS_META = ACADEMY_TRACK_META.reduce((s, t) => s + t.lessonCount, 0)

export function trackNameByCode(code: string): string | undefined {
  return ACADEMY_TRACK_META.find((t) => t.code === code)?.name
}
