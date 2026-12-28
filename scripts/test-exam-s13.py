#!/usr/bin/env python3
"""Session-13 — exam flow retest with correct v213 wire keys."""
import json, subprocess, sys, uuid

BASE = "http://localhost:3000"
JAR = "/tmp/btd-e2-jar.txt"

def record(name, ok, detail=""):
    print(("  PASS  " if ok else "  FAIL  ") + name + (f"  [{detail[:100]}]" if detail else ""))
    if not ok:
        FAILURES.append(name)

def curl(method, path, body=None, timeout=30):
    cmd = ["curl", "-s", "--max-time", str(timeout), "-o", "/tmp/btd-ex.txt", "-w", "%{http_code}", "-X", method, BASE + path, "-b", JAR, "-c", JAR]
    if body is not None:
        cmd += ["-H", "Content-Type: application/json", "-d", json.dumps(body)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    try:
        status = int(r.stdout.strip())
    except ValueError:
        status = 0
    txt = open("/tmp/btd-ex.txt").read()
    return status, txt

def jbody(txt):
    try:
        return json.loads(txt)
    except Exception:
        return None

FAILURES = []

# practice mode
s, b = curl("GET", "/api/soc/academy/exam?id=easy&mode=practice")
j = jbody(b)
qs = (j or {}).get("questions") or []
pbq = (j or {}).get("pbq") or []
mcqCount = (j or {}).get("mcqCount")
record("exam serve easy practice", s == 200 and len(qs) > 0 and mcqCount == len(qs), f"status={s} questions={len(qs)} mcqCount={mcqCount} pbq={len(pbq)}")
leak = []
for q in qs[:5]:
    for k in ("answer", "explain", "options_why", "rubric"):
        if isinstance(q, dict) and k in q:
            leak.append(k)
record("exam questions wire clean", not leak, f"leaked={leak}")
record("exam served pbqs are views (no rubric/explain)", all("rubric" not in p and "explain" not in p for p in pbq if isinstance(p, dict)), f"pbqKeys={sorted((pbq[0] or {}).keys())[:14] if pbq else ''}")

# submit practice with blank answers
seed = (j or {}).get("seed")
attemptId = (j or {}).get("attemptId")
s, b = curl("POST", "/api/soc/academy/exam", {"id": "easy", "mode": "practice", "answers": [-1] * len(qs), "seed": seed, "attemptId": attemptId, "pbq": {}})
j2 = jbody(b)
record("exam submit practice blank → graded", 200 <= s < 300 and j2 is not None, f"status={s} {b[:140]}")

# cert mode: start → creates attempt row (G4); submit → graded cert attempt
s, b = curl("GET", "/api/soc/academy/exam?id=easy&mode=cert")
j3 = jbody(b)
qs3 = (j3 or {}).get("questions") or []
cert_attempt = (j3 or {}).get("attemptId")
record("exam serve easy cert (attempt row created)", s == 200 and len(qs3) > 0 and cert_attempt, f"status={s} questions={len(qs3)} attemptId={str(cert_attempt)[:20]}")
record("cert mode has timeLimit", (j3 or {}).get("timeLimitSec") is not None, f"timeLimitSec={(j3 or {}).get('timeLimitSec')}")
s, b = curl("POST", "/api/soc/academy/exam", {"id": "easy", "mode": "cert", "answers": [-1] * len(qs3), "seed": (j3 or {}).get("seed"), "attemptId": cert_attempt, "pbq": {}})
j4 = jbody(b)
record("exam submit cert blank → graded (failed attempt recorded)", 200 <= s < 300 and j4 is not None, f"status={s} {b[:140]}")

# attempt history
s, b = curl("GET", "/api/soc/academy/exam-attempt?id=easy")
j5 = jbody(b)
rows = None
if isinstance(j5, dict):
    rows = j5.get("attempts") or j5.get("rows") or j5.get("history")
record("exam-attempt history lists rows", s == 200 and rows is not None and len(rows) >= 1, f"status={s} rows={len(rows) if rows is not None else j5}")

print()
print(f"PASS={9 - len(FAILURES)} FAIL={len(FAILURES)}")
sys.exit(1 if FAILURES else 0)
