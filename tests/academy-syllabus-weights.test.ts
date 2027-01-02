import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  CERT_BENCHMARKS,
  domainAllocatedHours,
  parseDomainWeight,
} from '../src/lib/soc/academy-cert-benchmarks'
import { ACADEMY_TRACKS } from '../src/lib/soc/academy-curriculum'
import { ACADEMY_CAPSTONES, ACADEMY_LABS } from '../src/lib/soc/academy-labs/catalog'
import { ARTIFACT_PACKS } from '../src/lib/soc/academy-artifact-packs'
import { PBQ_BANKS } from '../src/lib/soc/pbq'

describe('Academy syllabus domain weights & lab hours', () => {
  test('all 7 tracks have domain weights summing to exactly 100%', () => {
    expect(CERT_BENCHMARKS.length).toBe(7)
    for (const b of CERT_BENCHMARKS) {
      const sum = b.domains.reduce((s, d) => s + parseDomainWeight(d.weight), 0)
      expect(sum).toBe(100)
      expect(b.domains.every((d) => d.focus.trim().length > 30)).toBe(true)
    }
  })

  test('syllabusHours match live 214-lesson minutes, VM labs, artifact packs, capstones, and exam pools', () => {
    for (const b of CERT_BENCHMARKS) {
      const track = ACADEMY_TRACKS.find((t) => t.code === b.trackCode)
      expect(track).toBeDefined()
      const realTheoryHours = Math.round((track!.lessons.reduce((s, l) => s + l.mins, 0) / 60) * 10) / 10
      expect(Math.abs(b.syllabusHours.theoryHours - realTheoryHours)).toBeLessThanOrEqual(0.2)

      const sumH = Math.round((b.syllabusHours.theoryHours + b.syllabusHours.labHours + b.syllabusHours.examPrepHours) * 10) / 10
      expect(b.syllabusHours.totalHours).toBe(sumH)
      expect(b.syllabusHours.labHours).toBeGreaterThan(0)
      expect(b.syllabusHours.examPrepHours).toBeGreaterThan(0)

      const realLabs = ACADEMY_LABS.filter((l) => l.course === track!.name).length
      const realCaps = ACADEMY_CAPSTONES.filter((c) => c.course === track!.name).length
      const realPacks = ARTIFACT_PACKS.filter((p) => p.trackCode === b.trackCode)
      const realTasks = realPacks.reduce((s, p) => s + p.tasks.length, 0)
      expect(b.syllabusHours.vmLabCount).toBe(realLabs)
      expect(b.syllabusHours.capstoneCount).toBe(realCaps)
      expect(b.syllabusHours.artifactPackCount).toBe(realPacks.length)
      expect(b.syllabusHours.artifactTaskCount).toBe(realTasks)
      expect(b.syllabusHours.labBreakdown.length).toBeGreaterThan(20)

      expect(b.examPool.pbqPool).toBe(PBQ_BANKS[b.examId].length)
      expect(b.examPool.overlap).toBe('0%')
      expect(b.examPool.mcqPool).toBeGreaterThanOrEqual(220)

      const domainHourSum = b.domains.reduce((s, d) => s + domainAllocatedHours(b.syllabusHours.totalHours, d.weight), 0)
      expect(Math.abs(domainHourSum - b.syllabusHours.totalHours)).toBeLessThanOrEqual(0.4)
    }
  })

  test('domain focuses cover upgraded Security+, AD/vuln/SBOM, DFIR/malware, SC-200, PCAP, and CTI topics', () => {
    const text = (code: string) => CERT_BENCHMARKS.find((b) => b.trackCode === code)!.domains.map((d) => `${d.name} ${d.focus}`).join(' ')
    expect(text('SOC-101')).toMatch(/PKI.*Zero Trust.*GRC|Zero Trust/s)
    expect(text('SOC-101')).toMatch(/vulnerability/i)
    expect(text('SOC-201')).toMatch(/Kerberoast.*DCSync.*ADCS/i)
    expect(text('SOC-201')).toMatch(/SBOM/i)
    expect(text('SOC-301')).toMatch(/MFT\/USN/i)
    expect(text('SOC-301')).toMatch(/EVTX/i)
    expect(text('SOC-301')).toMatch(/config extraction/i)
    expect(text('CLOUD-401')).toMatch(/Sentinel.*Defender.*KQL/i)
    expect(text('NET-401')).toMatch(/tshark.*DNS tunnelling/is)
    expect(text('CTI-401')).toMatch(/MISP.*OpenCTI/i)
  })

  test('UI uses sd-* tokens (no hardcoded hex), accessible bar role, and names-only lab labels', () => {
    const panels = readFileSync('src/components/soc/academy/panels.tsx', 'utf8')
    expect(panels).toContain('role="img"')
    expect(panels).toContain('Syllabus Time &amp; Lab Budget')
    expect(panels).toContain('overlap')
    expect(/#[0-9a-fA-F]{3,8}\b/.test(panels)).toBe(false)
    for (const b of CERT_BENCHMARKS) {
      expect(/\b(m\d+|module \d+)\b/i.test(b.syllabusHours.labBreakdown)).toBe(false)
    }
  })
})
