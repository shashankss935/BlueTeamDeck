// Why does prose=3 while logGap matches? The test also expects proseMin === 10.
// Test line 22: expect(proseMin).toBe(10) — a HARDCODED 10. And line 28: gap == proseMin.
// Our gapMin ∈ [3,12] — the test was written when gap was fixed 600s=10min.
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
const tpl = (key: string) => ALERT_TEMPLATES.find((t) => t.key === key)!
const parseLogTs = (s: string) => new Date(s.trim().replace(' ', 'T') + 'Z').getTime()
for (let i = 0; i < 4; i++) {
  const a = buildAlert(tpl('aitm-session-theft'))
  const proseMin = Number(/issued only (\d+) minutes earlier/.exec(a.description)?.[1] ?? -1)
  const ts = parseLogTs(/"ts":"([^"]+)"/.exec(a.rawLog)?.[1] ?? '')
  const issued = parseLogTs(/"token_issued_at":"([^"]+)"/.exec(a.rawLog)?.[1] ?? '')
  console.log(`prose=${proseMin} logGap=${Math.round((ts - issued) / 60000)}`)
}
