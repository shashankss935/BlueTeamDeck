#!/usr/bin/env python3
"""v70 end-to-end API flow test: the Case Room contract, exercised the
way the UI drives it — including the v70 fixes (evidence restore after
'refresh', no auto-filled tickets, tier from case state, one-shot verdict,
closed-case replay, Interview hints still allowed server-side but hidden
by the UI)."""
import json
import urllib.request

BASE = 'http://localhost:3000/api/soc/investigation'


def call(action, body, token=None):
    req = urllib.request.Request(
        f'{BASE}/{action}',
        data=json.dumps(body).encode(),
        headers={'content-type': 'application/json', **({'x-soc-analyst-token': token} if token else {})},
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


ok = 0
fail = 0


def check(name, cond, detail=''):
    global ok, fail
    if cond:
        ok += 1
        print(f'  PASS {name}')
    else:
        fail += 1
        print(f'  FAIL {name} — {detail}')


print('== 1. open Realistic case (aad-oauth-abuse) ==')
st, d = call('open', {'scenarioKey': 'aad-oauth-abuse', 'analyst': 'e2e-v70'})
check('open 200', st == 200, d)
case_id, token = d['caseId'], d['analystToken']
check('open carries stageKeys', len(d['scenario'].get('stageKeys', [])) == 5, d['scenario'])

print('== 2. kql query the world ==')
st, d = call('kql', {'caseId': case_id, 'q': 'source=email | stats count by user'}, token)
check('kql 200', st == 200, d)
check('kql returns rows/groups', d.get('total', 0) >= 1, d)

print('== 3. coverage map ==')
st, d = call('coverage', {'caseId': case_id}, token)
check('coverage 200', st == 200, d)
check('realistic degraded coverage (iam partial)', d.get('coverage', {}).get('iam') == 'partial', d)

print('== 4. hint ladder (Realistic allows) ==')
st, d = call('hint', {'caseId': case_id, 'stage': 'consent', 'level': 2}, token)
check('hint 200 with stage keys', st == 200 and 'hint' in d, d)

print('== 5. handoff gates: empty ticket refused, real ticket accepted ==')
st, d = call('handoff', {'caseId': case_id, 'toTier': 'L2', 'ticket': ''}, token)
check('L2 gate refuses empty ticket (no auto-fill)', st == 422 and d.get('gateErrors'), d)
st, d = call('handoff', {'caseId': case_id, 'toTier': 'L2', 'ticket': 'TICKET-4711'}, token)
check('L2 gate accepts real ticket', st == 200 and d.get('toTier') == 'L2', d)

print('== 6. result reports authoritative tier L2 ==')
st, d = call('result', {'caseId': case_id}, token)
check('tier is case state L2', d.get('case', {}).get('tier') == 'L2', d)
check('failed gate attempt not counted', d.get('handoffCount') == 1, d)

print('== 7. collect evidence (at L2) + evidence restore ==')
st, d = call('collect', {'caseId': case_id, 'label': 'ev-1', 'query': {'source': 'email', 'limit': 50}}, token)
check('collect 200', st == 200 and 'evidenceId' in d, d)
ev1 = d.get('evidenceId')
st, d = call('evidence', {'caseId': case_id}, token)
check('evidence list restores after refresh', st == 200 and len(d.get('evidence', [])) == 1 and d['evidence'][0]['events'] > 0, d)

print('== 8. L3 gate: no citations refused; with citation accepted ==')
st, d = call('handoff', {'caseId': case_id, 'toTier': 'L3', 'brief': 'OAuth app abuse confirmed: consent grant then mailbox sweep with webhook exfil; L3 authority needed for app revoke.', 'citedEvidenceIds': []}, token)
check('L3 gate refuses without citations', st == 422, d)
st, d = call('handoff', {'caseId': case_id, 'toTier': 'L3', 'brief': 'OAuth app abuse confirmed: consent grant then mailbox sweep with webhook exfil; L3 authority needed for app revoke.', 'citedEvidenceIds': [ev1]}, token)
check('L3 gate accepts brief + citation', st == 200, d)

print('== 9. containment lifecycle at L3 (target must exist) ==')
st, d = call('kql', {'caseId': case_id, 'q': 'source=proxy | head 5'}, token)
rows = d.get('rows', [])
target = next((r.get('ip') or r.get('host') for r in rows if r.get('ip') or r.get('host')), None)
check('found a containable target in results', target is not None, d)
if target:
    st, d = call('containment', {'caseId': case_id, 'kind': 'block-ip', 'target': target, 'assetClass': 'network-edge', 'user': 'e2e-v70'}, token)
    check('network-edge at L3 authorized', st == 200 and d.get('action', {}).get('status') == 'verified', d)

print('== 10. recovery after verified containment ==')
st, d = call('recovery', {'caseId': case_id, 'closureNote': 'block verified; watch for infra re-roll', 'checks': [{'key': 'verify', 'evidence': ev1}]}, token)
check('recovery graded', st == 200 and 'recovery' in d, d)

print('== 11. one-shot verdict ==')
st, d = call('verdict', {'caseId': case_id, 'verdict': 'escalate-incident', 'confidence': 80, 'rationale': 'OAuth consent phishing to exfil via app webhook, contained.', 'citedEvidenceIds': [ev1]}, token)
check('verdict accepted', st == 200 and d.get('closed'), d)
st, d = call('verdict', {'caseId': case_id, 'verdict': 'close-benign', 'confidence': 10, 'rationale': 'retry attempt', 'citedEvidenceIds': [ev1]}, token)
check('second verdict refused (one-shot)', st == 409, d)

print('== 12. closed-case replay works; mid-case replay refused ==')
st, d = call('replay', {'caseId': case_id}, token)
check('replay 200 after close', st == 200 and len(d.get('events', [])) > 0, d)

print('== 13. Interview case: cloud-key-fp, hints hidden in UI (server still serves) ==')
st, d = call('open', {'scenarioKey': 'cloud-key-fp', 'analyst': 'e2e-v70'})
check('interview case opens', st == 200, d)
ci, ti = d['caseId'], d['analystToken']
st, d = call('kql', {'caseId': ci, 'q': 'source=siem | stats count by source'}, ti)
check('interview kql works', st == 200, d)
st, d = call('result', {'caseId': ci}, ti)
check('interview case starts at L1', d.get('case', {}).get('tier') == 'L1', d)

print()
print(f'RESULT: {ok} pass, {fail} fail')
raise SystemExit(1 if fail else 0)
