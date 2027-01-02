// ============================================================
// Professional security report templates — original BlueTeamDeck
// structures inspired by common industry report anatomy:
// identity, executive summary, scope, method, evidence-backed
// findings, risk, actions, and conclusion. No external template
// text, layout, or example data is reproduced.
//
// Guide contract:
// - Guide ON: section prompts and the universal checklist help
//   the learner decide what belongs in each section.
// - Guide OFF / Solo / Review / certification: the skeleton is
//   headings only. Prompts, hints, checklists, and model text
//   are withheld until after submission debrief.
// ============================================================

export type ReportTemplateId =
  | 'soc-incident'
  | 'investigation'
  | 'penetration-test'
  | 'vulnerability-assessment'
  | 'security-audit'
  | 'risk-assessment'
  | 'threat-intelligence'

export interface ReportTemplateSection {
  heading: string
  /** Guide-ON writing prompt. Never rendered in Guide OFF skeletons. */
  prompt: string
  /** Guide-ON evidence reminder. Never rendered in Guide OFF skeletons. */
  evidence: string
}

export interface ReportTemplate {
  id: ReportTemplateId
  name: string
  audience: string
  purpose: string
  sections: readonly ReportTemplateSection[]
  /** Deterministic grading vocabulary, checked only after submission. */
  signals: {
    evidence: readonly string[]
    risk: readonly string[]
    action: readonly string[]
  }
}

export interface ReportTemplateGrade {
  templateId: ReportTemplateId
  score: number
  passed: boolean
  wordCount: number
  coveredSections: string[]
  missingSections: string[]
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>
  suggestions: string[]
}

const section = (heading: string, prompt: string, evidence: string): ReportTemplateSection => ({
  heading,
  prompt,
  evidence,
})

