// ============================================================
// v60.1 P1B.2 — shared helpers for the v60.1 catalogue batches.
// Pure functions over the ids.ts pools; no behaviour of their own.
// External IPs come from the RFC 5737 documentation range pool
// (EXTERNAL_IPS in ids.ts); domains are fictional.
// ============================================================
import { pick, rr, EXTERNAL_IPS, INTERNAL_IPS, HOSTNAMES, WORKSTATIONS, USERNAMES, MALICIOUS_DOMAINS, BENIGN_DOMAINS } from './ids'
import type { ChainContext } from './ids'

/** external address pick (honours chain ctx) */
export function extPick(ctx?: ChainContext): string {
  return ctx?.extIP ?? pick(EXTERNAL_IPS)
}

/** internal address pick (honours chain ctx) */
export function intIp(ctx?: ChainContext, salt?: string): string {
  if (!salt) return ctx?.intIP ?? pick(INTERNAL_IPS)
  return pick(INTERNAL_IPS)
}

/** internal host pick (honours chain ctx; `salt` allows a SECOND,
 *  distinct host in the same alert without extra state) */
export function intHost(ctx: ChainContext | undefined, salt?: string): string {
  const base = ctx?.host ?? pick(HOSTNAMES)
  if (!salt) return base
  const pool = HOSTNAMES.filter((h) => h !== base)
  return pick(pool)
}

/** user pick (honours chain ctx; `salt` allows a second user) */
export function intUser(ctx: ChainContext | undefined, salt?: string): string {
  const base = ctx?.user ?? pick(USERNAMES)
  if (!salt) return base
  const pool = USERNAMES.filter((u) => u !== base)
  return pick(pool)
}

/** workstation pick (honours chain ctx) */
export function wsHost(ctx?: ChainContext): string {
  return ctx?.host ?? pick(WORKSTATIONS)
}

/** fictional domain pick (honours chain ctx) */
export function domPick(ctx?: ChainContext): string {
  return ctx?.domain ?? pick(MALICIOUS_DOMAINS)
}

/** fictional benign vendor/corporate domain pick for FP/BTP templates */
export function benignDomPick(ctx?: ChainContext): string {
  return ctx?.domain ?? pick(BENIGN_DOMAINS)
}

export { rr, pick, hex, logTs, enrichmentFor } from './ids'
export type { ChainContext } from './ids'
