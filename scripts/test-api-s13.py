#!/usr/bin/env python3
"""Session-13 — 100% website test, API layer.

Phases:
  A. Page routes (HTTP status)
  B. Auth lifecycle (register / whoami / bad login / unauth guard)
  C. GET sweep — every GET API route, authenticated (2xx expected)
     C2. GET sweep — unauthenticated (expect 401/403 = access control works)
  D. POST sweep — empty {} payload must yield 4xx validation, NEVER 500
  E. Key flows with real payloads (state→alert→classify, quiz serve+grade,
     exam serve+grade, mail, profile update, search, sse stream)
  F. Runtime spoiler-leak spot checks (quiz/exam serve + alert wire shapes)
"""
import json, subprocess, sys, time, uuid, re

BASE = "http://localhost:3000"
JAR = "/tmp/btd-s13-jar.txt"
UNAUTH_JAR = "/tmp/btd-s13-unauth.txt"  # never written = always empty
RESULTS = {"pass": 0, "fail": 0, "warn": 0}
FAILURES = []

def record(name, ok, detail="", warn=False):
    if ok:
        RESULTS["pass"] += 1
        print(f"  PASS  {name}" + (f"  [{detail[:80]}]" if detail else ""))
    elif warn:
        RESULTS["warn"] += 1
        print(f"  WARN  {name}  {detail[:160]}")
    else:
        RESULTS["fail"] += 1
        FAILURES.append((name, detail))
        print(f"  FAIL  {name}  {detail[:200]}")

def curl(method, path, body=None, auth=True, timeout=15, headers=None, raw_path=False):
    """Returns (status:int, body:str)."""
    url = path if raw_path else BASE + path
    cmd = ["curl", "-s", "--max-time", str(timeout), "-o", "/tmp/btd-resp.txt",
           "-w", "%{http_code}", "-X", method, url]
    if auth:
        cmd += ["-b", JAR, "-c", JAR]
    if body is not None:
        cmd += ["-H", "Content-Type: application/json", "-d", json.dumps(body)]
    if headers:
        for h in headers:
            cmd += ["-H", h]
    r = subprocess.run(cmd, capture_output=True, text=True)
    status = r.stdout.strip()
    try:
        status = int(status)
    except ValueError:
        status = 0
    body_txt = ""
    try:
        with open("/tmp/btd-resp.txt") as f:
            body_txt = f.read()
    except OSError:
        pass
    return status, body_txt

def jbody(txt):
    try:
        return json.loads(txt)
    except Exception:
        return None

# ---------------- A. page routes ----------------
print("=== PHASE A: page routes ===")
for p in ["/", "/home", "/login", "/signup", "/verify", "/workflow"]:
    s, b = curl("GET", p, auth=False, timeout=20)
    record(f"page {p}", s == 200, f"status={s}")
s, b = curl("GET", "/p/definitely-not-a-real-slug-9f3a", auth=False)
record("page /p/<unknown> → 404", s == 404, f"status={s}")
s, b = curl("GET", "/api", auth=False)
record("GET /api", s in (200, 404), f"status={s} {b[:60]}")

# ---------------- B. auth lifecycle ----------------
print("=== PHASE B: auth lifecycle ===")
user = f"apitest13_{uuid.uuid4().hex[:8]}"
pw = "Test-Pass-12345!"
s, b = curl("POST", "/api/soc/auth", {"action": "register", "identifier": user, "password": pw, "displayName": "API Test S13"}, auth=True)
j = jbody(b)
record("register", s == 200 and j and j.get("user", {}).get("username") == user, f"status={s}")
s, b = curl("GET", "/api/soc/auth")
j = jbody(b)
record("whoami (GET auth)", s == 200 and j and (j.get("user") or {}).get("username") == user, f"status={s}")
s2, b2 = curl("POST", "/api/soc/auth", {"action": "login", "identifier": user, "password": "wrong-password"}, auth=False)
record("login wrong pw → 4xx", 400 <= s2 < 500, f"status={s2}")
s3, b3 = curl("POST", "/api/soc/auth", {"action": "login", "identifier": user, "password": pw}, auth=False)
record("login correct pw → 200", s3 == 200, f"status={s3}")
# unauth guard spot-check
s4, b4 = curl("GET", "/api/soc/state", auth=False)
record("unauth GET /state → 401/403", s4 in (401, 403), f"status={s4}")

