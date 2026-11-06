#!/bin/bash
# v30 feature E2E — drives the REAL running platform over its APIs:
# #5 daily (start→complete→streak+share) · #10 calibration (classify w/
# confidence→report) · #11 cold case (reopen→queue→classify→resolved)
# #12 ATT&CK counts move · #6 interview (session→answer→graded)
API=http://localhost:3000/api/soc
J='python3 -c import=json,sys'
py() { python3 -c "$1"; }

echo "=== #5 DAILY — start today's challenge ==="
TODAY=$(date +%F)
DAILY=$(curl -s $API/daily | python3 -c "import json,sys; d=json.load(sys.stdin); print(d['spec']['key'], d['spec']['level'], d['spec']['mode'], d['spec']['length'])")
set -- $DAILY
KEY=$1; LVL=$2; MODE=$3; LEN=$4
echo "today: $KEY @ $LVL/$MODE/$LEN"
DIFF=$([ "$LVL" = L3 ] && echo advanced || { [ "$LVL" = L2 ] && echo intermediate || echo standard; })
curl -s -X POST $API/training -H 'content-type: application/json' \
  -d "{\"type\":\"start\",\"selection\":{\"level\":\"$LVL\",\"mode\":\"$MODE\",\"categories\":[],\"difficulty\":\"$DIFF\",\"length\":\"$LEN\",\"skills\":[],\"templateKey\":\"$KEY\",\"daily\":\"$TODAY\"}}" \
  | python3 -c "import json,sys; r=json.load(sys.stdin); print('started:', r['ok'], '| scenarioKey:', r['instance']['scenarioKey'], '| decisions:', len(r['decisions']))"

echo "=== answer first decision correctly-ish (classify = the alert's own actions hint keeps it simple: pick TP) ==="
DID=$(curl -s "$API/training?view=state" | python3 -c "import json,sys; s=json.load(sys.stdin); print(s['instance']['decisions'][0]['id'])")
curl -s -X POST $API/training -H 'content-type: application/json' \
  -d "{\"type\":\"decide\",\"decisionId\":\"$DID\",\"answer\":\"True Positive\"}" | python3 -c "import json,sys; r=json.load(sys.stdin); print('decide ok:', r['ok'], '| verdict:', r.get('decision',{}).get('verdict'))"

echo "=== complete → DailyRun recorded ==="
curl -s -X POST $API/training -H 'content-type: application/json' -d '{"type":"complete"}' \
  | python3 -c "import json,sys; r=json.load(sys.stdin); print('complete ok:', r['ok'], '| pct:', r['report']['pct'])"
curl -s $API/daily | python3 -c "import json,sys; d=json.load(sys.stdin); print('today done:', d['today'] is not None, '| streak:', d['streak']); print('share card:'); print(d['share'])"

echo
echo "=== #11 COLD CASE — list, reopen the first cold case ==="
CASE=$(curl -s $API/coldcase | python3 -c "import json,sys; c=[x for x in json.load(sys.stdin)['cases'] if x['status']=='cold']; print(c[0]['id'] if c else '')")
if [ -z "$CASE" ]; then echo "no cold cases in archive (queue was clean) — skipping reopen leg"; else
curl -s -X POST $API/coldcase -H 'content-type: application/json' -d "{\"type\":\"reopen\",\"id\":\"$CASE\"}" \
  | python3 -c "import json,sys; r=json.load(sys.stdin); print('reopen ok:', r['ok'], '|', r.get('message','')[:90]); open('/tmp/cold_alert_id','w').write(r.get('alertId',''))"
ALERT=$(cat /tmp/cold_alert_id 2>/dev/null)
if [ -n "$ALERT" ]; then
echo "reopened alert in queue:"
curl -s $API/state -H 'accept-encoding: gzip' --compressed | python3 -c "
import json,sys
d=json.load(sys.stdin)
a=[x for x in d['alerts'] if x['id']=='$ALERT']
print(' found:', bool(a), '| title:', a[0]['title'][:60] if a else '-')
print(' retro intel:', any('retro' in h['source'] for h in a[0]['enrichment']['intelHits']) if a else '-')
"
echo "=== classify the reopened case → resolves it ==="
curl -s -X POST $API/action -H 'content-type: application/json' -d "{\"type\":\"classify\",\"alertId\":\"$ALERT\",\"classification\":\"True Positive\",\"confidence\":80}" \
  | python3 -c "import json,sys; r=json.load(sys.stdin); print('classify ok:', r['ok'], '|', r['message'][:80])"
curl -s $API/coldcase | python3 -c "import json,sys; c=[x for x in json.load(sys.stdin)['cases'] if x['id']=='$CASE']; print('case status now:', c[0]['status'] if c else 'gone')"
fi
fi

echo
echo "=== #10 + #12 INSIGHTS — calibration entry + technique counts ==="
curl -s $API/insights | python3 -c "import json,sys; d=json.load(sys.stdin); c=d['calibration']; m=d['attackMap']; print('calibration n:', c['n'], '| bias:', c['bias'], '| brier:', c['brier']); print('attack map: touched', m['touchedCount'], '/', m['techniqueCount'], 'techniques |', m['totalEvents'], 'events')"

echo
echo "=== #6 INTERVIEW — session + one graded answer ==="
SID=$(curl -s $API/interview | python3 -c "import json,sys; s=json.load(sys.stdin).get('session'); print(s['id'] if s else '')")
if [ -z "$SID" ]; then echo "no session (needs attempt history)"; else
QID=$(curl -s "$API/interview?session=$SID" | python3 -c "import json,sys; s=json.load(sys.stdin)['session']; print(s['questions'][0]['id'])")
curl -s -X POST $API/interview -H 'content-type: application/json' \
  -d "{\"sessionId\":\"$SID\",\"questionId\":\"$QID\",\"answer\":\"I weighed the raw log evidence and the endpoint process tree, and because the hash was unknown I would now also check the intel tab — the artifact I missed was the domain tied to the callback.\"}" \
  | python3 -c "import json,sys; r=json.load(sys.stdin); print('answer ok:', r['ok'], '| score:', r['score'], '| aiScored:', r['aiScored']); print('feedback:', r['feedback'][:120])"
fi
echo
echo "E2E COMPLETE"
