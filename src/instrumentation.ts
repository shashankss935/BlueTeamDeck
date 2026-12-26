// ============================================================
// v50x Part G — Next.js server instrumentation.
//
// Runs ONCE per server process, before any request is handled. The
// only job: run the severity-decorrelation pass over the 701-template
// bank (src/lib/soc/shared/severity-normalize.ts) so every alert the
// API routes serve — queue draws, SLA lanes, evidence bundles, QA
// sampling — observes benign twins re-stamped one step below their
// story's TP. The severity chip must never decide the verdict.
//
// Wiring companions: bunfig.toml (root preload for `bun run` +
// [test] preload for the suite) and the detection engine's
// outbox.ts import. This module is idempotent per process: the pass
// mutates the shared template objects once at init; every later
// draw reads the normalized bank.
// ============================================================
export async function register() {
  await import('@/lib/soc/shared/severity-normalize')
}
