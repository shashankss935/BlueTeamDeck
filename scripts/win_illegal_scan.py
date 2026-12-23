#!/usr/bin/env python3
"""Scan the project tree for Windows-hostile filenames/paths.
Windows-illegal chars in filenames: : " < > | ? * and control chars.
Reserved device names (CON, PRN, AUX, NUL, COM1-9, LPT1-9) as the stem.
Paths approaching MAX_PATH (260) are flagged at >= 240.
"""
import os
import sys

illegal = set(':"<>|?*') | {chr(i) for i in range(32)}
reserved = {'CON', 'PRN', 'AUX', 'NUL'}
reserved.update(f'COM{i}' for i in range(1, 10))
reserved.update(f'LPT{i}' for i in range(1, 10))
SKIP_DIRS = {'.git'}

def main() -> int:
    base = os.path.abspath('.')
    hits = []
    long_paths = []
    for root, dirs, files in os.walk('.'):
        parts = root.split(os.sep)
        if any(d in SKIP_DIRS for d in parts):
            dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for d in dirs:
            bad = [c for c in d if c in illegal]
            if bad or d.upper() in reserved:
                hits.append((os.path.join(root, d), 'DIR:' + (''.join(sorted(set(bad))) or 'RESERVED')))
        for f in files:
            bad = [c for c in f if c in illegal]
            stem = f.split('.')[0].upper()
            if bad:
                hits.append((os.path.join(root, f), ''.join(sorted(set(bad)))))
            if stem in reserved:
                hits.append((os.path.join(root, f), 'RESERVED-NAME'))
            full = os.path.abspath(os.path.join(root, f))
            if len(full) - len(base) + 20 > 240:  # leave room for an extraction dir prefix
                long_paths.append((len(full) - len(base), full))
    print(f'=== files/dirs with Windows-illegal characters or reserved names: {len(hits)}')
    for p, why in hits[:60]:
        print(f'  [{why}] {p}')
    print(f'=== relative paths longer than ~220 chars: {len(long_paths)}')
    for n, p in long_paths[:10]:
        print(f'  {n} {p}')
    return 0 if not hits else 1

if __name__ == '__main__':
    sys.exit(main())
