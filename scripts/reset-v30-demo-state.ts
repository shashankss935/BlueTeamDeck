// Reset the demo state created by the E2E run so the analyst gets a fresh
// start: today's DailyRun (E2E completed it at 0%), calibration + technique
// logs (single synthetic points). Keeps: real attempts, cold case archive
// (sealed from the analyst's own live queue), XP.
import { db } from '../src/lib/db'

async function main() {
  const today = new Date().toISOString().slice(0, 10)
  const d = await db.dailyRun.deleteMany({ where: { date: today } })
  console.log('DailyRun deleted for today:', d.count)
  const p = await db.analystProfile.update({
    where: { id: 'singleton' },
    data: { calibrationLog: '[]', techniqueLog: '{}' },
  })
  console.log('insight logs reset on profile:', p.id)
  const e2e = await db.trainingAttempt.deleteMany({ where: { AND: [{ scenarioKey: 'identity-abuse' }, { score: 0 }, { maxScore: { gt: 0 } }] } })
  console.log('E2E zero-score attempt removed:', e2e.count)
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
