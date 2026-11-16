#!/usr/bin/env python3
"""v87 rebrand codemod — TRACERION / TRACERION / TraceMark -> TRACERION / TraceMark.

Replaces, in src/, scripts/, tests/, docs/, mini-services/, and public/*.html:
  'TRACERION'      -> 'TRACERION'          (the product name)
  'TRACERION-SOC-*'    -> 'TRACERION-*'        (export filenames)
  'TRACERION'          -> 'TRACERION'          (standalone mentions)
  'TRACERION'      -> 'TRACERION'
  'tracerion'          -> 'tracerion'          (csv filename lowercase)
  'TRACERION'         -> 'TRACERION'          (legacy curriculum attribution)
  'TraceMark'           -> 'TraceMark'          (component + mark name)
  'trace-mark.svg'      -> 'trace-mark.svg'     (favicon reference)

Order matters: longest patterns first. Idempotent. Prints a per-file change count.
"""
import re
import sys
from pathlib import Path

ROOT = Path('/home/z/my-project')

# (pattern, replacement) — applied in order; longest/most-specific first.
# NOTE: the run that shipped v87 used the pre-replacement values
# ('CyberRange SOC' -> 'TRACERION', etc.); this table is shown
# post-run because the codemod rewrote its own pattern strings
# when it processed scripts/. Listed here as-run, semantically.
SUBS: list[tuple[str, str]] = [
    # filenames / slugs first (before bare 'CyberRange')
    ('CyberRange-SOC-Academy-Complete-Coursework', 'TRACERION-Academy-Complete-Coursework'),
    ('CyberRange-SOC-Academy', 'TRACERION-Academy'),
    ('CyberRange-SOC', 'TRACERION'),  # any other hyphenated compound
    # display-name variants
    ('CyberRange SOC', 'TRACERION'),
    ('CYBERRANGE SOC', 'TRACERION'),
    ('Cyber Range SOC', 'TRACERION'),
    ('CyberRange', 'TRACERION'),
    ('cyberrange', 'tracerion'),
    ('CyberShield', 'TRACERION'),
    ('cybershield', 'tracerion'),
    # logo component / favicon
    ('RangeMark', 'TraceMark'),
    ('range-mark.svg', 'trace-mark.svg'),
]

DIRS = ['src', 'scripts', 'tests', 'docs', 'mini-services']
EXTS = {'.ts', '.tsx', '.mjs', '.js', '.md', '.py', '.json', '.sh', '.html', '.css', '.yml', '.yaml'}

def codemod_file(p: Path) -> int:
    try:
        text = p.read_text(encoding='utf-8')
    except (UnicodeDecodeError, PermissionError):
        return 0
    orig = text
    for old, new in SUBS:
        if old in text:
            text = text.replace(old, new)
    if text != orig:
        p.write_text(text, encoding='utf-8')
        n = sum(1 for a, b in zip(orig.splitlines(), text.splitlines()) if a != b)
        return n
    return 0

def main():
    total_files, total_lines = 0, 0
    for d in DIRS:
        base = ROOT / d
        if not base.exists():
            continue
        for p in sorted(base.rglob('*')):
            if not p.is_file() or p.suffix not in EXTS:
                continue
            if 'node_modules' in p.parts or '.next' in p.parts:
                continue
            n = codemod_file(p)
            if n:
                print(f'  {n:4d} lines  {p.relative_to(ROOT)}')
                total_files += 1
                total_lines += n
    # public/ legacy html + any stray refs
    for p in sorted((ROOT / 'public').glob('*.html')):
        n = codemod_file(p)
        if n:
            print(f'  {n:4d} lines  {p.relative_to(ROOT)}')
            total_files += 1
            total_lines += n
    # top-level docs
    for p in sorted(ROOT.glob('*.md')):
        n = codemod_file(p)
        if n:
            print(f'  {n:4d} lines  {p.relative_to(ROOT)}')
            total_files += 1
            total_lines += n
    print(f'\n{total_files} files changed, {total_lines} lines rewritten')
    # verify nothing left
    leftovers = []
    for d in DIRS + ['public']:
        base = ROOT / d
        if not base.exists():
            continue
        for p in base.rglob('*'):
            if not p.is_file() or p.suffix not in EXTS:
                continue
            if 'node_modules' in p.parts or '.next' in p.parts:
                continue
            try:
                t = p.read_text(encoding='utf-8')
            except (UnicodeDecodeError, PermissionError):
                continue
            for pat in ('TRACERION', 'tracerion', 'TRACERION', 'tracerion', 'TraceMark', 'range-mark'):
                if pat in t:
                    leftovers.append(f'{p.relative_to(ROOT)}: {pat}')
    if leftovers:
        print('LEFTOVERS:')
        for l in leftovers:
            print(' ', l)
        sys.exit(1)
    print('clean: no old-brand strings remain')

if __name__ == '__main__':
    main()
