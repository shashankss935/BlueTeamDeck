// ============================================================
// CyberRange SOC — v45: link-analysis shared visual grammar.
// One palette for every pane (rail / canvas / inspector / AI):
// entity types, severities and incident markers read the same
// everywhere, the way commercial link-analysis tools keep a
// single visual language across the workbench.
// ============================================================

export const ENTITY_COLOR: Record<string, string> = {
  host: '#4D9FFF',
  account: '#9BB8FF',
  user: '#9BB8FF',
  ip: '#FBBF24',
  domain: '#E879F9',
  hash: '#34D399',
  file: '#34D399',
  url: '#A78BFA',
  process: '#FB923C',
  device: '#94A3B8',
  mailbox: '#F472B6',
  'cloud-account': '#22D3EE',
}

export const SEV_COLOR: Record<string, string> = {
  Critical: '#F87171', High: '#FB923C', Medium: '#FBBF24', Low: '#3B82F6', Info: '#7E93A8',
}

/** severity display order for the status-bar legend */
export const SEV_ORDER = ['Critical', 'High', 'Medium', 'Low', 'Info'] as const

/** the "already reported" marker — dashed ring on alerts, cyan everywhere */
export const IN_INCIDENT = '#22D3EE'
/** find-path highlight */
export const PATH_COLOR = '#F59E0B'

export function entityColor(type: string | undefined): string {
  return (type && ENTITY_COLOR[type]) || '#94A3B8'
}

export function sevColor(sev: string | undefined): string {
  return (sev && SEV_COLOR[sev]) || '#7E93A8'
}

export const STRENGTH_COLOR: Record<string, string> = {
  high: '#F87171',
  medium: '#FBBF24',
  low: '#7E93A8',
}
