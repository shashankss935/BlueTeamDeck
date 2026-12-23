#!/bin/bash
# Per-file failure census — runs each failing suite standalone so counts
# can't bleed across files the way the interleaved full-run did.
cd /home/z/my-project
FILES="tests/academy-v134.test.ts tests/academy-v135.test.ts tests/academy-v194.test.ts tests/academy-v195.test.ts tests/academy-v196.test.ts tests/academy-v197.test.ts tests/academy-taskroom-v180.test.ts tests/academy-taskroom-v182.test.ts tests/academy-pillars-v106.test.ts tests/v67-fixes.test.ts tests/v126-resume-skills.test.ts tests/v123-difficulty-l1.test.ts tests/v120-resolver.test.ts tests/vuln-v91.test.ts tests/v632-ownership-verdict.test.ts tests/v121-difficulty.test.ts tests/v167-session-persistence.test.ts tests/v147a-metrics-sot.test.ts tests/v141-stop-clarity.test.ts tests/v129-voice-tutor.test.ts tests/v64-routes.test.ts tests/v173-export-route.test.ts tests/rfc9989-wire.test.ts tests/ops-audit-v153.test.ts tests/v168-incident-carry.test.ts tests/v131-professor.test.ts tests/v64-multiday-recovery.test.ts tests/v170-link-contrast.test.ts tests/v167-learner-session-route.test.ts tests/v127-resume-ai.test.ts tests/v122-metrics.test.ts tests/practice-tracks-v119.test.ts tests/link-analysis-v45.test.ts tests/glass-modal-position.test.ts tests/ai-v47.test.ts tests/ai-v42.test.ts"
for f in $FILES; do
  out=$(timeout 120 bun test "$f" 2>&1)
  fails=$(echo "$out" | grep -c "^ *$(echo '(fail)')" || true)
  fails=$(echo "$out" | grep -c "(fail)" || true)
  total=$(echo "$out" | grep -E "^ *[0-9]+ (pass|fail)" | head -2 | tr '\n' ' ')
  echo "$f: $total"
done
