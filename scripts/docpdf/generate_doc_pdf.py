#!/usr/bin/env python3
"""CyberRange SOC — Complete Platform Documentation (body PDF builder).
Pipeline: ReportLab body (this script) + Template 07 cover (html2poster.js)
merged by merge_final.py."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from doc_lib import (S, toc_l0, toc_l1, para, DocDocTemplate, paint_begin,
                     paint_end, BodyStartMarker, MARGIN, PAGE_W, PAGE_H,
                     DOC_TITLE, Paragraph, Spacer, PageBreak, TableOfContents,
                     A4)
import content_a, content_b, content_c

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body.pdf')


def main():
    doc = DocDocTemplate(
        OUT, pagesize=A4,
        leftMargin=MARGIN, rightMargin=MARGIN,
        topMargin=MARGIN, bottomMargin=MARGIN,
        title=DOC_TITLE, author='Z.ai', creator='Z.ai',
        subject='Complete documentation of the CyberRange SOC analyst '
                'training platform: every view with working screenshots, '
                'architecture, API, schema and code.')

    frame_kwargs = dict(leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
    from reportlab.platypus.frames import Frame
    from reportlab.platypus.doctemplate import PageTemplate
    frame = Frame(MARGIN, MARGIN, PAGE_W - 2 * MARGIN, PAGE_H - 2 * MARGIN, **frame_kwargs)
    doc.addPageTemplates([PageTemplate(id='page', frames=[frame],
                                       onPage=paint_begin,
                                       onPageEnd=paint_end)])

    story = []

    # ---- front matter: TOC (roman pages) ----
    story.append(Paragraph('<b>Table of Contents</b>', S['tocH']))
    story.append(para('Every screen, every subsystem, the code behind them — '
                      'one guided tour of the working product.', 'tocSub'))
    toc = TableOfContents()
    toc.levelStyles = [toc_l0, toc_l1]
    toc.dotsMinLevel = 0
    story.append(toc)
    # Marker draws on the LAST front-matter page, so the first body page
    # is bsp+1 and both the footer and the TOC numbers read arabic 1 there.
    story.append(BodyStartMarker())
    story.append(PageBreak())

    # ---- body (arabic pages start here) ----
    content_a.build(story)
    content_b.build(story)
    content_c.build(story)

    doc.multiBuild(story)
    print('body.pdf built OK')


if __name__ == '__main__':
    main()
