import { NextResponse } from 'next/server'
import { calibrationReport, readTechniqueLog } from '@/lib/soc/insights'
import { buildAttackMap } from '@/lib/soc/attack-map'
// v211.1: platform guard — throttle only (30/min): the panels read the
// analyst's own logs; the cap stops a runaway poller from hammering the
// store on every render.
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

// GET — the Career view's insight panels: calibration report + ATT&CK coverage.
export async function GET(req: Request) {
  const gate = await guard(req, { route: 'insights', limit: 30, windowMs: 60_000 })
  if (!gate.ok) return gate.response!
  try {
    const [calibration, techniqueLog] = await Promise.all([
      calibrationReport(),
      readTechniqueLog(),
    ])
    return NextResponse.json({
      calibration,
      attackMap: buildAttackMap(techniqueLog),
    })
  } catch (e) {
    console.error('[api/soc/insights GET]', e)
    return NextResponse.json({ error: 'insights unavailable' }, { status: 500 })
  }
}
