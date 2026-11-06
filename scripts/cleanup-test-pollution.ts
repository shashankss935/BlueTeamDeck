// Remove rows the test runs wrote into the analyst's real DB.
import { db } from '../src/lib/db'

async function main() {
  const daily = await db.dailyRun.deleteMany({ where: { date: { not: '2030-01-01' } } })
  console.log('DailyRun rows deleted (real dates):', daily.count)
  const cold = await db.coldCase.deleteMany({})
  console.log('ColdCase rows deleted (archive was empty before v30 tests):', cold.count)
  const attempts = await db.trainingAttempt.count({})
  console.log('TrainingAttempt rows remaining (historical, kept):', attempts)
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
