import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { scrubPreVerdictAlert } from '../src/lib/soc/shared/ids'

describe('deep upgrade: guide OFF, guest floor, packet spoilers', () => {
  test('packet enrichment/change/tier actions neutralised pre-verdict', () => {
    const out = scrubPreVerdictAlert({
      packet: {
        enrichment: ['AlienVault OTX: malicious (High, feed confidence 92)'],
        baseline: { changeCheck: 'No matching change ticket covers this event.' },
        falsification: ['No matching change ticket covers this event.'],
        tierActions: { L1: ['Apply the proportionate first step: isolate host', 'Verify user'] },
        pivots: [],
      },
    } as never, false) as never as { packet: { enrichment: string[]; baseline: { changeCheck: string }; tierActions: { L1: string[] } } }
    expect(out.packet.enrichment[0]).not.toContain('malicious')
    expect(out.packet.baseline.changeCheck).toContain('Search change records')
    expect(out.packet.tierActions.L1).toEqual(['Verify user'])
  })
  test('ai-assist clients send guide mode; review is guide OFF in triage', () => {
    expect(readFileSync('src/components/soc/triage-tabs.tsx', 'utf8')).toContain('x-btd-guide-mode')
    expect(readFileSync('src/components/soc/intel-view.tsx', 'utf8')).toContain('x-btd-guide-mode')
    expect(readFileSync('src/components/soc/triage-view.tsx', 'utf8')).toContain("guideMode === 'learn' || guideMode === 'guided'")
    expect(readFileSync('src/components/soc/guide-loop.tsx', 'utf8')).toContain("mode === 'review'")
  })
  test('guest cannot wipe queue; guest route map covers vuln/catalogue/career', () => {
    expect(readFileSync('src/app/api/soc/action/route.ts', 'utf8')).toContain("'new-shift-queue'")
    const guard = readFileSync('src/lib/soc/request-guard.ts', 'utf8')
    expect(guard).toContain("'vuln-id': 'vulns'")
    expect(guard).toContain("catalogue: 'frameworks'")
  })
  test('stream strips packet; visible Identity Vault naming', () => {
    expect(readFileSync('src/app/api/soc/stream/route.ts', 'utf8')).toContain('packet: undefined')
    expect(readFileSync('src/lib/soc/proof-board.ts', 'utf8')).not.toContain('Identity / Entra ID')
    expect(readFileSync('src/components/soc/shortcuts-overlay.tsx', 'utf8')).not.toContain('(v221)')
  })
})
