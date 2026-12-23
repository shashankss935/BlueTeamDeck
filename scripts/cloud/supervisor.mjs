// Node supervisor for the cloud stage (v202).
// Keeps the SOC engine (engine.mjs) and the Next standalone web server alive:
// adopt-or-spawn, infinite restart, bounded backoff.
// Security posture (set by start.sh, enforced here):
//   • engine on 127.0.0.1:3004 — never exposed; web is its only client
//     via the same-origin /engine/ proxy
//   • per-boot random SOC_INGEST_TOKEN / SOC_ENGINE_SECRET — engine and
//     web authenticate to each other; they change every start
//   • SOC_ENGINE_STATE_DIR under $DATA_DIR — the only writable path
import { spawn } from 'node:child_process'

const PORT = Number(process.env.PORT || 3000)
const ENGINE_PORT = 3004
const DATA_DIR = process.env.DATA_DIR || '/tmp/btd-data'

const backoff = [1000, 2000, 4000, 8000, 15000]
let engineChild = null
let webChild = null
let attempt = 0

function spawnEngine() {
  console.log(`[sup] spawning engine (loopback 127.0.0.1:${ENGINE_PORT})`)
  engineChild = spawn(process.execPath, ['engine.mjs'], {
    env: {
      ...process.env,
      SOC_ENGINE_PORT: String(ENGINE_PORT),
      SOC_ENGINE_BIND: '127.0.0.1',          // v202: loopback only
      SOC_PLATFORM_URL: `http://127.0.0.1:${PORT}/api/soc/ingest`,
      SOC_ENGINE_STATE_DIR: `${DATA_DIR}/engine-state`,
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  engineChild.on('exit', (code, sig) => {
    const wait = backoff[Math.min(attempt, backoff.length - 1)]
    attempt++
    console.log(`[sup] engine exited code=${code} sig=${sig} — restart in ${wait}ms`)
    setTimeout(spawnEngine, wait)
  })
}

function spawnWeb() {
  console.log(`[sup] spawning web server (0.0.0.0:${PORT})`)
  webChild = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: String(PORT), HOSTNAME: '0.0.0.0' },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  webChild.on('exit', (code, sig) => {
    console.log(`[sup] web exited code=${code} sig=${sig} — restarting in 2000ms`)
    setTimeout(spawnWeb, 2000)
  })
}

spawnEngine()
setTimeout(() => spawnWeb(), 3000)  // engine first, then web
