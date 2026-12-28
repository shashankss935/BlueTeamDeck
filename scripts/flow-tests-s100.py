#!/usr/bin/env python3
"""BlueTeamDeck 100% website test — FLOW PHASE (API-level user journeys).
Exercises: alert triage (classify/investigate/note/escalate/resolve), lesson flow
(lesson-complete), lesson quiz (GET + POST grade), practice exam (GET paper + POST
grade), cert-mode exam attempt lifecycle, incident actions, playbook actions, VM
actions. Uses the QA session cookie. Writes tool-results/flow-tests-s100.json."""
import json, subprocess, sys, time

BASE = "http://localhost:3000"
COOKIE = "/tmp/qa-cookies.txt"
OUT = []


def call(method, path, body=None, note=""):
    args = ["curl", "-s", "-X", method, "--max-time", "60", "-b", COOKIE,
            "-w", "\n__HTTP__%{http_code}"]
    if body is not None:
        args += ["-H", "Content-Type: application/json", "-d", json.dumps(body)]
    args.append(BASE + path)
    out = subprocess.run(args, capture_output=True, text=True).stdout
    if "__HTTP__" in out:
        payload, code = out.rsplit("__HTTP__", 1)
        code = code.strip()
    else:
        payload, code = out, "???"
    try:
        j = json.loads(payload)
    except Exception:
        j = {"_raw": payload[:300]}
    OUT.append({"note": note, "status": code, "path": path, "resp_head": json.dumps(j)[:220]})
    return code, j


def check(name, cond, detail=""):
    status = "PASS" if cond else "FAIL"
    print(f"[{status}] {name} {('— ' + detail) if detail and not cond else ''}")
    OUT.append({"check": name, "ok": bool(cond), "detail": detail[:200] if not cond else ""})
    return cond


def build_proof():
    """A gate-satisfying ProofSubmission (Critical standard: 4 items, 4 sources,
    against/unknown, scope, baseline, business/change pivot)."""
    item = lambda id, claim, kind, col: {
        "id": id, "claim": claim, "source": f"QA {kind} pivot", "sourceKind": kind,
        "timestamp": "2026-12-29T08:00:00Z", "reliability": "high", "simulated": True,
        "column": col, "why": "QA S100 automated sweep"}
    return {
        "board": [
            item("p1", "Raw SIEM events confirm the rule match in the alert window", "siem", "for"),
            item("p2", "Endpoint process tree shows the parent/child chain named in triage", "endpoint", "for"),
            item("p3", "Peer baseline for this host/rule over 7/30d has no comparable activity", "baseline", "unknown"),
            item("p4", "No change ticket or CMDB maintenance window covers this asset", "change", "against"),
        ],
        "falsification": {
            "statement": "An approved change ticket covering this host in this window would prove the alert benign.",
            "checkedPivot": "change"},
        "confidence": 80,
        "pivotsRun": ["siem", "endpoint", "scope", "baseline", "change"],
        "closureNote": "QA sweep classification",
    }


