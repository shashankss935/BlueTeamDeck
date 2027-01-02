// ============================================================
// CyberRange SOC — v45: link-analysis shared visual grammar.
import type { ReactNode } from 'react'
// One palette for every pane (rail / canvas / inspector / AI):
// entity types, severities and incident markers read the same
// everywhere, the way commercial link-analysis tools keep a
// single visual language across the workbench.
// ============================================================

export const ENTITY_COLOR: Record<string, string> = {
  host: 'var(--color-sd-cobalt-text)',
  account: 'var(--color-sd-cobalt-mid)',
  user: 'var(--color-sd-cobalt-mid)',
  ip: 'var(--sev-high)',
  domain: 'var(--color-sd-cobalt-fixed-text)',
  hash: 'var(--mint)',
  file: 'var(--mint)',
  url: 'var(--chart-1)',
  process: 'var(--color-sd-sevhigh-btn-yellow)',
  device: 'var(--sev-low)',
  mailbox: 'var(--color-sd-sevcrit)',
  'cloud-account': 'var(--la-expand)',
}

export const SEV_COLOR: Record<string, string> = {
  Critical: 'var(--sev-critical)',
  High: 'var(--sev-high)',
  Medium: 'var(--color-sd-sevhigh-btn-yellow)',
  Low: 'var(--sev-low)',
  Info: 'var(--color-sd-cobalt-text)',
}

/** severity display order for the status-bar legend */
export const SEV_ORDER = ['Critical', 'High', 'Medium', 'Low', 'Info'] as const

/** the "already reported" marker — dashed ring on alerts */
export const IN_INCIDENT = 'var(--la-expand)'
/** find-path highlight */
export const PATH_COLOR = 'var(--sev-high)'

export function entityColor(type: string | undefined): string {
  return (type && ENTITY_COLOR[type]) || 'var(--sev-low)'
}

export function sevColor(sev: string | undefined): string {
  return (sev && SEV_COLOR[sev]) || 'var(--sev-low)'
}

export const STRENGTH_COLOR: Record<string, string> = {
  high: 'var(--sev-critical)',
  medium: 'var(--sev-high)',
  low: 'var(--sev-low)',
}

/* ---------------- v216 BATCH 4: one visual grammar, shape + colour ----------------
 * Every entity type is distinct THREE ways: shape (the canvas glyph),
 * label (the rail/inspector text) and colour (the palette above).
 * The GraphLegend renders from these same tables — the legend, the
 * rail and the canvas can never drift apart. */
export type NodeShape = 'circle' | 'square' | 'diamond' | 'triangle' | 'hex' | 'ring'

export const ENTITY_SHAPE: Record<string, NodeShape> = {
  host: 'square',
  account: 'circle',
  user: 'circle',
  ip: 'triangle',
  domain: 'diamond',
  hash: 'hex',
  file: 'hex',
  url: 'ring',
  process: 'diamond',
  device: 'square',
  mailbox: 'circle',
  'cloud-account': 'hex',
}

/** Every entity type the workbench can render, in legend order. */
export const ENTITY_LEGEND: Array<{ type: string; label: string }> = [
  { type: 'host', label: 'Host / endpoint' },
  { type: 'account', label: 'Account' },
  { type: 'user', label: 'User' },
  { type: 'ip', label: 'IP address' },
  { type: 'domain', label: 'Domain' },
  { type: 'hash', label: 'File hash' },
  { type: 'file', label: 'File' },
  { type: 'url', label: 'URL' },
  { type: 'process', label: 'Process' },
  { type: 'device', label: 'Device / OT' },
  { type: 'mailbox', label: 'Mailbox' },
  { type: 'cloud-account', label: 'Cloud account' },
]

export function entityShape(type: string | undefined): NodeShape {
  return (type && ENTITY_SHAPE[type]) || 'circle'
}

/** The SVG path/glyph for one node shape at radius r — the single place
 * the canvas and the legend both draw entity glyphs from. */
export function shapeGlyph(shape: NodeShape, r: number): ReactNode {
  switch (shape) {
    case 'square':
      return <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={r * 0.22} fill="currentColor" />
    case 'diamond':
      return <polygon points={`0,${-r} ${r},0 0,${r} ${-r},0`} fill="currentColor" />
    case 'triangle':
      return <polygon points={`0,${-r} ${r},${r * 0.8} ${-r},${r * 0.8}`} fill="currentColor" />
    case 'hex': {
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 3) * i - Math.PI / 6
        return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`
      })
      return <polygon points={pts.join(' ')} fill="currentColor" />
    }
    case 'ring':
      return <circle r={r * 0.62} fill="currentColor" stroke="currentColor" strokeWidth={r * 0.45} />
    case 'circle':
    default:
      return <circle r={r} fill="currentColor" />
  }
}