export const REPORT_TEMPLATES: readonly ReportTemplate[] = [
  {
    id: 'soc-incident',
    name: 'SOC Incident Report',
    audience: 'Shift lead, incident commander, and service owner',
    purpose: 'Record what fired, what was proved, what was contained, and what remains open.',
    sections: [
      section('Report identity', 'Name the incident, owner, classification, status, and reporting window.', 'Incident reference, detection source, first-seen and last-seen times in UTC.'),
      section('Executive summary', 'Lead with the verdict, severity, business effect, and decision needed.', 'Confirmed facts only; separate suspicion from proof.'),
      section('Timeline', 'Reconstruct detection, triage, escalation, containment, and recovery in order.', 'UTC timestamps tied to named log sources.'),
      section('Affected scope', 'State confirmed users, hosts, accounts, data, and services — plus what was ruled out.', 'Asset identifiers and blast-radius checks.'),
      section('Investigation evidence', 'Explain the attack path or benign cause and the pivots that proved it.', 'Log lines, event identifiers, hashes, indicators, and screenshots or exports.'),
      section('Root cause and control gaps', 'Identify the entry point and the controls that missed, delayed, or limited detection.', 'Configuration state, policy result, and detection coverage.'),
      section('Impact', 'Assess confidentiality, integrity, availability, and operational impact.', 'Records touched, downtime, and uncertainty that remains.'),
      section('Containment, eradication, and recovery', 'List actions taken, owner, completion state, and validation result.', 'Account, host, network, and monitoring changes with timestamps.'),
      section('Recommendations and owners', 'Give prioritised fixes with an owner and target date for each.', 'Detection, hardening, training, and process actions.'),
      section('Conclusion', 'Close with current status, residual risk, and the next review point.', 'Open questions and explicit acceptance or escalation.'),
    ],
    signals: {
      evidence: ['log', 'event', 'hash', 'indicator', 'timeline', 'utc', 'evidence'],
      risk: ['severity', 'impact', 'confidentiality', 'integrity', 'availability', 'residual risk'],
      action: ['contain', 'isolate', 'revoke', 'block', 'reset', 'owner', 'target date'],
    },
  },
  {
    id: 'investigation',
    name: 'Incident Investigation Report',
    audience: 'Incident response lead and technical reviewers',
    purpose: 'Show the hypothesis, evidence chain, alternative explanations, and reasoned conclusion.',
    sections: [
      section('Report identity', 'Identify the case, investigator, classification, and evidence window.', 'Case reference and chain-of-custody note.'),
      section('Question and verdict', 'State the question investigated and the confidence in the answer.', 'Verdict with confidence and what would change it.'),
      section('Scope and method', 'Describe systems, data sources, search pivots, and exclusions.', 'Queries, tools, time range, and limitations.'),
      section('Chronology', 'Build a sourced sequence from first cause to final observed effect.', 'UTC events with source for every material step.'),
      section('Evidence analysis', 'Connect artefacts into a chain and test competing explanations.', 'For, against, and unknown evidence.'),
      section('Root cause', 'Explain the mechanism that allowed the incident, not only the trigger.', 'Control state and causal evidence.'),
      section('Scope of compromise', 'Prove where the actor or fault reached and where it did not.', 'Searched populations and negative results.'),
      section('Impact and risk', 'Quantify data, service, financial, legal, and safety consequences where known.', 'Known impact separated from plausible impact.'),
      section('Response and validation', 'Record containment, eradication, recovery, and retest evidence.', 'Before-and-after checks.'),
      section('Lessons and actions', 'Turn gaps into owned detection, control, and process improvements.', 'Priority, owner, and due date.'),
    ],
    signals: {
      evidence: ['evidence', 'artefact', 'artifact', 'query', 'source', 'timeline', 'chain of custody'],
      risk: ['confidence', 'impact', 'risk', 'compromise', 'uncertainty'],
      action: ['contain', 'eradicate', 'recover', 'validate', 'owner', 'due date'],
    },
  },
  {
    id: 'penetration-test',
    name: 'Penetration Test Report',
    audience: 'System owner, engineering lead, and risk approver',
    purpose: 'Prove exploitable paths safely and make remediation and retest unambiguous.',
    sections: [
      section('Report identity', 'Name the engagement, testers, classification, version, and dates.', 'Authorisation reference and report owner.'),
      section('Executive summary', 'Summarise posture, most serious path, business risk, and priority fixes.', 'Findings by severity without exaggeration.'),
      section('Scope and rules of engagement', 'Define in-scope and excluded assets, windows, techniques, and stop conditions.', 'Authorised targets and safety constraints.'),
      section('Methodology', 'Describe reconnaissance, enumeration, exploitation, post-exploitation, cleanup, and reporting.', 'Standards and tools actually used.'),
      section('Findings summary', 'Tabulate each finding with severity, affected asset, and status.', 'Consistent identifiers and severity rationale.'),
      section('Detailed findings', 'For each issue: cause, proof, impact, affected assets, and remediation.', 'Sanitised requests, outputs, and reproduction steps.'),
      section('Attack path', 'Show how separate weaknesses chained into meaningful access or impact.', 'Entry point, privilege gained, and objective reached or blocked.'),
      section('Business impact', 'Translate technical access into data, service, and trust consequences.', 'Demonstrated impact separated from theoretical impact.'),
      section('Remediation plan', 'Order fixes by exploitability and exposure, with owners and dates.', 'Code, configuration, architecture, and detection actions.'),
      section('Cleanup and retest', 'Confirm test artefacts were removed and define retest evidence.', 'Accounts, files, rules, and data created during testing.'),
    ],
    signals: {
      evidence: ['proof', 'request', 'response', 'output', 'reproduce', 'evidence', 'cvss'],
      risk: ['severity', 'critical', 'high', 'impact', 'exploitable', 'risk'],
      action: ['remediation', 'fix', 'patch', 'owner', 'retest', 'cleanup'],
    },
  },
  {
    id: 'vulnerability-assessment',
    name: 'Vulnerability Assessment Report',
    audience: 'Infrastructure owner, application owner, and patch coordinator',
    purpose: 'Prioritise known weaknesses by exposure and exploitability, then track closure.',
    sections: [
      section('Report identity', 'Identify the assessment, owner, classification, and scan window.', 'Scanner or method and asset inventory source.'),
      section('Executive summary', 'State overall exposure, urgent items, and the remediation decision needed.', 'Counts by severity with trend where available.'),
      section('Scope and coverage', 'List assets assessed, assets missed, credentialed access, and exclusions.', 'Coverage percentage and blind spots.'),
      section('Methodology', 'Explain discovery, validation, false-positive review, and scoring.', 'Tooling, checks, and manual verification.'),
      section('Findings overview', 'Summarise severity, age, exposure, and known exploitation.', 'CVSS, exploit status, and asset criticality.'),
      section('Detailed findings', 'Give affected assets, evidence, cause, and precise remediation per finding.', 'Version, configuration, CVE or control reference where relevant.'),
      section('Risk analysis', 'Explain likely attack paths and business consequences if left open.', 'Internet exposure, privilege, data sensitivity, and compensating controls.'),
      section('Remediation roadmap', 'Sequence patching, configuration, replacement, or risk acceptance.', 'Owner, target date, dependency, and maintenance window.'),
      section('Exceptions and residual risk', 'Record accepted or deferred items and who approved them.', 'Expiry date and compensating control.'),
      section('Conclusion and rescan', 'State the expected posture after remediation and how closure will be proved.', 'Rescan scope and success criteria.'),
    ],
    signals: {
      evidence: ['scan', 'version', 'cve', 'cvss', 'asset', 'evidence', 'validated'],
      risk: ['severity', 'exposure', 'exploited', 'criticality', 'residual risk'],
      action: ['patch', 'upgrade', 'remediation', 'owner', 'target date', 'rescan'],
    },
  },
  {
    id: 'security-audit',
    name: 'Security Audit Report',
    audience: 'Control owners, governance lead, and executive sponsor',
    purpose: 'Assess whether controls are designed and operating as claimed, with traceable evidence.',
    sections: [
      section('Report identity', 'Name the audit, period, auditors, classification, and opinion owner.', 'Mandate and reporting line.'),
      section('Executive summary and opinion', 'Give the overall result, strongest controls, material gaps, and priority actions.', 'Opinion tied to sampled evidence.'),
      section('Scope and criteria', 'Define domains, locations, systems, period, exclusions, and criteria used.', 'Framework or policy clauses mapped to tests.'),
      section('Methodology and sampling', 'Explain interviews, inspection, observation, reperformance, and sample selection.', 'Population, sample size, and limitations.'),
      section('Control assessment', 'Rate each domain and show compliant, partial, and non-compliant results.', 'Control-by-control evidence references.'),
      section('Findings', 'State condition, criteria, cause, effect, and recommendation for each gap.', 'Observed example and affected population.'),
      section('Risk assessment', 'Rank findings by likelihood, impact, and control dependency.', 'Business process and data affected.'),
      section('Management response', 'Record agreed action, disagreement, owner, and committed date.', 'Named accountable owner.'),
      section('Action plan', 'Sequence corrective and preventive actions with milestones.', 'Dependency and evidence of completion.'),
      section('Conclusion', 'Restate assurance level and follow-up audit trigger.', 'Residual risk and overdue-item handling.'),
    ],
    signals: {
      evidence: ['sample', 'evidence', 'control', 'criteria', 'tested', 'population'],
      risk: ['compliant', 'partial', 'non-compliant', 'risk', 'impact', 'assurance'],
      action: ['recommendation', 'management response', 'owner', 'target date', 'follow-up'],
    },
  },
  {
    id: 'risk-assessment',
    name: 'Risk Assessment Report',
    audience: 'Risk owner, security lead, and decision makers',
    purpose: 'Make uncertainty, likelihood, impact, treatment, and residual risk explicit.',
    sections: [
      section('Report identity', 'Identify the assessment, risk owner, classification, and review date.', 'Decision the assessment supports.'),
      section('Assessment overview', 'State objective, scope, assets, processes, and stakeholders.', 'Boundaries and assumptions.'),
      section('Methodology', 'Explain identification, analysis, evaluation, and treatment steps.', 'Framework, scoring model, and evidence sources.'),
      section('Risk criteria', 'Define likelihood, impact, scoring bands, and appetite thresholds.', 'Consistent scale with examples.'),
      section('Risk overview', 'Summarise the register by level, category, and movement.', 'Highest risks and concentration areas.'),
      section('Risk register', 'For each risk: cause, event, consequence, controls, score, and owner.', 'Inherent and residual scores.'),
      section('Treatment plan', 'Choose mitigate, transfer, avoid, or accept with funded actions.', 'Owner, cost or effort, and target date.'),
      section('Residual risk outlook', 'Forecast risk after treatment and identify what remains above appetite.', 'Approval needed for exceptions.'),
      section('Monitoring and review', 'Define indicators, review cadence, and escalation triggers.', 'Metric, threshold, and reporting owner.'),
      section('Conclusion', 'State whether the activity should proceed, pause, or change.', 'Decision, conditions, and expiry.'),
    ],
    signals: {
      evidence: ['evidence', 'assumption', 'control', 'register', 'indicator', 'source'],
      risk: ['likelihood', 'impact', 'risk score', 'residual risk', 'appetite'],
      action: ['mitigate', 'treatment', 'owner', 'target date', 'monitor', 'accept'],
    },
  },
  {
    id: 'threat-intelligence',
    name: 'Threat Intelligence Report',
    audience: 'SOC leadership, detection engineers, and hunt teams',
    purpose: 'Turn reporting into prioritised detections, hunts, blocks, and collection gaps.',
    sections: [
      section('Report identity', 'Name the product, classification, handling caveat, author, and validity window.', 'Handling label and review date.'),
      section('Executive summary', 'Lead with the threat, relevance to the organisation, confidence, and required action.', 'Bottom line before supporting detail.'),
      section('Threat landscape', 'Describe active campaigns, sectors targeted, and change since the last report.', 'Observed activity separated from forecast.'),
      section('Key threats', 'Profile each threat by actor or cluster, capability, infrastructure, and victimology.', 'Attribution confidence and alternative hypotheses.'),
      section('Indicators', 'List indicators with type, first and last seen, confidence, and expiry.', 'Defanged values and source for each indicator.'),
      section('Technique mapping', 'Map behaviour to tactics and techniques that detection can observe.', 'Telemetry source for every mapped technique.'),
      section('Internal exposure', 'State where the organisation matches, is exposed, or has already blocked activity.', 'Search scope, hits, and negative results.'),
      section('Trend and forecast', 'Explain direction, likely next move, and indicators that would confirm it.', 'Time-bounded forecast with confidence.'),
      section('Recommended actions', 'Prioritise block, hunt, detection, patching, and awareness actions.', 'Owner and completion evidence.'),
      section('Collection gaps and conclusion', 'Name unknowns, collection needs, and the decision supported.', 'Gap owner and next update trigger.'),
    ],
    signals: {
      evidence: ['source', 'indicator', 'observed', 'telemetry', 'first seen', 'last seen'],
      risk: ['confidence', 'risk', 'targeting', 'exposure', 'forecast'],
      action: ['block', 'hunt', 'detection', 'patch', 'owner', 'monitor'],
    },
  },
] as const

