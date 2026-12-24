#!/usr/bin/env python3
"""v223 wall codemod part 2 — POST handlers that parse the body
directly. The guard consumes the body stream (req.text()), so each
route's own req.json() parse is replaced by g.body. Per-file specs,
exact-string replacements, fails loudly on drift."""
import sys

ROOT = "/home/z/my-project"

def GUARD(route, extra=""):
    return ("  // v223 AUTH WALL: the session gate is the default path.\n"
            f"  const g = await guard(req, {{ route: '{route}'{extra} }})\n"
            "  if (!g.ok) return g.response!\n")

EDITS = [
    ("src/app/api/soc/search/route.ts", [
        ("export async function POST(req: NextRequest) {\n  try {\n    const body = (await req.json().catch(() => ({}))) as { text?: string; severity?: string; limit?: number }",
         "export async function POST(req: NextRequest) {\n  try {\n" + GUARD("search") +
         "    const body = (g.body ?? {}) as { text?: string; severity?: string; limit?: number }"),
    ]),
    ("src/app/api/soc/coldcase/route.ts", [
        ("export async function POST(req: NextRequest) {\n  try {\n    const body = (await req.json()) as { type: 'reopen'; id: string }",
         "export async function POST(req: NextRequest) {\n  try {\n" + GUARD("coldcase") +
         "    const body = g.body as { type: 'reopen'; id: string }"),
    ]),
    ("src/app/api/soc/hunt/route.ts", [
        ("export async function POST(req: NextRequest) {\n  try {\n    const body = await req.json()",
         "export async function POST(req: NextRequest) {\n  try {\n" + GUARD("hunt") +
         "    const body = g.body ?? {}"),
    ]),
    ("src/app/api/soc/engine-ticket/route.ts", [
        ("export async function POST(req: NextRequest) {\n  try {\n    const body = (await req.json().catch(() => ({}))) as { adminToken?: string; instructorToken?: string; sessionId?: string }",
         "export async function POST(req: NextRequest) {\n  try {\n" + GUARD("engine-ticket") +
         "    const body = (g.body ?? {}) as { adminToken?: string; instructorToken?: string; sessionId?: string }"),
    ]),
    ("src/app/api/soc/export/route.ts", [
        ("export async function POST(req: NextRequest) {\n  try {\n    const body = (await req.json().catch(() => ({}))) as { caseId?: string; format?: string; seed?: number }",
         "export async function POST(req: NextRequest) {\n  try {\n" + GUARD("export", ", auth: 'admin'") +
         "    const body = (g.body ?? {}) as { caseId?: string; format?: string; seed?: number }"),
    ]),
    ("src/app/api/soc/training/route.ts", [
        ("export async function POST(req: NextRequest) {\n  const t0 = Date.now()\n  let body: Body\n  try {\n    body = (await req.json()) as Body\n  } catch {\n    logHit('POST invalid-json', 400, t0)\n    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })\n  }",
         "export async function POST(req: NextRequest) {\n  const t0 = Date.now()\n" + GUARD("training-post") +
         "  let body: Body\n  try {\n    body = g.body as Body\n  } catch {\n    logHit('POST invalid-json', 400, t0)\n    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })\n  }"),
    ]),
    ("src/app/api/soc/academy/exam/route.ts", [
        ("export async function POST(req: NextRequest) {\n  let body: { id?: string; mode?: unknown; answers?: unknown; seed?: unknown; pbq?: unknown; attemptId?: unknown }\n  try {\n    body = await req.json()\n  } catch {\n    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })\n  }",
         "export async function POST(req: NextRequest) {\n" + GUARD("exam-post") +
         "  let body: { id?: string; mode?: unknown; answers?: unknown; seed?: unknown; pbq?: unknown; attemptId?: unknown }\n  try {\n    body = g.body as { id?: string; mode?: unknown; answers?: unknown; seed?: unknown; pbq?: unknown; attemptId?: unknown }\n  } catch {\n    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })\n  }"),
    ]),
    ("src/app/api/soc/academy/quiz/route.ts", [
        ("export async function POST(req: NextRequest) {\n  let body: { kind?: string; id?: string; answers?: unknown; seed?: unknown }\n  try {\n    body = await req.json()\n  } catch {\n    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })\n  }",
         "export async function POST(req: NextRequest) {\n" + GUARD("quiz-post") +
         "  let body: { kind?: string; id?: string; answers?: unknown; seed?: unknown }\n  try {\n    body = g.body as { kind?: string; id?: string; answers?: unknown; seed?: unknown }\n  } catch {\n    return NextResponse.json({ ok: false, message: 'invalid JSON' }, { status: 400 })\n  }"),
    ]),
    ("src/app/api/soc/interview/route.ts", [
        ("export async function POST(req: NextRequest) {\n  try {\n    const body = (await req.json()) as { sessionId: string; questionId: string; answer: string }",
         "export async function POST(req: NextRequest) {\n  try {\n" + GUARD("interview-post") +
         "    const body = g.body as { sessionId: string; questionId: string; answer: string }"),
    ]),
]

for path, pairs in EDITS:
    full = f"{ROOT}/{path}"
    src = open(full, encoding="utf-8").read()
    for old, new in pairs:
        if old not in src:
            print(f"MISSING in {path}: {old[:70]!r}")
            sys.exit(1)
        src = src.replace(old, new)
    # ensure guard import
    if "from '@/lib/soc/request-guard'" not in src:
        lines = src.split("\n")
        imports = [i for i, l in enumerate(lines) if l.startswith("import ") and (" from '" in l or ' from "' in l)]
        last = imports[-1] if imports else 0
        lines.insert(last + 1, "import { guard } from '@/lib/soc/request-guard'")
        src = "\n".join(lines)
    open(full, "w", encoding="utf-8").write(src)
    print(f"patched {path}")
print("part-2 done")
