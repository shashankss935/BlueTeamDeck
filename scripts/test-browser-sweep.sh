#!/usr/bin/env bash
# Session-13 — browser sweep v2 (probe fix: agent-browser eval output is JSON-quoted).
ROUTES=(home command triage incidents cold-cases network intel hunt mail ioa sigma vuln playbooks terminal aar admin frameworks training academy interview career)
PASS=0; FAIL=0
declare -a FAILED
for r in "${ROUTES[@]}"; do
  agent-browser open "http://localhost:3000/#/$r" >/dev/null 2>&1
  agent-browser wait 2200 >/dev/null 2>&1
  H=$(agent-browser eval "document.querySelector('h1,h2,h3')?.textContent?.trim().slice(0,70) || 'NO-HEADING'" 2>/dev/null | tail -1 | tr -d '"')
  B=$(agent-browser eval "document.body.innerText.length" 2>/dev/null | tail -1 | tr -d '"')
  EB=$(agent-browser eval "document.body.innerText.includes('hit an error') || document.body.innerText.includes('Application error') ? 'ERR' : 'ok'" 2>/dev/null | tail -1 | tr -d '"')
  STATUS="ok"
  [ "$EB" != "ok" ] && STATUS="ERROR-BOUNDARY"
  [ -z "$B" ] && STATUS="NO-BODY"
  [ -n "$B" ] && [ "$B" -lt 200 ] 2>/dev/null && STATUS="TOO-EMPTY($B)"
  if [ "$STATUS" = "ok" ]; then
    PASS=$((PASS+1)); echo "  PASS  #/$r  | $H | ${B} chars"
  else
    FAIL=$((FAIL+1)); FAILED+=("$r:$STATUS"); echo "  FAIL  #/$r  | $STATUS | $H | ${B}"
  fi
  agent-browser errors --clear >/dev/null 2>&1
done
echo ""
echo "SWEEP v2 RESULT: PASS=$PASS FAIL=$FAIL"
for f in "${FAILED[@]:-}"; do [ -n "$f" ] && echo "  - $f"; done
