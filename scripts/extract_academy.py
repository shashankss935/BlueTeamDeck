#!/usr/bin/env python3
"""
Extract the ACADEMY curriculum object from cybershield-soc-simulator.html
and convert it into a TypeScript module for the CyberRange SOC app.

Pipeline:
1. Slice the `const ACADEMY = {...}` data block out of the HTML.
2. Evaluate it with Node to get clean JSON (handles quotes/backticks/escapes).
3. Convert lesson sections (rich HTML) to markdown-lite the CyberRange
   Markdown renderer already supports.
4. Emit src/lib/soc/academy-tracks.ts with fully-escaped TS string literals.
"""
import json, re, subprocess, html as htmlmod

HTML = "/home/z/my-project/download/cybershield-soc-simulator.html"
OUT_TS = "/home/z/my-project/src/lib/soc/academy-tracks.ts"

src = open(HTML, encoding="utf-8").read()

# ---- 1. slice the object literal ----
start = src.index("const ACADEMY = {")
end_marker = "\n};"
end = src.index(end_marker, src.index("glossary:[", start)) + len(end_marker)
block = src[start:end]

# ---- 2. evaluate with node ----
js = "/tmp/academy_obj.js"
open(js, "w", encoding="utf-8").write(
    block.replace("const ACADEMY =", "var ACADEMY =")
    + "\nconsole.log(JSON.stringify(ACADEMY));\n"
)
raw = subprocess.run(["node", js], capture_output=True, text=True, check=True).stdout
data = json.loads(raw)

# ---- 3. HTML -> markdown-lite conversion ----
def tag_to_md(s: str) -> str:
    s = re.sub(r"<\s*br\s*/?\s*>", "\n", s, flags=re.I)
    s = re.sub(r"<\s*/?\s*p[^>]*>", "\n\n", s, flags=re.I)
    s = re.sub(r"<\s*b\b[^>]*>(.*?)<\s*/\s*b\s*>", r"**\1**", s, flags=re.I | re.S)
    s = re.sub(r"<\s*strong\b[^>]*>(.*?)<\s*/\s*strong\s*>", r"**\1**", s, flags=re.I | re.S)
    s = re.sub(r"<\s*i\b[^>]*>(.*?)<\s*/\s*i\s*>", r"**\1**", s, flags=re.I | re.S)
    s = re.sub(r"<\s*em\b[^>]*>(.*?)<\s*/\s*em\s*>", r"**\1**", s, flags=re.I | re.S)
    s = re.sub(r"<\s*code\b[^>]*>(.*?)<\s*/\s*code\s*>", r"`\1`", s, flags=re.I | re.S)
    s = re.sub(r"<[^>]+>", "", s)            # strip anything left
    s = htmlmod.unescape(s)
    s = re.sub(r"\n{3,}", "\n\n", s).strip()
    return s

def conv_quiz(items):
    return [
        {"q": q["q"], "options": q["opts"], "answer": q["a"], "explain": tag_to_md(q["why"])}
        for q in items
    ]

tracks_out = []
for tr in data["tracks"]:
    lessons = []
    for l in tr["lessons"]:
        sections = [{"h": h, "md": tag_to_md(body)} for h, body in l["secs"]]
        lessons.append({
            "id": l["id"], "title": l["title"], "mins": l["mins"],
            "sections": sections,
            "tips": [tag_to_md(t) for t in l.get("tips", [])],
            "quiz": conv_quiz(l["quiz"]),
        })
    tracks_out.append({
        "code": tr["code"], "name": tr["name"], "tier": tr["tier"],
        "blurb": tag_to_md(tr["blurb"]),
        "lessons": lessons, "exam": conv_quiz(tr["exam"]),
    })

glossary = [{"term": g["t"], "def": tag_to_md(g["d"])} for g in data["glossary"]]

# ---- 4. emit TypeScript ----
def lit(x) -> str:
    return json.dumps(x, ensure_ascii=False)

