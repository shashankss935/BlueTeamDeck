'use client'

// ============================================================
// BlueTeamDeck SOC — BootSplash · SIGNAL DESK v6.1 (BATCH 12)
// Quiet connect state — NO artificial boot delay, NO staged
// boot-log theater, NO radar/typewriter. The app renders the
// desk immediately; this card is the honest "connecting" state
// while the real platform handshake completes, and the Retry
// affordance lives beside it in soc-app. Shown only while the
// first server snapshot is actually in flight.
// ============================================================

import { RangeMark } from './logo'

export function BootSplash({ headline }: { headline: string }) {
  return (
    <div className="flex flex-col items-center gap-4" role="status" aria-live="polite">
      {/* the mark — static, no range-finder sweep */}
      <RangeMark className="h-16 w-16" animated />

      <div className="animate-pulse-soft text-sm text-sec">Connecting to the SOC platform…</div>

      {/* real handshake status — the one live line, no fake stages */}
      <div className="eyebrow">{headline}</div>

      {/* skeleton rule — shimmer belongs to real loading only */}
      <div className="h-1 w-80 overflow-hidden rounded-full border border-sd-line bg-sd-surface">
        <div className="xp-shimmer h-full rounded-full bg-cobalt" />
      </div>
    </div>
  )
}
