#!/usr/bin/env python3
"""Reorder NET-401 lessons in academy-curriculum-net.ts into the 6-level
curriculum order. Lesson blocks are delimited by '// ---...' separators."""
import re, sys

PATH = '/home/z/my-project/src/lib/soc/academy-curriculum-net.ts'
ORDER = ['net-01', 'net-02', 'net-03', 'net-04', 'net-05', 'net-06',
         'net-13', 'net-14', 'net-09', 'net-07', 'net-08',
         'net-15', 'net-16', 'net-17', 'net-18', 'net-19',
         'net-10', 'net-11', 'net-12']

text = open(PATH, encoding='utf-8').read()

# locate lessons array body
start = text.index('lessons: [')
end = text.index('\n  ],\n}', start)
head, body, tail = text[:start + len('lessons: [')], text[start + len('lessons: ['):end], text[end:]

# split body into lesson blocks on the separator comment lines
sep_re = re.compile(r'\n    // -{20,}\n')
parts = sep_re.split('\n' + body.strip('\n'))
# parts[0] should be empty or whitespace before first separator
blocks = {}
prelude = parts[0]
for p in parts[1:]:
    p = p.strip('\n').lstrip()
    p = re.sub(r',+\s*$', '', p)  # strip trailing comma(s) — joiner re-adds exactly one
    m = re.search(r"id: '(net-\d+)'", p)
    if not m:
        sys.exit(f'ERROR: block without lesson id: {p[:80]!r}')
    lid = m.group(1)
    if lid in blocks:
        sys.exit(f'ERROR: duplicate block for {lid}')
    blocks[lid] = p

missing = [l for l in ORDER if l not in blocks]
extra = [k for k in blocks if k not in ORDER]
if missing or extra:
    sys.exit(f'ERROR: missing={missing} extra={extra}')

rebuilt = prelude
for lid in ORDER:
    rebuilt += '\n    // ' + '-' * 58 + '\n    ' + blocks[lid] + ','

new_text = head + '\n' + rebuilt + tail
open(PATH, 'w', encoding='utf-8').write(new_text)

# verify
order_now = re.findall(r"id: '(net-\d+)'", new_text)
assert order_now == ORDER, f'order mismatch: {order_now}'
print(f'OK — {len(order_now)} lessons in 6-level order:')
for i, lid in enumerate(order_now, 1):
    print(f'  {i:2d}. {lid}')
