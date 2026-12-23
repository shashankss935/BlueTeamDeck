#!/usr/bin/env python3
"""Rewrite the four stale v135 describe blocks to the current 7-course corpus."""
p = '/home/z/my-project/tests/academy-v135.test.ts'
src = open(p).read()
lines = src.split('\n')

script_start = next(i for i, l in enumerate(lines) if 'scripting lessons' in l and l.startswith('describe'))
cap_start = next(i for i, l in enumerate(lines) if 'capstone upgrades' in l and l.startswith('describe'))
add_start = next(i for i, l in enumerate(lines) if 'content additions' in l and l.startswith('describe'))
tot_start = next(i for i, l in enumerate(lines) if 'curriculum totals after' in l and l.startswith('describe'))
assert script_start < cap_start < add_start < tot_start, (script_start, cap_start, add_start, tot_start)

script_new = """describe('v135: scripting lessons (the audit\\'s biggest skills hole)', () => {
  // Dec-12: the dedicated l1x-script / l3x-script lessons were folded into
  // the 7-course consolidation — the scripting craft now lives in l1-19
  // (Practical SIEM craft: filters, time ranges, pivots) and l3-16 (SPL and
  // KQL for threat hunters, the paired query patterns).
  test('the scripting craft is taught in both tier courses with full structure', () => {
    const soc101 = trackByCode('SOC-101')!
    const soc301 = trackByCode('SOC-301')!
    const l1 = soc101.lessons.find((l) => l.id === 'l1-19')!
    const l3 = soc301.lessons.find((l) => l.id === 'l3-16')!
    expect(l1.title).toContain('Practical SIEM craft')
    expect(l1.sections.length).toBeGreaterThanOrEqual(5)
    expect(l3.title).toContain('SPL and KQL')
    expect(l3.sections.length).toBeGreaterThanOrEqual(5)
  })
  test('both lessons carry their 5-question KCs in the shared bank', () => {
    const ids = new Set(LESSON_QUIZZES.map((e) => e.id))
    expect(ids.has('l1-19')).toBe(true)
    expect(ids.has('l3-16')).toBe(true)
    for (const id of ['l1-19', 'l3-16']) {
      const q = LESSON_QUIZZES.find((e) => e.id === id)!
      expect(q.questions).toHaveLength(5)
      for (const item of q.questions) expect(item.hint).toBeTruthy()
    }
  })
  test('both lessons carry 2026 currency blocks', async () => {
    const { SOC101_UPGRADE } = await import('../src/lib/soc/academy-upgrade/soc-101')
    const { SOC301_UPGRADE } = await import('../src/lib/soc/academy-upgrade/soc-301')
    expect(SOC101_UPGRADE.currency['l1-19']).toBeDefined()
    expect(SOC301_UPGRADE.currency['l3-16']).toBeDefined()
  })
})"""

cap_new = """describe('v135: capstone upgrades from the audit', () => {
  // Dec-12: NET-401's capstone runs through the wire exam (examId set);
  // SOC-201's capstone is the connected-incident lab (evidence families
  // across phishing/execution/persistence/network in one investigation).
  test('NET-401 capstone resolves to the wire exam', () => {
    const cap = ACADEMY_MODULES['NET-401'].capstone
    expect(cap).toBeDefined()
    expect(cap!.examId).toBe('wire')
  })
  test('SOC-201 capstone is the connected-incident investigation lab', () => {
    const cap = ACADEMY_MODULES['SOC-201'].capstone
    const b = cap?.blurb ?? ''
    expect(b).toContain('connected')
    expect(cap?.lab).toBeDefined()
  })
})"""

add_new = """describe('v135: content additions', () => {
  // Dec-12: the 4740/ADCS standalone additions were consolidated into the
  // event-log tables (l1-05 Windows fundamentals) and the AD attack-chain
  // lessons (SOC-201). The daily-operations module became soc101-m7
  // (Incident Response and Shift Handover); the SOC-101 capstone is the
  // simulated alert-queue lab.
  test('the logon-lockout craft is taught in the Windows fundamentals lesson', async () => {
    const src = await read('src/lib/soc/academy-curriculum-l1.ts')
    expect(src).toContain('4740')
    expect(src.toLowerCase()).toContain('locked out')
  })
  test('the AD attack chain (Kerberos abuse) completes in SOC-201', async () => {
    const src = await read('src/lib/soc/academy-curriculum-l2.ts')
    expect(src).toContain('Kerberos')
  })
  test('the shift-operations module and queue capstone exist', () => {
    const m7 = ACADEMY_MODULES['SOC-101'].modules.find((m) => m.id === 'soc101-m7')
    expect(m7?.title).toContain('Incident Response and Shift Handover')
    const cap = ACADEMY_MODULES['SOC-101'].capstone
    expect(cap?.blurb).toContain('simulated SOC alert queue')
    expect(cap?.lab).toBeDefined()
  })
})"""

tot_new = """describe('v135: curriculum totals after the additions', () => {
  test('166 lessons, every id unique', () => {
    expect(TOTAL_LESSONS).toBe(166)
    const all = ACADEMY_TRACKS.flatMap((t) => t.lessons.map((l) => l.id))
    expect(new Set(all).size).toBe(all.length)
  })
  test('the bank covers every lesson exactly (166 KC entries)', () => {
    const ids = new Set(LESSON_QUIZZES.map((e) => e.id))
    for (const l of ACADEMY_TRACKS.flatMap((t) => t.lessons)) expect(ids.has(l.id)).toBe(true)
    expect(LESSON_QUIZZES.length).toBe(166)
  })
})"""

out = lines[:script_start] \
    + script_new.split('\n') + ['', ''] \
    + cap_new.split('\n') + ['', ''] \
    + add_new.split('\n') + ['', ''] \
    + tot_new.split('\n') + ['']

open(p, 'w').write('\n'.join(out))
print('v135 rewritten OK')
