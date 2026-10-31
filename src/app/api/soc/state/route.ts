import { NextResponse } from 'next/server'
import { getFullState } from '@/lib/soc/store'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const state = await getFullState()
    return NextResponse.json(state)
  } catch (e) {
    console.error('[api/soc/state]', e)
    return NextResponse.json({ error: 'state unavailable' }, { status: 500 })
  }
}
