import { describe, expect, test } from 'bun:test'
import fs from 'node:fs'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { scrubPreVerdictAlert } from '../src/lib/soc/shared/ids'
import { SOC_EXAMS } from '../src/lib/soc/academy-exams'
import { LESSON_QUIZZES } from '../src/lib/soc/academy-quiz-bank'
import { CLOUDX_EXPANSION } from '../src/lib/soc/academy-lessons-cloudx'
import { L2X_EXPANSION } from '../src/lib/soc/academy-lessons-l2x'
import { L3X_EXPANSION } from '../src/lib/soc/academy-lessons-l3x'

describe('audit fix wave: T0853 remap, pre-verdict spoiler purge, UI neutralization, SC-200/BTL2/OT gaps', () => {
  test('zero deprecated ATT&CK v20 ICS T0853 / T0807 templates across full catalogue', () => {
    const bad: string[] = []
    for (const t of ALERT_TEMPLATES) {
      const a = buildAlert(t)
      if (a.mitreId === 'T0853' || a.mitreId === 'T0807') {
        bad.push(`${t.key}: ${a.mitreId}`)
      }
    }
    expect(bad).toEqual([])
  })

  test('zero pre-verdict spoiler words in titles or editorialized rawLog fields across full catalogue', () => {
    const titleSpoiler = /\b(benign|false\s*positive|true\s*positive|legitimate|expected|routine|authorized|authorised|approved|ticketed|maintenance\s*window|dr[\s-]?drill|drill|pentest|red[\s-]?team|purple[\s-]?team|load[\s-]?test|test[\s-]?bucket|disaster[\s-]?recovery[\s-]?test|remediation\s+verification)\b/i
    const rawSpoiler = /(sign[- ]off in place|identical \d+ prior|[a-z_]*ticket=none|\(approved window\)|matches campaign plan|\bprinciple=|\bdesign=|\bdr_calendar=|\bdrill_ref=|\binspection_ref=|\bdisposition=|\bverdict=)/i
    const badTitles: string[] = []
    const badLogs: string[] = []
    for (const t of ALERT_TEMPLATES) {
      const p = scrubPreVerdictAlert(buildAlert(t), false)
      if (titleSpoiler.test(p.title)) badTitles.push(`${t.key}: ${p.title}`)
      if (rawSpoiler.test(p.rawLog)) badLogs.push(`${t.key}: ${p.rawLog.slice(0, 120)}`)
    }
    expect(badTitles).toEqual([])
    expect(badLogs).toEqual([])
  })

  test('TimelineTab, EndpointTab, and IntelTab gate verdict-revealing labels on classified', () => {
    const tabs = fs.readFileSync('src/components/soc/triage-tabs.tsx', 'utf8')
    const triage = fs.readFileSync('src/components/soc/triage-view.tsx', 'utf8')
    const scenario = fs.readFileSync('src/components/soc/training/scenario-workspace.tsx', 'utf8')
    expect(tabs).toContain("const actorLabel = !classified && (t.actor === 'attacker' || t.actor === 'insider') ? 'observed actor' : t.actor")
    expect(tabs).toContain('export function EndpointTab({ e, classified = false }')
    expect(tabs).toContain('Pending analyst review')
    expect(tabs).toContain("artifact recorded — verify hash & signer")
    expect(tabs).toContain("review feed hits")
    expect(triage).toContain('<EndpointTab e={ev.endpoint} classified={Boolean(a.classification)} />')
    expect(scenario).toContain('<EndpointTab e={ev.endpoint} classified={Boolean(focus.classification)} />')
  })

  test('SC-200 Oct 2026, RMM abuse, and OT/ICS Purdue + ATT&CK v20 T1701 covered in lessons, quizzes, and exams', () => {
    const lessonText = [
      JSON.stringify(CLOUDX_EXPANSION),
      JSON.stringify(L2X_EXPANSION),
      JSON.stringify(L3X_EXPANSION),
    ].join('\n')
    const quizText = LESSON_QUIZZES.map((q) => JSON.stringify(q)).join('\n')
    const examText = SOC_EXAMS.flatMap((e) => e.questions.map((q) => JSON.stringify(q))).join('\n')

    for (const pat of [/Defender for Cloud Apps/i, /Sentinel MCP Server/i, /Security Copilot/i, /Summary Rules/i, /Attack Disruption/i, /ScreenConnect/i, /Purdue/i, /T1701/i]) {
      expect(lessonText, `lesson missing ${pat}`).toMatch(pat)
    }
    for (const pat of [/Sentinel MCP Server/i, /ScreenConnect/i, /T1701/i]) {
      expect(quizText, `quiz missing ${pat}`).toMatch(pat)
    }
    for (const pat of [/Defender for Cloud Apps/i, /Sentinel MCP Server/i, /T1701/i]) {
      expect(examText, `exam missing ${pat}`).toMatch(pat)
    }
  })
})
