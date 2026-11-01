#!/usr/bin/env python3
"""Post-process report docx: patch footer PAGE fields with explicit
format switches (WPS compat) and strip empty <w:pgNumType/>."""
import re, sys, zipfile, shutil

path = sys.argv[1]
tmp = path + ".tmp"

zin = zipfile.ZipFile(path)
names = zin.namelist()
doc = zin.read("word/document.xml").decode("utf-8")
rels = zin.read("word/_rels/document.xml.rels").decode("utf-8")

relmap = dict(re.findall(r'<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"', rels))

plan = {}  # footer part name -> fmt
for sect in re.findall(r"<w:sectPr[^>]*>.*?</w:sectPr>", doc, re.S):
    m = re.search(r'<w:pgNumType[^>]*w:fmt="([^"]+)"', sect)
    fmt = m.group(1) if m else None
    for rid in re.findall(r'<w:footerReference[^>]*r:id="([^"]+)"', sect):
        target = relmap.get(rid)
        if target:
            plan["word/" + target.lstrip("/")] = fmt

doc2 = doc.replace("<w:pgNumType/>", "")

# --- TOC dedup: the placeholder script leaves an empty-result hyperlink
# duplicate of the first entry inside the paragraph that opens the TOC
# field. Remove ONLY that hyperlink, keep the field runs. ---
def para_texts(pxml):
    return re.findall(r"<w:t[^>]*>([^<]*)</w:t>", pxml)

para_spans = [(m.start(), m.end()) for m in re.finditer(r"<w:p\b.*?</w:p>", doc2, re.S)]
toc_spans = [(a, b) for a, b in para_spans if 'w:pStyle w:val="TOC' in doc2[a:b]]
removed = None
for i in range(len(toc_spans) - 1):
    a1, b1 = toc_spans[i]
    a2, b2 = toc_spans[i + 1]
    p1 = doc2[a1:b1]
    if "<w:instrText" not in p1 or "<w:hyperlink" not in p1:
        continue
    hl = re.search(r"<w:hyperlink.*?</w:hyperlink>", p1, re.S)
    if not hl:
        continue
    ht = para_texts(hl.group(0))
    t2 = para_texts(doc2[a2:b2])
    if ht and t2 and ht[0] == t2[0]:
        doc2 = doc2[:a1] + p1[: hl.start()] + p1[hl.end():] + doc2[b1:]
        removed = ht[0]
        break
print("TOC dedup:", ("removed hyperlink duplicate of " + repr(removed)) if removed else "nothing to remove")

zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)
for n in names:
    data = zin.read(n)
    if n == "word/document.xml":
        data = doc2.encode("utf-8")
    elif n in plan:
        fmt = plan[n]
        switch = "ROMAN" if fmt == "upperRoman" else "arabic"
        x = data.decode("utf-8")
        x = re.sub(
            r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
            lambda m: m.group(1) + " PAGE \\* " + switch + " \\* MERGEFORMAT " + m.group(2),
            x,
        )
        data = x.encode("utf-8")
    zout.writestr(n, data)
zout.close()
zin.close()
shutil.move(tmp, path)
print("footer plan:", plan)
print("patched OK")
