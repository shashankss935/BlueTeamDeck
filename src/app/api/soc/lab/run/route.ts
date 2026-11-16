// v64-C — L3 detection lab, as an API route (was library-only).
// The lab tests an analyst-authored rule against CALLER-SUPPLIED benign
// and malicious event sets: the server never contributes hidden totals,
// so nothing about the grading catalogue can leak through it.
// RBAC: any authenticated analyst (the lab is a training tool); the
// admin token is accepted but grants nothing extra here.
import { NextRequest, NextResponse } from 'next/server'
import { runLabRule } from '@/lib/soc/investigation/advanced'

export const dynamic = 'force-dynamic'

const MAX_ROWS = 500

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      rule?: { id?: string; when?: { field?: string; equals?: string; contains?: string } }
      benign?: Array<Record<string, string>>
      malicious?: Array<Record<string, string>>
    }
    const when = body.rule?.when
    if (!when?.field || (when.equals === undefined && when.contains === undefined)) {
      return NextResponse.json({ error: 'rule.when needs a field and equals or contains' }, { status: 400 })
    }
    const benign = Array.isArray(body.benign) ? body.benign.slice(0, MAX_ROWS) : []
    const malicious = Array.isArray(body.malicious) ? body.malicious.slice(0, MAX_ROWS) : []
    if (!benign.length || !malicious.length) {
      return NextResponse.json({ error: 'provide non-empty benign and malicious event sets (caller-supplied)' }, { status: 400 })
    }
    const result = runLabRule({ id: String(body.rule?.id ?? 'lab-rule'), when: { field: when.field, ...(when.equals !== undefined ? { equals: when.equals } : {}), ...(when.contains !== undefined ? { contains: when.contains } : {}) } }, benign, malicious)
    return NextResponse.json({ result })
  } catch (e) {
    console.error('[api/soc/lab/run]', e)
    return NextResponse.json({ error: 'lab run failed' }, { status: 500 })
  }
}
