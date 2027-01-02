// ============================================================
// Identity Vault v5 — Pure In-Blade KQL Runner, JWT Claims Decoder,
// Cross-Queue Spray/Campaign Analyzer & Portable Case Export.
// Zero Node APIs, zero real secrets, 100% spoiler-free.
// ============================================================

import type {
  EntraAlertInput,
  EntraInvestigationDossier,
  EntraProfile,
  EntraSignInEvent,
} from './entra-investigation'

export interface KqlStarter {
  id: string
  label: string
  query: string
  guideHint: string
}

export const ENTRA_KQL_STARTERS: readonly KqlStarter[] = [
  {
    id: 'all-signins',
    label: 'All User Sign-ins',
    query: 'SigninLogs | project ts, logTable, appDisplayName, ipAddress, city, countryCode, errorCode, caStatus, deviceTrust | sort by ts desc | take 15',
    guideHint: 'Start here to separate baseline office sign-ins from unfamiliar IPs, devices, or error codes.',
  },
  {
    id: 'unmanaged',
    label: 'Unmanaged / External',
    query: 'union SigninLogs, AADNonInteractiveUserSignInLogs | where deviceCompliant == false or riskLevelDuringSignIn in ("medium", "high") | project ts, appDisplayName, ipAddress, city, deviceTrust, originalTransferMethod, errorCode | sort by ts desc',
    guideHint: 'Highlights non-compliant devices or medium/high risk events without revealing disposition.',
  },
  {
    id: 'by-country',
    label: 'Summarize by Country',
    query: 'SigninLogs | summarize count() by countryCode',
    guideHint: 'Quick geographic prevalence check — compare distinct countries against user home location.',
  },
  {
    id: 'risk-and-audit',
    label: 'Audit & Changes',
    query: 'AuditLogs | project ts, category, activityDisplayName, initiatedBy, target, result | sort by ts desc',
    guideHint: 'Look for MFA registration, PIM activation, or group changes within ±24h of the alert.',
  },
  {
    id: 'oauth-grants',
    label: 'OAuth Grants',
    query: 'OAuth2PermissionGrants | project appDisplayName, consentType, publisherVerified, offlineAccess, scopeRisk, grantedAt',
    guideHint: 'Check unverified publishers and offline_access — delegated grants survive password resets.',
  },
  {
    id: 'mailbox-m365',
    label: 'Cloud Apps & Workloads',
    query: 'OfficeActivity | union CloudAppEvents | project ts, table, workload, operation, clientIp, objectId, resultStatus | sort by ts desc',
    guideHint: 'Correlate post-authentication inbox rules, downloads, and cloud actions with the sign-in IP.',
  },
] as const

export interface KqlResult {
  ok: boolean
  error?: string
  tables: string[]
  columns: string[]
  rows: Array<Record<string, string | number | boolean>>
  rowCount: number
  elapsedMs: number
}

type FlatRow = Record<string, string | number | boolean>

