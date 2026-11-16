#!/usr/bin/env python3
"""Extract slide text from merged_presentation_choladeck.pptx and the
XLSX investigation template; dump to tool-results for analysis."""
import os, sys, json
from pptx import Presentation

OUT = "/home/z/my-project/tool-results/file-analysis"
os.makedirs(OUT, exist_ok=True)

# ---------- PPTX ----------
pptx_path = "/home/z/my-project/upload/merged_presentation_choladeck.pptx"
prs = Presentation(pptx_path)
lines = []
lines.append(f"TOTAL SLIDES: {len(prs.slides)}")
for i, slide in enumerate(prs.slides, 1):
    texts = []
    for shape in slide.shapes:
        if shape.has_text_frame:
            t = "\n".join(p.text for p in shape.text_frame.paragraphs if p.text.strip())
            if t.strip():
                texts.append(t)
        if shape.has_table:
            tbl = shape.table
            for row in tbl.rows:
                cells = [c.text.strip() for c in row.cells]
                texts.append(" | ".join(cells))
    lines.append(f"\n===== SLIDE {i} =====")
    lines.append("\n".join(texts) if texts else "(no text — image/graphic slide)")
with open(os.path.join(OUT, "choladeck-slides.txt"), "w") as f:
    f.write("\n".join(lines))
print(f"pptx: {len(prs.slides)} slides -> choladeck-slides.txt")

# ---------- XLSX ----------
import openpyxl
xlsx_path = "/home/z/my-project/upload/Data Exfiltration Alert Investigation sample template (1).xlsx"
wb = openpyxl.load_workbook(xlsx_path, data_only=False)
xl = []
xl.append(f"SHEETS: {wb.sheetnames}")
for ws in wb.worksheets:
    xl.append(f"\n===== SHEET: {ws.title} (dims {ws.dimensions}, {ws.max_row}r x {ws.max_column}c) =====")
    for row in ws.iter_rows(min_row=1, max_row=min(ws.max_row, 80)):
        vals = [("" if c.value is None else str(c.value).replace("\n", "\\n")) for c in row]
        if any(v.strip() for v in vals):
            xl.append(" | ".join(vals).rstrip(" |"))
with open(os.path.join(OUT, "xlsx-template.txt"), "w") as f:
    f.write("\n".join(xl))
print(f"xlsx: {wb.sheetnames} -> xlsx-template.txt")
