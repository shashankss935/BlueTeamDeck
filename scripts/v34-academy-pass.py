#!/usr/bin/env python3
"""v34 academy pass: structural amber -> cobalt azure.
Semantic ambers survive: L2 level ink, quiz retry/hints, key-takeaway
and field-tips callouts, certification gold, lab difficulty tones."""
import re, pathlib

p = pathlib.Path('/home/z/my-project/src/components/soc/academy-view.tsx')
s = p.read_text()
orig = s

# inline code + section headers + structural accents -> azure family
repl = [
    # inline code in lesson prose
    ("text-[12px] text-amber-300\">$1</code>", "text-[12px] text-sky-300\">$1</code>"),
    # lesson step headers
    ("text-amber-300/90\" dangerouslySetInnerHTML", "text-cyan-300/90\" dangerouslySetInnerHTML"),
    # prose bullet dots
    ("bg-amber-400/70", "bg-cyan-400/70"),
    # progress ring stroke
    ("stroke-amber-400 transition-all", "stroke-cyan-400 transition-all"),
    # quiz submit CTA
    ("className=\"h-8 bg-amber-500 px-3 text-[11px] font-bold text-black hover:bg-amber-400\"",
     "className=\"h-8 bg-cyan-500 px-3 text-[11px] font-bold text-zinc-950 hover:bg-cyan-400\""),
    # module header wash + track code chip
    ("from-amber-500/[0.07] to-transparent", "from-cyan-500/[0.07] to-transparent"),
    ("text-[10px] font-bold text-amber-300\">{track.code}", "text-[10px] font-bold text-cyan-300\">{track.code}"),
    ("text-amber-400\" />", "text-cyan-400\" />"),           # CheckCircle2 + Target + Compass + FileSignature + ListChecks icons
    # current module highlight
    ("isCurrent ? 'bg-amber-500/15 ring-1 ring-inset ring-amber-500/40'", "isCurrent ? 'bg-cyan-500/15 ring-1 ring-inset ring-cyan-500/40'"),
    ("fill-current text-amber-400", "fill-current text-cyan-400"),
    ("isCurrent ? 'font-semibold text-amber-200'", "isCurrent ? 'font-semibold text-cyan-200'"),
    # exam card hovers
    ("group-hover:text-amber-200", "group-hover:text-cyan-200"),
    ("group-hover:text-amber-300", "group-hover:text-cyan-300"),
    ("hover:border-amber-500/40 hover:text-amber-300", "hover:border-cyan-500/40 hover:text-cyan-300"),
    ("hover:border-amber-500/40\"", "hover:border-cyan-500/40\""),
    # course navigator + step numbers
    ("text-amber-300/90\">{track.code}", "text-cyan-300/90\">{track.code}"),
    ("text-amber-500/80\">{String(si + 1)", "text-cyan-500/80\">{String(si + 1)"),
    # start / resume / exam CTAs
    ("className=\"h-8 bg-amber-500 text-xs font-bold text-black hover:bg-amber-400\"",
     "className=\"h-8 bg-cyan-500 text-xs font-bold text-zinc-950 hover:bg-cyan-400\""),
    ("className=\"h-auto justify-start bg-amber-500 p-3 text-xs font-bold text-black hover:bg-amber-400\"",
     "className=\"h-auto justify-start bg-cyan-500 p-3 text-xs font-bold text-zinc-950 hover:bg-cyan-400\""),
    ("className=\"mt-4 h-10 w-full bg-amber-500 text-sm font-bold text-black hover:bg-amber-400\"",
     "className=\"mt-4 h-10 w-full bg-cyan-500 text-sm font-bold text-zinc-950 hover:bg-cyan-400\""),
    # score review filter active state
    ("'border-amber-500/50 text-amber-300'", "'border-cyan-500/50 text-cyan-300'"),
]

for old, new in repl:
    if old.startswith("text-[12px]"):
        s = s.replace("text-[12px] text-amber-300", "text-[12px] text-sky-300")
    else:
        s = s.replace(old, new)

p.write_text(s)
import subprocess
print(subprocess.run(['grep', '-c', 'amber', str(p)], capture_output=True, text=True).stdout.strip(), 'amber references remain (semantic ones)')
print('changed:', orig != s)
