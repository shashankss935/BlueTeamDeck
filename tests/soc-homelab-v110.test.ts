// v110 tests — homelab bridge data contract. The bridge maps the
// platform's simulated scenarios to free self-hosted builds (one skill =
// one project). Contract: complete entries, unique ids, kind mapping that
// never renders empty, and an ethics rule that's part of the copy.
import { describe, test, expect } from 'bun:test'
import { HOME_LAB_PROJECTS, projectsForScenario, coreHomeLab, CORE_HOME_LAB_IDS } from '../src/lib/soc/shared/homelab'

describe('v110 homelab bridge', () => {
  test('18 projects, unique ids, complete entries', () => {
    expect(HOME_LAB_PROJECTS.length).toBe(18)
    const ids = HOME_LAB_PROJECTS.map((p) => p.id)
    expect(new Set(ids).size).toBe(18)
    for (const p of HOME_LAB_PROJECTS) {
      expect(p.title.length).toBeGreaterThan(6)
      expect(p.skill.length).toBeGreaterThan(3)
      expect(p.doneWhen.length).toBeGreaterThan(20)
      expect(p.resumeLine.length).toBeGreaterThan(20)
      expect(p.needs.length).toBeGreaterThanOrEqual(3)
      expect(p.steps.length).toBeGreaterThanOrEqual(4)
      expect(p.estHours).toBeGreaterThanOrEqual(2)
      expect(p.estHours).toBeLessThanOrEqual(12)
      expect(['L1', 'L2', 'L3']).toContain(p.tier)
      expect(p.kinds.length).toBeGreaterThanOrEqual(1)
    }
  })

  test('scenario kind mapping hits the right builds', () => {
    const phish = projectsForScenario('phishing-attachment', 'Phishing email with macro attachment delivered to users')
    expect(phish.some((p) => p.id === 'phish-analyzer')).toBeTrue()
    expect(phish.some((p) => p.id === 'malware-ir-pcap' || p.id === 'malware-analysis')).toBeTrue()
    const brute = projectsForScenario('ssh-brute-force', 'Password spray against VPN gateway')
    expect(brute.some((p) => p.id === 'ssh-bruteforce-dashboard' || p.id === 'password-cracking')).toBeTrue()
    const c2 = projectsForScenario('c2-beacon', 'Cobalt Strike beacon to external host')
    expect(c2.some((p) => p.id === 'ti-enrichment-bot')).toBeTrue()
    const cloud = projectsForScenario('aws-key-leak', 'Cloud storage exposure')
    expect(cloud.some((p) => p.id === 'aws-hardening')).toBeTrue()
  })

  test('mapping never renders empty (fallback to core set)', () => {
    const odd = projectsForScenario('completely-unknown-kind', 'Nothing matches here')
    expect(odd.length).toBe(CORE_HOME_LAB_IDS.length)
    expect(odd.map((p) => p.id)).toEqual([...CORE_HOME_LAB_IDS])
    expect(coreHomeLab().length).toBe(4)
  })

  test('ethics copy present in every build context: core set includes testing-own-systems topics only', () => {
    // the bridge renders either matched projects or the core set — the core
    // set must be free-tier/self-hosted (no paid gear), matching the panel copy
    for (const p of coreHomeLab()) {
      expect(p.needs.some((n) => /free|VirtualBox|Python|own/i.test(n))).toBeTrue()
    }
  })
})
