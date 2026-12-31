// ============================================================
// v60 P1.6 — durable ingest outbox.
//
// Replaces the fire-and-forget push: every generated alert lands in
// an append-only pending file FIRST, delivery retries with
// exponential backoff + jitter, dead-letters after N attempts, and
// the queue-mix telemetry reports delivery health. The live socket
// feed NEVER waits on this — enqueue is a sync file append, the
// flush loop runs independently.
//
// Idempotency: the platform dedupes by alert id (store.ingestAlert),
// so a retried POST can never create a duplicate alert.
//
// v50x Part G: this module also carries the engine's severity-
// decorrelation wiring. index.ts imports outbox AFTER templates, so
// by the time this import evaluates the 701-bank is fully assembled
// and the pass (self-booting: imports templates first, then
// re-stamps every verdict-tipping benign twin one step below its
// story's TP) runs exactly once — every alert the engine generates
// and delivers through this outbox carries the normalized severity.
// The severity chip must never decide the verdict.
// ============================================================
import { appendFileSync, writeFileSync, renameSync, readFileSync, existsSync, mkdirSync } from 'fs'
import { dirname } from 'path'
import type { EngineAlert, GradingRecord } from '../../src/lib/soc/shared/ids'
import '../../src/lib/soc/shared/severity-normalize'

export interface OutboxItem {
  alertId: string
  body: { alert: EngineAlert; grading: GradingRecord }
  attempts: number
  nextAttemptAt: number
  firstQueuedAt: number
  lastError?: string
}

export interface OutboxHealth {
  pending: number
  deadLettered: number
  delivered: number
  dropped: number
  oldestPendingAgeMs: number
  lastSuccessAt: string | null
  lastErrorAt: string | null
  lastError?: string
}

export interface OutboxOptions {
  url: string
  token?: string
  /** directory for pending.jsonl / dead.jsonl (next to the service by default) */
  dir: string
  maxAttempts?: number
  maxPending?: number
  baseBackoffMs?: number
  flushEveryMs?: number
  fetchImpl?: typeof fetch
  now?: () => number
}

export class IngestOutbox {
  private pending: OutboxItem[] = []
  /** in-memory cache of JSON.stringify(item.body) keyed by alertId — avoids
   *  re-serializing large alert payloads on every retry attempt. */
  private serializedBodies = new Map<string, string>()
  private deadLettered = 0
  private delivered = 0
  private dropped = 0
  private lastDropWarnAt = 0
  private lastSuccessAt: string | null = null
  private lastErrorAt: string | null = null
  private lastError: string | undefined
  private timer: ReturnType<typeof setInterval> | null = null
  private flushing = false
  private readonly opts: Required<Omit<OutboxOptions, 'url' | 'dir' | 'token'>> & { url: string; token?: string; dir: string }

  constructor(opts: OutboxOptions) {
    this.opts = {
      url: opts.url,
      token: opts.token,
      dir: opts.dir,
      maxAttempts: opts.maxAttempts ?? 8,
      maxPending: opts.maxPending ?? 5_000,
      baseBackoffMs: opts.baseBackoffMs ?? 5_000,
      flushEveryMs: opts.flushEveryMs ?? 2_000,
      fetchImpl: opts.fetchImpl ?? fetch,
      now: opts.now ?? Date.now,
    }
    mkdirSync(dirname(this.pendingFile), { recursive: true })
    this.recover()
  }

  private get pendingFile(): string { return `${this.opts.dir}/pending.jsonl` }
  private get deadFile(): string { return `${this.opts.dir}/dead.jsonl` }

  /** boot-time recovery: anything the previous process queued but did not
   *  deliver is still pending (the file IS the queue of record). Deduplicates
   *  by alertId (keeping highest attempts / latest nextAttemptAt) because
   *  enqueue() appends before flush() compacts. */
  private recover() {
    const deadIds = new Set<string>()
    try {
      if (existsSync(this.deadFile)) {
        for (const line of readFileSync(this.deadFile, 'utf8').split('\n').filter(Boolean)) {
          try { deadIds.add((JSON.parse(line) as OutboxItem).alertId) } catch { /* skip torn line */ }
        }
      }
    } catch { /* unreadable dead file — replay everything pending */ }
    this.deadLettered = deadIds.size
    if (!existsSync(this.pendingFile)) return
    try {
      const byId = new Map<string, OutboxItem>()
      const lines = readFileSync(this.pendingFile, 'utf8').split('\n').filter(Boolean)
      for (const line of lines) {
        try {
          const item = JSON.parse(line) as OutboxItem
          if (!item?.alertId || deadIds.has(item.alertId)) continue
          const prev = byId.get(item.alertId)
          if (
            !prev ||
            item.attempts > prev.attempts ||
            (item.attempts === prev.attempts && item.nextAttemptAt >= prev.nextAttemptAt)
          ) {
            byId.set(item.alertId, item)
          }
        } catch { /* skip torn line */ }
      }
      this.pending = [...byId.values()]
      for (const item of this.pending) {
        try { this.serializedBodies.set(item.alertId, JSON.stringify(item.body)) } catch { /* fallback in flush */ }
      }
      if (this.pending.length) console.log(`[outbox] recovered ${this.pending.length} pending alert(s) from ${this.pendingFile}`)
    } catch (e) {
      console.error('[outbox] recovery failed (starting empty):', e)
      this.pending = []
      this.serializedBodies.clear()
    }
  }

  private persistPending() {
    // atomic rewrite: write a tmp file in the SAME directory then rename
    try {
      const tmp = `${this.pendingFile}.tmp`
      writeFileSync(tmp, this.pending.map((i) => JSON.stringify(i)).join('\n') + (this.pending.length ? '\n' : ''))
      renameSync(tmp, this.pendingFile)
    } catch (e) { console.error('[outbox] pending persist failed:', e) }
  }

