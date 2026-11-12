// v52 live probe: force a returning adversary and verify it lands
import { io } from 'socket.io-client'

const BASE = 'http://localhost:3000'
const ENGINE = 'http://localhost:3004'

function fetchJson(url, opts) {
  return fetch(url, opts).then((r) => r.json())
}

async function main() {
  // 1. force a returning campaign via the engine control socket
  const sock = io(ENGINE, { path: '/', transports: ['websocket'] })
  await new Promise((res, rej) => { sock.on('connect', res); sock.on('connect_error', rej) })
  sock.emit('adversary:force-return')
  console.log('forced: next campaign = returning adversary')
  sock.disconnect()

  // 2. poll the platform state for the RETURN- alert (chain stages land over seconds)
  let found = null
  for (let i = 0; i < 30 && !found; i++) {
    await new Promise((r) => setTimeout(r, 3000))
    const st = await fetchJson(`${BASE}/api/soc/state`, { signal: AbortSignal.timeout(15000) })
    found = (st.alerts ?? []).find((a) => typeof a.chainId === 'string' && a.chainId.startsWith('RETURN-') && a.description?.includes('INFRASTRUCTURE MATCH'))
    if (found) {
      console.log(`RETURN- alert landed after ~${(i + 1) * 3}s:`)
      console.log('  id:', found.id, '| chain:', found.chainId, '| label:', found.chainLabel)
      console.log('  title:', found.title)
      console.log('  note:', (found.description.match(/INFRASTRUCTURE MATCH[^\n]+/) || [''])[0].slice(0, 220))
      // 3. cross-day link check: the SAME extIP/domain must also appear on older alerts
      const ip = found.description.match(/INFRASTRUCTURE MATCH: ([\d.]+)/)?.[1]
      const domain = found.description.match(/ \/ ([a-z0-9.-]+example)/i)?.[1]
      const shared = (st.alerts ?? []).filter((a) => a.id !== found.id && (a.srcIP === ip || (a.rawLog ?? '').includes(ip))).length
      console.log(`  shared-infrastructure check: ip=${ip} appears on ${shared} other alert(s) in the pool; domain=${domain}`)
      process.exit(0)
    }
  }
  console.log('FAIL: no RETURN- alert landed within 90s')
  process.exit(1)
}

main().catch((e) => { console.error(e); process.exit(1) })
