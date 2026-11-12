// ============================================================
// CyberRange SOC — Academy achievements & analyst ranks
// ============================================================

export const ACHIEVEMENTS: Array<{ id: string; title: string; desc: string; icon: string; xp: number }> = [
  { id: 'first-scenario', title: 'Training Day', desc: 'Complete your first Training Lab scenario', icon: 'dumbbell', xp: 20 },
  { id: 'scenario-ace', title: 'Scenario Ace', desc: 'Score 85%+ on a Training Lab scenario', icon: 'star', xp: 40 },
  { id: 'scenario-l3', title: 'Hunter Qualified', desc: 'Score 65%+ on an L3 (senior) scenario', icon: 'crosshair', xp: 50 },
  { id: 'first-triage', title: 'First Blood', desc: 'Complete your first alert classification', icon: 'droplet', xp: 10 },
  { id: 'correct-10', title: 'Pattern Recognizer', desc: '10 correct classifications', icon: 'brain', xp: 30 },
  { id: 'streak-5', title: 'On Fire', desc: '5 correct classifications in a row', icon: 'flame', xp: 25 },
  { id: 'streak-10', title: 'Unerring', desc: '10 correct classifications in a row', icon: 'target', xp: 50 },
  { id: 'first-escalation', title: 'Chain of Command', desc: 'Your first escalation to a higher tier', icon: 'arrow-up', xp: 15 },
  { id: 'good-escalation', title: 'Right Call', desc: 'Escalate a Critical true positive to the IR team', icon: 'phone', xp: 40 },
  { id: 'incident-cdr', title: 'Incident Commander', desc: 'Drive an incident through all NIST phases to closure', icon: 'medal', xp: 80 },
  { id: 'playbook-author', title: 'Playbook Author', desc: 'Amend a playbook with your own step', icon: 'pen', xp: 40 },
  { id: 'playbook-runner', title: 'By The Book', desc: 'Complete all steps of a playbook run', icon: 'book', xp: 30 },
  { id: 'vuln-triage', title: 'Patch Master', desc: 'Correctly prioritize and assign 5 vulnerabilities', icon: 'wrench', xp: 30 },
  { id: 'vuln-verified', title: 'Patch Proven', desc: 'Close a finding with a verification re-scan — the scanner, not the checkbox, decides', icon: 'check-circle', xp: 40 },
  { id: 'vuln-sweep', title: 'Full Sweep', desc: 'Complete a scan in all five network zones', icon: 'radar', xp: 50 },
  { id: 'scholar-1', title: 'Student of the Craft', desc: 'Complete your first Academy lesson', icon: 'graduation', xp: 40 },
  { id: 'scholar-10', title: 'Deep Reader', desc: 'Complete 10 Academy lessons', icon: 'book-open', xp: 60 },
  { id: 'scholar-l1', title: 'L1 Certified — Foundations', desc: 'Pass the Easy certification exam (SOC Foundations, 110 questions)', icon: 'certificate', xp: 80 },
  { id: 'scholar-l2', title: 'L2 Certified — Investigator', desc: 'Pass the Medium certification exam (SOC Investigator, 110 questions)', icon: 'award', xp: 120 },
  { id: 'scholar-l3', title: 'L3 Certified — Specialist', desc: 'Pass the Hard certification exam (SOC Specialist, 110 questions)', icon: 'medal', xp: 160 },
  { id: 'scholar-wire', title: 'Wire Assessment Passed', desc: 'Pass the NET-401 Wire Assessment (45 questions, 70% to pass)', icon: 'network', xp: 120 },
  { id: 'scholar-all', title: 'Valedictorian', desc: 'Pass all three career certification exams — Easy, Medium and Hard', icon: 'crown', xp: 200 },
  { id: 'cert-soc-foundations', title: 'SOC Foundations Certificate', desc: 'Complete every SOC-101 requirement: all modules (lessons, knowledge checks, assessments, labs), the capstone, and the final certification', icon: 'shield', xp: 150 },
  { id: 'cert-soc-investigation', title: 'SOC Investigation Certificate', desc: 'Complete every SOC-201 requirement: all modules (lessons, knowledge checks, assessments, labs), the investigation capstone, and the final certification', icon: 'search', xp: 200 },
  { id: 'cert-threat-hunting', title: 'Threat Hunting and Detection Engineering Certificate', desc: 'Complete every SOC-301 requirement: all modules (lessons, knowledge checks, assessments, labs), the hunt-and-detect capstone, and the final certification', icon: 'crosshair', xp: 250 },
  { id: 'cert-wire-assessment', title: 'NET-401 Wire Assessment Certificate', desc: 'Complete every NET-401 requirement: all modules (lessons, knowledge checks, assessments, labs) and the 40-question Wire Assessment at 70%+', icon: 'radio', xp: 200 },
  { id: 'path-graduate', title: 'Path Graduate', desc: 'Complete a full Academy learning path — every lesson read, every knowledge check, module assessment, lab and the final assessment passed', icon: 'route', xp: 80 },
  { id: 'shift-complete', title: 'Shift Survivor', desc: 'Work a full shift and end it', icon: 'coffee', xp: 30 },
  { id: 'storm-rider', title: 'Storm Rider', desc: 'Keep triage accuracy above 80% during a Storm-intensity shift', icon: 'zap', xp: 100 },
  { id: 'level-analyst', title: 'Analyst', desc: 'Reach the Analyst rank', icon: 'shield', xp: 0 },
  { id: 'level-senior', title: 'Senior Analyst', desc: 'Reach the Senior Analyst rank', icon: 'shield-check', xp: 0 },
  { id: 'level-lead', title: 'Lead Analyst', desc: 'Reach the Lead Analyst rank', icon: 'crown', xp: 0 },
]

export const LEVELS = [
  { min: 0, name: 'Trainee', role: 'SOC Analyst Trainee' },
  { min: 100, name: 'Junior Analyst', role: 'Tier 1 SOC Analyst' },
  { min: 300, name: 'Analyst', role: 'Tier 1+ SOC Analyst' },
  { min: 600, name: 'Senior Analyst', role: 'Tier 2 Incident Responder' },
  { min: 1000, name: 'Lead Analyst', role: 'Tier 2/3 Lead' },
  { min: 1600, name: 'SOC Architect', role: 'Detection Engineering Lead' },
]

export function levelFor(xp: number) {
  let cur = LEVELS[0]
  for (const l of LEVELS) if (xp >= l.min) cur = l
  const next = LEVELS.find((l) => l.min > xp)
  return { ...cur, next }
}