  private persistDead(item: OutboxItem) {
    try { appendFileSync(this.deadFile, JSON.stringify(item) + '\n') }
    catch (e) { console.error('[outbox] dead-letter persist failed:', e) }
  }

  private bodyFor(item: OutboxItem): string {
    const cached = this.serializedBodies.get(item.alertId)
    if (cached !== undefined) return cached
    const s = JSON.stringify(item.body)
    this.serializedBodies.set(item.alertId, s)
    return s
  }

  /** queue an alert for delivery — synchronous, never throws, never blocks
   *  the live feed (file append + memory push). Bounded by maxPending so a
   *  prolonged platform outage cannot exhaust engine memory. */
  enqueue(alert: EngineAlert, grading: GradingRecord): void {
    const now = this.opts.now()
    const item: OutboxItem = {
      alertId: alert.id,
      body: { alert, grading },
      attempts: 0,
      nextAttemptAt: now,
      firstQueuedAt: now,
    }
    if (this.pending.length >= this.opts.maxPending) {
      const evicted = this.pending.shift()
      if (evicted) {
        this.serializedBodies.delete(evicted.alertId)
        this.dropped += 1
        if (now - this.lastDropWarnAt > 30_000) {
          this.lastDropWarnAt = now
          console.warn(`[outbox] pending cap (${this.opts.maxPending}) reached — shed oldest alert (total dropped=${this.dropped})`)
        }
      }
    }
    // Single body serialization cached for all subsequent retry attempts
    try { this.serializedBodies.set(item.alertId, JSON.stringify(item.body)) } catch { /* retry will surface */ }
    this.pending.push(item)
    try { appendFileSync(this.pendingFile, JSON.stringify(item) + '\n') }
    catch (e) { console.error('[outbox] pending persist failed:', e) }
  }

  start(): void {
    if (this.timer) return
    this.timer = setInterval(() => void this.flush(), this.opts.flushEveryMs)
    this.timer.unref?.()
  }

  stop(): void {
    if (this.timer) { clearInterval(this.timer); this.timer = null }
  }

  /** graceful shutdown helper: waits for any active pass then flushes once
   *  more within timeoutMs so ready items aren't stranded on clean restart. */
  async drain(timeoutMs = 3_000): Promise<void> {
    this.stop()
    const deadline = this.opts.now() + timeoutMs
    while (this.flushing && this.opts.now() < deadline) {
      await new Promise((r) => setTimeout(r, 25))
    }
    if (this.opts.now() < deadline && this.pending.length) {
      await Promise.race([
        this.flush(),
        new Promise((r) => setTimeout(r, Math.max(0, deadline - this.opts.now()))),
      ])
    }
    if (this.pending.length) this.persistPending()
  }

  /** one delivery pass: sends every item whose backoff expired. An item is
   *  removed on 2xx, retried on failure, dead-lettered after maxAttempts.
   *  Bounded per-pass slice + single removal rebuild across delivered & dead. */
  async flush(): Promise<void> {
    if (this.flushing) return
    this.flushing = true
    try {
      const now = this.opts.now()
      const due = this.pending.filter((i) => i.nextAttemptAt <= now)
      const cap = 50
      const batch = due.length > cap ? due.slice(0, cap) : due
      const removeIds: string[] = []
      for (const item of batch) {
        try {
          const res = await this.opts.fetchImpl(this.opts.url, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              ...(this.opts.token ? { 'x-soc-ingest-token': this.opts.token } : {}),
            },
            body: this.bodyFor(item),
            signal: AbortSignal.timeout(4000),
          } as RequestInit)
          if (res.ok) {
            removeIds.push(item.alertId)
            this.delivered += 1
            this.lastSuccessAt = new Date(this.opts.now()).toISOString()
          } else {
            if (this.fail(item, `HTTP ${res.status}`)) removeIds.push(item.alertId)
          }
        } catch (err) {
          if (this.fail(item, err instanceof Error ? err.message : String(err))) removeIds.push(item.alertId)
        }
      }
      if (removeIds.length) {
        const done = new Set(removeIds)
        for (const id of done) this.serializedBodies.delete(id)
        this.pending = this.pending.filter((i) => !done.has(i.alertId))
      }
      if (due.length) this.persistPending()
    } finally {
      this.flushing = false
    }
  }

  /** Returns true if the item reached maxAttempts and was dead-lettered. */
  private fail(item: OutboxItem, error: string): boolean {
    item.attempts += 1
    item.lastError = error
    this.lastErrorAt = new Date(this.opts.now()).toISOString()
    this.lastError = error
    if (item.attempts >= this.opts.maxAttempts) {
      this.deadLettered += 1
      this.persistDead(item)
      console.error(`[outbox] DEAD-LETTER ${item.alertId} after ${item.attempts} attempts: ${error}`)
      return true
    }
    const backoff = this.opts.baseBackoffMs * 2 ** (item.attempts - 1)
    const jitter = Math.floor(Math.random() * Math.min(500, backoff))
    item.nextAttemptAt = this.opts.now() + backoff + jitter
    return false
  }

  health(): OutboxHealth {
    const now = this.opts.now()
    let oldestPendingAgeMs = 0
    for (const item of this.pending) {
      const age = now - item.firstQueuedAt
      if (age > oldestPendingAgeMs) oldestPendingAgeMs = age
    }
    return {
      pending: this.pending.length,
      deadLettered: this.deadLettered,
      delivered: this.delivered,
      dropped: this.dropped,
      oldestPendingAgeMs,
      lastSuccessAt: this.lastSuccessAt,
      lastErrorAt: this.lastErrorAt,
      ...(this.lastError ? { lastError: this.lastError } : {}),
    }
  }
}