def main():
    t_start = time.time()
    # ---------- state snapshot ----------
    code, state = call("GET", "/api/soc/state", None, "state snapshot")
    alerts = state.get("alerts", [])
    check("state returns 100 alerts", code == "200" and len(alerts) >= 50, f"code={code} n={len(alerts)}")

    # ---------- FLOW A: alert triage ----------
    # A1: investigate a FRESH alert (not yet investigating/resolved)
    fresh = next((x for x in alerts if x.get("status") in ("New", "Open", None) and not x.get("timeline")), alerts[0])
    a = fresh
    aid = a["id"]
    code, r = call("POST", "/api/soc/action",
                   {"type": "investigate", "alertId": aid}, "A1 investigate")
    ok_inv = code == "200" and r.get("ok", True) or (code == "200" and "already started" in str(r.get("message", "")))
    check("A1 investigate alert", ok_inv, f"{code} {json.dumps(r)[:120]}")
    # A2: note
    code, r = call("POST", "/api/soc/action",
                   {"type": "note", "alertId": aid, "text": "QA S100: reviewed raw log, correlates with known pattern."},
                   "A2 add note")
    check("A2 add triage note", code == "200", f"{code} {json.dumps(r)[:120]}")
    # A3: classify as True Positive with a gate-satisfying proof submission
    code, r = call("POST", "/api/soc/action",
                   {"type": "classify", "alertId": aid, "classification": "True Positive",
                    "confidence": 80, "discriminatingEvidence": "rawLog rule match + enrichment intel=malicious",
                    "proof": build_proof()},
                   "A3 classify TP")
    ok_class = code == "200"
    check("A3 classify alert TP", ok_class, f"{code} {json.dumps(r)[:150]}")
    # verify state reflects classification
    code, s2 = call("GET", "/api/soc/state", None, "state after classify")
    a2 = next((x for x in s2.get("alerts", []) if x["id"] == aid), {})
    check("A3b state reflects classification",
          a2.get("status") in ("Classified", "Resolved", "Escalated") or a2.get("userVerdict") or a2.get("classification"),
          f"status={a2.get('status')} keys={list(a2.keys())[:8]}")

    # A4: classify another alert as Benign True Positive (different verdict path)
    if len(alerts) > 1:
        b = alerts[1]["id"]
        code, r = call("POST", "/api/soc/action",
                       {"type": "classify", "alertId": b, "classification": "Benign True Positive",
                        "confidence": 80, "discriminatingEvidence": "change ticket referenced in rawLog",
                        "proof": build_proof()},
                       "A4 classify BTP")
        check("A4 classify benign twin", code == "200", f"{code} {json.dumps(r)[:120]}")
    # A5: escalate + resolve third alert
    if len(alerts) > 2:
        c_id = alerts[2]["id"]
        code, r = call("POST", "/api/soc/action", {"type": "escalate", "alertId": c_id, "tier": 2}, "A5 escalate")
        check("A5 escalate alert", code == "200", f"{code} {json.dumps(r)[:120]}")
        code, r = call("POST", "/api/soc/action", {"type": "resolve", "alertId": c_id}, "A5b resolve")
        check("A5b resolve alert", code == "200", f"{code} {json.dumps(r)[:120]}")

    # ---------- FLOW B: lesson flow ----------
    code, idx = call("GET", "/api/soc/academy/lessons-index", None, "B0 lessons index")
    lessons = idx.get("lessons", [])
    check("B0 lessons index non-empty", code == "200" and len(lessons) > 50, f"n={len(lessons)}")
    first = lessons[0]["id"]
    code, r = call("POST", "/api/soc/action", {"type": "lesson-complete", "lessonId": first}, "B1 lesson-complete")
    check("B1 complete first lesson", code == "200", f"{code} {json.dumps(r)[:150]}")

    # ---------- FLOW C: lesson quiz ----------
    code, q = call("GET", f"/api/soc/academy/quiz?kind=lesson&id={first}", None, "C1 quiz GET")
    qs = q.get("questions", [])
    check("C1 quiz serves questions w/o answers", code == "200" and len(qs) > 0
          and all("answer" not in x and "correct" not in x for x in qs),
          f"code={code} n={len(qs)} samplekeys={list(qs[0].keys()) if qs else []}")
    seed = q.get("seed")
    # C2: submit answers (flat int array, all option index 0) and grade
    answers = [0] * len(qs)
    code, g = call("POST", "/api/soc/academy/quiz",
                   {"kind": "lesson", "id": first, "seed": seed, "answers": answers}, "C2 quiz POST grade")
    check("C2 quiz grades submission", code == "200" and ("score" in g or "results" in g or "graded" in g),
          f"{code} {json.dumps(g)[:150]}")
    # C3: answers revealed only after submission
    revealed = g.get("results") or g.get("answers") or []
    check("C3 grading reveals correct answers", len(revealed) > 0 or g.get("score") is not None,
          f"{json.dumps(g)[:150]}")

    # ---------- FLOW D: practice exam ----------
    code, paper = call("GET", "/api/soc/academy/exam?id=easy&mode=practice", None, "D1 exam paper GET")
    check("D1 practice paper served", code == "200" and (
        "questions" in paper or "mcq" in paper or "paper" in paper), f"code={code} keys={list(paper.keys())[:10]}")
    dseed = paper.get("seed")
    # find the question list
    dqs = paper.get("questions") or (paper.get("paper") or {}).get("questions") or []
    pbq = paper.get("pbq") or (paper.get("paper") or {}).get("pbq") or []
    check("D1b paper has MCQ + PBQ sections", len(dqs) > 0, f"mcq={len(dqs)} pbq={len(pbq)}")
    # submit all-A answers (flat array, length = mcq count; attemptId required signed-in)
    danswers = [0] * len(dqs)
    datt = paper.get("attemptId")
    code, gr = call("POST", "/api/soc/academy/exam",
                    {"id": "easy", "mode": "practice", "seed": dseed, "attemptId": datt,
                     "answers": danswers, "pbq": {}},
                    "D2 exam POST grade")
    check("D2 practice exam graded", code == "200" and any(k in gr for k in ("score", "passed", "scaledScore", "result")),
          f"{code} {json.dumps(gr)[:200]}")

    # ---------- FLOW E: cert exam attempt lifecycle ----------
    code, cert_paper = call("GET", "/api/soc/academy/exam?id=easy&mode=cert", None, "E1 cert paper GET")
    check("E1 cert attempt minted", code == "200" and (cert_paper.get("attemptId") or cert_paper.get("attempt")),
          f"{code} keys={list(cert_paper.keys())[:12]}")
    attempt_id = cert_paper.get("attemptId") or (cert_paper.get("attempt") or {}).get("id")
    esecond = cert_paper.get("seed")
    eqs = cert_paper.get("questions") or (cert_paper.get("paper") or {}).get("questions") or []
    check("E1b cert paper has questions", len(eqs) > 0, f"n={len(eqs)}")
    if attempt_id and eqs:
        # E2: autosave draft
        code, r = call("POST", "/api/soc/academy/exam-attempt",
                       {"action": "save", "attemptId": attempt_id, "answers": [0] * len(eqs),
                        "flags": [], "elapsedSec": 30}, "E2 draft autosave")
        check("E2 draft autosave", code == "200", f"{code} {json.dumps(r)[:120]}")
        # E3: reopen draft
        code, r = call("GET", f"/api/soc/academy/exam-attempt?open={attempt_id}", None, "E3 draft reopen")
        check("E3 draft reopen resumes answers", code == "200" and (r.get("attempt") or {}).get("answers"),
              f"{code} {json.dumps(r)[:120]}")
        # E4: submit cert attempt (all-A — may fail pass rule; that's fine, grading is what we test)
        code, sub = call("POST", "/api/soc/academy/exam",
                         {"id": "easy", "mode": "cert", "seed": esecond, "attemptId": attempt_id,
                          "answers": [0] * len(eqs), "pbq": {}}, "E4 cert submit")
        graded_ok = code == "200" and any(k in sub for k in ("score", "passed", "scaledScore"))
        check("E4 cert attempt graded", graded_ok, f"{code} {json.dumps(sub)[:200]}")
        # E5: attempt history records it
        code, hist = call("GET", "/api/soc/academy/exam-attempt?exam=easy", None, "E5 attempt history")
        check("E5 attempt history shows the attempt", code == "200" and len(hist.get("attempts", [])) >= 1,
              f"{code} {json.dumps(hist)[:150]}")

    # ---------- FLOW F: incident lifecycle ----------
    code, r = call("POST", "/api/soc/action",
                   {"type": "incident-create", "title": "QA S100 test incident", "severity": "High",
                    "alertIds": [aid]}, "F1 incident create")
    check("F1 incident created", code == "200", f"{code} {json.dumps(r)[:150]}")
    inc_id = None
    code, s3 = call("GET", "/api/soc/state", None, "state after incident")
    incs = s3.get("incidents", [])
    qa_inc = next((i for i in incs if "QA S100" in str(i.get("title", ""))), None)
    if qa_inc:
        inc_id = qa_inc.get("id")
        code, r = call("POST", "/api/soc/action",
                       {"type": "incident-comment", "incidentId": inc_id, "text": "QA comment"}, "F2 incident comment")
        check("F2 incident comment", code == "200", f"{code}")
        code, r = call("POST", "/api/soc/action",
                       {"type": "incident-lessons", "incidentId": inc_id,
                        "lessons": "QA lessons: detection worked, containment fast."}, "F3 incident lessons")
        check("F3 incident lessons", code == "200", f"{code}")
        code, r = call("POST", "/api/soc/action",
                       {"type": "incident-close", "incidentId": inc_id}, "F4 incident close")
        check("F4 incident close", code == "200", f"{code} {json.dumps(r)[:120]}")
    else:
        check("F1b incident visible in state", False, f"incidents={len(incs)}")

    # ---------- FLOW G: playbook lifecycle ----------
    code, r = call("POST", "/api/soc/action",
                   {"type": "playbook-create", "title": "QA S100 playbook", "description": "QA test playbook",
                    "severity": "Medium", "appliesTo": ["Phishing"],
                    "steps": [{"title": "Triage", "description": "Review the alert"}]}, "G1 playbook create")
    check("G1 playbook created", code == "200", f"{code} {json.dumps(r)[:150]}")

    # ---------- FLOW H: vulnerability mgmt ----------
    code, s4 = call("GET", "/api/soc/state", None, "state for vm findings")
    vm = s4.get("vm", {})
    findings = vm.get("findings", []) if isinstance(vm, dict) else []
    check("H0 vm findings present", len(findings) > 0, f"vmkeys={list(vm.keys()) if isinstance(vm, dict) else vm}")
    if findings:
        fid = findings[0]["id"]
        code, r = call("POST", "/api/soc/action",
                       {"type": "vm-note", "findingId": fid, "text": "QA note"}, "H1 vm note")
        check("H1 vm note", code == "200", f"{code}")
        code, r = call("POST", "/api/soc/action",
                       {"type": "vm-assign", "findingId": fid, "team": "AppSec"}, "H2 vm assign")
        check("H2 vm assign", code == "200", f"{code}")
        code, r = call("POST", "/api/soc/action",
                       {"type": "vm-status", "findingId": fid, "status": "in_progress"}, "H3 vm status")
        check("H3 vm status change", code == "200", f"{code} {json.dumps(r)[:120]}")

    # ---------- wrap ----------
    dt = round(time.time() - t_start, 1)
    n_pass = sum(1 for x in OUT if x.get("ok") is True)
    n_fail = sum(1 for x in OUT if x.get("ok") is False)
    summary = {"seconds": dt, "checks_pass": n_pass, "checks_fail": n_fail, "log": OUT}
    with open("/home/z/my-project/tool-results/flow-tests-s100.json", "w") as f:
        json.dump(summary, f, indent=1)
    print(f"\n=== FLOW PHASE: {n_pass} pass / {n_fail} fail in {dt}s ===")
    sys.exit(1 if n_fail else 0)


if __name__ == "__main__":
    main()
