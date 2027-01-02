import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import {
  REPORT_TEMPLATES,
  UNIVERSAL_REPORT_CHECKLIST,
  buildReportSkeleton,
  gradeReportTemplate,
} from '../src/lib/soc/report-templates'

describe('professional report templates', () => {
  test('covers incident, investigation, testing, assessment, audit, risk, and intelligence', () => {
    expect(REPORT_TEMPLATES.map((t) => t.id)).toEqual([
      'soc-incident',
      'investigation',
      'penetration-test',
      'vulnerability-assessment',
      'security-audit',
      'risk-assessment',
      'threat-intelligence',
    ])
    for (const template of REPORT_TEMPLATES) {
      expect(template.sections.length).toBeGreaterThanOrEqual(10)
      expect(template.audience.length).toBeGreaterThan(10)
      expect(template.purpose.length).toBeGreaterThan(20)
      // Names-only rule: template names carry no module numbers.
      expect(template.name).not.toMatch(/\d/)
    }
    expect(UNIVERSAL_REPORT_CHECKLIST.length).toBeGreaterThanOrEqual(8)
  })

  test('Guide ON skeleton includes prompts, evidence reminders, and checklist', () => {
    const skeleton = buildReportSkeleton('soc-incident', false)
    expect(skeleton).toContain('Guide prompt:')
    expect(skeleton).toContain('Evidence to cite:')
    expect(skeleton).toContain('Pre-submission checklist')
    expect(skeleton).toContain('Executive summary')
  })

  test('Guide OFF skeleton is headings only with zero coaching', () => {
    for (const template of REPORT_TEMPLATES) {
      const skeleton = buildReportSkeleton(template.id, true)
      expect(skeleton).toContain(`# ${template.name}`)
      for (const item of template.sections) expect(skeleton).toContain(`## ${item.heading}`)
      expect(skeleton).not.toContain('Guide prompt')
      expect(skeleton).not.toContain('Evidence to cite')
      expect(skeleton).not.toContain('checklist')
      expect(skeleton).not.toContain(template.purpose)
      for (const item of template.sections) {
        expect(skeleton).not.toContain(item.prompt)
        expect(skeleton).not.toContain(item.evidence)
      }
    }
  })

  test('grader passes a substantive evidence-backed report and caps headings-only drafts', () => {
    const template = REPORT_TEMPLATES[0]
    const strong = [
      `# ${template.name}`,
      ...template.sections.map((item) =>
        `## ${item.heading}\nEvidence from the UTC timeline and event log shows the confirmed scope, severity, impact on confidentiality, integrity and availability, and residual risk. Containment actions isolate the host, revoke sessions, block the indicator, reset credentials, and assign an owner with a target date. The hash and indicator evidence support the conclusion and validation plan for the service owner and shift lead.`,
      ),
    ].join('\n\n')
    const grade = gradeReportTemplate(template.id, strong)
    expect(grade.passed).toBe(true)
    expect(grade.score).toBeGreaterThanOrEqual(75)
    expect(grade.missingSections).toEqual([])

    const headingsOnly = gradeReportTemplate(template.id, buildReportSkeleton(template.id, true))
    expect(headingsOnly.passed).toBe(false)
    expect(headingsOnly.score).toBeLessThan(75)
  })

  test('report lab, capstones, and AAR expose templates without Guide OFF coaching', () => {
    const reportLab = readFileSync('src/components/soc/academy/report-lab-panel.tsx', 'utf8')
    const labsPanel = readFileSync('src/components/soc/academy/labs-panel.tsx', 'utf8')
    const aar = readFileSync('src/components/soc/aar-view.tsx', 'utf8')

    expect(reportLab).toContain('REPORT_TEMPLATES')
    expect(reportLab).toContain("guideMode === 'solo' || guideMode === 'review'")
    expect(reportLab).toContain('buildReportSkeleton(template.id, guideOff)')
    expect(reportLab).toContain('!guideOff && showOutline')

    expect(labsPanel).toContain('buildReportSkeleton(templateId, guideOff || certMode)')
    expect(labsPanel).toContain('Guide OFF: prompts and checklist withheld.')

    expect(aar).toContain('REPORT_TEMPLATES')
    expect(aar).toContain('buildReportSkeleton(templateId, false)')
  })
})