# ---------------- C. authenticated GET sweep ----------------
print("=== PHASE C: authenticated GET sweep ===")
GET_ROUTES = [
    "/api/health", "/api/v1/health",
    "/api/soc/state", "/api/soc/catalogue", "/api/soc/metrics", "/api/soc/events",
    "/api/soc/daily", "/api/soc/insights", "/api/soc/leaderboard", "/api/soc/roles",
    "/api/soc/net", "/api/soc/mail", "/api/soc/aar", "/api/soc/profile",
    "/api/soc/certificates", "/api/soc/world-watch", "/api/soc/voice/status",
    "/api/soc/transcript", "/api/soc/vm/tick", "/api/soc/vuln/export",
    "/api/soc/intel/lookup?q=1.2.3.4", "/api/soc/intel/keys",
    "/api/soc/interview/voice-check", "/api/soc/academy/lessons-index",
    "/api/soc/academy/exam", "/api/soc/academy/exam-attempt",
    "/api/soc/coldcase", "/api/soc/hunt", "/api/soc/sigma", "/api/soc/training",
    "/api/soc/workflow", "/api/soc/guide", "/api/soc/reason", "/api/soc/insights",
    "/api/soc/investigation", "/api/soc/learner-session", "/api/soc/scenario-authoring",
    "/api/soc/vision", "/api/soc/export", "/api/soc/interview", "/api/soc/interview/room",
    "/api/soc/search?q=phish",  # search is POST+GET
]
for p in GET_ROUTES:
    s, b = curl("GET", p, auth=True)
    ok = 200 <= s < 300
    jok = True
    if ok and b and b[0] in "{[":
        jok = jbody(b) is not None
    record(f"GET {p}", ok and jok, f"status={s}" + ("" if jok else " (invalid JSON)"))

# admin routes as LEARNER → expect 403 (access control)
print("=== PHASE C2: admin routes as LEARNER (expect 403) ===")
for p in ["/api/soc/admin/console", "/api/soc/admin/users", "/api/soc/admin/audit", "/api/soc/admin/ai-fleet"]:
    s, b = curl("GET", p, auth=True)
    record(f"GET {p} (learner) → 403", s == 403, f"status={s}")

# unauth sweep on a representative set — expect 401/403
print("=== PHASE C3: unauth access control ===")
for p in ["/api/soc/state", "/api/soc/mail", "/api/soc/profile", "/api/soc/academy/exam",
          "/api/soc/admin/console", "/api/soc/hunt", "/api/soc/coldcase"]:
    s, b = curl("GET", p, auth=False)
    record(f"unauth GET {p} → 401/403", s in (401, 403), f"status={s}")

# ---------------- D. POST sweep with empty payloads (no 500s) ----------------
print("=== PHASE D: POST empty-payload robustness (never 500) ===")
POST_ROUTES = [
    "/api/soc/action", "/api/soc/ai", "/api/soc/ai-assist", "/api/soc/engine-ticket",
    "/api/soc/lab/run", "/api/soc/search", "/api/soc/tutor/ask", "/api/soc/tutor/confirm",
    "/api/soc/tutor/voice", "/api/soc/interview/transcribe", "/api/soc/interview/voice",
    "/api/soc/scenario-authoring", "/api/soc/reason", "/api/soc/workflow", "/api/soc/guide",
    "/api/soc/training", "/api/soc/vision", "/api/soc/coldcase", "/api/soc/hunt",
    "/api/soc/sigma", "/api/soc/intel/keys", "/api/soc/profile", "/api/soc/academy/quiz",
    "/api/soc/academy/exam", "/api/soc/academy/taskroom", "/api/soc/learner-session/x",
    "/api/soc/investigation/x", "/api/soc/interview", "/api/soc/interview/room",
    "/api/soc/guest",
]
for p in POST_ROUTES:
    s, b = curl("POST", p, {}, auth=True)
    record(f"POST {p} {{}} → 4xx not 5xx", 400 <= s < 500, f"status={s} {b[:80]}")

