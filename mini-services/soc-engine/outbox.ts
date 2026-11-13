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
// ============================================================
import { appendFileSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs'
import { dirname } from 'path'
import type { EngineAlert, GradingRecord } from '../../src/lib/soc/shared/ids'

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
    if (!existsSync(this.pendingFile)) return
    try {
      const lines = readFileSync(this.pendingFile, 'utf8').split('\n').filter(Boolean)
      for (const line of lines) {
        try { this.pending.push(JSON.parse(line) as OutboxItem) } catch { /* skip torn line */ }
      }
      if (this.pending.length) console.log(`[outbox] recovered ${this.pending.length} pending alert(s) from ${this.pendingFile}`)
    } catch (e) {
      console.error('[outbox] recovery failed (starting empty):', e)
      this.pending = []
    }
  }

  private persistPending() {
    try { writeFileSync(this.pendingFile, this.pending.map((i) => JSON.stringify(i)).join('\n') + (this.pending.length ? '\n' : '')) }
    catch (e) { console.error('[outbox] pending persist failed:', e) }
  }

  private persistDead(item: OutboxItem) {
    try { appendFileSync(this.deadFile, JSON.stringify(item) + '\n') }
    catch (e) { console.error('[outbox] dead-letter persist failed:', e) }
  }

  /** queue an alert for delivery — synchronous, never throws, never blocks
   *  the live feed (file append + memory push) */
  enqueue(alert: EngineAlert, grading: GradingRecord): void {
    const now = this.opts.now()
    this.pending.push({
      alertId: alert.id,
      body: { alert, grading },
      attempts: 0,
      nextAttemptAt: now,
      firstQueuedAt: now,
    })
    // keep the file compact: rewrite (pending is small — delivery drains it)
    this.persistPending()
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
   *  removed on 2xx, retried on failure, dead-lettered after maxAttempts. */
  async flush(): Promise<void> {
    if (this.flushing) return
    this.flushing = true
    try {
      const now = this.opts.now()
      const due = this.pending.filter((i) => i.nextAttemptAt <= now)
      for (const item of due) {
        try {
          const res = await this.opts.fetchImpl(this.opts.url, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              ...(this.opts.token ? { 'x-soc-ingest-token': this.opts.token } : {}),
            },
            body: JSON.stringify(item.body),
            signal: AbortSignal.timeout(4000),
          } as RequestInit)
          if (res.ok) {
            this.pending = this.pending.filter((i) => i.alertId !== item.alertId)
            this.delivered += 1
            this.lastSuccessAt = new Date(this.opts.now()).toISOString()
          } else {
            this.fail(item, `HTTP ${res.status}`)
          }
        } catch (err) {
          this.fail(item, err instanceof Error ? err.message : String(err))
        }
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
      this.pending = this.pending.filter((i) => i.alertId !== item.alertId)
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
