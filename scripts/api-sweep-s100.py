#!/usr/bin/env python3
"""API smoke sweep for BlueTeamDeck — session-authenticated GET probes across all
read-style /api/soc endpoints + health + login-only pages. Records status, size, and
key JSON fields. Writes /home/z/my-project/tool-results/api-sweep-s100.json."""
import json, subprocess, sys, time

BASE = "http://localhost:3000"
COOKIE = "/tmp/qa-cookies.txt"

# (method, path, body|None, note)
CASES = [
    ("GET", "/api/v1/health", None, "health v1"),
    ("GET", "/api/health", None, "health"),
    ("GET", "/api/soc/state", None, "app state"),
    ("GET", "/api/soc/metrics", None, "metrics"),
    ("GET", "/api/soc/roles", None, "roles"),
    ("GET", "/api/soc/catalogue", None, "catalogue"),
    ("GET", "/api/soc/daily", None, "daily challenge"),
    ("GET", "/api/soc/events", None, "events"),
    ("GET", "/api/soc/insights", None, "insights"),
    ("GET", "/api/soc/leaderboard", None, "leaderboard"),
    ("GET", "/api/soc/net", None, "network monitor"),
    ("GET", "/api/soc/mail", None, "mail list"),
    ("GET", "/api/soc/coldcase", None, "cold cases"),
    ("GET", "/api/soc/hunt", None, "threat hunt"),
    ("GET", "/api/soc/intel/keys", None, "intel keys"),
    ("GET", "/api/soc/sigma", None, "sigma console"),
    ("GET", "/api/soc/aar", None, "after-action report"),
    ("GET", "/api/soc/profile", None, "my profile"),
    ("GET", "/api/soc/certificates", None, "certificates"),
    ("GET", "/api/soc/academy/lessons-index", None, "academy lessons index"),
    ("GET", "/api/soc/training", None, "training lab"),
    ("GET", "/api/soc/interview", None, "interview room"),
    ("GET", "/api/soc/world-watch", None, "world watch"),
    ("GET", "/api/soc/guide", None, "guide"),
    ("GET", "/api/soc/search", None, "search"),
    ("GET", "/api/soc/export", None, "export"),
    ("GET", "/api/soc/workflow", None, "workflow"),
    ("GET", "/api/soc/voice/status", None, "voice status"),
    ("GET", "/home", None, "home page (authed)"),
    ("GET", "/login", None, "login page"),
    ("GET", "/signup", None, "signup page"),
    ("GET", "/verify", None, "verify page"),
    ("GET", "/workflow", None, "workflow page"),
]


def probe(method, path, body):
    args = ["curl", "-s", "-o", "/tmp/api-body.json", "-w", "%{http_code}\\t%{size_download}",
            "-X", method, "--max-time", "30"]
    if body is not None:
        args += ["-H", "Content-Type: application/json", "-d", json.dumps(body)]
    args.append(BASE + path)
    if not path.startswith("/api/soc/guest"):
        args += ["-b", COOKIE]
    out = subprocess.run(args, capture_output=True, text=True).stdout.strip()
    code, size = (out.split("\\t") + ["?"])[:2]
    head = ""
    try:
        with open("/tmp/api-body.json", "rb") as f:
            raw = f.read()[:400]
        try:
            j = json.loads(raw)
            head = json.dumps(j)[:300]
        except Exception:
            head = raw[:200].decode("utf-8", "replace")
    except Exception:
        pass
    return code, size, head


def main():
    results, fails = [], 0
    for method, path, body, note in CASES:
        t0 = time.time()
        try:
            code, size, head = probe(method, path, body)
        except Exception as e:
            code, size, head = "ERR", "0", str(e)[:200]
        dt = round((time.time() - t0) * 1000)
        ok = code == "200"
        if not ok:
            fails += 1
        results.append({"note": note, "method": method, "path": path, "status": code,
                        "bytes": size, "ms": dt, "head": head if not ok else head[:120]})
        flag = "OK " if ok else "FAIL"
        print(f"[{flag}] {code} {size:>8}B {dt:>6}ms {method:4} {path} — {note}")
    summary = {"total": len(results), "pass": len(results) - fails, "fail": fails, "results": results}
    with open("/home/z/my-project/tool-results/api-sweep-s100.json", "w") as f:
        json.dump(summary, f, indent=1)
    print(f"\\n=== {len(results)-fails}/{len(results)} passed, {fails} failed ===")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
