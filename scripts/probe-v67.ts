import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
const tpl = (key: string) => ALERT_TEMPLATES.find((t) => t.key === key)!
const parseLogTs = (s: string) => new Date(s.trim().replace(' ', 'T') + 'Z').getTime()

// aitm-session-theft probe
for (let i = 0; i < 5; i++) {
  const a = buildAlert(tpl('aitm-session-theft'))
  const proseMin = Number(/issued only (\d+) minutes earlier/.exec(a.description)?.[1] ?? -1)
  const ts = parseLogTs(/"ts":"([^"]+)"/.exec(a.rawLog)?.[1] ?? '')
  const issued = parseLogTs(/"token_issued_at":"([^"]+)"/.exec(a.rawLog)?.[1] ?? '')
  const gapMin = Math.round((ts - issued) / 60000)
  console.log(`aitm: prose=${proseMin} logGap=${gapMin} ts=${ts} issued=${issued}`)
}

// mfa-new-device-after-risk probe
for (let i = 0; i < 5; i++) {
  const a = buildAlert(tpl('mfa-new-device-after-risk'))
  const stated = Number(/(\d+) minutes later a NEW MFA/.exec(a.description)?.[1] ?? -1)
  const evTs = parseLogTs(/"ts":"([^"]+)"/.exec(a.rawLog)?.[1] ?? '')
  const risky = /at (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/.exec(a.description)?.[1] ?? ''
  const riskyTs = parseLogTs(risky)
  const gapMin = Math.round((evTs - riskyTs) / 60000)
  console.log(`mfa: stated=${stated} logGap=${gapMin} evTs=${evTs} riskyTs=${riskyTs} riskyRaw="${risky}"`)
}
