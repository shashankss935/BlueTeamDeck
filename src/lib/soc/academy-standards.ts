// ============================================================
// BlueTeamDeck SOC Simulator — Academy standards & version register (v134)
//
// The single source of truth for every versioned standard the
// Academy teaches, answering the blueprint's "central standards
// and version register" item: name, baseline version taught,
// authoritative URL, last verified date, and the curriculum
// surfaces that carry the content. The applyUpgrades tests and
// audit-academy script can now assert against this register
// instead of grepping prose for version strings.
//
// Rules (enforced in tests/academy-v134.test.ts):
//   • every entry needs a non-empty version, an https url and a
//     verifiedOn date — fabricated references are worse than none
//   • `stale` entries carry a replacement note and MUST have a
//     successor the lessons reference instead
// ============================================================

export interface StandardEntry {
  /** framework / standard name as the lessons name it */
  name: string
  /** the baseline version the Academy teaches */
  version: string
  /** authoritative source (vendor/standards body, not a blog) */
  url: string
  /** last date a human or agent actually opened the source */
  verifiedOn: string
  /** curriculum surfaces that teach against this baseline */
  lessons: string[]
  /** optional note: e.g. where an older version still appears */
  note?: string
}

export const STANDARDS_REGISTER: StandardEntry[] = [
  {
    name: 'NIST Cybersecurity Framework',
    version: 'CSF 2.0',
    url: 'https://www.nist.gov/cyberframework',
    verifiedOn: '2026-11-23',
    lessons: ['l2-14 (SOC-201 analysis frameworks)', 'l3-02 (SOC-301 incident command)'],
    note: 'Functions Govern/Identify/Protect/Detect/Respond/Recover; SP 800-61r3 aligns its IR functions to CSF 2.0.',
  },
  {
    name: 'NIST incident response',
    version: 'SP 800-61 Rev. 3',
    url: 'https://csrc.nist.gov/pubs/sp/800/61/r3/final',
    verifiedOn: '2026-11-23',
    lessons: ['l1-13 (SOC-101 IR basics)', 'l2-10 (SOC-201 containment/eradication)', 'l3-02 (SOC-301 major incidents)'],
    note: 'r3 (Apr 2025) replaced the four-phase lifecycle with the CSF-aligned function model; lessons teach r3.',
  },
  {
    name: 'NIST NICE Framework',
    version: 'Components v2.2.0',
    url: 'https://www.nist.gov/itl/applied-cybersecurity/tii-privacy-and-identity/nice-framework',
    verifiedOn: '2026-11-23',
    lessons: ['academy competency matrix (this upgrade)'],
    note: 'Work roles / competency / task / knowledge / skill components; the Academy tiers remain their own instructional ladder, NICE is the reference vocabulary.',
  },
  {
    name: 'MITRE ATT&CK',
    version: 'v20',
    url: 'https://attack.mitre.org/',
    verifiedOn: '2026-11-10',
    lessons: ['ATTACK_META in frameworks.ts', 'l2-12, l3-03..l3-06 hunt/coverage lessons', 'heatmap + coverage-matrix surfaces'],
    note: 'The v20 Enterprise line, Oct 13 2026; ATTACK_META.version mirrors this register (v20).',
  },
  {
    name: 'OWASP Top 10',
    version: 'Top 10:2025',
    url: 'https://owasp.org/Top10/',
    verifiedOn: '2026-11-26',
    lessons: ['l1-21 web threats (refs)', 'l2 web-attack investigation'],
    note: 'A03 Software Supply Chain Failures is the headline change the lessons carry.',
  },
  {
    name: 'CIS Controls',
    version: 'v8.1',
    url: 'https://www.cisecurity.org/controls',
    verifiedOn: '2026-11-23',
    lessons: ['l1-23 vulnerability context', 'governance sections'],
    note: 'v8.1 (2024) is the current minor line; lessons referencing plain "v8" mean v8.1.',
  },
  {
    name: 'FIRST TLP',
    version: 'TLP 2.0',
    url: 'https://www.first.org/tlp/',
    verifiedOn: '2026-11-23',
    lessons: ['cti-03 (sharing protocols)', 'cti-06 (MISP sharing contract)'],
    note: 'Five levels RED / AMBER+STRICT / AMBER / GREEN / CLEAR; TLP 1.0 WHITE is gone and must not be taught.',
  },
  {
    name: 'GDPR',
    version: 'Articles 33 & 34',
    url: 'https://gdpr-info.eu/art-33-gdpr/',
    verifiedOn: '2026-11-23',
    lessons: ['l1-13 IR / regulatory clocks', 'l3-02 war room'],
    note: 'Art. 33 risk-based exception + phased notification; Art. 34 high-risk threshold; processor informs controller without undue delay.',
  },
  {
    name: 'STIX',
    version: 'STIX 2.1',
    url: 'https://docs.oasis-open.org/cti/stix/v2.1/stix-v2.1-os.html',
    verifiedOn: '2026-11-23',
    lessons: ['cti-06 (standards/platforms)', 'cti x-lessons (STIX 2.1 authoring)'],
    note: 'Objects + relationships + valid_from/valid_until aging.',
  },
  {
    name: 'TAXII',
    version: 'TAXII 2.1',
    url: 'https://docs.oasis-open.org/cti/taxii/v2.1/taxii-v2.1-spec.html',
    verifiedOn: '2026-11-23',
    lessons: ['cti-06'],
    note: '2.1 vs 2.0 endpoint incompatibility breaks pipelines silently.',
  },
  {
    name: 'CVSS',
    version: 'v4.0',
    url: 'https://www.first.org/cvss/v4.0/specification-document',
    verifiedOn: '2026-11-23',
    lessons: ['l1-23 vulnerability fundamentals', 'det governance'],
    note: 'v4.0 methodology primary; v3.1 scores still arrive from vendors and KEV beats CVSS for prioritisation.',
  },
  {
    name: 'CISA KEV',
    version: 'current catalogue',
    url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
    verifiedOn: '2026-11-23',
    lessons: ['l1-23', 'vuln triage surfaces'],
    note: 'KEV = known to have been exploited in the wild — never "actively exploited now".',
  },
  {
    name: 'Microsoft SC-200',
    version: 'Oct 2026 3-Domain Blueprint',
    url: 'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/sc-200',
    verifiedOn: '2026-12-31',
    lessons: ['SOC-101..SOC-301', 'CLOUD-401', 'DET-401', 'academy-cert-benchmarks.ts'],
    note: 'Restructured Apr 16, 2026 (updated Oct 21, 2026): Manage SOC Environment 40–45%, Respond to Incidents 35–40%, Perform Threat Hunting 20–25%. Covers Security Copilot/agentic AI, NRT limits, AMA DCRs, Purview Audit/eDiscovery, Sentinel Graph, Data Lake KQL jobs, summary rules.',
  },
  {
    name: 'CompTIA CySA+ V4',
    version: 'CS0-004 (June 2026)',
    url: 'https://www.comptia.org/en-us/certifications/cybersecurity-analyst/',
    verifiedOn: '2026-12-31',
    lessons: ['SOC-201', 'DET-401', 'CTI-401', 'academy-cert-benchmarks.ts'],
    note: 'CS0-003 retired Dec 22, 2026. V4 weights: Security Operations 34% (adds Obj 1.6 AI in SOC), Vulnerability Management 26% (SBOM/EPSS), Incident Response 24%, Reporting & Communication 16%.',
  },
  {
    name: 'CompTIA Security+',
    version: 'SY0-801 (V8)',
    url: 'https://www.comptia.org/certifications/security',
    verifiedOn: '2026-12-31',
    lessons: ['SOC-101', 'academy-cert-benchmarks.ts'],
    note: 'Current V8 blueprint (launched 17 Nov 2026; SY0-701 available until 11 Jun 2027). Domain weights: General Security Concepts 16%, Threats/Vulnerabilities/Attacks 24%, Security Architecture 19%, Security Operations 27%, Security Program Management and Oversight 14% — the cert-readiness drill draws to these weights. Entry-level foundational benchmark mapped alongside SOC-101 foundations and triage basics.',
  },
]