export const UNIVERSAL_REPORT_CHECKLIST: readonly string[] = [
  'Identity: title, reference, owner, classification, version, and date are present.',
  'Executive summary: verdict, severity or risk, business effect, and decision needed come first.',
  'Scope: included and excluded assets, people, data, and time window are explicit.',
  'Method: sources, tools, queries, samples, and limitations can be repeated by a reviewer.',
  'Findings: every material claim is tied to evidence, not assertion.',
  'Risk: severity or score explains likelihood, impact, exposure, and uncertainty.',
  'Evidence: timestamps use UTC, indicators are defanged where shared, and artefacts are preserved.',
  'Actions: each recommendation has an owner, priority, target date, and validation step.',
  'Conclusion: current status, residual risk, open questions, and next review are unambiguous.',
]

export function reportTemplateById(id: string): ReportTemplate {
  return REPORT_TEMPLATES.find((t) => t.id === id) ?? REPORT_TEMPLATES[0]
}

/**
 * Build a writing skeleton. Guide OFF deliberately returns headings
 * only: no prompts, evidence reminders, checklist, or model content.
 */
export function buildReportSkeleton(templateId: string, guideOff: boolean): string {
  const template = reportTemplateById(templateId)
  const lines: string[] = [`# ${template.name}`, '']
  if (!guideOff) {
    lines.push(`Audience: ${template.audience}`, `Purpose: ${template.purpose}`, '')
  }
  for (const item of template.sections) {
    lines.push(`## ${item.heading}`, '')
    if (!guideOff) {
      lines.push(`Guide prompt: ${item.prompt}`, `Evidence to cite: ${item.evidence}`, '')
    } else {
      lines.push('')
    }
  }
  if (!guideOff) {
    lines.push('## Pre-submission checklist', '')
    for (const item of UNIVERSAL_REPORT_CHECKLIST) lines.push(`- [ ] ${item}`)
    lines.push('')
  }
  return lines.join('\n')
}

