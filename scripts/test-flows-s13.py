#!/usr/bin/env python3
"""Session-13 — Phase E2: real-payload flow tests (corrected shapes)."""
import json, subprocess, sys, uuid

BASE = "http://localhost:3000"
JAR = "/tmp/btd-e2-jar.txt"
RESULTS = {"pass": 0, "fail": 0}
FAILURES = []

def record(name, ok, detail=""):
    if ok:
        RESULTS["pass"] += 1
        print(f"  PASS  {name}" + (f"  [{detail[:90]}]" if detail else ""))
    else:
        RESULTS["fail"] += 1
        FAILURES.append((name, detail))
        print(f"  FAIL  {name}  {detail[:220]}")

def curl(method, path, body=None, auth=True, timeout=20):
    cmd = ["curl", "-s", "--max-time", str(timeout), "-o", "/tmp/btd-e2.txt",
           "-w", "%{http_code}", "-X", method, BASE + path]
    if auth:
        cmd += ["-b", JAR, "-c", JAR]
    if body is not None:
        cmd += ["-H", "Content-Type: application/json", "-d", json.dumps(body)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    try:
        status = int(r.stdout.strip())
    except ValueError:
        status = 0
    txt = open("/tmp/btd-e2.txt").read() if _exists("/tmp/btd-e2.txt") else ""
    return status, txt

def _exists(p):
    import os
    return os.path.exists(p)

def jbody(txt):
    try:
        return json.loads(txt)
    except Exception:
        return None

# ---- fresh session ----
user = f"flow13_{uuid.uuid4().hex[:8]}"
s, b = curl("POST", "/api/soc/auth", {"action": "register", "identifier": user, "password": "Test-Pass-12345!"}, auth=True)
record("register fresh user", 200 <= s < 300, f"status={s}")

# ---- E1: proof-gated classify + post-classification reveal ----
print("=== E1: proof-gated classify flow ===")
s, b = curl("GET", "/api/soc/state")
j = jbody(b)
alerts = (j or {}).get("alerts") or []
low = next((a for a in alerts if a.get("severity") in ("Low", "Medium")), None)
aid = low.get("id") if low else (alerts[0]["id"] if alerts else None)
record("picked Low/Medium alert", aid is not None, f"id={aid}")
sev = low.get("severity") if low else "Low"
proof = {
    "board": [
        {"claim": "Sign-in originated from a country outside the user's normal pattern",
         "source": "identity log pivot", "sourceKind": "mail", "timestamp": "2026-12-28T08:00:00Z",
         "reliability": "high", "simulated": True, "column": "for", "why": "geo mismatch vs baseline"},
        {"claim": "A change ticket could explain the standby interface write",
         "source": "change calendar pivot", "sourceKind": "change", "timestamp": "2026-12-28T08:05:00Z",
         "reliability": "medium", "simulated": True, "column": "against", "why": "cutover scheduled"},
    ],
    "falsification": {"statement": "If the travel calendar shows approved travel, this is benign.", "checkedPivot": "mail"},
    "confidence": 80,
    "pivotsRun": ["mail"],
}
# 1a. classify WITHOUT proof → must be rejected
s, b = curl("POST", "/api/soc/action", {"type": "classify", "alertId": aid, "classification": "True Positive", "confidence": 80})
record("classify without proof → 400", s == 400, f"status={s} {b[:80]}")
# 1b. classify WITH proof → 200 + verdict graded
s, b = curl("POST", "/api/soc/action", {"type": "classify", "alertId": aid, "classification": "True Positive", "confidence": 80, "proof": proof})
j = jbody(b)
graded = 200 <= s < 300 and j is not None
record("classify with proof → 200", graded, f"status={s} {b[:100]}")
if graded:
    alert = j.get("alert") or {}
    has_feedback = ("classificationCorrect" in alert) or ("why" in alert) or (j.get("correct") is not None)
    record("classify response carries verdict feedback", has_feedback, f"keys={list(alert.keys())[:14]}")
# 1c. post-classification: alert wire now reveals groundTruth/why (revealed by grading feedback — by design)
s, b = curl("GET", f"/api/soc/alert/{aid}")
j = jbody(b)
detail = (j or {}).get("alert") or j or {}
revealed = "groundTruth" in detail or "why" in detail
record("post-classification reveal (groundTruth/why return)", revealed, f"status={s}")
# 1d. note action
s, b = curl("POST", "/api/soc/action", {"type": "note", "alertId": aid, "text": "S13 API test note"})
record("action note → 200", 200 <= s < 300, f"status={s}")
# 1e. track-view action
s, b = curl("POST", "/api/soc/action", {"type": "track-view", "alertId": aid, "tab": "evidence"})
record("action track-view → 200", 200 <= s < 300, f"status={s}")

# ---- E2: exam serve + submit (practice) ----
print("=== E2: exam flow (easy, practice) ===")
s, b = curl("GET", "/api/soc/academy/exam?id=easy&mode=practice")
j = jbody(b)
mcq = (j or {}).get("mcq") or []
pbq = (j or {}).get("pbq") or []
record("exam serve easy (practice)", s == 200 and len(mcq) > 0, f"status={s} mcq={len(mcq)} pbq={len(pbq)}")
if mcq:
    q0 = mcq[0]
    leak = [k for k in ("answer", "explain", "options_why", "rubric") if isinstance(q0, dict) and k in q0]
    record("exam mcq wire clean (no answer/explain)", not leak, f"leaked={leak}")
if pbq:
    p0 = pbq[0]
    leakp = [k for k in ("rubric", "explain") if isinstance(p0, dict) and k in p0]
    record("exam pbq wire clean (no rubric/explain)", not leakp, f"leaked={leakp}")
s, b = curl("POST", "/api/soc/academy/exam", {"id": "easy", "mode": "practice", "answers": [-1] * len(mcq), "seed": (j or {}).get("seed") or "x", "pbq": {}})
j2 = jbody(b)
graded = 200 <= s < 300 and j2 is not None
record("exam submit blank → graded", graded, f"status={s} keys={list((j2 or {}).keys())[:10]}")
if graded:
    record("exam grade has score/feedback", ("score" in j2) or ("result" in j2) or ("scaled" in json.dumps(j2)[:600]), f"resp={b[:120]}")

# ---- E3: quiz serve + grade ----
print("=== E3: lesson quiz flow ===")
s, b = curl("GET", "/api/soc/academy/lessons-index")
lessons = (jbody(b) or {}).get("lessons") or []
record("lessons-index lists lessons", len(lessons) > 0, f"n={len(lessons)} first={lessons[0]['id'] if lessons else None}")
lid = lessons[0]["id"] if lessons else None
if lid:
    s, b = curl("GET", f"/api/soc/academy/quiz?kind=lesson&id={lid}")
    j = jbody(b)
    qs = (j or {}).get("questions") or []
    record(f"quiz serve {lid}", s == 200 and len(qs) > 0, f"status={s} n={len(qs)}")
    if qs:
        leak = [k for k in ("answer", "explain", "options_why") if isinstance(qs[0], dict) and k in qs[0]]
        record("quiz wire clean", not leak, f"leaked={leak}")
        s, b = curl("POST", "/api/soc/academy/quiz", {"kind": "lesson", "id": lid, "answers": [0] * len(qs), "seed": (j or {}).get("seed") or "x"})
        j2 = jbody(b)
        record("quiz grade", 200 <= s < 300 and j2 is not None, f"status={s} {b[:100]}")
        if j2:
            record("quiz grade reveals per-question feedback", ("feedback" in j2) or ("results" in j2) or ("perQuestion" in j2) or isinstance(j2.get("correct"), list), f"keys={list(j2.keys())[:10]}")

# ---- E4: mail flow ----
print("=== E4: mail flow ===")
s, b = curl("GET", "/api/soc/mail")
mails = (jbody(b) or {}).get("mail") or []
record("mail list has items", len(mails) > 0, f"n={len(mails)}")
if mails:
    mid = mails[0].get("alertId")
    s, b = curl("GET", f"/api/soc/mail/{mid}")
    record(f"mail detail {str(mid)[:22]}", s == 200, f"status={s}")
    # report-phish on a mail-backed alert
    s, b = curl("POST", "/api/soc/action", {"type": "report-phish", "alertId": mid})
    record("action report-phish", 200 <= s < 300, f"status={s} {b[:70]}")

# ---- E5: profile actions ----
print("=== E5: profile actions ===")
s, b = curl("POST", "/api/soc/profile", {"action": "rename", "displayName": "Flow Thirteen"})
record("profile rename", 200 <= s < 300, f"status={s}")
s, b = curl("POST", "/api/soc/profile", {"action": "export"})
record("profile export", 200 <= s < 300, f"status={s} {b[:60]}")
s, b = curl("GET", "/api/soc/certificate/easy")
record("certificate easy (no pass yet) → 404/412", 400 <= s < 500, f"status={s}")

# ---- E6: AI honest fallback ----
print("=== E6: AI tasks (honest fallback) ===")
s, b = curl("POST", "/api/soc/ai", {"task": "briefing", "payload": {}})
j = jbody(b)
record("ai briefing", 200 <= s < 300, f"status={s} {b[:100]}")
s, b = curl("POST", "/api/soc/ai", {"task": "hunt-hypotheses", "payload": {}})
record("ai hunt-hypotheses", 200 <= s < 300, f"status={s} {b[:80]}")

# ---- E7: sigma flow ----
print("=== E7: sigma rule run ===")
yaml = """title: S13 test failed sign-in rule
status: experimental
logsource:
  product: windows
  service: security
detection:
  selection:
    EventID: 4625
  condition: selection
"""
s, b = curl("POST", "/api/soc/sigma", {"yaml": yaml})
record("sigma POST valid rule", 200 <= s < 300, f"status={s} {b[:100]}")
s, b = curl("POST", "/api/soc/sigma", {"yaml": "not: [valid"})
record("sigma POST invalid yaml → 400", s == 400, f"status={s}")

# ---- E8: lab/run ----
print("=== E8: lab rule run ===")
lab = {"rule": {"id": "lab-s13", "when": {"field": "status", "equals": "New"}},
       "benign": [{"status": "Closed"}], "malicious": [{"status": "New"}]}
s, b = curl("POST", "/api/soc/lab/run", lab)
record("lab/run executes rule", 200 <= s < 300, f"status={s} {b[:100]}")

# ---- E9: search + workflow + guide ----
print("=== E9: search / workflow / guide ===")
s, b = curl("POST", "/api/soc/search", {"q": "phish"})
j = jbody(b)
record("search q=phish", 200 <= s < 300 and (j or {}).get("total", 0) >= 0, f"status={s} total={(j or {}).get('total')}")
s, b = curl("POST", "/api/soc/workflow", {"op": "can-transition", "alertId": aid, "via": "triage"})
record("workflow can-transition", 200 <= s < 300, f"status={s} {b[:80]}")
s, b = curl("POST", "/api/soc/guide", {"kind": "hint", "alertId": aid, "rung": 1})
record("guide hint rung1", 200 <= s < 300, f"status={s} {b[:80]}")

# ---- E10: coldcase reopen ----
print("=== E10: coldcase ===")
s, b = curl("GET", "/api/soc/coldcase")
j = jbody(b)
cases = None
if isinstance(j, dict):
    for k in ("cases", "coldCases", "items"):
        if isinstance(j.get(k), list):
            cases = j[k]; break
record("coldcase list", s == 200 and j is not None, f"status={s} n={len(cases) if cases is not None else 'shape:' + ','.join(list(j.keys())[:6])}")
if cases:
    cid = cases[0].get("id") if isinstance(cases[0], dict) else None
    if cid:
        s, b = curl("POST", "/api/soc/coldcase", {"type": "reopen", "id": cid})
        record(f"coldcase reopen {cid}", 200 <= s < 300, f"status={s} {b[:80]}")

# ---- E11: interview room lifecycle ----
print("=== E11: interview room ===")
s, b = curl("POST", "/api/soc/interview/room", {"type": "start", "level": "L1", "length": "short"})
j = jbody(b)
started = 200 <= s < 300 and j is not None
record("interview room start", started, f"status={s} {b[:100]}")
if started:
    sid = j.get("sessionId") or j.get("room") or (j.get("session") or {}).get("id")
    record("room start yields session id", sid is not None, f"sid={str(sid)[:30]}")
    if sid:
        s, b = curl("POST", "/api/soc/interview/room", {"type": "finish", "sessionId": sid})
        record("interview room finish", 200 <= s < 300, f"status={s} {b[:80]}")

# ---- E12: hunt flow ----
print("=== E12: hunt ===")
s, b = curl("GET", "/api/soc/hunt")
j = jbody(b)
record("hunt GET", s == 200 and j is not None, f"status={s} keys={list((j or {}).keys())[:8] if isinstance(j, dict) else '?'}")

# ---- summary ----
print("\n================ E2 FLOW SUMMARY ================")
print(f"PASS={RESULTS['pass']}  FAIL={RESULTS['fail']}")
if FAILURES:
    print("\nFAILURES:")
    for n, d in FAILURES:
        print(f"  - {n}: {d[:200]}")
sys.exit(1 if FAILURES else 0)
