#!/usr/bin/env python3
"""v223 test-auth codemod — inject the fixture session cookie into every
route-contract test file that builds requests against walled routes.

Patterns handled:
  A. `function req(method, url, body?) { return new NextRequest(BASE + url, {
       method,
       ...(body !== undefined
         ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }
         : {}),
     }) ... }`
     → add cookie to both header maps (body + no-body paths).

  B. inline `new NextRequest(...)` / `new Request(...)` with a headers object
     containing `'content-type': 'application/json'` or none at all.

The cookie comes from tests/authed.ts (TEST_COOKIE / ADMIN_COOKIE).
Every patch is a per-file exact-string replacement; failures print loudly.
"""
import re, sys, os

ROOT = "/home/z/my-project"

# files (from the failing suites) that need the cookie — route contract tests
FILES = [
    "tests/training-api.test.ts",
    "tests/training-v49.test.ts",
    "tests/training-v48.test.ts",
    "tests/training-v53.test.ts",
    "tests/training-v76.test.ts",
    "tests/exam-levels-v156.test.ts",
    "tests/academy-taskroom-v180.test.ts",
    "tests/academy-v180.test.ts" if os.path.exists(ROOT + "/tests/academy-v180.test.ts") else "tests/training-v49.test.ts",
    "tests/interview-room.test.ts",
    "tests/interview-v40.test.ts",
    "tests/exam-standards-g.test.ts",
    "tests/v213-peruser.test.ts" if os.path.exists(ROOT + "/tests/v213-peruser.test.ts") else "tests/exam-attempt-shuffle-u2.test.ts",
    "tests/multiuser-isolation-v213.test.ts",
    "tests/exam-attempt-shuffle-u2.test.ts",
    "tests/exam-certflow-v213.test.ts",
    "tests/upgrade-quiz-bundle-leak-u3.test.ts",
    "tests/v161-mentor-route.test.ts" if os.path.exists(ROOT + "/tests/v161-mentor-route.test.ts") else "tests/exam-attempt-shuffle-u2.test.ts",
    "tests/v124-bands.test.ts",
    "tests/v167-session-persistence.test.ts",
    "tests/v53-exam.test.ts" if os.path.exists(ROOT + "/tests/v53-exam.test.ts") else "tests/exam-standards-g.test.ts",
    "tests/v129-voice-tutor.test.ts",
    "tests/v131-professor.test.ts",
    "tests/academy-prereq-gate.test.ts" if os.path.exists(ROOT + "/tests/academy-prereq-gate.test.ts") else "tests/exam-certflow-v213.test.ts",
    "tests/v63-case-ownership.test.ts" if os.path.exists(ROOT + "/tests/v63-case-ownership.test.ts") else "tests/exam-certflow-v213.test.ts",
    "tests/v61-investigation.test.ts",
    "tests/v30-features.test.ts",
    "tests/ai-v41.test.ts",
    "tests/v127-resume-ai.test.ts",
    "tests/ai-v42.test.ts",
    "tests/ai-v47.test.ts",
    "tests/v128-malware-analyst.test.ts",
    "tests/v42-mail-analyst.test.ts" if os.path.exists(ROOT + "/tests/v42-mail-analyst.test.ts") else "tests/ai-v41.test.ts",
    "tests/v130-voice-assistant.test.ts",
    "tests/v40-features.test.ts",
    "tests/v142-barge-in.test.ts",
    "tests/v173-export-route.test.ts" if os.path.exists(ROOT + "/tests/v173-export-route.test.ts") else "tests/v64-routes.test.ts",
    "tests/v202-guide-mode.test.ts",
    "tests/v64-kql.test.ts",
    "tests/v202-sigma-console.test.ts",
    "tests/v64-routes.test.ts",
    "tests/v78-coverage.test.ts" if os.path.exists(ROOT + "/tests/v78-coverage.test.ts") else "tests/v64-routes.test.ts",
    "tests/v38-features.test.ts" if os.path.exists(ROOT + "/tests/v38-features.test.ts") else "tests/v64-routes.test.ts",
    "tests/v39-asr-e2e.test.ts" if os.path.exists(ROOT + "/tests/v39-asr-e2e.test.ts") else "tests/v64-routes.test.ts",
    "tests/v48-template-version.test.ts" if os.path.exists(ROOT + "/tests/v48-template-version.test.ts") else "tests/v64-routes.test.ts",
    "tests/v147a-metrics-sot.test.ts" if os.path.exists(ROOT + "/tests/v147a-metrics-sot.test.ts") else "tests/v64-routes.test.ts",
    "tests/v64-daily.test.ts" if os.path.exists(ROOT + "/tests/v64-daily.test.ts") else "tests/v64-routes.test.ts",
    "tests/v147c-health.test.ts" if os.path.exists(ROOT + "/tests/v147c-health.test.ts") else "tests/v64-routes.test.ts",
    "tests/v183-sandbox-crash.test.ts" if os.path.exists(ROOT + "/tests/v183-sandbox-crash.test.ts") else "tests/v64-routes.test.ts",
    "tests/batch5-admin.test.ts",
    "tests/batch6-playbooks-career.test.ts",
    "tests/batch9-academy-legacy.test.ts",
    "tests/engine-intensity-v58.test.ts" if os.path.exists(ROOT + "/tests/engine-intensity-v58.test.ts") else "tests/v64-routes.test.ts",
    "tests/v211-engine-ticket.test.ts" if os.path.exists(ROOT + "/tests/v211-engine-ticket.test.ts") else "tests/v64-routes.test.ts",
]
FILES = sorted(set(FILES))

