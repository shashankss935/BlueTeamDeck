#!/usr/bin/env python3
"""v209 BlueTeamDeck sweep: rebrand user-visible 'CyberRange SOC' strings
and cap serverless maxDuration values to the Vercel Hobby 60 s limit.
Run from anywhere; operates on /home/z/my-project. Byte-precise replaces
only — no normalization of unicode."""
import os

ROOT = '/home/z/my-project'

# The course-book PDF is a 4.8 MB binary asset; its physical filename
# stays (renaming would need a binary push the text channel can't do).
PDF = 'CyberRange-SOC-Academy-Complete-Coursework.pdf'
GUARD = '\x00BTD_PDF_GUARD\x00'

BRAND_FILES = [
    'src/app/layout.tsx',
    'src/components/soc/soc-app.tsx',
    'src/components/soc/logo.tsx',
    'src/components/soc/boot-splash.tsx',
    'src/components/soc/home-view.tsx',
    'src/components/soc/onboarding-tour.tsx',
    'src/components/soc/ai/copilot.tsx',
    'src/components/soc/interaction.tsx',
    'src/components/soc/terminal-view.tsx',
    'src/components/soc/aar-view.tsx',
    'src/components/soc/career-view.tsx',
    'src/components/soc/hunt-view.tsx',
    'src/components/soc/academy-view.tsx',
    'src/components/soc/academy/lesson-studio.tsx',
    'src/app/api/soc/transcript/route.ts',
    'src/app/api/soc/vuln/export/route.ts',
    'src/app/api/soc/interview/room/route.ts',
    'src/app/api/soc/ai-assist/route.ts',
    'src/lib/soc/report-export.ts',
    'src/lib/soc/investigation-report.ts',
    'src/lib/soc/daily.ts',
    'src/lib/soc/investigation/expansion.ts',
    'src/lib/soc/intel-live.ts',
    'src/lib/soc/ai-tasks.ts',
    'public/range-mark.svg',
    'README.md',
    'RUN-LOCALLY.md',
    'docs/HANDOVER.md',
    'docs/FEATURE_STATUS.md',
    'docs/API_AND_DATA_MODELS.md',
    'Dockerfile.engine',
    'Dockerfile.platform',
    'docker-compose.yml',
    '.env.example',
]

REPL = [
    ('CYBERRANGE SOC', 'BLUETEAMDECK SOC'),
    ('CyberRange SOC', 'BlueTeamDeck SOC'),
    ('CyberRange Copilot', 'BlueTeamDeck Copilot'),
    ('CyberRange-SOC-Academy/1.0', 'BlueTeamDeck-Academy/1.0'),
    ('cybersrange-soc-findings.csv', 'blueteamdeck-findings.csv'),
    ('cyberrange-soc-findings.csv', 'blueteamdeck-findings.csv'),
    ('CyberRange core initialized', 'BlueTeamDeck core initialized'),
    # catch-all for the remaining brand tokens (boot line, CEF, User-Agent,
    # interview share text, achievement labels, AI system prompts)
    ('CyberRange', 'BlueTeamDeck'),
]

MAXDUR_FILES = [
    'src/app/api/soc/interview/room/route.ts',
    'src/app/api/soc/interview/transcribe/route.ts',
    'src/app/api/soc/world-watch/route.ts',
    'src/app/api/soc/interview/voice/route.ts',
    'src/app/api/soc/ai-assist/route.ts',
    'src/app/api/soc/tutor/stream/route.ts',
    'src/app/api/soc/tutor/voice/route.ts',
    'src/app/api/soc/tutor/ask/route.ts',
    'src/app/api/soc/interview/route.ts',
    'src/app/api/soc/ai/route.ts',
]

changed = []

for rel in BRAND_FILES:
    p = os.path.join(ROOT, rel)
    if not os.path.isfile(p):
        print(f'MISSING {rel}')
        continue
    with open(p, 'r', encoding='utf-8') as f:
        orig = f.read()
    s = orig.replace(PDF, GUARD)
    for a, b in REPL:
        s = s.replace(a, b)
    s = s.replace(GUARD, PDF)
    if s != orig:
        with open(p, 'w', encoding='utf-8') as f:
            f.write(s)
        changed.append(rel)

for rel in MAXDUR_FILES:
    p = os.path.join(ROOT, rel)
    if not os.path.isfile(p):
        print(f'MISSING {rel}')
        continue
    with open(p, 'r', encoding='utf-8') as f:
        orig = f.read()
    s = orig.replace('export const maxDuration = 300', 'export const maxDuration = 60')
    s = s.replace('export const maxDuration = 120', 'export const maxDuration = 60')
    s = s.replace('maxDuration 300', 'maxDuration 60')  # comment coherence
    if s != orig:
        with open(p, 'w', encoding='utf-8') as f:
            f.write(s)
        if rel not in changed:
            changed.append(rel)

print(f'CHANGED {len(changed)} files:')
for rel in changed:
    print(' -', rel)

# verification: what brand tokens remain in the swept surfaces?
left = []
for rel in BRAND_FILES:
    p = os.path.join(ROOT, rel)
    if not os.path.isfile(p):
        continue
    with open(p, 'r', encoding='utf-8') as f:
        s = f.read()
    for i, line in enumerate(s.splitlines(), 1):
        low = line.lower()
        if 'cyberrange' in low and PDF not in line:
            left.append(f'{rel}:{i}: {line.strip()[:100]}')
print(f'\nREMAINING brand tokens (excl. PDF filename): {len(left)}')
for l in left[:20]:
    print(' !', l)
