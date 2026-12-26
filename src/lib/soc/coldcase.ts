// ============================================================
// CyberRange SOC — v30 #11: Cold Case archive
// Unclassified alerts that age out of the live pool are sealed
// here instead of vanishing.
//
// v216 BATCH 4 — MIXED VERDICTS, HONEST DRAWER: the archive seals
// whatever the shift never finished — true positives, benign-true
// positives and false positives alike. Presence in the drawer NEVER
// implies a verdict: the learner inherits an UNFINISHED alert, and
// the grading truth stays inside the server-only snapshot until the
// reopened copy is classified. Reopening re-ingests a fresh copy with
// a NEW intel hit ("the domain got flagged by a feed after the
// fact") — the fantasy of inheriting an unsolved case with better
// tools. The snapshot contains grading truth and NEVER crosses the
// API; only the safe display projection does.
// ============================================================

import { db } from '@/lib/db'
import { hex } from '@/lib/soc/shared/ids'
import type { EngineAlert } from '@/lib/soc/shared/ids'
import type { PlatformAlert } from '@/lib/soc/store'
import { coldCaseSeeds } from '@/lib/soc/shared/case-seeds'

/** Archive shape — what the API ships (no snapshot, NO verdict). */
export interface ColdCaseDTO {
  id: string
  templateKey: string
  title: string
  severity: string
  category: string
  reason: string
  sealedAt: string
  status: 'cold' | 'reopened' | 'resolved'
  reopenedAt: string | null
  resolvedAt: string | null
  ageDays: number
  /** v33: the alert id of the reopened copy in the live queue (deep-link) */
  reopenedAlertId?: string | null
  /** v216 BATCH 4: the seat/estate lane chips — extracted from the
   *  server-side snapshot, verdict-free by construction. */
  tierBand?: 'L1' | 'L2' | 'L3_BASIC' | 'L3_DEEP' | null
  estate?: string | null
}

/** Sealing rules, pure so tests can drive them:
 *  • never-classified (no disposition yet — the shift never finished
 *    looking; the verdict is still unknown TO THE ANALYST)
 *  • ANY ground truth — mixed-verdict drawer: TP, BTP and FP cases
 *    all haunt a real SOC, and presence must never imply a verdict
 *  • Critical/High first — the cases that actually haunt a SOC
 *  • one open case per template (a drawer of five port-scans teaches nothing)
 *  • capped archive (oldest sealed cases beyond the cap are released). */
export const COLD_CASE_CAP = 12

export interface SealInput {
  id: string
  title: string
  templateKey?: string
  severity: string
  category?: string
  classification?: string
  groundTruth: string
  createdAt: string
}

/** Pure filter: which evicted alerts are worth sealing. */
export function sealCandidates<T extends SealInput>(evicted: T[]): T[] {
  return evicted.filter((a) =>
    !a.classification
    && !!a.templateKey,
  )
}

/** Pure priority: Critical > High > rest, oldest first within a tier. */
export function rankForSeal(a: SealInput): number {
  const sev = a.severity === 'Critical' ? 0 : a.severity === 'High' ? 1 : 2
  return sev * 1e13 + Date.parse(a.createdAt || '0') // stable, testable
}

export async function sealColdCases(evicted: PlatformAlert[]): Promise<number> {
  const cands = sealCandidates(evicted)
  if (!cands.length) return 0
  cands.sort((a, b) => rankForSeal(a) - rankForSeal(b))
  const existing = await db.coldCase.findMany({
    where: { status: { in: ['cold', 'reopened'] } },
    select: { templateKey: true, sealedAt: true },
  }).catch(() => [] as Array<{ templateKey: string; sealedAt: Date }>)
  const openKeys = new Set(existing.map((c) => c.templateKey))
  let sealed = 0
  for (const a of cands) {
    if (sealed + openKeys.size >= COLD_CASE_CAP) break
    if (openKeys.has(a.templateKey!)) continue
    openKeys.add(a.templateKey!)
    try {
      await db.coldCase.create({
        data: {
          templateKey: a.templateKey!,
          title: a.title,
          severity: a.severity,
          category: a.category ?? 'Uncategorized',
          // Neutral story — never leak ground truth before triage
          reason: a.severity === 'Critical'
            ? 'Critical alert — aged out of the live queue before final disposition.'
            : 'Unresolved alert — aged out of the rolling window before final disposition.',
          snapshot: JSON.stringify(alertToSnapshot(a)),
        },
      })
      sealed += 1
    } catch (e) {
      console.error('[coldcase] seal failed', e)
    }
  }
  // release the oldest cold cases beyond the cap (reopened/resolved are kept)
  if (existing.length + sealed > COLD_CASE_CAP) {
    const overflow = await db.coldCase.findMany({
      where: { status: 'cold' },
      orderBy: { sealedAt: 'asc' },
    }).catch(() => [])
    const drop = overflow.slice(0, existing.length + sealed - COLD_CASE_CAP)
    for (const c of drop) {
      await db.coldCase.delete({ where: { id: c.id } }).catch(() => { /* gone already */ })
    }
  }
  return sealed
}

/** Strip live-queue state — the snapshot is the pure detection payload. */
export function alertToSnapshot(a: PlatformAlert): EngineAlert {
  const { status, triageNotes, timeline, viewedTabs, peerOpened, checklistDone, containment, ...rest } = a
  void status; void triageNotes; void timeline; void viewedTabs; void peerOpened; void checklistDone; void containment
  return rest as EngineAlert
}

