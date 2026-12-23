// Profile the FULL loop body incl. family-level variant checks (the test's own overhead)
import { ALERT_TEMPLATES, buildAlert } from '/home/z/my-project/src/lib/soc/shared/templates'
import { toPublicAlert, visibilityPolicy, setSeed } from '/home/z/my-project/src/lib/soc/shared/ids'
import { VARIANTS } from '/home/z/my-project/src/lib/soc/shared/variants'
function publicText(pub: Record<string, unknown>): string {
  const parts: string[] = []
  const walk = (v: unknown) => {
    if (typeof v === 'string') parts.push(v)
    else if (Array.isArray(v)) v.forEach(walk)
    else if (v && typeof v === 'object') Object.values(v as Record<string, unknown>).forEach(walk)
  }
  walk(pub)
  return parts.join('\n')
}
function sharesRun(source: string, target: string, words = 4): boolean {
  const src = source.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
  for (let i = 0; i + words <= src.length; i++) {
    const run = src.slice(i, i + words).join(' ')
    if (run.length > 12 && target.toLowerCase().includes(run)) return true
  }
  return false
}
const POLICIES = ['training', 'standard', 'realistic', 'interview'] as const
const t0 = Date.now()
let builds = 0
for (const [templateKey, variants] of Object.entries(VARIANTS)) {
  const t = ALERT_TEMPLATES.find((x) => x.key === templateKey)
  if (!t) continue
  const familyDecls = variants as { patch?: unknown; technique: string; key: string }[]
  const patchedKeys = new Set(familyDecls.filter((d) => d.patch).map((d) => d.key.split('~')[0]))
  for (let seed = 1; seed <= 120; seed++) {
    setSeed(seed * 7919 + templateKey.length)
    const a = buildAlert(t)
    builds++
    for (const p of POLICIES) {
      const pub = toPublicAlert(a, visibilityPolicy(p)) as unknown as Record<string, unknown>
      const text = publicText(pub)
      const builtKey = (a.variantKey ?? '').split('#')[1]?.split('~')[0]
      const others = familyDecls.filter((d) => patchedKeys.has(d.key.split('~')[0]) && d.key.split('~')[0] !== builtKey)
      for (const d of others) {
        if (d.technique.length < 16) continue
        sharesRun(d.technique, text, 3)
      }
      expect(text.includes('[variant:'))
    }
  }
}
function expect(_x: boolean) {}
console.log('full-body loop:', builds, 'builds in', Date.now() - t0, 'ms')
