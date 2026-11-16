// R17: remove useless \' and \` escapes at the exact positions eslint
// reports (template-literal strings the autofix declines to touch).
// Only the two escape kinds eslint flags as useless are removed, at the
// reported line:column — nothing else changes. Run: node scripts/r17-fix-escapes.mjs
import { ESLint } from 'eslint'
import { readFileSync, writeFileSync } from 'fs'

const eslint = new ESLint({ overrideConfigFile: 'eslint.config.mjs' })
// probe with the rule on, using the base config + inline rule
const results = await eslint.lintFiles(['src'])

// the base config has the rule off; re-run with it forced on via a
// one-off config (reuses the probe approach)
import { writeFileSync as wf } from 'fs'
const IGNORES = '["node_modules/**", ".next/**", "out/**", "build/**", "next-env.d.ts", "examples/**", "skills", "scripts/**", "download/**", "upload/**", "public/*.html"]'
wf('eslint.probe.config.mjs', `import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
export default [...nextCoreWebVitals, ...nextTypescript, { rules: { "no-useless-escape": "error" } }, { ignores: ${IGNORES} }];
`)
const eslint2 = new ESLint({ overrideConfigFile: 'eslint.probe.config.mjs' })
const res2 = await eslint2.lintFiles(['src'])

let fixed = 0
const byFile = new Map()
for (const f of res2) {
  const positions = f.messages.filter((m) => m.ruleId === 'no-useless-escape' && /\\['`]/.test(m.message)).map((m) => ({ line: m.line, col: m.column }))
  if (!positions.length) continue
  byFile.set(f.filePath, positions)
}

for (const [path, positions] of byFile) {
  const lines = readFileSync(path, 'utf8').split('\n')
  // apply bottom-up so earlier columns stay valid within a line (and
  // one line can carry multiple removals)
  const perLine = new Map()
  for (const p of positions) perLine.set(p.line, [...(perLine.get(p.line) ?? []), p.col].sort((a, b) => b - a))
  for (const [lineNo, cols] of perLine) {
    let line = lines[lineNo - 1]
    for (const col of cols) {
      // eslint column is 1-based and points AT the escape char ('\')
      const idx = col - 1
      if (line[idx] === '\\' && (line[idx + 1] === "'" || line[idx + 1] === '`')) {
        line = line.slice(0, idx) + line.slice(idx + 1)
        fixed++
      } else {
        console.warn('SKIP ' + path + ':' + lineNo + ':' + col + ' — not a useless quote escape (' + JSON.stringify(line.slice(idx, idx + 2)) + ')')
      }
    }
    lines[lineNo - 1] = line
  }
  writeFileSync(path, lines.join('\n'))
}

console.log(`removed ${fixed} useless escapes across ${byFile.size} files`)
import { rmSync } from 'fs'
rmSync('eslint.probe.config.mjs')
