#!/usr/bin/env bash
# v85 e2e: the investigation report flow end-to-end against a live server.
# open -> kql -> collect -> report-save -> report (open) -> verdict -> report (frozen)
set -u
BASE="http://localhost:3100/api/soc/investigation"
J='Content-Type: application/json'

echo "== open case =="
OPEN=$(curl -s -X POST "$BASE/open" -H "$J" -d '{"scenarioKey":"phish-to-c2","analyst":"report-e2e"}')
echo "$OPEN" | head -c 300; echo
CASE=$(echo "$OPEN" | python3 -c 'import json,sys; print(json.load(sys.stdin)["caseId"])')
TOKEN=$(echo "$OPEN" | python3 -c 'import json,sys; print(json.load(sys.stdin)["analystToken"])')
echo "case=$CASE"

echo "== kql query the world =="
curl -s -X POST "$BASE/kql" -H "$J" -H "x-soc-analyst-token: $TOKEN" \
  -d "{\"caseId\":\"$CASE\",\"q\":\"source=email\"}" | python3 -c 'import json,sys; d=json.load(sys.stdin); print("total:", d.get("total"), "cols:", d.get("columns"))'

echo "== collect evidence =="
curl -s -X POST "$BASE/collect" -H "$J" -H "x-soc-analyst-token: $TOKEN" \
  -d "{\"caseId\":\"$CASE\",\"label\":\"phish-mail\",\"query\":{\"source\":\"email\",\"limit\":50}}" | head -c 200; echo
curl -s -X POST "$BASE/collect" -H "$J" -H "x-soc-analyst-token: $TOKEN" \
  -d "{\"caseId\":\"$CASE\",\"label\":\"c2-egress\",\"query\":{\"source\":\"proxy\",\"limit\":50}}" | head -c 200; echo

echo "== report-save (phase 3 deep dive) =="
curl -s -X POST "$BASE/report-save" -H "$J" -H "x-soc-analyst-token: $TOKEN" \
  -d "{\"caseId\":\"$CASE\",\"dataClassification\":\"Confidential — freight rate cards and customer commitments\",\"behaviorAnalysis\":\"First-time egress to this destination by this user; no prior beacon-shaped traffic\",\"destinationReputation\":\"updates-cdn.example — newly registered, no reputation history\",\"logCorrelation\":\"email delivery at T-60m precedes proxy beacons; EDR shows Office spawning PowerShell\",\"endpointAnalysis\":\"Encoded PowerShell observed on fin-ws-14; no binary on disk (fileless)\",\"businessImpact\":\"Rate cards leaking would hand competitors pricing; possible GDPR exposure for customer data\",\"iocs\":\"198.51.100.77, updates-cdn.example, Q4_board_summary.xlsx hash\",\"finalNotes\":\"Spear-phish to controller; macro fileless loader beaconing at 60s intervals. Recommend mail-gateway macro blocking and egress allow-listing.\"}"; echo

echo "== report view (case open) =="
curl -s -X POST "$BASE/report" -H "$J" -H "x-soc-analyst-token: $TOKEN" -d "{\"caseId\":\"$CASE\"}" \
  | python3 -c '
import json,sys
d = json.load(sys.stdin)
r = d.get("report", {})
print("alert rows:", [(x["label"], x["value"][:40]) for x in r.get("alert", [])][:3])
triage = {x["label"]: x["value"] for x in r.get("triage", [])}
print("principal:", triage.get("Source User / Hostname"))
print("destination:", triage.get("Destination"))
print("completeness:", r.get("completeness"))
md = d.get("markdown", "")
print("markdown chars:", len(md), "| has 4 phases:", all(f"## {i}." in md for i in range(1, 5)))
'

echo "== verdict (closes the case; verdict grade requires L2 close-case — expect maybe 403, then check tier path) =="
VERD=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/verdict" -H "$J" -H "x-soc-analyst-token: $TOKEN" \
  -d "{\"caseId\":\"$CASE\",\"verdict\":\"escalate-incident\",\"confidence\":85,\"rationale\":\"Beacon + fileless loader\",\"citedEvidenceIds\":[]}")
echo "verdict status: $VERD"

if [ "$VERD" != "200" ]; then
  echo "== climb to L2 first (ticket gate), then verdict =="
  curl -s -X POST "$BASE/handoff" -H "$J" -H "x-soc-analyst-token: $TOKEN" \
    -d "{\"caseId\":\"$CASE\",\"toTier\":\"L2\",\"ticket\":\"INC-2291\"}" | head -c 120; echo
  VERD=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/verdict" -H "$J" -H "x-soc-analyst-token: $TOKEN" \
    -d "{\"caseId\":\"$CASE\",\"verdict\":\"escalate-incident\",\"confidence\":85,\"rationale\":\"Beacon + fileless loader\"}")
  echo "verdict status after L2: $VERD"
fi

echo "== report-save after close (must be refused 409) =="
curl -s -o /dev/null -w "%{http_code}\n" -X POST "$BASE/report-save" -H "$J" -H "x-soc-analyst-token: $TOKEN" \
  -d "{\"caseId\":\"$CASE\",\"iocs\":\"tampered\"}"

echo "== report view (frozen debrief) =="
curl -s -X POST "$BASE/report" -H "$J" -H "x-soc-analyst-token: $TOKEN" -d "{\"caseId\":\"$CASE\"}" \
  | python3 -c '
import json,sys
d = json.load(sys.stdin)
r = d.get("report", {})
closure = {x["label"]: x["value"] for x in r.get("closure", [])}
print("final verdict:", closure.get("Final Verdict"))
print("status:", closure.get("Status"))
print("analyst:", closure.get("Analyst"))
print("handoffs:", closure.get("Handoffs / Escalations"))
print("iocs kept:", r.get("analyst", {}).get("iocs", "")[:50])
md = d.get("markdown", "")
print("md final verdict line present:", "True Positive — escalate as incident" in md)
print("md tampered?", "tampered" in md)
'
echo "E2E-DONE"
