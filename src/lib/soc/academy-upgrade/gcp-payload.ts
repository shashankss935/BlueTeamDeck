// ============================================================
// BlueTeamDeck SOC Simulator — v152 S1: GCP currency blocks (upgrade payload).
// The two GCP investigations lessons (gcpu-01/02) live in
// academy-lessons-gcpx.ts; this file carries the "2026 reality
// check" blocks the upgrade layer requires for every lesson in
// the CLOUD-401 track. Authored separately so cloud-401.ts stays
// a clean splice of imports.
// ============================================================

import type { UpgradeCurrencyBlock } from './types'

export const GCP_CURRENCY: Record<string, UpgradeCurrencyBlock> = {
  'gcpu-01': {
    h: '2026 reality check',
    md: `Audit logging matured fast through 2025-2026 — 400-day retention is the default, org-level aggregation is stable, and the Admin Activity plane keeps widening what it records — but the estates keep growing the same blind spot: Data Access enrolled on GCS and BigQuery (the famous, well-publicized ones) while Secrets, Spanner and workloads stay default-off. The 2026 GCP case file that does not state its coverage caveat is not finished: an attacker reading a mis-scoped Secret on an unenrolled service produces zero DATA_READ lines, and "no events found" keeps its all-clear costume until someone checks the enrollment.`,
  },
  'gcpu-02': {
    h: '2026 reality check',
    md: `Google's 2024-2026 push off user-managed keys (workload identity federation, short-lived credentials everywhere) shifted the abuse surface rather than removing it: the 2026 intruder is less likely to mint a stolen SA key and more likely to ride an existing privileged service account, a federated workload token, or a quiet binding granted by a compromised engineer — exactly the impersonation chains this lesson unwinds. The scheduled hunts stay the real work: dormant SAs and key sprawl are how the surface shrinks before incidents instead of after, and the platform review's ask — GCP at lesson depth — is closed by this module.`,
  },
}
