#!/bin/bash
# Drive the full Easy exam (100 questions) with the correct answer key,
# using DOM clicks that React picks up (native click events).
set -e
KEY=$(cat /tmp/easy-key.json)
# JSON array -> JS array literal
KEYJS=$(echo "$KEY" | tr -d ' ')

click_opts () {
  # click correct options for current page; $1 = page number
  agent-browser eval "
(() => {
  const page = $1;
  const key = $KEYJS;
  const opts = [...document.querySelectorAll('main button')].filter(
    b => b.children.length === 2 && /^[A-D]$/.test((b.children[0].textContent || '').trim())
  );
  // 10 questions per page, 4 options each
  if (opts.length !== 40) return 'UNEXPECTED_OPTION_COUNT:' + opts.length;
  let clicked = 0;
  for (let j = 0; j < 10; j++) {
    const qi = page * 10 + j;
    const ans = key[qi];
    opts[j * 4 + ans].click();
    clicked++;
  }
  return 'clicked ' + clicked;
})()
"
}

echo "=== reload app (pick up new balanced exam) ==="
agent-browser open http://localhost:3000 >/dev/null
agent-browser wait 2500 >/dev/null

echo "=== navigate to Exam Center > Easy ==="
agent-browser find role button click --name "Academy" >/dev/null
agent-browser wait 1000 >/dev/null
agent-browser find role button click --name "EASY SOC Foundations Certification Foundational concepts and the basics of everything: SOC operations, networking, Windows, Linux, logs, SIEM, triage, common attacks, email, incident response, tooling and threat intel. Passing this certifies L1-readiness. 100 questions · pass 70 not attempted" >/dev/null 2>&1 || agent-browser find text "SOC Foundations Certification" click >/dev/null
agent-browser wait 1000 >/dev/null
agent-browser find text "Start the exam" click >/dev/null
agent-browser wait 1500 >/dev/null

for p in 0 1 2 3 4 5 6 7 8 9; do
  R=$(click_opts $p)
  echo "page $((p+1))/10: $R"
  if [[ "$R" != *"clicked 10"* ]]; then echo "!! FAILED on page $p"; exit 1; fi
  if [ $p -lt 9 ]; then
    agent-browser eval "[...document.querySelectorAll('button')].find(b => b.textContent.trim().startsWith('Next')).click()" >/dev/null
    agent-browser wait 400 >/dev/null
  fi
done

echo "=== submit ==="
agent-browser wait 500 >/dev/null
agent-browser eval "[...document.querySelectorAll('button')].find(b => b.textContent.includes('Submit exam')).click()" >/dev/null
agent-browser wait 3000 >/dev/null

echo "=== result ==="
agent-browser snapshot -c 2>&1 | rg -i "100/100|score|passed|certified|PASS|topics" | head -12
agent-browser errors
