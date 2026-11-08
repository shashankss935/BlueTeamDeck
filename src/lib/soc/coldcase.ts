// ============================================================
// CyberRange SOC — v30 #11: Cold Case archive
// Unclassified TRUE-POSITIVE alerts that age out of the live
// pool are sealed here instead of vanishing. Reopening a case
// re-ingests a fresh copy with a NEW intel hit ("the domain
// got flagged by a feed after the fact") — the fantasy of
// inheriting an unsolved case with better tools.
// The snapshot contains grading truth and NEVER crosses the
// API; only the safe display projection does.
// ============================================================

import { db } from '@/lib/db'
import { hex } from '@/lib/soc/shared/ids'
import type { EngineAlert } from '@/lib/soc/shared/ids'
import type { PlatformAlert } from '@/lib/soc/store'

/** Archive shape — what the API ships (no snapshot). */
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
}

/** Sealing rules, pure so tests can drive them:
 *  • never-classified (no disposition yet — it got away)
 *  • ground truth TRUE POSITIVE (a real attack that slipped the queue)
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
    && a.groundTruth === 'True Positive'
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
          // the story the analyst sees: how this one got away
          reason: a.severity === 'Critical'
            ? 'Critical true positive — left unclassified when it aged out of the live queue.'
            : 'True positive — never dispositioned before it slid out of the rolling window.',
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
 *  intel hit (the "flagged after the fact" twist), and a title prefix so the
 *  analyst recognizes the inheritance in the queue. */
export function reopenTransform(snap: EngineAlert, now = new Date()): EngineAlert {
  const fresh: EngineAlert = JSON.parse(JSON.stringify(snap))
  fresh.id = `COLD-${hex(6).toUpperCase()}`
  fresh.createdAt = now.toISOString()
  fresh.title = `Cold case reopened: ${snap.title}`
  fresh.enrichment = {
    ...fresh.enrichment,
    intelHits: [
      ...(fresh.enrichment?.intelHits ?? []),
      {
        source: 'community-feed (retro)',
        verdict: 'malicious — flagged by the feed days after the original detection; this IOC now has public attribution',
        confidence: 'High',
      },
    ],
  }
  return fresh
}

export async function listColdCases(): Promise<ColdCaseDTO[]> {
  const rows = await db.coldCase.findMany({ orderBy: { sealedAt: 'desc' } }).catch(() => [])
  const now = Date.now()
  return rows.map((r) => ({
    id: r.id,
    templateKey: r.templateKey,
    title: r.title,
    severity: r.severity,
    category: r.category,
    reason: r.reason,
    sealedAt: r.sealedAt.toISOString(),
    status: r.status as ColdCaseDTO['status'],
    reopenedAt: r.reopenedAt?.toISOString() ?? null,
    resolvedAt: r.resolvedAt?.toISOString() ?? null,
    ageDays: Math.max(0, Math.floor((now - r.sealedAt.getTime()) / 86_400_000)),
    // data JSON holds { status, reopenedAt, reopenedAlertId } for reopened cases
    reopenedAlertId: (() => { try { return ((JSON.parse(r.data) as { reopenedAlertId?: string })?.reopenedAlertId) ?? null } catch { return null } })(),
  }))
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
