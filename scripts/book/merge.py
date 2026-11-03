# -*- coding: utf-8 -*-
"""Merge cover.pdf + body.pdf into the final book, normalized to A4."""
from pypdf import PdfReader, PdfWriter

A4_W, A4_H = 595.28, 841.89
HERE = '/home/z/my-project/scripts/book'
OUT = '/home/z/my-project/download/CyberRange-SOC-Project-Book.pdf'

def normalize(page):
    w, h = float(page.mediabox.width), float(page.mediabox.height)
    if abs(w - A4_W) > 0.5 or abs(h - A4_H) > 0.5:
        page.scale_to(A4_W, A4_H)
    return page

writer = PdfWriter()
writer.add_page(normalize(PdfReader(HERE + '/cover.pdf').pages[0]))
body = PdfReader(HERE + '/body.pdf')
# append() preserves the ReportLab outline (PDF bookmarks)
writer.append(body, import_outline=True)
# normalize body page sizes AFTER append (scale writer's copies)
for p in writer.pages[1:]:
    w, h = float(p.mediabox.width), float(p.mediabox.height)
    if abs(w - A4_W) > 0.5 or abs(h - A4_H) > 0.5:
        p.scale_to(A4_W, A4_H)
writer.add_metadata({
    '/Title': 'CyberRange SOC Simulator - Complete Technical Project Book',
    '/Author': 'Z.ai',
    '/Creator': 'Z.ai',
    '/Subject': 'End-to-end repository-verified technical book: architecture, scenario factory, grading engine, security review, tests, roadmap',
})
with open(OUT, 'wb') as f:
    writer.write(f)
print('merged ->', OUT, '| pages:', 1 + len(body.pages))