function tableRows(dossier: EntraInvestigationDossier, rawName: string): { name: string; rows: FlatRow[] } | null {
  const n = rawName.trim().toLowerCase()
  if (n === 'signinlogs') {
    return {
      name: 'SigninLogs',
      rows: dossier.signIns.map((s) => ({
        ts: s.ts, logTable: s.logTable, signInEventType: s.signInEventType, appDisplayName: s.appDisplayName,
        resourceDisplayName: s.resourceDisplayName, clientAppUsed: s.clientAppUsed, ipAddress: s.ipAddress,
        asn: s.asn, city: s.city, countryCode: s.countryCode, errorCode: s.errorCode, statusLabel: s.statusLabel,
        caStatus: s.caStatus, deviceDisplayName: s.deviceDisplayName, deviceTrust: s.deviceTrust,
        deviceCompliant: s.deviceCompliant, incomingTokenType: s.incomingTokenType,
        originalTransferMethod: s.originalTransferMethod, caeStatus: s.caeStatus,
        tokenProtectionStatus: s.tokenProtectionStatus, riskLevelDuringSignIn: s.riskLevelDuringSignIn,
        correlationId: s.correlationId, flaggedForReview: s.flaggedForReview,
      })),
    }
  }
  if (n === 'aadnoninteractiveusersigninlogs') {
    return {
      name: 'AADNonInteractiveUserSignInLogs',
      rows: dossier.signIns.filter((s) => s.signInEventType === 'nonInteractiveUser').map((s) => ({
        ts: s.ts, logTable: s.logTable, appDisplayName: s.appDisplayName, ipAddress: s.ipAddress,
        city: s.city, countryCode: s.countryCode, errorCode: s.errorCode, caStatus: s.caStatus,
        deviceTrust: s.deviceTrust, deviceCompliant: s.deviceCompliant, originalTransferMethod: s.originalTransferMethod,
        riskLevelDuringSignIn: s.riskLevelDuringSignIn, correlationId: s.correlationId,
      })),
    }
  }
  if (n === 'aadserviceprincipalsigninlogs') {
    return {
      name: 'AADServicePrincipalSignInLogs',
      rows: dossier.signIns.filter((s) => s.signInEventType === 'servicePrincipal').map((s) => ({
        ts: s.ts, appDisplayName: s.appDisplayName, resourceDisplayName: s.resourceDisplayName,
        clientCredentialType: s.clientCredentialType, ipAddress: s.ipAddress, errorCode: s.errorCode,
      })),
    }
  }
  if (n === 'aadmanagedidentitysigninlogs') {
    return {
      name: 'AADManagedIdentitySignInLogs',
      rows: dossier.signIns.filter((s) => s.signInEventType === 'managedIdentity').map((s) => ({
        ts: s.ts, appDisplayName: s.appDisplayName, resourceDisplayName: s.resourceDisplayName,
        ipAddress: s.ipAddress, errorCode: s.errorCode,
      })),
    }
  }
  if (n === 'auditlogs') {
    return {
      name: 'AuditLogs',
      rows: dossier.auditLogs.map((a) => ({
        ts: a.ts, category: a.category, activityDisplayName: a.activityDisplayName,
        initiatedBy: a.initiatedBy, target: a.target, result: a.result, correlationId: a.correlationId,
      })),
    }
  }
  if (n === 'aaduserriskevents' || n === 'aadserviceprincipalriskevents') {
    return {
      name: 'AADUserRiskEvents',
      rows: dossier.riskDetections.map((r) => ({
        ts: r.detectedAt, table: r.table, riskEventType: r.riskEventType, riskLevel: r.riskLevel,
        riskState: r.riskState, detectionTimingType: r.detectionTimingType, ipAddress: r.ipAddress,
        location: r.location, correlationId: r.correlationId,
      })),
    }
  }
  if (n === 'oauth2permissiongrants') {
    return {
      name: 'OAuth2PermissionGrants',
      rows: dossier.oauthGrants.map((g) => ({
        appDisplayName: g.appDisplayName, appId: g.appId, consentType: g.consentType,
        publisherVerified: g.publisherVerified, offlineAccess: g.offlineAccess,
        scopeRisk: g.scopeRisk, scopes: g.scopes.join(' '), grantedAt: g.grantedAt,
      })),
    }
  }
  if (n === 'officeactivity' || n === 'cloudappevents') {
    return {
      name: n === 'officeactivity' ? 'OfficeActivity' : 'CloudAppEvents',
      rows: dossier.m365Activities.filter((m) => m.table.toLowerCase() === n).map((m) => ({
        ts: m.ts, table: m.table, workload: m.workload, operation: m.operation,
        clientIp: m.clientIp, objectId: m.objectId, resultStatus: m.resultStatus,
      })),
    }
  }
  if (n === 'mailboxrules') {
    return {
      name: 'MailboxRules',
      rows: dossier.mailboxForensics.inboxRules.map((r) => ({
        name: r.name, enabled: r.enabled, conditions: r.conditions, actions: r.actions,
        createdAt: r.createdAt, flagged: r.flagged,
      })),
    }
  }
  return null
}

function splitTopLevelPipes(query: string): string[] {
  const parts: string[] = []
  let cur = ''
  let quote: '"' | "'" | null = null
  let depth = 0
  for (let i = 0; i < query.length; i++) {
    const ch = query[i]!
    if (quote) {
      cur += ch
      if (ch === quote && query[i - 1] !== '\\') quote = null
    } else if (ch === '"' || ch === "'") {
      quote = ch
      cur += ch
    } else if (ch === '(') {
      depth += 1
      cur += ch
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1)
      cur += ch
    } else if (ch === '|' && depth === 0) {
      parts.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  if (cur.trim()) parts.push(cur.trim())
  return parts
}

function unquote(v: string): string {
  const t = v.trim()
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1)
  }
  return t
}