function countSignals(lower: string, signals: readonly string[]): number {
  return signals.filter((signal) => lower.includes(signal)).length
}

/**
 * Deterministic post-submission grader. It rewards section coverage
 * plus evidence, risk, and action language, and caps short drafts so
 * heading-only or keyword-stuffed submissions cannot pass.
 */
export function gradeReportTemplate(templateId: string, draft: string): ReportTemplateGrade {
  const template = reportTemplateById(templateId)
  const text = draft.trim()
  const lower = text.toLowerCase()
  const wordCount = text ? text.split(/\s+/).filter(Boolean).length : 0

  const coveredSections = template.sections
    .filter((item) => lower.includes(item.heading.toLowerCase()))
    .map((item) => item.heading)
  const missingSections = template.sections
    .filter((item) => !coveredSections.includes(item.heading))
    .map((item) => item.heading)

  const evidenceHits = countSignals(lower, template.signals.evidence)
  const riskHits = countSignals(lower, template.signals.risk)
  const actionHits = countSignals(lower, template.signals.action)

  const sectionScore = Math.round((coveredSections.length / template.sections.length) * 55)
  const evidenceScore = Math.min(15, evidenceHits * 3)
  const riskScore = Math.min(15, riskHits * 3)
  const actionScore = Math.min(15, actionHits * 3)
  const rawScore = sectionScore + evidenceScore + riskScore + actionScore
  const score = wordCount < 120 ? Math.min(rawScore, Math.round((wordCount / 120) * 60)) : rawScore

  const checks = [
    {
      id: 'sections',
      label: 'Template section coverage',
      passed: coveredSections.length >= Math.ceil(template.sections.length * 0.8),
      detail: `${coveredSections.length}/${template.sections.length} sections present.`,
    },
    {
      id: 'evidence',
      label: 'Evidence-backed claims',
      passed: evidenceHits >= 3,
      detail: `${evidenceHits} evidence signals cited.`,
    },
    {
      id: 'risk',
      label: 'Risk and impact reasoning',
      passed: riskHits >= 3,
      detail: `${riskHits} risk signals present.`,
    },
    {
      id: 'actions',
      label: 'Owned next actions',
      passed: actionHits >= 3,
      detail: `${actionHits} action signals present.`,
    },
    {
      id: 'depth',
      label: 'Substantive draft',
      passed: wordCount >= 120,
      detail: `${wordCount} words written.`,
    },
  ]

  const suggestions: string[] = []
  if (missingSections.length) suggestions.push(`Add the missing sections: ${missingSections.join(', ')}.`)
  if (evidenceHits < 3) suggestions.push('Cite concrete evidence: named logs, timestamps, artefacts, samples, or measured results.')
  if (riskHits < 3) suggestions.push('Explain severity or risk through likelihood, impact, exposure, and uncertainty.')
  if (actionHits < 3) suggestions.push('Give every recommendation an owner, priority, target date, and validation step.')
  if (wordCount < 120) suggestions.push('Expand beyond headings: a reviewer needs the reasoning and evidence, not only the structure.')

  return {
    templateId: template.id,
    score,
    passed: score >= 75 && checks.every((check) => check.passed),
    wordCount,
    coveredSections,
    missingSections,
    checks,
    suggestions,
  }
}
