# -*- coding: utf-8 -*-
"""CyberRange SOC - Complete Technical Project Book generator (ReportLab body).
Pipeline per pdf skill report brief: body PDF here -> cover PDF via html2poster.js
-> pypdf merge. Palette: Template 07 'Crystal Blue' fixed body palette (cover.md),
which satisfies the one-color-family rule for this document.
"""
import os, sys, hashlib

SKILL = '/home/z/my-project/skills/pdf'
sys.path.insert(0, os.path.join(SKILL, 'scripts'))
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT, TA_CENTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, PageBreak,
                                Table, TableStyle, KeepTogether, CondPageBreak,
                                Image, HRFlowable)
from reportlab.platypus.tableofcontents import TableOfContents
from PIL import Image as PILImage

# ------------------------------------------------------------------ fonts
FONT_DIR = '/usr/share/fonts'
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold',
                   italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')
registerFontFamily('DejaVuSans', normal='DejaVuSans', bold='DejaVuSans')
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
from pdf import install_font_fallback
install_font_fallback()

# ------------------------------------------------------- Template 07 palette
PAGE_BG      = colors.HexColor('#f5f8fc')   # XL
SECTION_BG   = colors.HexColor('#edf2f9')   # XL
CARD_BG      = colors.HexColor('#e4ecf5')   # L
TABLE_STRIPE = colors.HexColor('#eef3fa')   # L
HEADER_FILL  = colors.HexColor('#1a4a7a')   # M
BORDER       = colors.HexColor('#c0d0e2')   # S
ACCENT       = colors.HexColor('#2d7ab3')   # XS
TEXT_PRIMARY = colors.HexColor('#142840')
TEXT_MUTED   = colors.HexColor('#5a7a96')
TABLE_HEADER_COLOR = HEADER_FILL
TABLE_ROW_EVEN     = colors.white
TABLE_ROW_ODD      = TABLE_STRIPE

# ------------------------------------------------------------------ layout
MARGIN = 0.9 * inch                       # symmetric
PAGE_W, PAGE_H = A4
AVAIL = PAGE_W - 2 * MARGIN               # ~465.7 pt
AVAIL_H = PAGE_H - 2 * MARGIN
H1_ORPHAN = AVAIL_H * 0.25

DOC_TITLE = 'CyberRange SOC Simulator - Complete Technical Project Book'

# ------------------------------------------------------------------ styles
S = {}
S['body'] = ParagraphStyle('Body', fontName='FreeSerif', fontSize=10.5, leading=17,
                           alignment=TA_JUSTIFY, textColor=TEXT_PRIMARY,
                           spaceBefore=0, spaceAfter=9)
S['h1'] = ParagraphStyle('H1', fontName='FreeSerif', fontSize=22, leading=27,
                         textColor=HEADER_FILL, spaceBefore=18, spaceAfter=4)
S['h2'] = ParagraphStyle('H2', fontName='FreeSerif', fontSize=15, leading=20,
                         textColor=TEXT_PRIMARY, spaceBefore=14, spaceAfter=7)
S['h3'] = ParagraphStyle('H3', fontName='FreeSerif', fontSize=11.5, leading=16,
                         textColor=TEXT_PRIMARY, spaceBefore=10, spaceAfter=6)
S['bullet'] = ParagraphStyle('Bullet', parent=S['body'], alignment=TA_LEFT,
                             leftIndent=16, bulletIndent=3, spaceAfter=5,
                             bulletFontName='FreeSerif')
S['num'] = ParagraphStyle('Num', parent=S['body'], alignment=TA_LEFT,
                          leftIndent=20, bulletIndent=3, spaceAfter=5,
                          bulletFontName='FreeSerif')
S['code'] = ParagraphStyle('Code', fontName='DejaVuSans', fontSize=8, leading=11.6,
                           alignment=TA_LEFT, textColor=TEXT_PRIMARY, spaceAfter=0)
S['caption'] = ParagraphStyle('Caption', fontName='FreeSerif', fontSize=8.5, leading=12,
                              alignment=TA_CENTER, textColor=TEXT_MUTED,
                              spaceBefore=3, spaceAfter=6)
