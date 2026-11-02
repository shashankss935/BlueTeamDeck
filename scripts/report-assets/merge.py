#!/usr/bin/env python3
"""Merge cover + body into the final report PDF, normalized to A4."""
from pypdf import PdfReader, PdfWriter
import os

HERE = os.path.dirname(os.path.abspath(__file__))
A4_W, A4_H = 595.28, 841.89

def normalize(page):
    w, h = float(page.mediabox.width), float(page.mediabox.height)
    if abs(w - A4_W) > 0.1 or abs(h - A4_H) > 0.1:
        page.scale_to(A4_W, A4_H)
    return page

writer = PdfWriter()
writer.add_page(normalize(PdfReader(os.path.join(HERE, 'cover.pdf')).pages[0]))
for p in PdfReader(os.path.join(HERE, 'body.pdf')).pages:
    writer.add_page(normalize(p))
writer.add_metadata({
    '/Title': 'CyberRange SOC - Complete Project and Technology Report',
    '/Author': 'Z.ai',
    '/Creator': 'Z.ai',
    '/Subject': 'Complete project and technology report: stack, architecture, features, data model, QA and run guide',
})
out = '/home/z/my-project/download/CyberRange-SOC-Project-Report.pdf'
with open(out, 'wb') as f:
    writer.write(f)
print('merged:', out, '| pages:', len(writer.pages))
