// Regenerate src/lib/soc/academy-cert-readiness-list.ts (the client-safe
// static mirror of certReadinessList()):
//   bun /home/z/my-project/scripts/gen-cert-list.ts
// tests/upgrade-quiz-bundle-leak-u3.test.ts fails while the two are out
// of sync — regenerate after any bank/blueprint change.
import { writeFileSync } from 'node:fs'
import { certReadinessList } from '/home/z/my-project/btd/src/lib/soc/academy-cert-readiness'

const list = certReadinessList()
const lines = list.map((e) => `  { slug: ${JSON.stringify(e.slug)}, name: ${JSON.stringify(e.name)}, count: ${e.count}, level: ${JSON.stringify(e.level)} },`)
const header = `// ============================================================
// U3 (v211.2) — CLIENT-SAFE static cert-readiness list.
//
// certReadinessList() in academy-cert-readiness.ts builds every
// cert's practice paper from the REAL exam banks just to count the
// questions — importing it from a client component (cert-drills.tsx
// did) pulls ALL 780 bank questions with answers + explanations
// into the client bundle.
//
// This static mirror carries the same metadata with ZERO bank
// imports. tests/upgrade-quiz-bundle-leak-u3.test.ts pins it in
// sync with the real certReadinessList() — a bank/blueprint change
// that alters any count fails the suite until this list is
// regenerated (bun /home/z/my-project/scripts/gen-cert-list.ts).
// ============================================================

/** Static mirror of certReadinessList() — see header. */
export const CERT_READINESS_LIST: Array<{ slug: string; name: string; count: number; level: string }> = [
`
writeFileSync('/home/z/my-project/btd/src/lib/soc/academy-cert-readiness-list.ts', header + lines.join('\n') + '\n]\n')
console.log(`wrote ${list.length} entries`)
