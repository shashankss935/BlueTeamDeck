#!/usr/bin/env python3
"""v222 P0-3: wire the exam session-live DOM flag into exam-runner.tsx."""
p = '/home/z/my-project/src/components/soc/academy/exam-runner.tsx'
data = open(p, 'rb').read()

old = b"""  // ---------------- timers ----------------
  useEffect(() => {
    if (phase !== 'running' && phase !== 'review') return"""
new = (
    "  // v222 P0-3: mark the document while a timed exam session is live \u2014\n"
    "  // the heads-up rail (and any coaching chrome) observes this and stays\n"
    "  // silent for the session's duration. Presentation-only coordination.\n"
    "  useEffect(() => {\n"
    "    if (phase !== 'running') return\n"
    "    document.documentElement.setAttribute('data-session-live', 'exam')\n"
    "    return () => document.documentElement.removeAttribute('data-session-live')\n"
    "  }, [phase])\n"
    "\n"
    "  // ---------------- timers ----------------\n"
    "  useEffect(() => {\n"
    "    if (phase !== 'running' && phase !== 'review') return"
).encode('utf-8')
assert data.count(old) == 1, 'pattern not found'
data = data.replace(old, new)
open(p, 'wb').write(data)
print('exam session flag wired')
