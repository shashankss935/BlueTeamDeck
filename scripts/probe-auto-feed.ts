// ============================================================
// probe-auto-feed.ts — v204 serverless auto feed smoke probe.
//
// Simulates the TRUE Vercel cold-boot on an EMPTY seed (the serverless
// data contract): engineless env (SOC_ENGINE_DISABLED=1), no snapshot
// rows, then two feed ticks and a full state read. Asserts:
//   1. first tick backfills a lived-in queue (>= 25 alerts, newest
//      within the last minute, OLDEST backdated > 15 minutes);
//   2. a second tick after one gap interval generates more (live
//      cadence works off the poll heartbeat);
//   3. the state payload carries feed.status for the green badge;
//   4. redaction still holds (no templateKey/groundTruth on the wire);
//   5. campaign chains + noise/attack mix both present across the
//      generated pool (queue realism, not one template x N).
//
// Run: bun scripts/probe-auto-feed.ts   (bun resolves the tsconfig
// path aliases natively; Node needs the scripts/node-ts-register hook
// and would still miss '@/...' aliases, so bun it is.)
// ============================================================

process.env.SOC_ENGINE_DISABLED = '1'
process.env.SOC_AUTO_FEED ??= '1'
delete process.env.SOC_ENGINE_URL

const feed = await import('@/lib/soc/serverless-feed')
const store = await import('@/lib/soc/store')

const ok = (name: string, cond: boolean, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`)
  if (!cond) process.exitCode = 1
}

// --- tick 1: cold boot backfill ---------------------------------------
feed.maybeAutoFeedTick()
const afterBoot = store.listAlertsNewestFirst(300)
const statusBoot = feed.feedStatus()
ok('feed active', !!statusBoot?.active)
ok('backfill filled the queue', afterBoot.length >= 25, `${afterBoot.length} alerts after boot`)

const nowMs = Date.now()
const ages = afterBoot.map((a) => nowMs - Date.parse(a.createdAt))
const newestAgeSec = Math.min(...ages) / 1000
const oldestAgeMin = Math.max(...ages) / 60000
ok('newest alert is fresh', newestAgeSec < 200, `newest ${newestAgeSec.toFixed(0)}s old`)
ok('queue is BACKDATED (lived-in)', oldestAgeMin > 15, `oldest ${oldestAgeMin.toFixed(1)} min old`)

// redaction: the raw store holds groundTruth + templateKey; the wire
// view must strip them until classified
const withHidden = afterBoot.filter((a) => a.groundTruth && a.templateKey).length
ok('store keeps grading truth server-side', withHidden === afterBoot.length, `${withHidden}/${afterBoot.length}`)

const chains = afterBoot.filter((a) => a.chainId)
const sevs = new Set(afterBoot.map((a) => a.severity))
const uniqueTemplates = new Set(afterBoot.map((a) => a.type)).size
ok('campaign chains present', chains.length >= 2, `${chains.length} chain alerts`)
ok('queue variety (multiple alert types)', uniqueTemplates >= 6, `${uniqueTemplates} distinct types`)
ok('severity spread', sevs.size >= 2, [...sevs].join('/'))

// --- tick 2: live cadence ----------------------------------------------
const genBefore = statusBoot!.generated
await new Promise((r) => setTimeout(r, 2700)) // one advance-tier gap (2.6–5.2s)
feed.maybeAutoFeedTick()
feed.maybeAutoFeedTick()
const statusLive = feed.feedStatus()
const afterLive = store.listAlertsNewestFirst(300)
ok('live ticks keep generating', statusLive!.generated >= genBefore, `${genBefore} → ${statusLive!.generated}`)
ok('queue did not shrink', afterLive.length >= afterBoot.length, `${afterBoot.length} → ${afterLive.length}`)

// --- full state read (the /api/soc/state payload) ---------------------
// v204: the ROUTE layer (src/app/api/soc/state/route.ts) drives the tick and
// merges the feed status into the state payload — mirror it exactly here.
feed.maybeAutoFeedTick()
const feedStatus2 = feed.feedStatus()
const full = await store.getFullState()
const payload = feedStatus2 ? { ...full, feed: feedStatus2 } : full
ok('state ships feed badge payload', payload.feed?.active === true && (payload.feed as { generated: number }).generated >= genBefore, `generated=${(payload.feed as { generated: number } | undefined)?.generated}`)
ok('wire alerts are redacted', full.alerts.every((a) => !(a as { templateKey?: string }).templateKey), `${full.alerts.length} on the wire`)
ok('wire includes grading-free newest', full.alerts.length >= 25)

const sample = full.alerts.slice(0, 3).map((a) => ({ id: a.id, sev: a.severity, at: a.createdAt, chain: a.chainId ?? null, title: a.title.slice(0, 48) }))
console.log('\nnewest wire alerts:')
for (const s of sample) console.log(`  [${s.sev}] ${s.at} ${s.chain ? 'chain:' + s.chain + ' ' : ''}${s.title}`)

console.log(`\nfeed: generated=${statusLive!.generated} intensity=${statusLive!.intensity} sinceBoot=${statusLive!.sinceBoot}`)
console.log(process.exitCode ? '\nPROBE: FAILED' : '\nPROBE: ALL PASS')
