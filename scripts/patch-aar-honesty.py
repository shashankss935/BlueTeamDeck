#!/usr/bin/env python3
"""v222 P0-8: AAR Accuracy + shift score zero-data honesty (display only)."""
p = '/home/z/my-project/src/components/soc/aar-view.tsx'
data = open(p, 'rb').read()

old = "            <Stat label=\"Accuracy\" value={`${h.accuracy}%`} accent />".encode('utf-8')
new = (
    "            {/* v222 P0-8: 0 triaged = NO DATA, never a failing 0% */}\n"
    "            {h.triaged > 0\n"
    "              ? <Stat label=\"Accuracy\" value={`${h.accuracy}%`} accent />\n"
    "              : <Stat label=\"Accuracy\" value=\"\u2014\" />}\n"
    "            {h.triaged > 0 ? null : (\n"
    "              <span className=\"col-span-2 text-[10px] text-[#526579] sm:col-span-3 lg:col-span-6\">No scored decisions yet \u2014 accuracy and the shift score appear after your first classification.</span>\n"
    "            )}"
).encode('utf-8')
assert data.count(old) == 1, 'AAR accuracy stat not found'
data = data.replace(old, new)
open(p, 'wb').write(data)
print('AAR accuracy honesty wired')