/** Pure transform: the reopened copy — fresh id, fresh creation time, a NEW
 *  retrospective intel note (neutral — never spoils ground truth), and a
 *  title prefix so the analyst recognizes the inheritance in the queue. */
export function reopenTransform(snap: EngineAlert, now = new Date()): EngineAlert {
  const fresh: EngineAlert = JSON.parse(JSON.stringify(snap))
  fresh.id = `COLD-${hex(6).toUpperCase()}`
  fresh.createdAt = now.toISOString()
  fresh.title = `Cold case reopened: ${snap.title}`
  const isMal = snap.groundTruth === 'True Positive'
  fresh.enrichment = {
    ...fresh.enrichment,
    intelHits: [
      ...(fresh.enrichment?.intelHits ?? []),
      {
        source: 'community-feed (retro)',
        verdict: isMal
          ? 'retrospective telemetry match — review indicators and corroborating logs before disposition'
          : 'retrospective telemetry note — verify ownership and authorization before disposition',
        confidence: 'Medium',
      },
    ],
  }
  return fresh
}

/** v216 BATCH 4: seed the drawer when it has never held a case — six
 *  mixed-verdict exemplars (2 TP / 2 BTP / 2 FP) built from real
 *  templates, so reopening + grading work exactly like a live seal.
 *  Idempotent by count; a live-sealed case instantly disables it. */
export async function seedColdCases(now = new Date()): Promise<number> {
  const existing = await db.coldCase.count().catch(() => -1)
  if (existing !== 0) return 0
  const seeds = coldCaseSeeds(now)
  let n = 0
  for (const s of seeds) {
    try {
      await db.coldCase.create({
        data: {
          templateKey: s.templateKey,
          title: s.title,
          severity: s.severity,
          category: s.category,
          reason: s.reason,
          snapshot: JSON.stringify(s.snapshot),
          sealedAt: new Date(now.getTime() - s.sealedDaysAgo * 86_400_000),
        },
      })
      n++
    } catch (e) {
      console.error('[coldcase] seed failed', e)
    }
  }
  return n
}

export async function listColdCases(): Promise<ColdCaseDTO[]> {
  // v216 BATCH 4: the demonstrable drawer — seed once when empty.
  await seedColdCases()
  const rows = await db.coldCase.findMany({ orderBy: { sealedAt: 'desc' } }).catch(() => [])
  const now = Date.now()
  return rows.map((r) => {
    // v216 BATCH 4: lane chips from the snapshot — the ONLY fields read
    // out of it (both are learner-visible already on live alerts; the
    // grading truth inside the snapshot stays server-side).
    let tierBand: ColdCaseDTO['tierBand'] = null
    let estate: ColdCaseDTO['estate'] = null
    try {
      const snap = JSON.parse(r.snapshot) as { tierBand?: ColdCaseDTO['tierBand']; companyEstate?: string }
      tierBand = snap?.tierBand ?? null
      estate = snap?.companyEstate ?? null
    } catch { /* corrupt snapshot — the chips simply stay hidden */ }
    return {
      id: r.id,
      templateKey: r.status === 'resolved' ? r.templateKey : '',
      title: r.title,
      severity: r.severity,
      category: r.category,
      reason: r.reason.replace(/\b(true positive|false positive|benign true positive)\b/gi, 'unresolved alert'),
      sealedAt: r.sealedAt.toISOString(),
      status: r.status as ColdCaseDTO['status'],
      reopenedAt: r.reopenedAt?.toISOString() ?? null,
      resolvedAt: r.resolvedAt?.toISOString() ?? null,
      ageDays: Math.max(0, Math.floor((now - r.sealedAt.getTime()) / 86_400_000)),
      tierBand,
      estate,
      reopenedAlertId: r.reopenedAlertId ?? null,
    }
  })
}

/** Reopen: transform the stored snapshot, re-ingest it into the live queue and
 *  link the case to the new alert id (classification resolves the case). */
export async function reopenColdCase(id: string, ingest: (a: EngineAlert) => { stored: boolean; alert: unknown }): Promise<{ ok: boolean; alertId?: string; message: string }> {
  const row = await db.coldCase.findUnique({ where: { id } }).catch(() => null)
  if (!row) return { ok: false, message: 'Case not found' }
  if (row.status === 'reopened') return { ok: false, message: 'This case is already open in the queue' }
  if (row.status === 'resolved') return { ok: false, message: 'This case is already resolved' }
  let snap: EngineAlert
  try {
    snap = JSON.parse(row.snapshot) as EngineAlert
  } catch {
    return { ok: false, message: 'Case evidence is corrupted — it cannot be reopened' }
  }
  const fresh = reopenTransform(snap)
  const { stored } = ingest(fresh)
  if (!stored) return { ok: false, message: 'Could not re-ingest the case evidence' }
  await db.coldCase.update({
    where: { id },
    data: { status: 'reopened', reopenedAt: new Date(), reopenedAlertId: fresh.id },
  }).catch(() => { /* best-effort link */ })
  return { ok: true, alertId: fresh.id, message: 'Cold case reopened — fresh intel attached, the alert is back at the top of the queue.' }
}
