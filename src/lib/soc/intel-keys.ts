// ============================================================
// SOC Simulator — runtime API-key store for the live intel engine
// (SERVER-ONLY — never imported from client components)
//
// Keys can come from two places:
//   1. runtime store : data/intel-keys.json (set via the in-app
//      "API keys" panel — takes effect immediately, no restart)
//   2. process.env   : legacy fallback (.env at boot)
// The runtime store always wins. Only masked hints ever leave the
// server; raw keys are never echoed back to any client.
// ============================================================

import fs from 'node:fs'
import path from 'node:path'

export interface IntelKeyDef {
  id: string // stable id used by the API + UI
  env: string // primary env var name
  aliases?: string[] // accepted alternate env names
  keyless?: boolean // live without a key; key only raises limits
  label: string
  signupUrl: string
  kinds: string // what the key unlocks
  blurb: string
}

export const INTEL_KEY_DEFS: IntelKeyDef[] = [
  {
    id: 'virustotal',
    env: 'VIRUSTOTAL_API_KEY', aliases: ['VT_API_KEY', 'VIRUS_TOTAL_API_KEY'],
    label: 'VirusTotal',
    signupUrl: 'https://www.virustotal.com/gui/my-apikey',
    kinds: 'IP · Domain · URL · Hash',
    blurb: '92-engine verdicts + community score. Free key: 4 lookups/min, 500/day.',
  },
  {
    id: 'abuseipdb',
    env: 'ABUSEIPDB_API_KEY', aliases: ['ABUSE_IPDB_API_KEY'],
    label: 'AbuseIPDB',
    signupUrl: 'https://www.abuseipdb.com/account/api',
    kinds: 'IP',
    blurb: 'Abuse confidence score from 500k+ reporters. Free key: 1,000 checks/day.',
  },
  {
    id: 'otx',
    env: 'OTX_API_KEY', aliases: ['ALIENVAULT_OTX_API_KEY'], keyless: true,
    label: 'AlienVault OTX',
    signupUrl: 'https://otx.alienvault.com/settings/api',
    kinds: 'IP · Domain · URL',
    blurb: 'Community threat-intel pulses. Optional — pulse counts already work keyless.',
  },
  {
    id: 'greynoise',
    env: 'GREYNOISE_API_KEY', aliases: ['GREY_NOISE_API_KEY'], keyless: true,
    label: 'GreyNoise',
    signupUrl: 'https://viz.greynoise.io/signup',
    kinds: 'IP',
    blurb: 'Classifies internet-wide mass scanners. Community lookup works keyless; a key raises limits.',
  },
]

const FILE = path.join(process.cwd(), 'data', 'intel-keys.json')

// v199 U7: the runtime store also carries a rotation ledger — every
// replaced key is kept (masked tail + timestamp, never the raw value) so
// "which key was live when that lookup ran" stays answerable after a
// rotation, and lookups can surface "key rotated after N uses" hints.
interface RotationEntry {
  rotatedAt: string
  hint: string // masked tail of the REPLACED key
}
const storeShape = { keys: {} as Record<string, string>, rotated: {} as Record<string, RotationEntry[]> }
type KeyStore = typeof storeShape

/** v209: in-instance memory copy. Serverless hosts have a read-only FS —
 *  without this, POST/PUT from the IOC "API keys" panel threw EROFS and
 *  500'd. The memory copy always wins within an isolate; the file remains
 *  the durable store wherever the FS is writable (local engine hosts). */
let memStore: KeyStore | null = null

function readStore(): KeyStore {
  if (memStore) return memStore
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8')) as unknown
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>
      // legacy shape (flat Record<string,string>) migrates transparently
      if (typeof obj.keys !== 'object' || obj.keys === null) {
        const flat: Record<string, string> = {}
        for (const [k, v] of Object.entries(obj)) if (typeof v === 'string') flat[k] = v
        return (memStore = { keys: flat, rotated: {} })
      }
      return (memStore = {
        keys: (obj.keys as Record<string, string>) ?? {},
        rotated: (obj.rotated as Record<string, RotationEntry[]>) ?? {},
      })
    }
    return (memStore = { keys: {}, rotated: {} })
  } catch {
    // no file / unreadable (fresh serverless boot) → in-instance store
    return (memStore = { keys: {}, rotated: {} })
  }
}