function getCaseInsensitive(row: FlatRow, key: string): string | number | boolean | undefined {
  if (key in row) return row[key]
  const lk = key.toLowerCase()
  const found = Object.keys(row).find((k) => k.toLowerCase() === lk)
  return found ? row[found] : undefined
}

function evalPredicate(row: FlatRow, expr: string): boolean {
  const mIn = expr.match(/^([a-zA-Z0-9_]+)\s+in\s*\(([^)]*)\)$/i)
  if (mIn) {
    const val = String(getCaseInsensitive(row, mIn[1]!) ?? '').toLowerCase()
    const items = mIn[2]!.split(',').map((s) => unquote(s).toLowerCase())
    return items.includes(val)
  }
  const m = expr.match(/^([a-zA-Z0-9_]+)\s*(==|=~|!=|contains|has|startswith|endswith|>|<|>=|<=)\s*(.+)$/i)
  if (!m) return true
  const [, field, opRaw, rawRhs] = m
  const lhs = getCaseInsensitive(row, field!)
  const rhsStr = unquote(rawRhs!)
  const op = opRaw!.toLowerCase()
  const lhsStr = String(lhs ?? '')

  if (op === '==') return lhsStr === rhsStr || lhsStr.toLowerCase() === rhsStr.toLowerCase()
  if (op === '=~') return lhsStr.toLowerCase() === rhsStr.toLowerCase()
  if (op === '!=') return lhsStr.toLowerCase() !== rhsStr.toLowerCase()
  if (op === 'contains' || op === 'has') return lhsStr.toLowerCase().includes(rhsStr.toLowerCase())
  if (op === 'startswith') return lhsStr.toLowerCase().startsWith(rhsStr.toLowerCase())
  if (op === 'endswith') return lhsStr.toLowerCase().endsWith(rhsStr.toLowerCase())
  const ln = Number(lhs)
  const rn = Number(rhsStr)
  if (!Number.isNaN(ln) && !Number.isNaN(rn)) {
    if (op === '>') return ln > rn
    if (op === '<') return ln < rn
    if (op === '>=') return ln >= rn
    if (op === '<=') return ln <= rn
  }
  return false
}

function evalWhere(row: FlatRow, clause: string): boolean {
  const orGroups = clause.split(/\s+or\s+/i)
  return orGroups.some((g) => g.split(/\s+and\s+/i).every((p) => evalPredicate(row, p.trim())))
}

