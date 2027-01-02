// ============================================================
// v197 ghost-lesson retirement (2027-01-02 counts-quality fix):
// every lesson formerly in this file was unreachable dead code
// duplicating a core lesson; they were retired (unique points
// merged into core lessons via academy-lesson-sequence.ts
// section additions) rather than wired in to bloat the count.
// No lessons remain here — ghost count for this file is zero.
// ============================================================
import type { TrackLesson, LessonInsertion } from './v197-index'

export const V197_RETIRED_LESSONS: TrackLesson[] = []
export const V197_RETIRED_INSERTION: LessonInsertion[] = []