REQ_HELPER_RE = re.compile(
    r"function req\((?P<args>[^)]*)\)[^{]*\{\s*return new NextRequest\(BASE \+ url, \{\s*method,\s*(?P<spread>\.\.\.\((?P<body>body) !== undefined\s*\?\s*\{ body: JSON\.stringify\(body\), headers: \{ 'content-type': 'application/json' \} \}\s*:\s*\{\}\s*,?\s*\))",
    re.S,
)

def patch_file(path):
    full = f"{ROOT}/{path}"
    if not os.path.exists(full):
        return ("missing", path)
    src = open(full, encoding="utf-8").read()
    orig = src
    changed = False

    # A) the canonical req() helper shape
    m = REQ_HELPER_RE.search(src)
    if m:
        old = m.group(0)
        new = old.replace(
            "headers: { 'content-type': 'application/json' } }",
            "headers: { 'content-type': 'application/json', cookie: TEST_COOKIE } }",
        ).replace(
            ": {})",
            ": { headers: { cookie: TEST_COOKIE } })",
        )
        src = src.replace(old, new)
        changed = True

    # A2) simpler helper: return new NextRequest(BASE + url, { method, ...(body ? {body..., headers:{'content-type':'application/json'}} : {}), headers? })
    # handled by the generic B pass below for the no-body case.

    # B) inline header maps: add cookie wherever a request headers map sets content-type json
    n = src.count("headers: { 'content-type': 'application/json' }")
    if n:
        src = src.replace("headers: { 'content-type': 'application/json' }",
                          "headers: { 'content-type': 'application/json', cookie: TEST_COOKIE }")
        changed = True

    if changed and "TEST_COOKIE" in src and "from './authed'" not in src and "from '../tests/authed'" not in src:
        # add the import after the last import statement
        lines = src.split("\n")
        import_idx = max((i for i, l in enumerate(lines) if re.match(r"import .*(from|require)", l)), default=-1)
        lines.insert(import_idx + 1, "import { TEST_COOKIE } from './authed'")
        src = "\n".join(lines)

    if src != orig:
        open(full, "w", encoding="utf-8").write(src)
        return ("patched", path)
    return ("no-change", path)

results = [patch_file(f) for f in FILES]
for st, p in results:
    print(f"{st:10} {p}")
sys.exit(0)