/** Pure, safe KQL subset interpreter executing strictly over the current dossier's SIMULATED telemetry. */
export function runEntraKql(dossier: EntraInvestigationDossier, rawQuery: string): KqlResult {
  const started = Date.now()
  const cleaned = rawQuery.split('\n').filter((l) => !l.trim().startsWith('//')).join(' ').trim()
  if (!cleaned) {
    return { ok: false, error: 'Enter a KQL query (e.g., SigninLogs | take 10).', tables: [], columns: [], rows: [], rowCount: 0, elapsedMs: 0 }
  }
  const stages = splitTopLevelPipes(cleaned)
  const first = stages[0]!
  const tables: string[] = []
  let rows: FlatRow[] = []

  if (/^union\s+/i.test(first)) {
    const names = first.replace(/^union\s+/i, '').split(',').map((s) => s.trim()).filter(Boolean)
    for (const nm of names) {
      const resolved = tableRows(dossier, nm)
      if (!resolved) {
        return { ok: false, error: `Unknown table "${nm}". Available: SigninLogs, AADNonInteractiveUserSignInLogs, AADServicePrincipalSignInLogs, AADManagedIdentitySignInLogs, AuditLogs, AADUserRiskEvents, OAuth2PermissionGrants, OfficeActivity, CloudAppEvents, MailboxRules.`, tables, columns: [], rows: [], rowCount: 0, elapsedMs: Date.now() - started }
      }
      tables.push(resolved.name)
      rows = rows.concat(resolved.rows)
    }
  } else {
    const resolved = tableRows(dossier, first)
    if (!resolved) {
      return { ok: false, error: `Unknown table "${first}". Available: SigninLogs, AADNonInteractiveUserSignInLogs, AADServicePrincipalSignInLogs, AADManagedIdentitySignInLogs, AuditLogs, AADUserRiskEvents, OAuth2PermissionGrants, OfficeActivity, CloudAppEvents, MailboxRules.`, tables, columns: [], rows: [], rowCount: 0, elapsedMs: Date.now() - started }
    }
    tables.push(resolved.name)
    rows = [...resolved.rows]
  }

  let projectedCols: string[] | null = null
  for (let i = 1; i < stages.length; i++) {
    const st = stages[i]!
    if (/^union\s+/i.test(st)) {
      const nm = st.replace(/^union\s+/i, '').trim()
      const resolved = tableRows(dossier, nm)
      if (!resolved) {
        return { ok: false, error: `Unknown union table "${nm}".`, tables, columns: [], rows: [], rowCount: 0, elapsedMs: Date.now() - started }
      }
      tables.push(resolved.name)
      rows = rows.concat(resolved.rows)
    } else if (/^where\s+/i.test(st)) {
      const clause = st.replace(/^where\s+/i, '')
      rows = rows.filter((r) => evalWhere(r, clause))
    } else if (/^summarize\s+count\(\)\s+by\s+/i.test(st)) {
      const byCols = st.replace(/^summarize\s+count\(\)\s+by\s+/i, '').split(',').map((c) => c.trim()).filter(Boolean)
      const buckets = new Map<string, { row: FlatRow; count: number }>()
      for (const r of rows) {
        const keyParts = byCols.map((c) => String(getCaseInsensitive(r, c) ?? '—'))
        const k = keyParts.join('||')
        const existing = buckets.get(k)
        if (existing) existing.count += 1
        else {
          const out: FlatRow = {}
          byCols.forEach((c, idx) => { out[c] = keyParts[idx]! })
          buckets.set(k, { row: out, count: 1 })
        }
      }
      rows = [...buckets.values()]
        .sort((a, b) => b.count - a.count)
        .map((b) => ({ ...b.row, count_: b.count }))
      projectedCols = [...byCols, 'count_']
    } else if (/^project\s+/i.test(st)) {
      const cols = st.replace(/^project\s+/i, '').split(',').map((c) => c.trim()).filter(Boolean)
      projectedCols = cols
      rows = rows.map((r) => {
        const out: FlatRow = {}
        for (const c of cols) {
          const v = getCaseInsensitive(r, c)
          out[c] = v === undefined ? '—' : v
        }
        return out
      })
    } else if (/^(sort|order)\s+by\s+/i.test(st)) {
      const body = st.replace(/^(sort|order)\s+by\s+/i, '').trim()
      const m = body.match(/^([a-zA-Z0-9_]+)(?:\s+(asc|desc))?$/i)
      if (m) {
        const col = m[1]!
        const dir = (m[2] ?? 'desc').toLowerCase() === 'asc' ? 1 : -1
        rows.sort((a, b) => {
          const av = String(getCaseInsensitive(a, col) ?? '')
          const bv = String(getCaseInsensitive(b, col) ?? '')
          return av.localeCompare(bv, undefined, { numeric: true }) * dir
        })
      }
    } else if (/^(take|limit)\s+\d+/i.test(st)) {
      const n = Math.min(200, Math.max(1, Number(st.replace(/^(take|limit)\s+/i, '').trim())))
      rows = rows.slice(0, n)
    } else {
      return { ok: false, error: `Unsupported KQL operator: "${st.split(/\s+/)[0]}". Supported: union, where, project, summarize count() by, sort by / order by, take / limit.`, tables, columns: [], rows: [], rowCount: 0, elapsedMs: Date.now() - started }
    }
  }

  const colSet = new Set<string>(projectedCols ?? [])
  if (!projectedCols) {
    for (const r of rows.slice(0, 20)) Object.keys(r).forEach((k) => colSet.add(k))
  }
  const columns = [...colSet]
  return { ok: true, tables, columns, rows, rowCount: rows.length, elapsedMs: Math.max(1, Date.now() - started) }
}

// ---------- Simulated Decoded JWT / OIDC Token Claims Inspector ----------

export interface DecodedJwtPreview {
  header: Record<string, string | boolean>
  payload: Record<string, string | number | boolean | string[]>
  flags: Array<{ claim: string; label: string; tone: 'ok' | 'warn' }>
}

