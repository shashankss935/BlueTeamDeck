#!/bin/bash
# Walk the L2 full interview process end-to-end (typed mode).
# Handles: mic-fail → typed fallback, follow-up probes, round breaks.
set -u

log() { echo "[$(date +%H:%M:%S)] $1"; }

fill_submit() {
  agent-browser eval "(() => { const ta = document.querySelector('textarea'); if (!ta) return 'no textarea'; const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set; setter.call(ta, $1); ta.dispatchEvent(new Event('input', { bubbles: true })); const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Submit to the panel')); if (btn && !btn.disabled) { btn.click(); return 'submitted' } return 'no-btn' })()" 2>&1 | tail -1
}

advance() {
  agent-browser eval "(() => { const labels = ['Next question','Close the round','See the verdict']; const btn = [...document.querySelectorAll('button')].find(b => labels.some(l => b.textContent.includes(l))); if (btn) { btn.click(); return 'advanced: ' + btn.textContent.trim() } const cont = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Continue to')); if (cont) { cont.click(); return 'continued: ' + cont.textContent.trim().slice(0, 60) } return 'no forward button' })()" 2>&1 | tail -1
}

wait_state() {
  # wait until body shows final grade ('/ 100') or the follow-up editor ('follow-up answer')
  for t in $(seq 1 90); do
    sleep 0.5
    S=$(agent-browser eval "(() => { const t = document.body.textContent; return t.includes('/ 100') ? 'graded' : t.includes('follow-up answer') ? 'followup' : 'wait' })()" 2>&1 | tail -1)
    [ "$S" = '"graded"' ] || [ "$S" = '"followup"' ] && { echo "$S"; return 0; }
  done
  echo "timeout"
}

ANSWER="I scope first: I pull the raw authentication events for the account and the source, check whether any attempt succeeded, then correlate the host in the EDR, decode the command line, hunt the hash tenant-wide and document every step in the ticket with the evidence attached before escalating with a timeline. If the attempt succeeded I isolate the host at the EDR preserving memory, reset the account, revoke sessions and escalate with the full timeline attached."
A_LIT="'$(printf "%s" "$ANSWER" | sed "s/'/\\\\'/g")'"

for i in $(seq 1 14); do
  agent-browser eval "(() => { const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Type instead')); if (btn) { btn.click(); return 'typed' } return 'already' })()" >/dev/null 2>&1
  sleep 0.6
  R=$(fill_submit "$A_LIT")
  [ "$R" = '"submitted"' ] || { log "no editor — trying to advance"; ADV=$(advance); log "$ADV"; sleep 1.5; continue; }
  ST=$(wait_state)
  if [ "$ST" = '"followup"' ]; then
    sleep 0.8
    R2=$(fill_submit "$A_LIT")
    ST=$(wait_state)
    log "answered + follow-up ($R2) → $ST"
  else
    log "answered → $ST"
  fi
  [ "$ST" = "timeout" ] && { log "grading timeout — abort"; break; }
  ADV=$(advance); log "Q$i: $ADV"
  sleep 1.6
  FINAL=$(agent-browser eval "(() => document.body.textContent.includes('Hiring verdict') ? 'yes' : 'no')" 2>&1 | tail -1)
  [ "$FINAL" = '"yes"' ] && { log "REPORT reached"; break; }
done

agent-browser eval "(() => { const t = document.body.textContent; if (t.includes('Hiring verdict')) { const avg = t.match(/\\d+%/); const ans = t.match(/\\d+\\s*\\/\\s*11 answered/); return 'REPORT ' + (avg ? avg[0] : '?') + ' · ' + (ans ? ans[0] : 'n/a') } const prog = (t.match(/Q\\d+\\/\\d+/) || ['?'])[0]; return 'stopped at ' + prog })()" 2>&1 | tail -1
