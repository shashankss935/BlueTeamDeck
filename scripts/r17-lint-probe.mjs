// R17 probe: build temp eslint configs with every currently-disabled
// rule re-enabled, run once, and report per-rule violation counts —
// the re-enable decision is then data-driven. Run: node scripts/r17-lint-probe.mjs
import { ESLint } from 'eslint'
import { readFileSync, writeFileSync, rmSync } from 'fs'

const configSrc = readFileSync('eslint.config.mjs', 'utf8')
const disabled = [...configSrc.matchAll(/^\s+"([a-z@/-]+)": "off",?$/gm)].map((m) => m[1])
console.log(`probing ${disabled.length} disabled rules against src/ ...`)

const IGNORES = '["node_modules/**", ".next/**", "out/**", "build/**", "next-env.d.ts", "examples/**", "skills", "scripts/**", "download/**", "upload/**", "public/*.html"]'
const tmpConfigPath = 'eslint.probe.config.mjs'
const writeCfg = (rules) => writeFileSync(tmpConfigPath, `import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
export default [...nextCoreWebVitals, ...nextTypescript, { rules: ${JSON.stringify(rules)} }, { ignores: ${IGNORES} }];
`)

// probe one rule at a time so an unresolvable name only kills itself
const counts = new Map()
const unresolved = []
for (const rule of disabled) {
  writeCfg({ [rule]: 'error' })
  let eslint
  try {
    eslint = new ESLint({ overrideConfigFile: tmpConfigPath })
  } catch {
    unresolved.push(rule)
    continue
  }
  let results
  try {
    results = await eslint.lintFiles(['src'])
  } catch (e) {
    // config resolved but the rule blew up at runtime — treat as unresolved
    if (String(e).includes('Could not find')) { unresolved.push(rule); continue }
    throw e
  }
  let n = 0
  for (const f of results) for (const m of f.messages) if (m.ruleId === rule) n++
  counts.set(rule, n)
}

const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1])
console.log('\nviolations if re-enabled (rule: count):')
for (const [rule, n] of sorted) console.log(String(n).padStart(6), rule)
console.log('\nrules with ZERO violations (safe to enable now):')
for (const r of disabled) if (counts.get(r) === 0) console.log('  ', r)
console.log('\nunresolvable rule names (cannot enable in flat config):')
for (const r of unresolved) console.log('  ', r)

rmSync(tmpConfigPath)
