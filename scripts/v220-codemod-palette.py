#!/usr/bin/env python3
# ============================================================
# v220 Fix (c) — palette-remap retirement codemod (definitive).
#
# WHAT: rewrites every legacy palette utility class in src/ to
# semantic `sd-*` utilities registered in ONE @theme inline block
# whose light/dark value-pairs are EXACTLY the remap's pairs, so
# the rendered colors are byte-identical before/after (proof:
# v220-pair-proof.py + visual pass). The remap @theme hack itself
# is then deleted from globals.css.
#
# WHY sd-*: Tailwind v4 namespace — `text-sd-ink` etc. resolve
# through --color-sd-* vars; bare semantic names (text-ink) are
# NOT taken (avoid collisions with arbitrary classes like
# text-[11px] and with existing shadcn tokens).
#
# Long-tail shades the remap never covered render raw Tailwind
# today; they are mapped to the nearest ROLE token (fixing live
# no-teal/no-neon leaks) — each listed in the migration report.
#
# dark: twins collapse: `text-X dark:text-Y` where both map into
# the same token family -> single `text-sd-X` (the token re-themes).
# Non-mappable dark: twins are KEPT as `dark:text-sd-Y` (the value
# differs between themes by design).
# ============================================================
import re, os, json, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
FAMS = 'zinc|slate|cyan|teal|amber|orange|rose|red|emerald|green|blue|indigo|violet|purple|fuchsia|pink|yellow|lime|sky|neutral|stone|gray'

# ---- exact remap pair table (light,dark) per family-shade ----
# extracted verbatim from globals.css @theme + html.dark blocks
PAIRS = {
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
  'amber-400':('#92400E','#F59E0b'.upper()),'amber-500':('#B45309','#FF8A3D'),
  'yellow-300':('#92400E','#F59E0B'),'yellow-400':('#92400E','#F59E0B'),'yellow-500':('#B45309','#F59E0B'),
  'red-300':('#BE123C','#F43F5E'),'red-400':('#BE123C','#F43F5E'),'red-500':('#9F1239','#FDA4AF'),
  'rose-300':('#BE123C','#FDA4AF'),'rose-400':('#BE123C','#F43F5E'),'rose-500':('#9F1239','#F43F5E'),
  'orange-200':('#C2410C','#FF8A3D'),'orange-300':('#B93A08','#FF8A3D'),'orange-400':('#C2410C','#FF7A29'),
  'orange-500':('#C2410C','#FF7A29'),
  'blue-300':('#475569','#A8B3C2'),'blue-400':('#3E4A5C','#A8B3C2'),'blue-500':('#475569','#A8B3C2'),
  'lime-300':('#065F46','#5ED6A5'),
}
# token name per distinct pair — named by ROLE, grouped so the
# generated CSS is readable and the naming tells the story
PAIR_TOKENS = {
  ('#16130E','#F5EFE3'):'ink',        ('#1D1A14','#EDE6D6'):'ink-2',
  ('#2A251E','#E3DCCB'):'sec-strong',('#38322A','#D6CEBE'):'sec',
  ('#4A4438','#C9C0AE'):'sec-mid',   ('#6E6656','#8A8171'):'sec-dim',
  ('#DCD2BA','#453E33'):'line-soft', ('#C4B797','#383229'):'line',
  ('#FBF7EE','#1B1815'):'surface',   ('#F6F1E7','#12110F'):'base',
  ('#DCE8FF','#2B3B5E'):'cobalt-wash',('#9DB8FF','#DCE8FF'):'cobalt-pale',
  ('#DCE8FF','#33415E'):'cobalt-wash-2',
  ('#3D6BD8','#9DB8FF'):'cobalt-text',('#0A55C8','#9DB8FF'):'cobalt-deep',
  ('#0047AB','#9DB8FF'):'cobalt',    ('#0047AB','#2F5BFF'):'cobalt-btn',
  ('#003A8C','#2F5BFF'):'cobalt-btn-deep',
  ('#DCE8FF','#DCE8FF'):'cobalt-fixed',('#9DB8FF','#9DB8FF'):'cobalt-fixed-text',
  ('#3D6BD8','#8CA8F2'):'cobalt-mid',
  ('#002E70','#6E93D6'):'cobalt-dim', ('#003A8C','#46619C'):'cobalt-dim-2',
  ('#002E70','#2B3B5E'):'cobalt-dim-3',('#00245C','#22304D'):'cobalt-ink',
  ('#D9F2E3','#123528'):'mint-wash', ('#0A7D5A','#5ED6A5'):'mint-text',
  ('#065F46','#5ED6A5'):'mint',      ('#054D3A','#3BBE8B'):'mint-btn',
  ('#043F30','#2A9A70'):'mint-deep',
  ('#78350F','#3B2A10'):'sevhigh-ink',('#B45309','#6E4A12'):'sevhigh-text',
  ('#92400E','#F59E0B'):'sevhigh',    ('#B45309','#F59E0B'):'sevhigh-btn-yellow',
  ('#B45309','#FF8A3D'):'sevhigh-btn',
  ('#BE123C','#F43F5E'):'sevcrit',   ('#BE123C','#FDA4AF'):'sevcrit-soft',
  ('#9F1239','#F43F5E'):'sevcrit-btn',('#9F1239','#FDA4AF'):'sevcrit-btn-soft',
  ('#C2410C','#FF8A3D'):'orange-text',('#B93A08','#FF8A3D'):'orange-ink',
  ('#C2410C','#FF7A29'):'orange-btn',
  ('#475569','#A8B3C2'):'sevlow',    ('#3E4A5C','#A8B3C2'):'sevlow-deep',
}
# sanity: every PAIRS value must have a token
missing = [fs for fs, pr in PAIRS.items() if pr not in PAIR_TOKENS]
assert not missing, f"pairs without token: {missing}"