export function buildDecodedTokenClaims(
  ev: EntraSignInEvent,
  profile: EntraProfile,
  tenantId: string,
): DecodedJwtPreview {
  const issuedSec = Math.floor((Date.parse(ev.ts) || Date.UTC(2027, 0, 1)) / 1000)
  const expSec = issuedSec + (ev.caeStatus === 'evaluated' ? 86400 : 3600)
  const amr: string[] = ev.errorCode === 0
    ? ev.authRequirement === 'multiFactorAuthentication'
      ? ['pwd', 'mfa']
      : ['pwd']
    : ['pwd']
  const wids = profile.privilegeTier === 'Tier-0'
    ? ['5d6b6bb7-de71-4623-b4af-96380a352509', 'f28a1f50-f6e7-4571-818b-6a12f2af6b6c']
    : []

  const header = {
    typ: 'JWT',
    alg: 'RS256',
    kid: 'sim-entra-signing-key-2027',
    _simulated: true,
  }
  const payload: DecodedJwtPreview['payload'] = {
    aud: ev.resourceId,
    iss: `https://login.microsoftonline.com/${tenantId}/v2.0`,
    iat: issuedSec,
    nbf: issuedSec,
    exp: expSec,
    tid: tenantId,
    oid: profile.objectId,
    upn: profile.userPrincipalName,
    unique_name: profile.userPrincipalName,
    name: profile.displayName,
    appid: ev.appId,
    appidacr: ev.clientCredentialType === 'none' ? '0' : '1',
    ipaddr: ev.ipAddress,
    deviceid: ev.deviceCompliant ? profile.devices[0]?.deviceId ?? 'unknown' : 'unmanaged-none',
    amr,
    acr: ev.authRequirement === 'multiFactorAuthentication' ? '1' : '0',
    scp: ev.resourceDisplayName === 'Identity Graph' ? 'User.Read Mail.Read Files.Read' : 'user_impersonation',
    sid: ev.sessionId,
    uti: ev.uniqueTokenIdentifier,
    xms_cae: ev.caeStatus,
    xms_orig_transfer: ev.originalTransferMethod,
    wids,
    capolids: ev.caPolicies.filter((p) => p.result === 'success').map((p) => p.name),
    _simulated: true,
  }

  const flags: DecodedJwtPreview['flags'] = [
    {
      claim: 'xms_orig_transfer',
      label: ev.originalTransferMethod === 'deviceCodeFlow' ? 'deviceCodeFlow origin — inspect consent & IP' : 'Standard browser / native token origin',
      tone: ev.originalTransferMethod === 'deviceCodeFlow' ? 'warn' : 'ok',
    },
    {
      claim: 'deviceid',
      label: ev.deviceCompliant ? 'Device claim present (compliant host)' : 'Missing compliant deviceid claim (unbound token)',
      tone: ev.deviceCompliant ? 'ok' : 'warn',
    },
    {
      claim: 'xms_cae',
      label: ev.caeStatus === 'evaluated' ? 'CAE-capable token (60–90s revocation)' : `CAE status: ${ev.caeStatus}`,
      tone: ev.caeStatus === 'evaluated' ? 'ok' : 'warn',
    },
    {
      claim: 'wids',
      label: wids.length ? `Elevated identity role claim(s) present (${wids.length})` : 'Standard user scope (no Tier-0 wids)',
      tone: wids.length ? 'warn' : 'ok',
    },
  ]

  return { header, payload, flags }
}

// ---------- Cross-Queue Password Spray & Shared-Infra Correlation ----------

export interface SprayCluster {
  kind: 'shared-ip' | 'shared-host' | 'mitre-burst'
  indicator: string
  alertCount: number
  distinctUsers: string[]
  alertIds: string[]
  severities: string[]
  summary: string
}

