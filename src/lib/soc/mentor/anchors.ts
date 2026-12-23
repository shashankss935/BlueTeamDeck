// ============================================================
// BlueTeamDeck SOC Simulator — v161 UI ANCHOR REGISTRY (V4 §7B, Phase 3).
//
// The stable anchor contract: elements the mentor may spotlight
// carry  data-soc-guide="<module>.<element>"  attributes. The
// registry here is the ONE list of valid ids — the mentor may
// highlight only targets present in the CURRENT MOUNTED UI, the
// hub resolves ids through this module (never CSS classes, never
// invented selectors), and an element in another module follows
// the §7B sequence: guide → navigate (when allowed) → wait for
// mount → verify → highlight.
//
// Pure — the hub queries the DOM, this module owns the contract.
// ============================================================

/** module → the anchor elements that module's view exposes. The
 *  ids the views actually render (each view file adds exactly these
 *  data-soc-guide attributes — see the per-view edits). */
export const GUIDE_TARGETS: Record<string, string[]> = {
  triage: [
    'alerts.queue', 'alerts.severity', 'alerts.evidence', 'alerts.detail',
    'alerts.mitre', 'alerts.entities', 'alerts.verdict-controls', 'alerts.actions',
    // v198: the coach panel renders data-soc-guide="triage.coach" but was
    // never registered — unreachable by the mentor until now.
    'triage.coach',
  ],
  mail: [
    'mail.queue', 'mail.sender', 'mail.headers', 'mail.spf-dkim-dmarc', 'mail.subject',
    'mail.recipients', 'mail.reply-to', 'mail.attachments', 'mail.urls',
    'malware.file-metadata', 'malware.process-tree', 'malware.network',
    'malware.registry', 'malware.verdict',
  ],
  terminal: ['siem.query-editor', 'siem.results', 'siem.schema-hint', 'siem.history'],
  network: ['net.flows', 'net.dns', 'net.top-talkers', 'net.ioc-sightings', 'net.anomaly'],
  detections: ['ioa.rules', 'ioa.fires', 'ioa.behavior'],
  intel: ['intel.lookup', 'intel.enrichment', 'intel.reputation'],
  hunt: ['hunt.hypothesis', 'hunt.query', 'hunt.findings'],
  vulns: ['vulns.critical', 'vulns.kev', 'vulns.cvss'],
  incidents: ['incidents.board', 'incidents.timeline', 'incidents.evidence', 'incidents.notes'],
  coldcase: ['coldcase.shelf', 'coldcase.evidence', 'coldcase.timeline'],
  playbooks: ['playbooks.library', 'playbooks.steps'],
  training: ['training.scenario', 'training.objectives'],
  dashboard: ['dash.metrics', 'dash.queue'],
  home: ['home.continue'],
}

/** view id → module key used in anchors (the view registry names). */
const VIEW_TO_MODULE: Record<string, string> = {
  triage: 'triage', mail: 'mail', terminal: 'terminal', network: 'network',
  detections: 'detections', intel: 'intel', hunt: 'hunt', vulns: 'vulns',
  incidents: 'incidents', coldcase: 'coldcase', playbooks: 'playbooks',
  training: 'training', dashboard: 'dashboard', home: 'home',
}

/** All valid anchor ids (flat). */
export const ALL_GUIDE_TARGETS: string[] = Object.values(GUIDE_TARGETS).flat()

/** Validate an anchor id shape + membership. */
export function isValidTarget(target: string): boolean {
  return ALL_GUIDE_TARGETS.includes(target)
}

/** Which view owns an anchor id — answers "is the element in another
 *  module?" for the §7B cross-module sequence. Resolved by scanning
 *  the registry (anchor prefixes like `alerts.` don't always equal
 *  the module key of the owning view). */
export function ownerView(target: string): string | null {
  for (const [view, mod] of Object.entries(VIEW_TO_MODULE)) {
    if ((GUIDE_TARGETS[mod] ?? []).includes(target)) return view
  }
  return null
}

/** The anchors available in a view (for the snapshot's guideTargets). */
export function targetsForView(view: string): string[] {
  const mod = VIEW_TO_MODULE[view]
  return mod ? GUIDE_TARGETS[mod] ?? [] : []
}

export interface HighlightRequest {
  target: string
  reason?: string
}

/** Validate a highlight request the model emitted: target must be a
 *  registered id; the route pairs this with a mounted-DOM check the
 *  hub performs (querying [data-soc-guide="…"]) before firing. */
export function validateHighlightRequest(req: HighlightRequest): { ok: boolean; reason?: string } {
  if (!req.target || typeof req.target !== 'string') return { ok: false, reason: 'a highlight request needs a target' }
  if (!/^[a-z-]+\.[a-z0-9-]+$/.test(req.target)) return { ok: false, reason: `malformed target id "${req.target}"` }
  if (!isValidTarget(req.target)) return { ok: false, reason: `unknown target "${req.target}" — not in the registry` }
  return { ok: true }
}

/* ---------------- the spotlight engine contract ---------------- */
//
// Spotlight visuals (§7C): pulsing border, auto-scroll into view,
// contextual tooltip — implemented as a DOM overlay driven by ONE
// helper the hub calls. The styles live in globals.css (see the
// .soc-guide-* rules); this module owns the pure scheduling logic.

export interface SpotlightPlan {
  /** the target element (already DOM-verified by the hub) */
  target: string
  /** ms the pulse stays before auto-clear (0 = sticky until next) */
  durationMs: number
  /** tooltip text the mentor gave the target */
  tip?: string
  /** auto-scroll the element into view first */
  scrollIntoView: boolean
}

export const SPOTLIGHT_DEFAULT_MS = 6000

/** Build a spotlight plan from a highlight request (the hub fills
 *  the DOM verification separately — mount checking is its job). */
export function planForHighlight(req: HighlightRequest, tip?: string): SpotlightPlan | null {
  if (!validateHighlightRequest(req).ok) return null
  return {
    target: req.target,
    durationMs: SPOTLIGHT_DEFAULT_MS,
    tip: tip ?? req.reason,
    scrollIntoView: true,
  }
}

/** Cross-module highlight sequencing (§7B): when the target belongs
 *  to another view, this is the ordered plan the hub executes —
 *  navigate, wait for mount, verify, then highlight. Pure data. */
export interface CrossModulePlan {
  steps: Array<'guide' | 'navigate' | 'await-mount' | 'verify' | 'highlight'>
  view: string
  target: string
}

export function crossModulePlan(target: string, currentView: string): CrossModulePlan | null {
  if (!isValidTarget(target)) return null
  const owner = ownerView(target)
  if (!owner) return null
  if (owner === currentView) return { steps: ['verify', 'highlight'], view: owner, target }
  return {
    steps: ['guide', 'navigate', 'await-mount', 'verify', 'highlight'],
    view: owner, target,
  }
}

/** Mount-wait timeout: the hub polls for the element this long
 *  after navigation before giving up (and saying so honestly). */
export const MOUNT_WAIT_MS = 4000
