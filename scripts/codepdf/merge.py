#!/usr/bin/env python3
"""Merge cover.pdf (Template 07) + body.pdf -> final deliverable."""
from pypdf import PdfReader, PdfWriter

A4_W, A4_H = 595.28, 841.89
HERE = '/home/z/my-project/scripts/codepdf'
COVER = f'{HERE}/cover.pdf'
BODY = f'{HERE}/body.pdf'
OUT = '/home/z/my-project/download/CyberRange-SOC-Complete-Code.pdf'


def normalize_page_to_a4(page, tol=0.1):
    box = page.mediabox
    w, h = float(box.width), float(box.height)
    if abs(w - A4_W) > tol or abs(h - A4_H) > tol:
        page.scale_to(A4_W, A4_H)
    return page


writer = PdfWriter()
cover_page = PdfReader(COVER).pages[0]
writer.add_page(normalize_page_to_a4(cover_page))
body = PdfReader(BODY)
# append() (not add_page) so the 137-entry outline tree is imported as well;
# body pages are ReportLab-native A4 already, so no scaling is needed for them.
writer.append(body)
writer.add_metadata({
    '/Title': 'CyberRange SOC Platform - Complete Source Code',
    '/Author': 'Z.ai',
    '/Creator': 'Z.ai',
    '/Producer': 'http://z.ai',
    '/Subject': 'Full first-party source code listing of the CyberRange SOC '
                'analyst training platform',
})
with open(OUT, 'wb') as f:
    writer.write(f)
print('MERGED', OUT, 'pages:', len(body.pages) + 1)
