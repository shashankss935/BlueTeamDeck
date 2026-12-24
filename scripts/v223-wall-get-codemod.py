#!/usr/bin/env python3
"""v223 wall codemod (GET handlers) — add the session wall to every
unguarded GET route. GETs never read the body, so prepending the guard
is always safe: throttle → wall (default 'user') → existing logic.
Idempotent: skips files that already call guard( in the handler."""
import re, sys

ROOT = "/home/z/my-project"

# (path, route-name, auth)
GETS = [
    ("src/app/api/health/route.ts", "health", "public"),
    ("src/app/api/route.ts", "api-root", "public"),
    ("src/app/api/v1/health/route.ts", "v1-health", "public"),
    ("src/app/api/soc/aar/route.ts", "aar", "user"),
    ("src/app/api/soc/catalogue/route.ts", "catalogue", "user"),
    ("src/app/api/soc/academy/lessons-index/route.ts", "lessons-index", "user"),
    ("src/app/api/soc/daily/route.ts", "daily", "user"),
    ("src/app/api/soc/hunt/route.ts", "hunt", "user"),
    ("src/app/api/soc/leaderboard/route.ts", "leaderboard", "user"),
    ("src/app/api/soc/mail/route.ts", "mail", "user"),
    ("src/app/api/soc/metrics/route.ts", "metrics", "user"),
    ("src/app/api/soc/net/route.ts", "net", "user"),
    ("src/app/api/soc/transcript/route.ts", "transcript", "user"),
    ("src/app/api/soc/vm/tick/route.ts", "vm-tick", "user"),
    ("src/app/api/soc/vuln/export/route.ts", "vuln-export", "user"),
    ("src/app/api/soc/state/route.ts", "state", "user"),
    ("src/app/api/soc/stream/route.ts", "stream", "user"),
    ("src/app/api/soc/roles/route.ts", "roles", "user"),
    ("src/app/api/soc/intel/lookup/route.ts", "intel-lookup", "user"),
    ("src/app/api/soc/certificates/route.ts", "certificates", "user"),
    ("src/app/api/soc/certificate/[examId]/route.ts", "certificate", "user"),
    ("src/app/api/soc/academy/exam/route.ts", "exam", "user"),
    ("src/app/api/soc/academy/quiz/route.ts", "quiz", "user"),
    ("src/app/api/soc/training/route.ts", "training", "user"),
    ("src/app/api/soc/interview/route.ts", "interview", "user"),
    ("src/app/api/soc/alert/[id]/route.ts", "alert", "user"),
    ("src/app/api/soc/mail/[id]/route.ts", "mail-id", "user"),
    ("src/app/api/soc/vuln/[id]/route.ts", "vuln-id", "user"),
    ("src/app/api/soc/intel/keys/route.ts", "intel-keys", "admin"),
    ("src/app/api/soc/export/route.ts", "export", "admin"),
    ("src/app/api/soc/world-watch/route.ts", "world-watch", "user"),  # GET only; POST handled by hand
]

GUARD_SNIPPET = (
    "  // v223 AUTH WALL: the session gate is the default path.\n"
    "  const g = await guard(req, {{ route: '{route}', auth: '{auth}' }})\n"
    "  if (!g.ok) return g.response!\n"
)

def patch(path, route, auth):
    full = f"{ROOT}/{path}"
    src = open(full, encoding="utf-8").read()
    # already has a guard call in this file? skip (hand-tuned)
    if "await guard(" in src and "route.ts" in path and "guard(req" in src:
        # existing caller — only fix POST/GET posture by hand; skip here
        return ("skip-existing", path)
    changed = False
    # GET() with no param -> add req param + guard
    m = re.search(r"export async function GET\(\)\s*\{", src)
    if m:
        snip = GUARD_SNIPPET.format(route=route, auth=auth)
        src = src[:m.start()] + "export async function GET(req: Request) {\n" + snip + src[m.end():]
        changed = True
    else:
        # GET(req) / GET(_req) already has the param
        m2 = re.search(r"export async function GET\((?:req|_req)(?::[^)]*)?\)\s*(?::[^{]*)?\{", src)
        if m2 and "await guard(" not in src[:m2.start() + 400]:
            arg = "_req" if "_req" in m2.group(0) else "req"
            snip = GUARD_SNIPPET.format(route=route, auth=auth).replace("guard(req,", f"guard({arg},")
            src = src[:m2.end()] + "\n" + snip + src[m2.end():]
            changed = True
    if not changed:
        return ("no-match", path)
    # ensure the guard import exists
    if "from '@/lib/soc/request-guard'" not in src:
        # add after the last import line
        lines = src.split("\n")
        last_import = max(i for i, l in enumerate(lines) if l.startswith("import "))
        lines.insert(last_import + 1, "import { guard } from '@/lib/soc/request-guard'")
        src = "\n".join(lines)
    open(full, "w", encoding="utf-8").write(src)
    return ("patched", path)

results = []
for path, route, auth in GETS:
    results.append(patch(path, route, auth))
for status, path in results:
    print(f"{status:14} {path}")
fails = [r for r in results if r[0] == "no-match"]
sys.exit(1 if fails else 0)
