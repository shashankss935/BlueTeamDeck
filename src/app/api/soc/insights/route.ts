import { NextResponse } from 'next/server'
import { calibrationReport, readTechniqueLog } from '@/lib/soc/insights'
import { buildAttackMap } from '@/lib/soc/attack-map'

export const dynamic = 'force-dynamic'

// GET — the Career view's insight panels: calibration report + ATT&CK coverage.
export async function GET() {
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
