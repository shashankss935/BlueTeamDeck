// ============================================================
// v215 BATCH 1 (A2) — TIER BANDS.
//
// Every template carries a tierBand for seat-based sampling:
//   L1        — suitable at L1 (levels include L1)
//   L2        — suitable at L2 (levels include L2, not L1)
//   L3_BASIC  — L3-only with ONE obvious discriminating tell
//               (canary credential trip, obvious C2 fingerprint,
//               signed LOLBin fetch, container escape, unauthorised
//               AI tool call…) — stretch content for L1/L2 seats
//   L3_DEEP   — L3-only stealth/chain/detection-gap/hunt content —
//               never served to an L1 seat
//
// Derivation is deterministic from the existing level-fit table
// plus one curated L3_BASIC list; authored overrides win (the v215
// bank stamps its own tierBand). Dependency-free shared module.
// ============================================================

import { levelsForKey } from './level-fit'

export type TierBand = 'L1' | 'L2' | 'L3_BASIC' | 'L3_DEEP'

/**
 * The curated L3_BASIC set: 33 of the 111 L3-only templates whose
 * story turns on a single obvious, teachable tell. Everything else
 * L3-only is L3_DEEP (stealth chains, detection engineering, hunt
 * findings, banking forensics, APT staging…).
 */
export const L3_BASIC_KEYS: ReadonlySet<string> = new Set([
  // container escape — the escape event is the tell
  'container-escape',
  'cloud-container-escape',
  // canary/deception credential trips — the trip itself is the tell
  'p3-decep-db-credential-trip',
  'p3-decep-admin-share-touch',
  'p3-decep-ou-trip',
  'p3-decep-token-trip-cloud',
  'p3-decep-nginx-path-trip',
  // signed LOLBin fetches — the binary + URL pair is the tell
  'p3-lolbin-certutil-transfer',
  'p3-lolbin-rundll32-exec',
  'p3-lolbin-mshta-http',
  // obvious C2 fingerprints — profile/burst/pipe signature
  'p3-c2-malleable-profile',
  'p3-c2-traffic-burst-hidden',
  'p3-c2-pipe-fifo',
  // classic AD abuse with one clear signature
  'golden-ticket',
  'dcsync',
  'p3-gmsa-password-read',
  'p3-dnsadmin-abuse',
  'p3-ntlm-coercion-priv',
  'p3-ad-dns-zone-wildcard',
  // endpoint/EDR obvious signals
  'edr-unsigned-driver',
  'p3-sysmon-config-tamper',
  'p3-printer-persistence-spooler',
  'privesc-kernel-exploit',
  'privesc-token-theft',
  // cloud-native obvious signatures
  'p3-k8s-cri-dns-hijack',
  'p3-k8s-etcd-direct',
  'p3-cloud-signurl-abuse',
  'p3-utm-zero-log-c2',
  // OT obvious signals
  'p3-ot-engineering-ws-comp',
  'p3-ot-historian-data-inject',
  'p3-ot-safety-system-target',
  'p3-ot-vendor-backdoor-found',
  // supply chain with a clear SCA signature
  'p3-supply-container-baseimage',
])

/** Deterministic tierBand for any template key. */
export function tierBandForKey(key: string, override?: TierBand): TierBand {
  if (override) return override
  const lv = levelsForKey(key)
  if (lv.includes('L1')) return 'L1'
  if (lv.includes('L2')) return 'L2'
  return L3_BASIC_KEYS.has(key) ? 'L3_BASIC' : 'L3_DEEP'
}

/** All four bands, in display order. */
export const TIER_BANDS: TierBand[] = ['L1', 'L2', 'L3_BASIC', 'L3_DEEP']

/** Human label for a band (UI copy). */
export function tierBandLabel(b: TierBand): string {
  switch (b) {
    case 'L1': return 'L1 band — fundamentals'
    case 'L2': return 'L2 band — correlation'
    case 'L3_BASIC': return 'L3·basic — one obvious tell'
    case 'L3_DEEP': return 'L3·deep — stealth, chains, gaps'
  }
}
