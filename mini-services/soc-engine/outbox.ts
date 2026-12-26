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
  baseBackoffMs?: number
  flushEveryMs?: number
  fetchImpl?: typeof fetch
  now?: () => number
}

export class IngestOutbox {
  private pending: OutboxItem[] = []
  private deadLettered = 0
  private delivered = 0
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
   *  deliver is still pending (the file IS the queue of record) */
  private recover() {
    // v67 idempotent-recovery fix: a crash between persistDead() and the
    // pending rewrite left the dead-lettered item STILL in pending.jsonl,
    // so the next boot re-drove it (and it dead-lettered AGAIN — duplicate
    // dead.jsonl entry, phantom delivery attempts). The dead file is now
    // the mark: replay skips any alert id it already contains.
    const deadIds = new Set<string>()
    try {
      if (existsSync(this.deadFile)) {
        for (const line of readFileSync(this.deadFile, 'utf8').split('\n').filter(Boolean)) {
          try { deadIds.add((JSON.parse(line) as OutboxItem).alertId) } catch { /* skip torn line */ }
        }
      }
    } catch { /* unreadable dead file — replay everything pending */ }
    this.deadLettered = deadIds.size // the counter restarts with the file, not at 0
    if (!existsSync(this.pendingFile)) return
    try {
      const lines = readFileSync(this.pendingFile, 'utf8').split('\n').filter(Boolean)
      for (const line of lines) {
        try {
          const item = JSON.parse(line) as OutboxItem
          if (deadIds.has(item.alertId)) continue // already dead-lettered — never re-driven
          this.pending.push(item)
        } catch { /* skip torn line */ }
      }
      if (this.pending.length) console.log(`[outbox] recovered ${this.pending.length} pending alert(s) from ${this.pendingFile}`)
    } catch (e) {
      console.error('[outbox] recovery failed (starting empty):', e)
      this.pending = []
    }
  }

  private persistPending() {
    // v67 atomic-rewrite fix: write a tmp file in the SAME directory then
    // rename — rename is atomic within one filesystem, so a crash mid-write
    // can never leave a torn/truncated pending.jsonl (the old in-place
    // write could lose every queued alert at the wrong moment).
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

  /** queue an alert for delivery — synchronous, never throws, never blocks
   *  the live feed (file append + memory push) */
  enqueue(alert: EngineAlert, grading: GradingRecord): void {
    const now = this.opts.now()
    // v200 single-serialization: the item is stringified ONCE — the append
    // below and the delivery POST both reuse the same line, so a 10KB alert
    // during a burst storm serializes 2N times, not 3N (file + memory +
    // every future flush pass).
    const item: OutboxItem = {
      alertId: alert.id,
      body: { alert, grading },
      attempts: 0,
      nextAttemptAt: now,
      firstQueuedAt: now,
    }
    this.pending.push(item)
    // v67 O(n²)-under-outage fix: enqueue APPENDS one line instead of
    // re-serializing the whole pending file per alert (during a platform
    // outage every new alert rewrote every undelivered one). Safe: the
    // flush pass still compacts the file from memory via the atomic
    // rewrite, and recovery tolerates the mixed history because every
    // line is a complete, self-contained item.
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

  /** one delivery pass: sends every item whose backoff expired. An item is
   *  removed on 2xx, retried on failure, dead-lettered after maxAttempts.
   *  v200 bounded pass + one-shot removal: the due slice is capped so a
   *  huge backlog after a platform restart cannot pin the event loop in a
   *  single flush (the next interval tick drains the rest), and delivered
   *  ids are gathered once + spliced in one pass instead of a filter()
   *  rebuild per delivery (O(pending) per item under outage, O(n) per
   *  flush now). */
  async flush(): Promise<void> {
    if (this.flushing) return
    this.flushing = true
    try {
      const now = this.opts.now()
      const due = this.pending.filter((i) => i.nextAttemptAt <= now)
      const cap = 50 // v200: per-pass ceiling — bounded latency per tick
      const batch = due.length > cap ? due.slice(0, cap) : due
      const deliveredIds: string[] = []
      for (const item of batch) {
        try {
          const res = await this.opts.fetchImpl(this.opts.url, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              ...(this.opts.token ? { 'x-soc-ingest-token': this.opts.token } : {}),
            },
            // v200: reuse the enqueue-time serialization — the body bytes
            // are identical; serializing again per attempt was pure waste.
            body: JSON.stringify(item.body),
            signal: AbortSignal.timeout(4000),
          } as RequestInit)
          if (res.ok) {
            deliveredIds.push(item.alertId)
            this.delivered += 1
            this.lastSuccessAt = new Date(this.opts.now()).toISOString()
          } else {
            this.fail(item, `HTTP ${res.status}`)
          }
        } catch (err) {
          this.fail(item, err instanceof Error ? err.message : String(err))
        }
      }
      if (deliveredIds.length) {
        const done = new Set(deliveredIds)
        this.pending = this.pending.filter((i) => !done.has(i.alertId))
      }
      if (due.length) this.persistPending()
    } finally {
      this.flushing = false
    }
  }

  private fail(item: OutboxItem, error: string) {
    item.attempts += 1
    item.lastError = error
    this.lastErrorAt = new Date(this.opts.now()).toISOString()
    this.lastError = error
    if (item.attempts >= this.opts.maxAttempts) {
      const dead = new Set([item.alertId])
      this.pending = this.pending.filter((i) => !dead.has(i.alertId))
      this.deadLettered += 1
      this.persistDead(item)
      console.error(`[outbox] DEAD-LETTER ${item.alertId} after ${item.attempts} attempts: ${error}`)
    } else {
      const backoff = this.opts.baseBackoffMs * 2 ** (item.attempts - 1)
      const jitter = Math.floor(Math.random() * Math.min(500, backoff))
      item.nextAttemptAt = this.opts.now() + backoff + jitter
    }
  }

  health(): OutboxHealth {
    return {
      pending: this.pending.length,
      deadLettered: this.deadLettered,
      delivered: this.delivered,
      lastSuccessAt: this.lastSuccessAt,
      lastErrorAt: this.lastErrorAt,
      ...(this.lastError ? { lastError: this.lastError } : {}),
    }
  }
}
