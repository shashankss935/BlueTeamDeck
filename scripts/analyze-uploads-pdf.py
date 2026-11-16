#!/usr/bin/env python3
"""Inventory the 4 uploaded study files: page counts, per-page text heads.
Saves extracted text to /home/z/my-project/tool-results/ for analysis."""
import os
import sys

UPLOAD = "/home/z/my-project/upload"
OUT = "/home/z/my-project/tool-results/file-analysis"
os.makedirs(OUT, exist_ok=True)

try:
    import fitz  # pymupdf
    HAVE_FITZ = True
except ImportError:
    HAVE_FITZ = False

try:
    from pypdf import PdfReader
    HAVE_PYPDF = True
except ImportError:
    HAVE_PYPDF = False

targets = [
    "ilovepdf_merged.pdf",
    "ilovepdf_merged (1).pdf",
]

def extract_pdf(path, name):
    txt_path = os.path.join(OUT, name.replace(".pdf", ".txt"))
    if HAVE_FITZ:
        doc = fitz.open(path)
        n = doc.page_count
        parts = []
        for i in range(n):
            parts.append(f"\n===== PAGE {i+1} =====\n" + doc[i].get_text())
        doc.close()
    elif HAVE_PYPDF:
        r = PdfReader(path)
        n = len(r.pages)
        parts = []
        for i, p in enumerate(r.pages):
            parts.append(f"\n===== PAGE {i+1} =====\n" + (p.extract_text() or ""))
    else:
        print("NO PDF LIBRARY AVAILABLE")
        return None
    with open(txt_path, "w", encoding="utf-8") as f:
        f.write("".join(parts))
    return n, txt_path

for t in targets:
    p = os.path.join(UPLOAD, t)
    if not os.path.exists(p):
        print(f"MISSING: {t}")
        continue
    res = extract_pdf(p, t)
    if res:
        n, txt = res
        size = os.path.getsize(txt)
        print(f"{t}: {n} pages, text {size} chars -> {txt}")
