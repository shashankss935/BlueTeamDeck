// v64-C — scenario authoring: parse + validate a YAML/JSON scenario doc
// (was library-only). Pure: the submitted text is validated against the
// authored-subset schema; nothing from the shipped catalogue is returned
// beyond the public scenario list.
import { NextRequest, NextResponse } from 'next/server'
import { parseScenarioDoc, validateScenarioDoc } from '@/lib/soc/investigation/expansion'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

const MAX_DOC = 20_000

export async function POST(req: NextRequest) {
  try {
    // v199 U2: platform-wide guard — per-IP throttle + body cap; the
    // doc-length and parse validation below stays as the domain checks.
    const g = await guard(req, {
      route: 'scenario-authoring',
      limit: 10,
      windowMs: 60_000,
      maxBodyBytes: 32_769,
      auth: 'admin', // v223: content authoring is ADMIN-grade
      fields: { doc: { kind: 'string', max: 20_000 } },
    })
    if (!g.ok) return NextResponse.json(await g.response!.json(), { status: g.response!.status })
    const doc = ((g.body as { doc?: string } | null)?.doc) ?? ''
    if (!doc.trim()) return NextResponse.json({ error: 'doc required (YAML or JSON text)' }, { status: 400 })
    if (doc.length > MAX_DOC) return NextResponse.json({ error: `doc too long (>${MAX_DOC} chars)` }, { status: 400 })
    const parsed = parseScenarioDoc(doc)
    if (parsed.error || !parsed.scenario) {
      return NextResponse.json({ stage: 'parse', error: parsed.error ?? 'parse failed' }, { status: 400 })
    }
    const validation = validateScenarioDoc(parsed.scenario)
    return NextResponse.json({ stage: 'validate', ok: validation.ok, errors: validation.errors, scenario: parsed.scenario })
  } catch (e) {
    console.error('[api/soc/scenario-authoring]', e)
    return NextResponse.json({ error: 'authoring route failed' }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  const g = await guard(req, { route: 'scenario-authoring', auth: 'user' })
  if (!g.ok) return g.response!
  return NextResponse.json({
    accepts: ['yaml-subset', 'json'],
    shape: { key: 'string', label: 'string', stages: 'array of { key, sources, expectedFinding, verdict }' },
  })
}
