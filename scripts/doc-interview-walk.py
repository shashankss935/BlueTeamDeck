#!/usr/bin/env python3
"""Drive the v38 interview through rounds via agent-browser to capture doc screenshots."""
import subprocess, sys, time, json

SHOTS = '/tmp/docshots'

def ab(*args, timeout=30):
    r = subprocess.run(['agent-browser', *args], capture_output=True, text=True, timeout=timeout,
                       env={'HOME': '/home/z', 'PATH': '/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin'})
    return (r.stdout + r.stderr).strip()

def snap():
    out = ab('snapshot', '-i', '-c')
    return out

def has(pat, out=None):
    out = out or snap()
    import re
    return re.search(pat, out, re.I)

def current_state():
    out = snap()
    state = {
        'textbox': bool(has('textbox \"Your spoken', out)),
        'submit': None,
        'next': bool(has('Next question', out)),
        'begin': bool(has('Begin (round|the)|Proceed', out)),
        'leave': bool(has('\"Leave\"', out)),
    }
    # extract submit ref
    import re
    m = re.search(r'button \"Submit to the panel\"(?: \[disabled\])?, ref=(e\d+)', out)
    state['submit'] = m.group(1) if m else None
    m = re.search(r'textbox \"Your spoken[^\"]*\" \[ref=(e\d+)', out)
    state['box'] = m.group(1) if m else None
    return state, out

ANSWERS = [
    "For TCP vs UDP in practice: TCP gives ordered reliable delivery with handshakes and retransmits, so I use it for sessions where completeness matters, like tracking an attacker's C2 beacons. UDP is connectionless and faster, common in DNS and lateral SMB sweeps; I watch UDP floods and amplification patterns.",
    "On the SIEM I would start from the alert, pivot on the source IP across auth, network and EDR tables in the last 24 hours, check for burst patterns, look at the process tree on the endpoint, and decide escalate or close with evidence attached.",
    "First I confirm the alert details and scope the mailbox, then check the URL domain reputation and headers, pull the attachment hash in a sandbox, search the tenant for other recipients, purge the message, and report with IOCs to the team.",
    "I classify by impact and urgency against the matrix, attach the query results as evidence, and document why in the case notes so the reviewer can audit my decision.",
    "I'd pull the EDR process tree, hash the binary, check its network connections against threat intel, look for persistence via scheduled tasks and run keys, then contain the host and hunt the hash fleet-wide.",
    "Blocking at the firewall is fast but noisy; isolating the host preserves evidence. I weigh spread speed: if lateral movement is active, isolate first, then block egress domains, then remediate.",
    "I'd tune the rule with a suppress condition on the known maintenance window, document the exclusion with an owner and expiry, and keep a weekly review of suppressed rules.",
]

ANSWER_IDX = 0

def answer(text):
    global ANSWER_IDX
    st, out = current_state()
    if st['box'] and st['submit']:
        ab('fill', st['box'], text[:1200])
        ab('click', st['submit'])
        ANSWER_IDX += 1
        return True
    return False

def wait_submit(ms=9000):
    deadline = time.time() + ms / 1000
    while time.time() < deadline:
        st, _ = current_state()
        if st['submit'] and not has('Submit to the panel\" \[disabled'):
            return st
        time.sleep(1.2)
    return st

def shot(name):
    ab('screenshot', f'{SHOTS}/{name}.png')
    print('shot:', name)

round2 = False
scorecard_done = False
end_done = False
t0 = time.time()
while time.time() - t0 < 300:
    st, out = current_state()
    if not st['leave']:
        print('interview ended (no Leave button)')
        break
    if has('INTERVIEW COMPLETE|Hiring verdict|FINAL', out):
        if not end_done:
            shot('iv-final')
            end_done = True
        break
    if has('ROUND 2|HANDS-ON|Round 2', out) and not round2:
        round2 = True
        shot('iv-l1-round2')
    if has('ROUND CLOSE|scorecard|Round 1 complete|before the next round', out) and not scorecard_done:
        shot('iv-l1-roundbreak')
        scorecard_done = True
    if st['submit'] and not has('Submit to the panel\" \[disabled', out):
        txt = ANSWERS[min(ANSWER_IDX, len(ANSWERS) - 1)]
        answer(txt)
        time.sleep(7)
        continue
    if st['next'] or st['begin']:
        m = None
        import re
        mm = re.search(r'button \"(Next question|Proceed to[^\"]*|Begin[^\"]*)\".*?ref=(e\d+)', out)
        if mm:
            ab('click', mm.group(2))
            time.sleep(6)
            continue
    # type-instead fallback: if no submit but a Type instead button exists
    if not st['submit'] and has('Type instead', out):
        mm = re.search(r'button \"Type instead\" \[ref=(e\d+)', out)
        if mm:
            ab('click', mm.group(1))
            time.sleep(1.5)
        continue
    time.sleep(2)

st, out = current_state()
print('final state:', json.dumps({k: v for k, v in st.items() if k != 'textbox'}))
print('progress line:', end=' ')
m = re.search(r'(\d/\d) · ', out)
print(m.group(1) if m else '?')
