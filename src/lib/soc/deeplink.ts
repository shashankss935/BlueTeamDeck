// ============================================================
// CyberRange SOC — v33: deep-link routing (hash router)
// The platform is a single-page workspace, but every screen,
// alert and incident deserves a real, shareable location:
//   #/triage                  → open a view
//   #/triage/alert/ALT-1024   → open a view with an alert selected
//   #/incidents/incident/INC-7 → open a view with an incident selected
// Browser back/forward walks the workspace like pages.
// Pure functions — no store imports, fully unit-testable.
// ============================================================

export const DEEPLINK_VIEWS = [
  'home', 'dashboard', 'triage', 'incidents', 'network', 'intel',
  'vulns', 'playbooks', 'terminal', 'academy', 'career', 'training',
  'detections', 'frameworks', 'aar', 'hunt', 'mail', 'coldcase', 'interview',
  'sigma',  // v202: Sigma Console
  'profile', // v224 (PROFILE PAGE): deep links work like every other view
  'admin',   // v256: Administration gets the same deep-link parity — the
             // view is role-walled server-side and the nav entry only shows
             // for ADMIN, but #/admin must work like every other module
] as const

export type DeepView = (typeof DEEPLINK_VIEWS)[number]

export function isDeepView(v: unknown): v is DeepView {
  return typeof v === 'string' && (DEEPLINK_VIEWS as readonly string[]).includes(v)
}

// ============================================================
// v310 (S100 site test): URL ALIASES — parseHash accepts BOTH
// vocabularies. The shell header tooltip (ROUTES in soc-app.tsx)
// historically advertised friendlier slugs for four modules
// ('#/command', '#/cold-cases', '#/ioa', '#/vuln') while the
// canonical hashFor() URLs use the store ids ('#/dashboard',
// '#/coldcase', '#/detections', '#/vulns'). Users copy the
// advertised slug, share it, or hand-type it — those links must
// deep-link exactly like the canonical ones instead of dumping
// the visitor on Home. hashFor() keeps writing the canonical
// form (pinned by tests since v33); the aliases are read-only
// compatibility + parity with the advertised tooltip.
// ============================================================
export const HASH_ALIASES: Record<string, DeepView> = {
  command: 'dashboard',
  'cold-cases': 'coldcase',
  ioa: 'detections',
  vuln: 'vulns',
}

/** Resolve a hash slug (canonical id or advertised alias) to a view. */
export function resolveDeepView(slug: string): DeepView | null {
  if (isDeepView(slug)) return slug
  const alias = HASH_ALIASES[slug]
  return alias ?? null
}

export interface DeepLink {
  view: DeepView
  /** selected alert (triage workspace target) */
  alertId?: string
  /** selected incident (incident room target) */
  incidentId?: string
}

/**
 * Parse a `location.hash` into a deep link. Accepts with or without the
 * leading `#`. Unknown views / malformed segments return null (the caller
 * then leaves the default state alone rather than guessing).
 *
 *   parseHash('#/triage/alert/ALT-1') → { view: 'triage', alertId: 'ALT-1' }
 *   parseHash('')                     → null
 *   parseHash('#/nope')               → null
 */
export function parseHash(hash: string): DeepLink | null {
  const raw = (hash ?? '').replace(/^#/, '').trim()
  if (!raw || raw === '/') return null
  const parts = raw.split('/').filter(Boolean).map((p) => decodeURIComponent(p))
  if (!parts.length) return null
  const [view, kind, id] = parts
  // v310: canonical ids resolve directly; advertised aliases (command /
  // cold-cases / ioa / vuln) resolve through HASH_ALIASES. Unknown → null.
  const resolved = resolveDeepView(view)
  if (!resolved) return null
  if (kind === 'alert' && id) return { view: resolved, alertId: id }
  if (kind === 'incident' && id) return { view: resolved, incidentId: id }
  if (kind) return null // known view, unknown trailing segment — treat as bad link
  return { view: resolved }
}

/**
 * Serialize state into a hash. Empty selections collapse to the bare view
 * so the URL stays clean while nothing is open.
 */
export function hashFor(view: string, alertId?: string | null, incidentId?: string | null): string {
  const base = `#/${view}`
  if (alertId) return `${base}/alert/${encodeURIComponent(alertId)}`
  if (incidentId) return `${base}/incident/${encodeURIComponent(incidentId)}`
  return base
}
