#!/usr/bin/env python3
"""v222 P0-3: interview session-live flag (same pattern as exam-runner)."""
p = '/home/z/my-project/src/components/soc/interview/interview-room.tsx'
data = open(p, 'rb').read()

# anchor: the phase state declaration
old = b"  const [phase, setPhase] = useState<Phase>('idle')"
assert data.count(old) == 1, 'phase anchor not found'
new = (
    "  const [phase, setPhase] = useState<Phase>('idle')\n"
    "  // v222 P0-3: session-live document flag \u2014 active while the interview\n"
    "  // is actually running (started..report) so the heads-up rail stays\n"
    "  // silent through the session. Presentation-only coordination.\n"
    "  useEffect(() => {\n"
    "    const live = phase !== 'idle' && phase !== 'starting'\n"
    "    if (live) document.documentElement.setAttribute('data-session-live', 'interview')\n"
    "    else document.documentElement.removeAttribute('data-session-live')\n"
    "    return () => document.documentElement.removeAttribute('data-session-live')\n"
    "  }, [phase])"
).encode('utf-8')
data = data.replace(old, new)
open(p, 'wb').write(data)
print('interview session flag wired')