lines = []
lines.append("// ============================================================")
lines.append("// CyberRange SOC — Professional Academy tracks")
lines.append("// Merged from the CyberShield v3.6 curriculum:")
lines.append(f"//   {len(tracks_out)} tier tracks (SOC-100 -> SOC-501), "
             f"{sum(len(t['lessons']) for t in tracks_out)} lessons, "
             f"{sum(len(l['quiz']) for t in tracks_out for l in t['lessons'])} lesson-quiz questions, "
             f"{sum(len(t['exam']) for t in tracks_out)} exam questions, "
             f"{len(glossary)} glossary terms.")
lines.append("// ============================================================")
lines.append("")
lines.append("export interface TrackQuiz { q: string; options: string[]; answer: number; explain: string }")
lines.append("export interface TrackSection { h: string; md: string }")
lines.append("export interface TrackLesson { id: string; title: string; mins: number; sections: TrackSection[]; tips: string[]; quiz: TrackQuiz[] }")
lines.append("export interface AcademyTrack { code: string; name: string; tier: string; blurb: string; lessons: TrackLesson[]; exam: TrackQuiz[] }")
lines.append("export interface GlossaryTerm { term: string; def: string }")
lines.append("")
lines.append("// Pass margin: a certification exam is passed with total - EXAM_PASS_MARGIN correct answers.")
lines.append("export const EXAM_PASS_MARGIN = 1")
lines.append("")
lines.append("export const ACADEMY_TRACKS: AcademyTrack[] = [")

def emit_quiz(qs, indent):
    pad = " " * indent
    out = [pad + "["]
    for q in qs:
        out.append(pad + "  { q: " + lit(q["q"]) + ", options: " + lit(q["options"])
                   + ", answer: " + str(q["answer"]) + ", explain: " + lit(q["explain"]) + " },")
    out.append(pad + "],")
    return out

for t in tracks_out:
    lines.append("  {")
    lines.append("    code: " + lit(t["code"]) + ", name: " + lit(t["name"]) + ", tier: " + lit(t["tier"]) + ",")
    lines.append("    blurb: " + lit(t["blurb"]) + ",")
    lines.append("    lessons: [")
    for l in t["lessons"]:
        lines.append("      {")
        lines.append("        id: " + lit(l["id"]) + ", title: " + lit(l["title"]) + ", mins: " + str(l["mins"]) + ",")
        lines.append("        sections: [")
        for s in l["sections"]:
            lines.append("          { h: " + lit(s["h"]) + ", md: " + lit(s["md"]) + " },")
        lines.append("        ],")
        lines.append("        tips: " + lit(l["tips"]) + ",")
        lines.append("        quiz: [")
        for q in l["quiz"]:
            lines.append("          { q: " + lit(q["q"]) + ", options: " + lit(q["options"])
                         + ", answer: " + str(q["answer"]) + ", explain: " + lit(q["explain"]) + " },")
        lines.append("        ],")
        lines.append("      },")
    lines.append("    ],")
    lines.append("    exam: [")
    for q in t["exam"]:
        lines.append("      { q: " + lit(q["q"]) + ", options: " + lit(q["options"])
                     + ", answer: " + str(q["answer"]) + ", explain: " + lit(q["explain"]) + " },")
    lines.append("    ],")
    lines.append("  },")
lines.append("]")
lines.append("")
lines.append("export const FIELD_GLOSSARY: GlossaryTerm[] = [")
for g in glossary:
    lines.append("  { term: " + lit(g["term"]) + ", def: " + lit(g["def"]) + " },")
lines.append("]")
lines.append("")

open(OUT_TS, "w", encoding="utf-8").write("\n".join(lines))
print("wrote", OUT_TS)
print("tracks:", [t["code"] for t in tracks_out])
print("lessons:", sum(len(t["lessons"]) for t in tracks_out))
print("lesson-quiz Qs:", sum(len(l["quiz"]) for t in tracks_out for l in t["lessons"]))
print("exam Qs:", sum(len(t["exam"]) for t in tracks_out))
print("glossary terms:", len(glossary))