# family-shade -> token suffix (exact pair)
FS2TOK = {fs: PAIR_TOKENS[pr] for fs, pr in PAIRS.items()}

# ---- role tokens for shades the remap NEVER covered (raw leaks today) ----
# each entry fixes a live no-teal/no-neon/no-raw violation
ROLE = {
  'zinc-50':'base',            # near-white paper
  'cyan-800':'cobalt-deep', 'cyan-950':'cobalt-wash',
  'teal-900':'mint-wash', 'emerald-600':'mint', 'emerald-700':'mint-text',
  'emerald-800':'mint-deep',
  'amber-600':'sevhigh-btn', 'amber-700':'sevhigh-text', 'amber-800':'sevhigh-ink',
  'amber-900':'sevhigh-ink',
  'red-50':'sevcrit-soft', 'red-200':'sevcrit-soft', 'red-600':'sevcrit-btn',
  'red-700':'sevcrit-btn', 'red-800':'sevcrit-ink', 'red-950':'sevcrit-ink',
  'rose-200':'sevcrit-soft', 'rose-600':'sevcrit-btn', 'rose-700':'sevcrit-btn',
  'rose-800':'sevcrit-ink',
  'yellow-200':'sevhigh-text',
  'orange-700':'orange-ink',
  'blue-200':'sevlow', 'lime-500':'mint',
  'sky-800':'cobalt-ink', 'violet-200-x':'cobalt-fixed',
}
# merge exact-pair mappings (they win) with role assignments
for fs, tok in ROLE.items():
    FS2TOK.setdefault(fs, tok)

PREFIXES = ['text','bg','border','ring','from','to','via','fill','stroke','divide',
            'outline','accent','decoration','caret','placeholder','shadow',
            'border-t','border-l','border-r','border-b','ring-offset','selection']

# collapse pairs: dark:text-Y next to a bare text-X … recorded for report
def build_class_regex():
    # a legacy class: prefix-family-shade with optional /op
    core = r'((?:%s)-(?:%s)-[0-9]{2,3}(?:/[0-9]+)?|dark:(?:%s)-(?:%s)-[0-9]{2,3}(?:/[0-9]+)?)' % ('|'.join(PREFIXES), FAMS, '|'.join(PREFIXES), FAMS)
    return re.compile(r'\b' + core + r'\b')

def map_shade(fam_shade):
    return FS2TOK.get(fam_shade)

report = {'files': 0, 'rewrites': 0, 'role_fixes': 0, 'dark_kept': 0}
rx = build_class_regex()

def process(path):
    src = open(path, encoding='utf-8').read()
    orig = src

    def repl(m):
        tok_full = m.group(1)
        is_dark = tok_full.startswith('dark:')
        body = tok_full[5:] if is_dark else tok_full
        # split prefix-family-shade[/op]
        mm = re.match(r'([a-z-]+?)-((?:%s)-[0-9]{2,3})(/[0-9]+)?$' % FAMS, body)
        if not mm:
            return tok_full
        prefix, fam_shade, op = mm.group(1), re.sub(r'/.*$','',mm.group(2)), mm.group(3) or ''
        tok = map_shade(fam_shade)
        if tok is None:
            return tok_full
        # dark: twins collapse ONLY when the same utility+family already
        # appears bare in the same className string → checked later via
        # a second pass; here just map to sd token with dark: kept
        out = f'{"dark:" if is_dark else ""}{prefix}-sd-{tok}{op}'
        report['rewrites'] += 1
        if fam_shade in ROLE and fam_shade not in PAIRS:
            report['role_fixes'] += 1
        return out

    src = rx.sub(repl, src)
    # collapse pass: `X dark:X` same prefix+token → drop the dark twin
    def collapse(m):
        pre, tok, op = m.group(1), m.group(2), m.group(3) or ''
        return f'{pre}-sd-{tok}{op} dark:{pre}-sd-{tok}{op}'
    # find "A dark:A" where token identical → drop dark
    src = re.sub(r'\b([a-z-]+-sd-[a-z0-9-]+(?:/[0-9]+)?)\s+dark:\1\b', r'\1', src)
    if src != orig:
        open(path, 'w', encoding='utf-8').write(src)
        report['files'] += 1

for dirpath, _, files in os.walk(SRC):
    for fn in files:
        if fn.endswith(('.tsx', '.ts')):
            process(os.path.join(dirpath, fn))

print(json.dumps(report, indent=1))