S['th'] = ParagraphStyle('TH', fontName='FreeSerif', fontSize=9.2, leading=12.5,
                         textColor=colors.white, alignment=TA_LEFT)
S['td'] = ParagraphStyle('TD', fontName='FreeSerif', fontSize=9.2, leading=12.5,
                         textColor=TEXT_PRIMARY, alignment=TA_LEFT)
S['stat'] = ParagraphStyle('Stat', fontName='FreeSerif', fontSize=21, leading=25,
                           textColor=ACCENT, alignment=TA_CENTER)
S['statlabel'] = ParagraphStyle('StatLabel', fontName='FreeSerif', fontSize=9, leading=13,
                                textColor=TEXT_MUTED, alignment=TA_CENTER)
S['toc_title'] = ParagraphStyle('TocTitle', fontName='FreeSerif', fontSize=20, leading=26,
                                textColor=HEADER_FILL, spaceAfter=14)
S['quote'] = ParagraphStyle('Quote', parent=S['body'], leftIndent=24, alignment=TA_LEFT)

toc_l0 = ParagraphStyle('TOC0', fontName='FreeSerif', fontSize=11.5, leading=19,
                        textColor=TEXT_PRIMARY, leftIndent=6)
toc_l1 = ParagraphStyle('TOC1', fontName='FreeSerif', fontSize=10, leading=15,
                        textColor=TEXT_MUTED, leftIndent=24)

# ------------------------------------------------------------ doc template
class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))
            try:
                self.canv.addOutlineEntry(text, key, level, 0)
            except Exception:
                pass

def heading(text, style, level):
    key = 'h_' + hashlib.md5(text.encode()).hexdigest()[:8]
    p = Paragraph('<a name="%s"/><b>%s</b>' % (key, text), style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

# ------------------------------------------------------------ block render
def esc(t):
    return t.replace('&', '&').replace('<', '<').replace('>', '>')

def make_table(header, rows, ratios, avail=AVAIL):
    widths = [r * avail for r in ratios]
    scale = avail / sum(widths)
    widths = [w * scale for w in widths]
    data = [[Paragraph('<b>%s</b>' % h, S['th']) for h in header]]
    for row in rows:
        data.append([Paragraph(c, S['td']) for c in row])
    t = Table(data, colWidths=widths, repeatRows=1, hAlign='CENTER')
    style = [
        ('BACKGROUND', (0, 0), (-1, 0), TABLE_HEADER_COLOR),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]
    for i in range(1, len(data)):
        style.append(('BACKGROUND', (0, i), (-1, i),
                      TABLE_ROW_EVEN if i % 2 == 1 else TABLE_ROW_ODD))
    t.setStyle(TableStyle(style))
    return t

def make_code(text):
    body = esc(text).replace(' ', '\u00a0').replace('\n', '<br/>')
    p = Paragraph(body, S['code'])
    t = Table([[p]], colWidths=[AVAIL - 4], hAlign='CENTER')
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), SECTION_BG),
        ('LINEBEFORE', (0, 0), (0, -1), 2.5, ACCENT),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
    ]))
    return t

def make_callout(big, label):
    t = Table([[Paragraph('<b>%s</b>' % big, S['stat'])],
               [Paragraph(label, S['statlabel'])]], colWidths=[300])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), CARD_BG),
        ('BOX', (0, 0), (-1, -1), 1, ACCENT),
        ('TOPPADDING', (0, 0), (-1, 0), 10),
        ('BOTTOMPADDING', (0, 1), (-1, 1), 10),
        ('TOPPADDING', (0, 1), (-1, 1), 2),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
        ('LEFTPADDING', (0, 0), (-1, -1), 14),
        ('RIGHTPADDING', (0, 0), (-1, -1), 14),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    t.hAlign = 'CENTER'
    return t

def make_img(path, width_pt, caption):
    full = os.path.join(HERE, path)
    pil = PILImage.open(full)
    ow, oh = pil.size
    ratio = min(width_pt / ow, (PAGE_H * 0.42) / oh, 1.0)
    img = Image(full, width=ow * ratio, height=oh * ratio)
    img.hAlign = 'CENTER'
    cap = Paragraph(esc(caption), S['caption'])
    return [Spacer(1, 12), KeepTogether([img, Spacer(1, 6), cap]), Spacer(1, 10)]

