import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
const tpl = (key: string) => ALERT_TEMPLATES.find((t) => t.key === key)!
const parseLogTs = (s: string) => new Date(s.trim().replace(' ', 'T') + 'Z').getTime()
// mfa-new-device-after-risk description raw stamp probe
for (let i = 0; i < 3; i++) {
  const a = buildAlert(tpl('mfa-new-device-after-risk'))
  const m = /at (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/.exec(a.description)
  console.log('desc stamp match:', m?.[1] ?? 'NONE', '| minutes_after in rawLog:', /minutes_after_risky_signin":(\d+)/.exec(a.rawLog)?.[1])
  const desc = a.description.slice(0, 160)
  console.log('desc head:', desc)
}