/** Curriculum release register — the blueprint's "content versioning and release management" item. */
export const CURRICULUM_RELEASE = {
  version: 'v134.0',
  released: '2026-11-30',
  contentReview: '2026-11-30',
  standardsBaseline: 'ATT&CK v20 · NIST SP 800-61r3 · CSF 2.0 · NICE v2.2.0 · OWASP 2025 · CIS v8.1 · TLP 2.0 · STIX/TAXII 2.1 · CVSS v4.0',
  changes: [
    '16/16 blueprint technical corrections landed (Sentinel Syslog KQL, WMIC→CIM, argc=5, GDPR 33/34, TLP 2.0 residue, 1102 wording, Type 9, OWASP 2025, bin _time, ATTACK_META v20)',
    'Standards & version register (this file) + competency matrix + training tech stack + workload estimates',
    'Capstone grading framework: 8 dimensions + 4 critical-failure conditions',
    'DET-401 prerequisite: SOC-201 + bridging lesson det-bridge-01 (no SOC-301 dependency)',
    'NET-401: SASE/SSE content; Foundation lab-difficulty label',
    'Quiz banks gain per-option explanations (optionNotes)',
  ],
  knownLimitations: [
    'Question-bank totals differ from the blueprint\'s 1,635 figure — the platform counts its own banks and publishes those (see QUESTION_BANK_COUNTS in academy-quiz-meta.ts).',
    'GCP now has dedicated CLOUD-401 lessons (gcpu-01, gcpu-02, cloud-19707, wired 2027-01-02); Okta remains an optional-extension mention.',
    'PDF export pipeline fixes (HTML entities, bookmarks) are engine-side, tracked separately.',
  ],
} as const
