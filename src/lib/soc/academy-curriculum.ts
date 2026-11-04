// ============================================================
// CyberRange SOC — Academy curriculum barrel
// 3 career tracks (L1 Foundations → L2 Investigation → L3 Hunting)
// + 1 specialist elective (NET-401 Networking Mastery).
// No per-lesson quizzes, no per-track exams — the three
// certification exams (easy / medium / hard) live in academy-exams.ts
// ============================================================
import type { AcademyTrack } from './academy-types'
import { L1_TRACK } from './academy-curriculum-l1'
import { L2_TRACK } from './academy-curriculum-l2'
import { L3_TRACK } from './academy-curriculum-l3'
import { NET_TRACK } from './academy-curriculum-net'

export const ACADEMY_TRACKS: AcademyTrack[] = [L1_TRACK, L2_TRACK, L3_TRACK, NET_TRACK]

export const TOTAL_LESSONS = ACADEMY_TRACKS.reduce((s, t) => s + t.lessons.length, 0)

export const TOTAL_MINUTES = ACADEMY_TRACKS.reduce(
  (s, t) => s + t.lessons.reduce((n, l) => n + l.mins, 0),
  0,
)

export function trackByCode(code: string): AcademyTrack | undefined {
  return ACADEMY_TRACKS.find((t) => t.code === code)
}
