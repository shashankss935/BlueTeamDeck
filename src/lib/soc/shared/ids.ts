// ============================================================
// SOC Simulator — shared identifiers, types & helpers
// Used by BOTH the detection engine (mini-services/soc-engine)
// and the Next.js platform. NO imports allowed in this file.
// ============================================================

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Info'
export type GroundTruth = 'True Positive' | 'False Positive' | 'Benign True Positive'
export type AlertStatus = 'New' | 'Investigating' | 'Classified' | 'Escalated' | 'Resolved'

export interface IntelHit {
  source: string
  verdict: string
  confidence: string
}

export interface Enrichment {
  srcGeo: string
  srcASN: string
  intelHits: IntelHit[]
  whoisAge: string
}

export interface EngineAlert {
  id: string
  type: string
  source: string
  severity: Severity
  title: string
  description: string
  srcIP: string
  dstIP: string
  srcPort: number | null
  dstPort: number | null
  protocol: string
  hostname: string
  username: string
  rawLog: string
  mitreId: string
  mitreName: string
  mitreTactic: string
  groundTruth: GroundTruth
  triageGuide: string
  why: string
  actions: string[]
  enrichment: Enrichment
  chainId?: string
  chainLabel?: string
  createdAt: string
}

export interface ChainContext {
  extIP: string
  intIP: string
  host: string
  user: string
  domain: string
}

// ---------- RNG helpers ----------
export function rr(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export function pick<T>(arr: readonly T[]): T {
  return arr[rr(0, arr.length - 1)]
}

export function hex(len: number): string {
  let s = ''
  for (let i = 0; i < len; i++) s += '0123456789abcdef'[rr(0, 15)]
  return s
}

export function nowIso(): string {
  return new Date().toISOString()
}

// ---------- realistic address pools (RFC 5737 documentation ranges) ----------
export const INTERNAL_IPS = [
  '10.0.1.15', '10.0.1.22', '10.0.2.10', '10.0.2.55', '10.0.3.100',
  '192.168.1.10', '192.168.1.50', '192.168.2.25', '172.16.0.10', '172.16.0.55',
] as const

export const EXTERNAL_IPS = [
  '203.0.113.45', '198.51.100.22', '185.220.101.34', '45.155.205.99', '91.243.44.17',
  '104.248.12.66', '159.89.40.15', '68.183.22.91', '162.247.74.201', '198.96.155.3',
  '203.0.113.88', '192.0.2.77', '45.83.66.201', '185.156.73.54', '91.219.238.7',
] as const

export const HOSTNAMES = [
  'prod-web-01', 'prod-web-02', 'db-server-01', 'db-server-02', 'mail-gateway',
  'dc-01', 'dc-02', 'vpn-gateway', 'file-server-01', 'app-server-03',
  'bastion-host', 'monitoring-01', 'ci-runner-02', 'k8s-node-05', 'api-gateway-01',
  'hr-wks-12', 'fin-wks-04', 'sales-wks-21',
] as const

export const WORKSTATIONS = [
  'hr-wks-12', 'fin-wks-04', 'sales-wks-21', 'eng-wks-08', 'mkt-wks-15',
] as const

export const USERNAMES = [
  'admin', 'jsmith', 'mrodriguez', 'svc_backup', 'deploy', 'root', 'awilson',
  'svc_ldap', 'operator', 'svc_monitor', 'kchen', 'svc_cicd', 'npatel', 'rwong',
] as const

export const MALICIOUS_DOMAINS = [
  'secure-bank-login.com', 'micros0ft-update.net', 'amaz0n-secure.org',
  'g00gle-analytics.xyz', 'sharep0int-docs.com', 'dropbox-secure.net',
  'cdn-metrics-js.top', 'teamviewer-support.info', 'sharepoint-docsync.com',
] as const

export const GEO_LOCATIONS = [
  'Moscow, RU', 'St. Petersburg, RU', 'Shanghai, CN', 'Beijing, CN',
  'Sao Paulo, BR', 'Amsterdam, NL', 'Frankfurt, DE', 'Hanoi, VN',
  'Kyiv, UA', 'Lagos, NG', 'Chicago, US', 'Ashburn, US',
] as const

export const ASNS = [
  'AS14061 DigitalOcean', 'AS16276 OVH', 'AS24940 Hetzner', 'AS20473 Choopa/Vultr',
  'AS9009 M247', 'AS49505 Selectel', 'AS45899 VNPT', 'AS28573 Claro',
] as const

// ---------- threat-intel verdict pool (mirrors platform IOC table) ----------
export const INTEL_HITS: Record<string, IntelHit[]> = {
  malicious: [
    { source: 'AlienVault OTX', verdict: 'malicious', confidence: 'High' },
    { source: 'AbuseIPDB', verdict: 'abuse reported (score 92/100)', confidence: 'High' },
  ],
  c2: [
    { source: 'EmergingThreats', verdict: 'known C2 infrastructure', confidence: 'High' },
    { source: 'AlienVault OTX', verdict: 'Cobalt Strike team-server', confidence: 'High' },
  ],
  phishing: [
    { source: 'PhishTank', verdict: 'active phishing campaign', confidence: 'High' },
    { source: 'OpenPhish', verdict: 'credential harvesting page', confidence: 'High' },
  ],
  scanner: [
    { source: 'CINS Army', verdict: 'mass scanner', confidence: 'Medium' },
    { source: 'GreyNoise', verdict: 'benign scanner, mass-scale', confidence: 'Medium' },
  ],
  tor: [
    { source: 'Dan.me.uk Tor list', verdict: 'Tor exit node', confidence: 'High' },
  ],
  clean: [
    { source: 'AlienVault OTX', verdict: 'no hits', confidence: 'N/A' },
    { source: 'AbuseIPDB', verdict: 'clean (score 0/100)', confidence: 'N/A' },
  ],
}

// ---------- alert id generator ----------
let alertSeq = 0
export function makeAlertId(): string {
  alertSeq += 1
  const d = new Date()
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  return `ALR-${ymd}-${String(alertSeq).padStart(4, '0')}`
}

export function enrichmentFor(kind: keyof typeof INTEL_HITS): Enrichment {
  return {
    srcGeo: pick(GEO_LOCATIONS),
    srcASN: pick(ASNS),
    intelHits: INTEL_HITS[kind],
    whoisAge: `${rr(2, 90)} days`,
  }
}

// Utility to build a raw log timestamp
export function logTs(offsetSec = 0): string {
  const d = new Date(Date.now() - offsetSec * 1000)
  return d.toISOString().replace('T', ' ').substring(0, 19)
}
