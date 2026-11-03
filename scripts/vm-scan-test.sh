#!/bin/bash
API=http://localhost:3000/api/soc/action
STATE=http://localhost:3000/api/soc/state
echo "=== A. stuck FND-0018 (Fix-Pending after restart) — recovery should re-queue ==="
curl -s $STATE -H 'accept-encoding: gzip' --compressed | python3 -c "
import json,sys
d=json.load(sys.stdin)
print('running scans:', [(s['id'], s['type'], s.get('targetFindingId')) for s in d['vm']['scans'] if s['status']=='running'])
print('events:', [e['text'][:95] for e in d['vm']['events'][-2:]])
f=[x for x in d['vm']['findings'] if x['id']=='FND-0018'][0]
print('FND-0018:', f['status'], '| verification:', f['verification'])
"
echo "=== B. wait 10s — recovered verification of ActiveMQ (regress-first teaching case) ==="
sleep 10
curl -s $STATE -H 'accept-encoding: gzip' --compressed | python3 -c "
import json,sys
d=json.load(sys.stdin)
f=[x for x in d['vm']['findings'] if x['id']=='FND-0018'][0]
print('FND-0018:', f['status'], '| verification:', f['verification'], '| attempts:', f['attempts'])
print('events:', [e['text'][:100] for e in d['vm']['events'][-2:]])
"
echo "=== C. discovery scan on external zone (dormant web findings appear) ==="
curl -s -X POST $API -H 'content-type: application/json' -d '{"type":"vm-scan-start","zone":"external","scanType":"discovery"}' | python3 -c "import json,sys; r=json.load(sys.stdin); print(r['ok'], r['message'][:110])"
sleep 27
curl -s $STATE -H 'accept-encoding: gzip' --compressed | python3 -c "
import json,sys
d=json.load(sys.stdin)
sc=[s for s in d['vm']['scans'] if s['status']=='completed' and s['type']=='discovery'][0]
print('scan', sc['id'], 'completed — new findings:', sc['newFindingIds'])
for fid in sc['newFindingIds']:
    f=[x for x in d['vm']['findings'] if x['id']==fid][0]
    print('  +', fid, (f.get('cve') or f['checkId']), 'on', f['hostname'], '—', f['severity'], f['status'], 'age', f['ageDays'], 'd')
m=d['vm']['metrics']; print('coverage now:', m['coveragePct'], '% | open:', m['openCount'])
"
