#!/usr/bin/env python3
# v220 pair-proof: for every sd-* token, verify (light,dark) equals the
# original remap pair for every family-shade that mapped to it.
import re, sys

CODEMOD = {
  'zinc-100':'ink','zinc-200':'ink-2','zinc-300':'sec-strong','zinc-400':'sec',
  'zinc-500':'sec-mid','zinc-600':'sec-dim','zinc-700':'line-soft','zinc-800':'line',
  'zinc-900':'surface','zinc-950':'base',
  'cyan-100':'cobalt-wash','cyan-200':'cobalt-pale','cyan-300':'cobalt-text',
  'cyan-400':'cobalt-deep','cyan-500':'cobalt','cyan-600':'cobalt-btn',
  'cyan-700':'cobalt-btn-deep',
  'violet-200':'cobalt-fixed','violet-300':'cobalt-fixed-text','violet-400':'cobalt-mid',
  'violet-500':'cobalt','violet-600':'cobalt-btn-deep','violet-700':'cobalt-dim',
  'fuchsia-200':'cobalt-fixed','fuchsia-300':'cobalt-fixed-text','fuchsia-400':'cobalt-mid',
  'fuchsia-500':'cobalt','fuchsia-600':'cobalt-dim-2','fuchsia-700':'cobalt-dim-3',
  'fuchsia-800':'cobalt-ink',
  'sky-200':'cobalt-wash-2','sky-300':'cobalt-fixed-text','sky-400':'cobalt-text',
  'sky-500':'cobalt-deep','sky-600':'cobalt-btn',
  'teal-200':'mint-wash','teal-300':'mint-text','teal-400':'mint','teal-500':'mint',
  'teal-600':'mint-btn','teal-700':'mint-deep',
  'emerald-200':'mint-wash','emerald-300':'mint-text','emerald-400':'mint',
  'emerald-500':'mint',
  'amber-100':'sevhigh-ink','amber-200':'sevhigh-text','amber-300':'sevhigh',
  'amber-400':'sevhigh','amber-500':'sevhigh-btn',
  'yellow-300':'sevhigh','yellow-400':'sevhigh','yellow-500':'sevhigh-btn-yellow',
  'red-300':'sevcrit','red-400':'sevcrit','red-500':'sevcrit-btn-soft',
  'rose-300':'sevcrit-soft','rose-400':'sevcrit','rose-500':'sevcrit-btn',
  'orange-200':'orange-text','orange-300':'orange-ink','orange-400':'orange-btn',
  'orange-500':'orange-btn',
  'blue-300':'sevlow','blue-400':'sevlow-deep','blue-500':'sevlow',
  'lime-300':'mint',
}
# original remap pairs (from the pre-fix globals.css)
ORIG = {
 'zinc-100':('#16130E','#F5EFE3'),'zinc-200':('#1D1A14','#EDE6D6'),'zinc-300':('#2A251E','#E3DCCB'),
 'zinc-400':('#38322A','#D6CEBE'),'zinc-500':('#4A4438','#C9C0AE'),'zinc-600':('#6E6656','#8A8171'),
 'zinc-700':('#DCD2BA','#453E33'),'zinc-800':('#C4B797','#383229'),'zinc-900':('#FBF7EE','#1B1815'),
 'zinc-950':('#F6F1E7','#12110F'),
 'cyan-100':('#DCE8FF','#2B3B5E'),'cyan-200':('#9DB8FF','#DCE8FF'),'cyan-300':('#3D6BD8','#9DB8FF'),
 'cyan-400':('#0A55C8','#9DB8FF'),'cyan-500':('#0047AB','#9DB8FF'),'cyan-600':('#0047AB','#2F5BFF'),
 'cyan-700':('#003A8C','#2F5BFF'),
 'violet-200':('#DCE8FF','#DCE8FF'),'violet-300':('#9DB8FF','#9DB8FF'),'violet-400':('#3D6BD8','#8CA8F2'),
 'violet-500':('#0047AB','#9DB8FF'),'violet-600':('#003A8C','#2F5BFF'),'violet-700':('#002E70','#6E93D6'),
 'fuchsia-200':('#DCE8FF','#DCE8FF'),'fuchsia-300':('#9DB8FF','#9DB8FF'),'fuchsia-400':('#3D6BD8','#8CA8F2'),
 'fuchsia-500':('#0047AB','#9DB8FF'),'fuchsia-600':('#003A8C','#46619C'),'fuchsia-700':('#002E70','#2B3B5E'),
 'fuchsia-800':('#00245C','#22304D'),
 'sky-200':('#DCE8FF','#33415E'),'sky-300':('#9DB8FF','#9DB8FF'),'sky-400':('#3D6BD8','#9DB8FF'),
 'sky-500':('#0A55C8','#9DB8FF'),'sky-600':('#0047AB','#2F5BFF'),
 'teal-200':('#D9F2E3','#123528'),'teal-300':('#0A7D5A','#5ED6A5'),'teal-400':('#065F46','#5ED6A5'),
 'teal-500':('#065F46','#5ED6A5'),'teal-600':('#054D3A','#3BBE8B'),'teal-700':('#043F30','#2A9A70'),
 'emerald-200':('#D9F2E3','#123528'),'emerald-300':('#0A7D5A','#5ED6A5'),'emerald-400':('#065F46','#5ED6A5'),
 'emerald-500':('#065F46','#5ED6A5'),
 'amber-100':('#78350F','#3B2A10'),'amber-200':('#B45309','#6E4A12'),'amber-300':('#92400E','#F59E0B'),
 'amber-400':('#92400E','#F59E0B'),'amber-500':('#B45309','#FF8A3D'),
 'yellow-300':('#92400E','#F59E0B'),'yellow-400':('#92400E','#F59E0B'),'yellow-500':('#B45309','#F59E0B'),
 'red-300':('#BE123C','#F43F5E'),'red-400':('#BE123C','#F43F5E'),'red-500':('#9F1239','#FDA4AF'),
 'rose-300':('#BE123C','#FDA4AF'),'rose-400':('#BE123C','#F43F5E'),'rose-500':('#9F1239','#F43F5E'),
 'orange-200':('#C2410C','#FF8A3D'),'orange-300':('#B93A08','#FF8A3D'),'orange-400':('#C2410C','#FF7A29'),
 'orange-500':('#C2410C','#FF7A29'),
 'blue-300':('#475569','#A8B3C2'),'blue-400':('#3E4A5C','#A8B3C2'),'blue-500':('#475569','#A8B3C2'),
 'lime-300':('#065F46','#5ED6A5'),
}
# parse current globals.css token blocks
css = open('src/app/globals.css').read()
def parse_block(start_marker, end_text):
    i = css.index(start_marker)
    j = css.index(end_text, i)
    blk = css[i:j]
    return dict(re.findall(r'--color-sd-([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6});', blk))

# find the :root sd block and the html.dark sd block
root_pos = css.index('SIGNAL DESK SEMANTIC TOKENS')
after = css[root_pos:]
root_block = parse_block(':root {', 'html.dark {')
dark_block = parse_block('html.dark {', '/* ---- raw ink variables')

fails = 0
for fs, tok in CODEMOD.items():
    want = ORIG[fs]
    got = (root_block.get(tok), dark_block.get(tok))
    if got != want:
        print(f"MISMATCH {fs} -> sd-{tok}: want {want} got {got}")
        fails += 1
print(f"pair-proof: {len(CODEMOD)} mappings checked, {fails} mismatches")
sys.exit(1 if fails else 0)
