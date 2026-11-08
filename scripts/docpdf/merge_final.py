#!/usr/bin/env python3
"""Merge cover.pdf (html2poster.js output) + body.pdf -> final deliverable."""
from pypdf import PdfReader, PdfWriter

A4_W, A4_H = 595.28, 841.89
HERE = '/home/z/my-project/scripts/docpdf'
OUT = '/home/z/my-project/download/CyberRange-SOC-Complete-Documentation.pdf'


def normalize(page):
    w, h = float(page.mediabox.width), float(page.mediabox.height)
    if abs(w - A4_W) > 0.1 or abs(h - A4_H) > 0.1:
        page.scale_to(A4_W, A4_H)
    return page


def main():
    writer = PdfWriter()
    writer.add_page(normalize(PdfReader(f'{HERE}/cover.pdf').pages[0]))
    for p in PdfReader(f'{HERE}/body.pdf').pages:
        writer.add_page(normalize(p))
    writer.add_metadata({
        '/Title': 'CyberRange SOC - Complete Platform Documentation',
        '/Author': 'Z.ai', '/Creator': 'Z.ai',
        '/Subject': 'Every view with working screenshots, architecture, API, '
                    'database schema and the code of the SOC analyst training platform.',
    })
    with open(OUT, 'wb') as f:
        writer.write(f)
    print('merged ->', OUT, len(writer.pages), 'pages')


if __name__ == '__main__':
    main()
