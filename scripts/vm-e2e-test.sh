#!/bin/bash
# VM workflow E2E: assign → remediate → verify (scan completes) → Fixed
API=http://localhost:3000/api/soc/action
echo "=== 1. assign FND-0009 (log4shell story: use prod-web-01 → AppSec) ==="
curl -s -X POST $API -H 'content-type: application/json' -d '{"type":"vm-assign","findingId":"FND-0009","team":"AppSec Engineering"}' | python3 -c "import json,sys; r=json.load(sys.stdin); print(r['ok'], r['kind'], r['message'])"
echo "=== 2. remediating without assignment on FND-0017 (should FAIL — no owner) ==="
curl -s -X POST $API -H 'content-type: application/json' -d '{"type":"vm-status","findingId":"FND-0017","status":"Remediating"}' | python3 -c "import json,sys; r=json.load(sys.stdin); print(r['ok'], r['kind'], r['message'])"
echo "=== 3. risk-accept with too-short justification (should FAIL) ==="
curl -s -X POST $API -H 'content-type: application/json' -d '{"type":"vm-risk-accept","findingId":"FND-0017","justification":"later","days":90,"approver":"me"}' | python3 -c "import json,sys; r=json.load(sys.stdin); print(r['ok'], r['kind'], r['message'][:90])"
echo "=== 4. try to set Fixed directly (should FAIL — scanner decides) ==="
curl -s -X POST $API -H 'content-type: application/json' -d '{"type":"vm-status","findingId":"FND-0009","status":"Fixed"}' | python3 -c "import json,sys; r=json.load(sys.stdin); print(r['ok'], r['kind'], r['message'])"
echo "=== 5. start remediation on FND-0009 (assigned → ok) ==="
curl -s -X POST $API -H 'content-type: application/json' -d '{"type":"vm-status","findingId":"FND-0009","status":"Remediating"}' | python3 -c "import json,sys; r=json.load(sys.stdin); print(r['ok'], r['kind'], r['message'])"
echo "=== 6. submit fix for verification (starts verification scan) ==="
curl -s -X POST $API -H 'content-type: application/json' -d '{"type":"vm-status","findingId":"FND-0009","status":"Fix-Pending-Verification"}' | python3 -c "import json,sys; r=json.load(sys.stdin); print(r['ok'], r['kind'], r['message'])"
echo "=== 7. waiting 11s for the verification scan to complete ==="
sleep 11
curl -s http://localhost:3000/api/soc/state -H 'accept-encoding: gzip' --compressed | python3 -c "
import json,sys
d = json.load(sys.stdin)
f = [x for x in d['vm']['findings'] if x['id']=='FND-0009'][0]
print('FND-0009 status:', f['status'], '| verification:', f['verification'], '| attempts:', f['attempts'])
print('events:', [e['text'][:80] for e in d['vm']['events'][-3:]])
print('scans running:', [s['id'] for s in d['vm']['scans'] if s['status']=='running'])
"