function writeStore(store: KeyStore) {
  // v209: the memory copy always updates first — a read-only serverless
  // FS (EROFS on Vercel) must never take the route down with it.
  memStore = store
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true })
    fs.writeFileSync(FILE, JSON.stringify({ keys: store.keys, rotated: store.rotated }, null, 2), { mode: 0o600 })
  } catch {
    // serverless host: file persistence unavailable — instance memory +
    // env-var fallbacks keep the feature alive for this isolate
  }
}

export function getIntelKey(id: string): string | undefined {
  const def = INTEL_KEY_DEFS.find((d) => d.id === id)
  if (!def) return undefined
  const fromFile = readStore().keys[id]
  if (fromFile) return fromFile
  for (const name of [def.env, ...(def.aliases ?? [])]) {
    const v = process.env[name]?.trim()
    if (v) return v
  }
  return undefined
}

export function intelKeyEnvNames(id: string): string[] {
  const def = INTEL_KEY_DEFS.find((d) => d.id === id)
  return def ? [def.env, ...(def.aliases ?? [])] : []
}

/** Set (or, with an empty value, clear) a runtime key. Returns false for unknown ids. */
export function setIntelKey(id: string, value: string): boolean {
  if (!INTEL_KEY_DEFS.some((d) => d.id === id)) return false
  const store = readStore()
  const v = value.trim()
  if (v) store.keys[id] = v
  else delete store.keys[id]
  writeStore(store)
  return true
}

/** v199 U7: rotate — set a new value while KEEPING the replaced key's
 *  masked tail + timestamp in the rotation ledger (so post-rotation
 *  debugging knows which key was live before the swap). Returns false
 *  for unknown ids or an empty new value (use setIntelKey to clear). */
export function rotateIntelKey(id: string, value: string): boolean {
  if (!INTEL_KEY_DEFS.some((d) => d.id === id)) return false
  const v = value.trim()
  if (!v) return false
  const store = readStore()
  const old = store.keys[id]
  if (old) {
    store.rotated[id] ??= []
    store.rotated[id].unshift({ rotatedAt: new Date().toISOString(), hint: `••••${old.slice(-4)}` })
    store.rotated[id] = store.rotated[id].slice(0, 5) // keep the last 5
  }
  store.keys[id] = v
  writeStore(store)
  return true
}

/** v199 U7: rotation history (masked) for the status surface. */
export function rotationHistory(id: string): RotationEntry[] {
  return readStore().rotated[id] ?? []
}

/** Tests: wipe the in-instance memory copy so the next read re-reads
 *  the FILE from cold — the v209 EROFS memStore caches the first load for
 *  the isolate's lifetime, so file-shape migration tests (legacy flat
 *  store) must reset first (same pattern as resetZaiForTest). */
export function resetIntelStoreForTest(): void {
  memStore = null
}

export interface IntelKeyStatus {
  id: string
  label: string
  env: string
  signupUrl: string
  kinds: string
  blurb: string
  active: boolean
  keyless: boolean
  aliases: string[]
  hint: string | null // masked, e.g. "••••8f2a"
  source: 'runtime' | 'env' | null
}

export function listIntelKeyStatus(): IntelKeyStatus[] {
  const store = readStore()
  return INTEL_KEY_DEFS.map((d) => {
    const inFile = store.keys[d.id]
    const inEnv = [d.env, ...(d.aliases ?? [])].map((n) => process.env[n]?.trim()).find(Boolean)
    const val = inFile ?? (inEnv || undefined)
    return {
      id: d.id,
      label: d.label,
      env: d.env,
      signupUrl: d.signupUrl,
      kinds: d.kinds,
      blurb: d.blurb,
      active: !!val || !!d.keyless,
      keyless: !!d.keyless,
      aliases: d.aliases ?? [],
      hint: val ? `••••${val.slice(-4)}` : null,
      source: inFile ? 'runtime' : inEnv ? 'env' : null,
    }
  })
}