# ingest without token
s, b = curl("POST", "/api/soc/ingest", {"alerts": []}, auth=False)
record("POST /ingest no token → 401/202", s in (401, 202), f"status={s} {b[:60]}")

# ---------------- E. key flows with real payloads ----------------
print("=== PHASE E: key flows ===")
# E1. state → alert wire shape + pick an alert
s, b = curl("GET", "/api/soc/state")
j = jbody(b)
ok_state = s == 200 and j is not None
record("flow: GET /state parses", ok_state, f"status={s}")
alerts = []
if ok_state and isinstance(j, dict):
    alerts = j.get("alerts") or []
record("flow: state has alerts", len(alerts) > 0, f"count={len(alerts)}")
if alerts:
    a0 = alerts[0]
    leak_keys = [k for k in ("groundTruth", "why", "triageGuide", "verdict") if k in a0]
    record("flow: alert wire has no verdict fields", not leak_keys, f"leaked={leak_keys}")
    aid = a0.get("id")
    s2, b2 = curl("GET", f"/api/soc/alert/{aid}")
    j2 = jbody(b2)
    record(f"flow: GET /alert/{aid[:16]}…", s2 == 200 and j2 is not None, f"status={s2}")
    if j2 and isinstance(j2, dict):
        a_full = j2.get("alert") if isinstance(j2.get("alert"), dict) else j2
        leak2 = [k for k in ("groundTruth", "why", "triageGuide") if k in (a_full or {})]
        record("flow: alert detail has no spoilers", not leak2, f"leaked={leak2}")
    # classify → should reveal verdict
    s3, b3 = curl("POST", "/api/soc/action", {"action": "classify", "alertId": aid, "verdict": "True Positive"}, auth=True)
    record(f"flow: classify alert", 200 <= s3 < 300, f"status={s3} {b3[:80]}")

# E2. quiz serve + grade (all-zero answers)
s, b = curl("GET", "/api/soc/academy/lessons-index")
j = jbody(b)
lesson_id = None
if j:
    tracks = j.get("tracks") or j.get("lessons") or []
    # find first lesson id in the structure
    def find_lesson(o, depth=0):
        if depth > 6 or lesson_id is not None: return
        if isinstance(o, dict):
            if "id" in o and isinstance(o.get("sections"), list):
                globals()["lesson_id"] = o["id"]; return
            for v in o.values(): find_lesson(v, depth + 1)
        elif isinstance(o, list):
            for v in o: find_lesson(v, depth + 1)
    find_lesson(j)
record("flow: lessons-index yields a lesson", lesson_id is not None, f"first={lesson_id}")
if lesson_id:
    s, b = curl("GET", f"/api/soc/academy/quiz?kind=lesson&id={lesson_id}")
    j = jbody(b)
    record("flow: quiz serve", s == 200 and j is not None, f"status={s}")
    if j:
        qs = j.get("questions") or []
        record("flow: quiz has questions", len(qs) > 0, f"n={len(qs)}")
        if qs:
            q0 = qs[0]
            leak = [k for k in ("answer", "explain", "options_why", "hint") if k in q0]
            record("flow: quiz wire has no answer fields", not leak, f"leaked={leak}")
            n = len(qs)
            s2, b2 = curl("POST", "/api/soc/academy/quiz", {"kind": "lesson", "id": lesson_id, "answers": [0] * n, "seed": j.get("seed") or "x"})
            record("flow: quiz grade", 200 <= s2 < 300, f"status={s2} {b2[:80]}")

