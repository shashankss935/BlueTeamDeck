// ============================================================
// v199 U7 — live-intel key rotation (FEATURE_STATUS row 35:
// "key rotation / multi-tenant keys" pending). Unit level, using a
// temp FILE via process.cwd() redirect is NOT possible (module
// hardcodes data/intel-keys.json) → tests run against the REAL
// store path but always clean up after themselves, and the store
// is normally absent (data/ gitignored).
// ============================================================
import { describe, expect, test } from 'bun:test'
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { dirname } from 'path'
import {
  INTEL_KEY_DEFS, setIntelKey, rotateIntelKey, rotationHistory, getIntelKey, listIntelKeyStatus, resetIntelStoreForTest,
} from '../src/lib/soc/intel-keys'

const STORE_PATH = new URL('../data/intel-keys.json', import.meta.url).pathname

function cleanup() {
  try { unlinkSync(STORE_PATH) } catch { /* absent = clean */ }
}

describe('v199 U7: intel key rotation', () => {
  test('rotate replaces the live key and keeps the old tail in the ledger', () => {
    cleanup()
    setIntelKey('virustotal', 'vt-key-alpha-1234')
    expect(getIntelKey('virustotal')).toBe('vt-key-alpha-1234')
    expect(rotationHistory('virustotal')).toHaveLength(0)

    expect(rotateIntelKey('virustotal', 'vt-key-beta-5678')).toBeTrue()
    expect(getIntelKey('virustotal')).toBe('vt-key-beta-5678')
    const hist = rotationHistory('virustotal')
    expect(hist).toHaveLength(1)
    expect(hist[0].hint).toBe('••••1234')
    expect(hist[0].rotatedAt).toBeTruthy()
    cleanup()
  })

  test('multiple rotations keep the last five, newest first', () => {
    cleanup()
    setIntelKey('abuseipdb', 'k-0001')
    for (let i = 2; i <= 8; i++) rotateIntelKey('abuseipdb', `k-000${i}`)
    const hist = rotationHistory('abuseipdb')
    expect(hist).toHaveLength(5)
    expect(hist[0].hint).toBe('••••0007') // newest-first
    expect(hist[4].hint).toBe('••••0003')
    cleanup()
  })

  test('rotation never writes the raw replaced key anywhere in the store file', () => {
    cleanup()
    setIntelKey('otx', 'raw-secret-abcdef')
    rotateIntelKey('otx', 'raw-newsecret-ghijkl')
    const rawFile = readFileSync(STORE_PATH, 'utf8')
    expect(rawFile).toContain('raw-newsecret-ghijkl') // current key IS stored
    expect(rawFile).not.toContain('raw-secret-abcdef') // replaced key is NOT
    expect(rawFile).toContain('••••cdef') // only its masked tail
    cleanup()
  })

  test('set on an empty store never creates bogus ledger entries; unknown id rejected', () => {
    cleanup()
    expect(rotateIntelKey('not-a-key', 'x')).toBeFalse()
    expect(rotateIntelKey('greynoise', '')).toBeFalse() // empty new value
    setIntelKey('greynoise', 'first-key')
    expect(rotationHistory('greynoise')).toHaveLength(0)
    cleanup()
  })

  test('legacy flat store shape migrates transparently', () => {
    // write the OLD shape (flat Record<string,string>) and read it back
    // through the new {keys, rotated} reader. The v209 EROFS memStore
    // caches the first load for the isolate — reset it so this test
    // exercises the COLD-BOOT file migration path it was written for.
    resetIntelStoreForTest()
    cleanup()
    mkdirSync(dirname(STORE_PATH), { recursive: true })
    writeFileSync(STORE_PATH, JSON.stringify({ virustotal: 'legacy-flat-key-9999' }))
    expect(getIntelKey('virustotal')).toBe('legacy-flat-key-9999')
    const status = listIntelKeyStatus().find((k) => k.id === 'virustotal')
    expect(status?.source).toBe('runtime')
    // a rotation on the migrated store works
    rotateIntelKey('virustotal', 'post-migration-key')
    expect(getIntelKey('virustotal')).toBe('post-migration-key')
    expect(rotationHistory('virustotal')[0].hint).toBe('••••9999')
    cleanup()
  })
})

describe('v199 U7: the keys route exposes PUT rotation with the admin gate', () => {
  const src = readFileSync(new URL('../src/app/api/soc/intel/keys/route.ts', import.meta.url), 'utf8')

  test('PUT rotate exists and is ROLE-gated (v223: auth admin, the token gate retired)', () => {
    expect(src).toContain('export async function PUT(req: Request)')
    expect(src).toContain('rotateIntelKey')
    expect(src).toContain("route: 'intel-keys-put', auth: 'admin'")
    // the shared token helper is gone from routing
    expect(src).not.toContain('adminDenied')
    expect(src).not.toContain('x-soc-admin-token')
  })

  test('GET now carries the masked rotations ledger', () => {
    expect(src).toContain('rotationHistory')
    expect(src).toContain('rotations:')
  })

  test('the four key defs are untouched (virustotal/abuseipdb/otx/greynoise)', () => {
    expect(INTEL_KEY_DEFS.map((d) => d.id)).toEqual(['virustotal', 'abuseipdb', 'otx', 'greynoise'])
  })
})

cleanup()
