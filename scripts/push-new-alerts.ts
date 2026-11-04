// E2E: build a real fw-exfil-volume + vpn-takeover alert with the new code and push through the ingest API
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'

const keys = ['fw-exfil-volume', 'vpn-takeover', 'cryptojacking', 'log-cleared']
for (const k of keys) {
  const t = ALERT_TEMPLATES.find((x) => x.key === k)!
  const a = buildAlert(t)
  const res = await fetch('http://localhost:3000/api/soc/ingest', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(a),
  })
  console.log(k, '->', res.status, await res.text())
}