# E3. exam serve + submit (practice mode, garbage answers → fail but graded)
s, b = curl("GET", "/api/soc/academy/exam?id=l1-easy")
j = jbody(b)
exam_ok = s == 200 and j is not None and (j.get("mcq") or j.get("questions"))
record("flow: exam serve l1-easy", bool(exam_ok), f"status={s} keys={list(j.keys())[:8] if isinstance(j, dict) else '?'}")
if exam_ok and isinstance(j, dict):
    mcq = j.get("mcq") or j.get("questions") or []
    leak = []
    for q in mcq[:5]:
        for k in ("answer", "explain", "options_why", "rubric"):
            if isinstance(q, dict) and k in q: leak.append(k)
    record("flow: exam wire has no answer fields", not leak, f"leaked={leak}")
    n_mcq = len(mcq)
    n_pbq = len(j.get("pbq") or [])
    answers = [-1] * n_mcq
    s2, b2 = curl("POST", "/api/soc/academy/exam",
                  {"id": "l1-easy", "mode": "practice", "answers": answers, "seed": j.get("seed") or "x", "pbq": {}})
    record("flow: exam submit (practice, blank)", 200 <= s2 < 300, f"status={s2} {b2[:100]}")

# E4. mail list → detail
s, b = curl("GET", "/api/soc/mail")
j = jbody(b)
mails = (j or {}).get("mail") if isinstance(j, dict) else j
if isinstance(mails, dict): mails = list(mails.values())
record("flow: mail list", s == 200 and mails is not None, f"status={s}")
mid = None
if isinstance(mails, list) and mails:
    mid = (mails[0] or {}).get("id")
    record("flow: mail has items", mid is not None, f"first={str(mid)[:24]}")
if mid:
    s2, b2 = curl("GET", f"/api/soc/mail/{mid}")
    record(f"flow: mail detail", s2 == 200, f"status={s2}")

# E5. profile update (safe field)
s, b = curl("GET", "/api/soc/profile")
j = jbody(b)
record("flow: profile GET", s == 200 and j is not None, f"status={s}")
s2, b2 = curl("POST", "/api/soc/profile", {"action": "update", "patch": {"headline": "S13 API test headline"}})
record("flow: profile POST update", 200 <= s2 < 300, f"status={s2} {b2[:80]}")

# E6. public profile with random slug → not found
s, b = curl("GET", "/api/soc/profile/public/nope-nope-nope")
record("flow: public profile unknown slug → 404/4xx", 400 <= s < 500, f"status={s}")

# E7. SSE stream — first bytes within 5s
r = subprocess.run(["curl", "-s", "--max-time", "5", "-N", "-b", JAR, BASE + "/api/soc/stream"],
                   capture_output=True, text=True)
got_stream = r.stdout.strip()
record("flow: SSE /stream emits", len(got_stream) > 0, f"bytes={len(got_stream)} head={got_stream[:60]!r}")

# E8. certificate for unknown exam → 404
s, b = curl("GET", "/api/soc/certificate/not-a-real-exam")
record("flow: certificate unknown exam → 404/4xx", 400 <= s < 500, f"status={s}")

# E9. logout
s, b = curl("POST", "/api/soc/auth", {"action": "logout"})
record("flow: logout", 200 <= s < 300, f"status={s}")
s2, b2 = curl("GET", "/api/soc/auth")
j = jbody(b2)
record("flow: session gone after logout", s2 == 200 and (not j or not j.get("user")), f"status={s2} user={j and j.get('user')}")

# ---------------- summary ----------------
print("\n================ API TEST SUMMARY ================")
print(f"PASS={RESULTS['pass']}  FAIL={RESULTS['fail']}  WARN={RESULTS['warn']}")
if FAILURES:
    print("\nFAILURES:")
    for n, d in FAILURES:
        print(f"  - {n}: {d[:200]}")
sys.exit(1 if FAILURES else 0)