def render_blocks(blocks, story):
    ch = 0
    sub = 0
    i = 0
    while i < len(blocks):
        b = blocks[i]
        kind = b[0]
        if kind == 'h1':
            title = b[1]
            if title.startswith('Appendix'):
                numbered = title
            else:
                ch += 1
                sub = 0
                numbered = 'Chapter %d — %s' % (ch, title)
            story.append(CondPageBreak(H1_ORPHAN))
            story.append(KeepTogether([
                heading(numbered, S['h1'], 0),
                HRFlowable(width='100%', color=ACCENT, thickness=1.2,
                           spaceBefore=2, spaceAfter=12),
            ]))
        elif kind == 'h2':
            sub += 1
            numbered = '%d.%d %s' % (ch, sub, b[1])
            nxt = blocks[i + 1] if i + 1 < len(blocks) else None
            h = heading(numbered, S['h2'], 1)
            if nxt and nxt[0] == 'p':
                story.append(KeepTogether([h, Paragraph(nxt[1], S['body'])]))
                i += 1
            else:
                story.append(h)
        elif kind == 'h3':
            story.append(heading(b[1], S['h3'], 1))
        elif kind == 'p':
            story.append(Paragraph(b[1], S['body']))
        elif kind == 'bullet':
            for item in b[1]:
                story.append(Paragraph(item, S['bullet'], bulletText='\u2022'))
            story.append(Spacer(1, 5))
        elif kind == 'num':
            for n, item in enumerate(b[1], 1):
                story.append(Paragraph(item, S['num'], bulletText='%d.' % n))
            story.append(Spacer(1, 5))
        elif kind == 'table':
            _, header, rows, ratios, caption = b
            story.append(Spacer(1, 10))
            story.append(make_table(header, rows, ratios))
            story.append(Spacer(1, 4))
            story.append(Paragraph(esc(caption), S['caption']))
            story.append(Spacer(1, 10))
        elif kind == 'code':
            story.append(Spacer(1, 8))
            story.append(make_code(b[1]))
            story.append(Spacer(1, 10))
        elif kind == 'callout':
            story.append(Spacer(1, 10))
            story.append(KeepTogether([make_callout(b[1], b[2])]))
            story.append(Spacer(1, 12))
        elif kind == 'quote':
            story.append(Paragraph('<i>%s</i>' % b[1], S['quote']))
        elif kind == 'img':
            story.extend(make_img(b[1], b[2], b[3]))
        i += 1

# ------------------------------------------------------------ page painter
def on_page(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(PAGE_BG)
    canvas.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)
    # header
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, PAGE_H - 40, 'CYBERANGE SOC - COMPLETE TECHNICAL PROJECT BOOK')
    canvas.setStrokeColor(ACCENT)
    canvas.setLineWidth(1.2)
    canvas.line(MARGIN, PAGE_H - 46, PAGE_W - MARGIN, PAGE_H - 46)
    # footer
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, 34, 'Repository-verified edition - November 2026')
    canvas.drawRightString(PAGE_W - MARGIN, 34, str(doc.page))
    canvas.restoreState()

# -------------------------------------------------------------------- build
def main():
    from content_a import CONTENT_A
    from content_b import CONTENT_B

    out = os.path.join(HERE, 'body.pdf')
    doc = TocDocTemplate(out, pagesize=A4,
                         leftMargin=MARGIN, rightMargin=MARGIN,
                         topMargin=MARGIN + 6, bottomMargin=MARGIN - 8,
                         title=DOC_TITLE, author='Z.ai', creator='Z.ai',
                         subject='End-to-end technical project book for the CyberRange SOC training simulator')
    story = []
    story.append(Paragraph('<b>Table of Contents</b>', S['toc_title']))
    toc = TableOfContents()
    toc.levelStyles = [toc_l0, toc_l1]
    story.append(toc)
    story.append(PageBreak())
    render_blocks(CONTENT_A, story)
    render_blocks(CONTENT_B, story)
    doc.multiBuild(story, onFirstPage=on_page, onLaterPages=on_page)
    print('body.pdf built, pages:', doc.page)

if __name__ == '__main__':
    main()
