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
  env: string // legacy env var name (still honoured)
  label: string
  signupUrl: string
  kinds: string // what the key unlocks
  blurb: string
}

export const INTEL_KEY_DEFS: IntelKeyDef[] = [
  {
    id: 'virustotal',
    env: 'VIRUSTOTAL_API_KEY',
    label: 'VirusTotal',
    signupUrl: 'https://www.virustotal.com/gui/my-apikey',
    kinds: 'IP · Domain · URL · Hash',
    blurb: '92-engine verdicts + community score. Free key: 4 lookups/min, 500/day.',
  },
  {
    id: 'abuseipdb',
    env: 'ABUSEIPDB_API_KEY',
    label: 'AbuseIPDB',
    signupUrl: 'https://www.abuseipdb.com/account/api',
    kinds: 'IP',
    blurb: 'Abuse confidence score from 500k+ reporters. Free key: 1,000 checks/day.',
  },
  {
    id: 'otx',
    env: 'OTX_API_KEY',
    label: 'AlienVault OTX',
    signupUrl: 'https://otx.alienvault.com/settings/api',
    kinds: 'IP · Domain · URL',
    blurb: 'Community threat-intel pulses. Optional — pulse counts already work keyless.',
  },
  {
    id: 'greynoise',
    env: 'GREYNOISE_API_KEY',
    label: 'GreyNoise',
    signupUrl: 'https://viz.greynoise.io/signup',
    kinds: 'IP',
    blurb: 'Classifies internet-wide mass scanners — stops false positives on benign scan noise.',
  },
]

const FILE = path.join(process.cwd(), 'data', 'intel-keys.json')

function readStore(): Record<string, string> {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8')) as Record<string, string>
  } catch {
    return {}
  }
}

function writeStore(store: Record<string, string>) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify(store, null, 2), { mode: 0o600 })
}

export function getIntelKey(id: string): string | undefined {
  const def = INTEL_KEY_DEFS.find((d) => d.id === id)
  if (!def) return undefined
  const fromFile = readStore()[id]
  if (fromFile) return fromFile
  return process.env[def.env] || undefined
}

/** Set (or, with an empty value, clear) a runtime key. Returns false for unknown ids. */
export function setIntelKey(id: string, value: string): boolean {
  if (!INTEL_KEY_DEFS.some((d) => d.id === id)) return false
  const store = readStore()
  const v = value.trim()
  if (v) store[id] = v
  else delete store[id]
  writeStore(store)
  return true
}

export interface IntelKeyStatus {
  id: string
  label: string
  env: string
  signupUrl: string
  kinds: string
  blurb: string
  active: boolean
  hint: string | null // masked, e.g. "••••8f2a"
  source: 'runtime' | 'env' | null
}

export function listIntelKeyStatus(): IntelKeyStatus[] {
  const store = readStore()
  return INTEL_KEY_DEFS.map((d) => {
    const inFile = store[d.id]
    const inEnv = process.env[d.env]
    const val = inFile ?? (inEnv || undefined)
    return {
      id: d.id,
      label: d.label,
      env: d.env,
      signupUrl: d.signupUrl,
      kinds: d.kinds,
      blurb: d.blurb,
      active: !!val,
      hint: val ? `••••${val.slice(-4)}` : null,
      source: inFile ? 'runtime' : inEnv ? 'env' : null,
    }
  })
}
