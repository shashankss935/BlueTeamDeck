// ============================================================
// v50x Part G — the severity-pass process-wiring pin.
//
// The legacy severity normalization (src/lib/soc/shared/
// severity-normalize.ts) must run in EVERY process that draws the
// bank. This file deliberately does NOT import the pass module:
// it passes only because bunfig.toml's [test] preload runs the
// pass before this file imports templates. If the preload is ever
// removed or broken, this pin turns red and names the wiring to
// restore (bunfig [test] + root preload, src/instrumentation.ts
// for the Next server, the engine outbox import).
// ============================================================
import { test, expect } from 'bun:test'
import { ALERT_TEMPLATES } from '@/lib/soc/shared/templates'

test('[wiring] the [test] preload runs the severity pass before this file imports templates', () => {
  // scheduled-egress-lookalike: the c2-beacon story's benign twin —
  // authored Low, recalibrated (2027-01-02, V<=0.20) below its Critical TP
  const twin = ALERT_TEMPLATES.find((t) => t.key === 'scheduled-egress-lookalike')!
  expect(twin).toBeTruthy()
  expect(twin.gen(undefined).severity).toBe('Medium')
  // and the drawn gen output matches the re-stamped template field
  const again = ALERT_TEMPLATES.find((t) => t.key === 'noise-mfa-reenroll')!
  expect(again.severity).toBe('Critical') // recalibrated twin of the Critical mfa-new-device-after-risk TP (severity no longer predicts truth)
})
