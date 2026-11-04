#!/usr/bin/env python3
"""Academy 2.0 — reorder curriculum lesson blocks so file order equals
the master-prompt module order. Lesson blocks are delimited by the
`    // ----...` comment lines inside each track's `lessons: [ ... ]`."""
import re, sys
from pathlib import Path

ROOT = Path('/home/z/my-project/src/lib/soc')
MARK = '    // ----------------------------------------------------------\n'

ORDERS = {
    'academy-curriculum-l1.ts': [f'l1-{i:02d}' for i in range(1, 16)],
    'academy-curriculum-l2.ts': ['l2-12', 'l2-04', 'l2-01', 'l2-13', 'l2-02', 'l2-07',
                                 'l2-03', 'l2-06', 'l2-05', 'l2-08', 'l2-09', 'l2-10', 'l2-11'],
    'academy-curriculum-l3.ts': ['l3-11', 'l3-08', 'l3-12', 'l3-05', 'l3-01', 'l3-02',
                                 'l3-13', 'l3-04', 'l3-03', 'l3-14', 'l3-15', 'l3-09', 'l3-16',
                                 'l3-06', 'l3-07', 'l3-10'],
    'academy-curriculum-net.ts': ['net-01', 'net-02', 'net-03', 'net-17', 'net-18',
                                  'net-04', 'net-06', 'net-13', 'net-14', 'net-09', 'net-05',
                                  'net-11', 'net-10', 'net-15', 'net-12', 'net-07', 'net-08',
                                  'net-16', 'net-19', 'net-20'],
}

# split an array body into (header_text, block_text) preserving order
def split_blocks(arr_body: str):
    parts = arr_body.split(MARK)
    return parts[0], parts[1:]

def lesson_id(block: str):
    if not block.strip():
        return ''  # dangling trailing separator — skip
    m = re.search(r"id: '([\w-]+)',", block[:200])  # id is the first field of the block
    return m.group(1) if m else None

def process(path: Path, order):
    text = path.read_text()
    arr_start = text.index('  lessons: [') + len('  lessons: [')
    arr_end = text.index('\n  ],', arr_start)
    head, body = text[:arr_start], text[arr_start:arr_end]
    intro, blocks = split_blocks(body if body.lstrip().startswith('\n') else '\n' + body)
    blocks = [b for b in blocks if lesson_id(b) != '']
    by_id = {}
    for b in blocks:
        lid = lesson_id(b)
        if lid is None:
            sys.exit(f'{path.name}: block without id: {b[:120]!r}')
        if lid in by_id:
            sys.exit(f'{path.name}: duplicate block id {lid}')
        by_id[lid] = b
    got = set(by_id)
    want = set(order)
    if got != want:
        sys.exit(f'{path.name}: mismatch\n  missing: {sorted(want - got)}\n  extra: {sorted(got - want)}')
    rebuilt = intro + ''.join(MARK + by_id[lid] for lid in order)
    out = head + rebuilt + text[arr_end:]
    path.write_text(out)
    print(f'{path.name}: reordered {len(order)} lessons OK')

for fname, order in ORDERS.items():
    process(ROOT / fname, order)
print('ALL CURRICULUM FILES REORDERED ✓')
