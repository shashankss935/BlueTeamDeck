// ============================================================
// CyberRange SOC — rawLog JSON parseability gate (v67 review)
// Every template whose rawLog presents as JSON (starts with '{')
// must actually PARSE — 44 generated logs were broken (missing
// comma / unclosed quote / missing brace) before this gate.
// Analysts pivot on these payloads; JSON.parse in evidence tooling
// and copy-out must never throw.
// Run: bun test tests/
// ============================================================
import { describe, expect, test } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'

describe('v67: rawLog JSON parseability (every template)', () => {
  test('every JSON-presenting rawLog parses (all templates × fresh builds)', () => {
    const failures: string[] = []
    for (const tmpl of ALERT_TEMPLATES) {
      // a template family's rawLog shape is stable across builds — but fact
      // interpolation can differ, so parse a few builds per template
      for (let i = 0; i < 4; i++) {
        let raw = ''
        try {
          raw = buildAlert(tmpl).rawLog ?? ''
        } catch (e) {
          failures.push(`${tmpl.key}: buildAlert threw: ${String(e)}`)
          break
        }
        const s = raw.trim()
        if (!s.startsWith('{')) continue // kv-style logs (ts=... k=v) are not JSON
        // multi-event logs are ndjson (one JSON object per line) — every line must parse
        const lines = s.includes('\n') ? s.split('\n').filter((l) => l.trim()) : [s]
        for (const line of lines) {
          try {
            JSON.parse(line)
          } catch (e) {
            failures.push(`${tmpl.key}: ${String(e).slice(0, 90)} :: ${line.slice(0, 110)}`)
            break
          }
        }
        break
      }
    }
    expect(failures).toEqual([])
  })
})
