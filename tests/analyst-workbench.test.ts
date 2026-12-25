import { describe, expect, test } from 'bun:test'
import { analyzeEmailHeaders, decodeBase64, defang, extractIocs, gradeEscalationNote, parseScenarioCsv, refang, SCENARIO_SAMPLE_CSV, searchLogs } from '../src/lib/soc/analyst-workbench'

describe('analyst workbench', () => {
  test('decodes PowerShell UTF-16LE and IOC defang/refang', () => {
    const payload = Buffer.from('whoami', 'utf16le').toString('base64')
    expect(decodeBase64(`powershell -EncodedCommand ${payload}`).utf16le).toContain('whoami')
    expect(defang('https://evil.example/a 203.0.113.44')).toContain('hxxps://evil[.]example')
    expect(refang('hxxps://evil[.]example')).toBe('https://evil.example')
    expect(extractIocs('mail a@b.example ip 203.0.113.44').ips).toEqual(['203.0.113.44'])
  })
  test('email headers, log search, rubric, CSV aliases', () => {
    const h = analyzeEmailHeaders('From: a@bank.example\nReturn-Path: <x@evil.example>\nReply-To: y@evil.example\nAuthentication-Results: spf=fail dkim=pass dmarc=fail')
    expect(h.checks[0].result).toBe('fail')
    expect(searchLogs([{ id: '1', ts: '', source: 'EDR', level: 'High', host: 'fin-ws-14', user: 'm.patel', src: '203.0.113.44', dst: '10.0.0.1', eventId: '4688', message: 'x', raw: 'x' }], 'host:fin user:m.patel ip:203.0.113.44')).toHaveLength(1)
    expect(gradeEscalationNote('Asset fin-ws-14 IOC 203.0.113.44 evidence log process timeline baseline scope next isolate and escalate to L2 for validation and hunt same hash across estate').score).toBeGreaterThanOrEqual(80)
    expect(parseScenarioCsv(SCENARIO_SAMPLE_CSV)[0].correlatedLogs).toHaveLength(3)
    expect(parseScenarioCsv('src_ip,user,host,log\n203.0.113.1,m.patel,fin-ws-14,raw')[0].source_ip).toBe('203.0.113.1')
  })
})
