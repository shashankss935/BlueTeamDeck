#!/bin/bash
# Browser sweep of all 21 BlueTeamDeck module hash-routes.
# For each: open, wait for render, extract main-region text + heading, log console errors.
ROUTES=(
  "#/home|Home"
  "#/command|Command Center"
  "#/triage|Alert Triage"
  "#/incidents|Incidents"
  "#/cold-cases|Cold Cases"
  "#/network|Network Monitor"
  "#/intel|Threat Intel"
  "#/hunt|Threat Hunt"
  "#/mail|Mail & Malware"
  "#/ioa|IOA Detections"
  "#/sigma|Sigma Console"
  "#/vuln|Vulnerabilities"
  "#/playbooks|Playbooks"
  "#/terminal|SIEM Terminal"
  "#/aar|After-Action Report"
  "#/admin|Administration"
  "#/profile|My Profile"
  "#/frameworks|Frameworks"
  "#/training|Training Lab"
  "#/academy|Academy"
  "#/interview|Interview Room"
  "#/career|Career Progress"
)
PASS=0; FAIL=0
mkdir -p /home/z/my-project/tool-results/ui-s100
: > /home/z/my-project/tool-results/ui-s100/console-errors.log
for entry in "${ROUTES[@]}"; do
  route="${entry%%|*}"; label="${entry##*|}"
  agent-browser open "http://localhost:3000/$route" > /dev/null 2>&1
  sleep 2.5
  # capture render signal: length of main text + first heading
  LEN=$(agent-browser eval "document.querySelector('main') ? document.querySelector('main').innerText.length : document.body.innerText.length" 2>/dev/null | tail -1)
  HEAD=$(agent-browser eval "(document.querySelector('main h1, main h2, [data-slot=card-title]')||{innerText:''}).innerText.slice(0,60)" 2>/dev/null | tail -1)
  ERRS=$(agent-browser errors 2>/dev/null | grep -c "Error\|error" || true)
  agent-browser errors >> /home/z/my-project/tool-results/ui-s100/console-errors.log 2>/dev/null
  if [ "${LEN:-0}" -gt 200 ] 2>/dev/null; then
    echo "[PASS] $label ($route) — ${LEN} chars — heading: ${HEAD}"
    PASS=$((PASS+1))
  else
    echo "[FAIL] $label ($route) — only ${LEN:-0} chars — heading: ${HEAD}"
    FAIL=$((FAIL+1))
  fi
done
echo "=== UI ROUTE SWEEP: $PASS pass / $FAIL fail (of ${#ROUTES[@]}) ==="