export function analyzeTenantSpray(
  allAlerts: Array<EntraAlertInput & { title?: string }>,
  activeAlert: EntraAlertInput,
): SprayCluster[] {
  const clusters: SprayCluster[] = []
  const byIp = new Map<string, Array<{ id: string; user: string; sev: string }>>()
  const byHost = new Map<string, Array<{ id: string; user: string; sev: string }>>()
  const byMitre = new Map<string, Array<{ id: string; user: string; sev: string }>>()

  for (const a of allAlerts) {
    const user = (a.username ?? '').trim().toLowerCase()
    const sev = a.severity ?? 'Medium'
    if (a.srcIP && !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|127\.)/.test(a.srcIP)) {
      const k = a.srcIP.trim()
      const list = byIp.get(k) ?? []
      list.push({ id: a.id, user: user || 'unknown', sev })
      byIp.set(k, list)
    }
    if (a.hostname && a.hostname !== '—') {
      const k = a.hostname.trim().toLowerCase()
      const list = byHost.get(k) ?? []
      list.push({ id: a.id, user: user || 'unknown', sev })
      byHost.set(k, list)
    }
    if (a.mitreId && a.mitreId !== '—') {
      const k = a.mitreId.trim().toUpperCase()
      const list = byMitre.get(k) ?? []
      list.push({ id: a.id, user: user || 'unknown', sev })
      byMitre.set(k, list)
    }
  }

  for (const [ip, hits] of byIp.entries()) {
    const users = [...new Set(hits.map((h) => h.user).filter((u) => u !== 'unknown'))]
    if (users.length >= 2 || (activeAlert.srcIP === ip && hits.length >= 2)) {
      clusters.push({
        kind: 'shared-ip',
        indicator: ip,
        alertCount: hits.length,
        distinctUsers: users,
        alertIds: hits.map((h) => h.id),
        severities: [...new Set(hits.map((h) => h.sev))],
        summary: `External IP ${ip} appears across ${hits.length} alerts / ${users.length} distinct user(s) — check for spray or shared proxy.`,
      })
    }
  }
  for (const [host, hits] of byHost.entries()) {
    const users = [...new Set(hits.map((h) => h.user).filter((u) => u !== 'unknown'))]
    if (users.length >= 2) {
      clusters.push({
        kind: 'shared-host',
        indicator: host,
        alertCount: hits.length,
        distinctUsers: users,
        alertIds: hits.map((h) => h.id),
        severities: [...new Set(hits.map((h) => h.sev))],
        summary: `Host ${host} links ${users.length} distinct users across ${hits.length} alerts — check jump host, VDI, or lateral movement.`,
      })
    }
  }
  const activeMitre = (activeAlert.mitreId ?? '').trim().toUpperCase()
  if (activeMitre && byMitre.has(activeMitre)) {
    const hits = byMitre.get(activeMitre)!
    const users = [...new Set(hits.map((h) => h.user).filter((u) => u !== 'unknown'))]
    if (users.length >= 2 && hits.length >= 2) {
      clusters.push({
        kind: 'mitre-burst',
        indicator: activeMitre,
        alertCount: hits.length,
        distinctUsers: users,
        alertIds: hits.map((h) => h.id),
        severities: [...new Set(hits.map((h) => h.sev))],
        summary: `Technique ${activeMitre} observed across ${users.length} accounts (${hits.length} queue alerts).`,
      })
    }
  }

  return clusters.sort((a, b) => (b.indicator === activeAlert.srcIP ? 1 : 0) - (a.indicator === activeAlert.srcIP ? 1 : 0) || b.distinctUsers.length - a.distinctUsers.length).slice(0, 8)
}

// ---------- Portable Case Evidence Bundle JSON Export (100% spoiler-free) ----------

export function formatInvestigationCaseJson(params: {
  alertId: string
  exportedAt: string
  dossier: EntraInvestigationDossier
  pinnedEvidence: Array<{ label: string; stance: 'FOR' | 'AGAINST' | 'UNKNOWN'; sourceKind: string }>
  containmentActions: string[]
}): string {
  return JSON.stringify(
    {
      schema: 'blueteamdeck.entra-case-bundle/v5',
      _simulated: true,
      alertId: params.alertId,
      exportedAt: params.exportedAt,
      verdictIncluded: false,
      identity: {
        upn: params.dossier.profile.userPrincipalName,
        displayName: params.dossier.profile.displayName,
        objectId: params.dossier.profile.objectId,
        userType: params.dossier.profile.userType,
        privilegeTier: params.dossier.profile.privilegeTier,
        blastRadius: params.dossier.profile.blastRadius,
        rbaRiskScore: params.dossier.profile.rbaRiskScore,
        signInSessionsValidFromDateTime: params.dossier.profile.signInSessionsValidFromDateTime,
      },
      pinnedEvidence: params.pinnedEvidence,
      containmentSimulated: params.containmentActions,
      counts: {
        signIns: params.dossier.signIns.length,
        travelLegs: params.dossier.travelLegs.length,
        riskDetections: params.dossier.riskDetections.length,
        oauthGrants: params.dossier.oauthGrants.length,
        ownedApps: params.dossier.ownedApps.length,
        inboxRules: params.dossier.mailboxForensics.inboxRules.length,
        auditLogs: params.dossier.auditLogs.length,
      },
      signIns: params.dossier.signIns,
      mailboxForensics: params.dossier.mailboxForensics,
      ownedApps: params.dossier.ownedApps,
      riskDetections: params.dossier.riskDetections,
      oauthGrants: params.dossier.oauthGrants,
      auditLogs: params.dossier.auditLogs,
    },
    null,
    2,
  )
}
