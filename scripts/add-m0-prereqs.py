#!/usr/bin/env python3
"""Prepend the right m0-* revision lesson to each specialist's FIRST lesson prereqs."""
fixes = [
    ("src/lib/soc/academy-enrich-net.ts", "'net-01': {", "m0-04"),
    ("src/lib/soc/academy-enrich-cloud.ts", "'cloud-01': {", "m0-05"),
    ("src/lib/soc/academy-enrich-det.ts", "'det-01': {", "m0-06"),
    ("src/lib/soc/academy-enrich-cti.ts", "'cti-01': {", "m0-03"),
]
for f, anchor, m0 in fixes:
    s = open(f).read()
    i = s.find(anchor)
    assert i != -1, f
    j = s.find('prereqs: [', i)
    assert j != -1, f
    k = s.find(']', j)
    assert k != -1
    old_list = s[j:k+1]
    new_list = old_list.replace('prereqs: [', "prereqs: ['" + m0 + "', ", 1)
    s = s.replace(old_list, new_list, 1)
    open(f, 'w').write(s)
    print(f'{f}: {m0} prepended')
