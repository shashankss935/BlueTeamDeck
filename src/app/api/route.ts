import { NextResponse } from "next/server";
import { guard } from '@/lib/soc/request-guard'

export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'api-root', auth: 'public' })
  if (!g.ok) return g.response!

  return NextResponse.json({ message: "Hello, world!" });
}