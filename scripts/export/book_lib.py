# ============================================================
# CyberRange SOC — Course-book rendering library
# Shared by generate_books.py: fonts, palette (cover.md Template 07
# "Crystal Blue" fixed body palette), markdown-lite renderer that
# mirrors the app's academy-view Markdown component, quiz/lab/
# glossary builders, TOC doc template, page decorations and the
# HTML cover generator.
# ============================================================

import os
import re
import sys
import hashlib

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily, stringWidth
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle,
    KeepTogether, CondPageBreak, Preformatted, HRFlowable,
)
from reportlab.platypus.tableofcontents import TableOfContents

PDF_SKILL_DIR = '/home/z/my-project/skills/pdf'
FONT_DIR = '/usr/share/fonts'

# ---------------- fonts (skill-registered set only) ----------------
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans-Bold', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono-Bold.ttf'))

registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold',
                   italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')
registerFontFamily('DejaVuSans', normal='DejaVuSans', bold='DejaVuSans-Bold')

# automatic per-glyph fallback for any character FreeSerif lacks
sys.path.insert(0, os.path.join(PDF_SKILL_DIR, 'scripts'))
from pdf import install_font_fallback  # noqa: E402
install_font_fallback()

# ---------------- palette: cover.md Template 07 fixed body subset ----------------
PAGE_BG = colors.HexColor('#f5f8fc')
SECTION_BG = colors.HexColor('#edf2f9')
CARD_BG = colors.HexColor('#e4ecf5')
TABLE_STRIPE = colors.HexColor('#eef3fa')
HEADER_FILL = colors.HexColor('#1a4a7a')
BORDER = colors.HexColor('#c0d0e2')
ACCENT = colors.HexColor('#2d7ab3')
TEXT_PRIMARY = colors.HexColor('#142840')
TEXT_MUTED = colors.HexColor('#5a7a96')
CODE_COLOR = colors.HexColor('#0d3a5c')

TABLE_HEADER_COLOR = HEADER_FILL
TABLE_ROW_EVEN = colors.white
TABLE_ROW_ODD = TABLE_STRIPE

# ---------------- page geometry ----------------
MARGIN = 0.95 * inch
PAGE_W, PAGE_H = A4
AVAIL_W = PAGE_W - 2 * MARGIN
AVAIL_H = PAGE_H - 2 * MARGIN
H1_THRESHOLD = AVAIL_H * 0.25
MAX_KEEP_HEIGHT = PAGE_H * 0.4

# ---------------- styles ----------------
S = {}
S['h1'] = ParagraphStyle('BookH1', fontName='FreeSerif-Bold', fontSize=20, leading=25,
                         textColor=HEADER_FILL, spaceBefore=6, spaceAfter=4)
S['h1kicker'] = ParagraphStyle('BookH1Kicker', fontName='FreeSerif', fontSize=9.5, leading=13,
                               textColor=ACCENT, spaceBefore=0, spaceAfter=2)
S['h2'] = ParagraphStyle('BookH2', fontName='FreeSerif-Bold', fontSize=14.5, leading=19,
                         textColor=TEXT_PRIMARY, spaceBefore=16, spaceAfter=6)
S['h3'] = ParagraphStyle('BookH3', fontName='FreeSerif-Bold', fontSize=11.5, leading=15.5,
                         textColor=HEADER_FILL, spaceBefore=12, spaceAfter=4)
S['h4'] = ParagraphStyle('BookH4', fontName='FreeSerif-Bold', fontSize=10.5, leading=14,
                         textColor=TEXT_PRIMARY, spaceBefore=10, spaceAfter=3)
S['body'] = ParagraphStyle('BookBody', fontName='FreeSerif', fontSize=10, leading=15,
                           textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY, spaceAfter=7)
S['bullet'] = ParagraphStyle('BookBullet', fontName='FreeSerif', fontSize=10, leading=15,
                             textColor=TEXT_PRIMARY, alignment=TA_LEFT,
                             leftIndent=16, bulletIndent=4, spaceAfter=4)
S['option'] = ParagraphStyle('BookOption', fontName='FreeSerif', fontSize=10, leading=14,
                             textColor=TEXT_PRIMARY, leftIndent=24, spaceAfter=2)
S['question'] = ParagraphStyle('BookQuestion', fontName='FreeSerif', fontSize=10, leading=14.5,
                               textColor=TEXT_PRIMARY, spaceBefore=8, spaceAfter=3)
S['hint'] = ParagraphStyle('BookHint', fontName='FreeSerif-Italic', fontSize=9, leading=13,
                           textColor=TEXT_MUTED, leftIndent=24, spaceAfter=3)
S['meta'] = ParagraphStyle('BookMeta', fontName='FreeSerif', fontSize=9, leading=13,
                           textColor=TEXT_MUTED, spaceAfter=3)
S['cellH'] = ParagraphStyle('BookCellH', fontName='FreeSerif-Bold', fontSize=9.5, leading=13,
                            textColor=colors.white, alignment=TA_LEFT)
S['cell'] = ParagraphStyle('BookCell', fontName='FreeSerif', fontSize=9.5, leading=13,
                           textColor=TEXT_PRIMARY, alignment=TA_LEFT)
S['code'] = ParagraphStyle('BookCode', fontName='DejaVuSans', fontSize=7.8, leading=11,
                           textColor=CODE_COLOR)
S['codeLabel'] = ParagraphStyle('BookCodeLabel', fontName='FreeSerif-Bold', fontSize=8, leading=11,
                                textColor=TEXT_MUTED)
S['calloutLabel'] = ParagraphStyle('BookCalloutLabel', fontName='FreeSerif-Bold', fontSize=8.5, leading=12,
                                   textColor=ACCENT)
S['calloutBody'] = ParagraphStyle('BookCalloutBody', fontName='FreeSerif', fontSize=9.5, leading=13.5,
                                  textColor=TEXT_PRIMARY)
S['calloutMeta'] = ParagraphStyle('BookCalloutMeta', fontName='DejaVuSans', fontSize=7.6, leading=11,
                                  textColor=TEXT_MUTED)
S['tocH'] = ParagraphStyle('BookTocH', fontName='FreeSerif-Bold', fontSize=20, leading=25,
                           textColor=HEADER_FILL, spaceAfter=14)
S['toc0'] = ParagraphStyle('BookToc0', fontName='FreeSerif-Bold', fontSize=11, leading=17,
                           textColor=TEXT_PRIMARY, leftIndent=6)
S['toc1'] = ParagraphStyle('BookToc1', fontName='FreeSerif', fontSize=9.5, leading=14.5,
                           textColor=TEXT_PRIMARY, leftIndent=24)
S['toc2'] = ParagraphStyle('BookToc2', fontName='FreeSerif', fontSize=8.5, leading=12.5,
                           textColor=TEXT_PRIMARY, leftIndent=44)

# Entity strings are built by concatenation so that code.sanitize can never
# HTML-decode them back into raw characters (which silently broke escaping).
AMP, LT, GT = '&' + 'amp;', '&' + 'lt;', '&' + 'gt;'
HTML_ESC = [('&', AMP), ('<', LT), ('>', GT)]


def esc(text: str) -> str:
    for a, b in HTML_ESC:
        text = text.replace(a, b)
    return text


def inline(text: str) -> str:
    """Mirror of the app's inline renderer: `code` and **bold** (plus <b>/<i> passthrough safety)."""
    out = esc(text)
    out = re.sub(r'`([^`]+)`', r'<font name="DejaVuSans" size="8.2" color="#0d3a5c">\1</font>', out)
    out = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', out)
    # typographic refinement: keep em-dashes attached to the preceding word so
    # they never start a line (rendering-level only, content unchanged)
    out = out.replace(' \u2014 ', '\u00a0\u2014 ')
    return out


def wrap_code_line(line: str, font: str, size: float, max_w: float) -> list:
    """Wrap a single code line to fit max_w, preserving leading whitespace."""
    if stringWidth(line, font, size) <= max_w:
        return [line]
    out = []
    cur = ''
    indent = re.match(r'\s*', line).group(0)
    for ch in line:
        trial = cur + ch
        if stringWidth(trial, font, size) > max_w and cur.strip():
            out.append(cur.rstrip())
            cur = indent + '  ' + ch
        else:
            cur = trial
    if cur.strip():
        out.append(cur.rstrip())
    return out or ['']


# ---------------- markdown-lite block renderer ----------------
def md_to_flowables(md: str, story: list) -> None:
    """Render the app's markdown-lite exactly: ## headings, ``` code fences,
    | tables |, - bullets, paragraphs, inline code + bold."""
    lines = md.split('\n')
    i, n = 0, len(lines)
    while i < n:
        l = lines[i]
        if l.startswith('## '):
            story.append(Paragraph(inline(l[3:]), S['h4']))
            i += 1
        elif l.startswith('```'):
            buf = []
            i += 1
            while i < n and not lines[i].startswith('```'):
                buf.append(lines[i])
                i += 1
            i += 1
            wrapped = []
            for cl in buf:
                wrapped.extend(wrap_code_line(cl, 'DejaVuSans', 7.8, AVAIL_W - 18))
            pre = Preformatted('\n'.join(wrapped), S['code'])
            t = Table([[pre]], colWidths=[AVAIL_W])
            t.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), CARD_BG),
                ('LINEBEFORE', (0, 0), (0, -1), 2.2, ACCENT),
                ('TOPPADDING', (0, 0), (-1, -1), 7),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
                ('LEFTPADDING', (0, 0), (-1, -1), 10),
                ('RIGHTPADDING', (0, 0), (-1, -1), 8),
            ]))
            story.append(Spacer(1, 4))
            story.append(t)
            story.append(Spacer(1, 6))
        elif l.startswith('| '):
            buf = []
            while i < n and lines[i].startswith('|'):
                buf.append(lines[i])
                i += 1
            rows = [r for r in buf if not re.match(r'^\|[\s|\-]+\|$', r)]
            parsed = []
            for r in rows:
                cells = r.split('|')[1:-1]
                parsed.append([inline(c.strip()) for c in cells])
            if parsed:
                story.append(Spacer(1, 6))
                story.append(build_md_table(parsed))
                story.append(Spacer(1, 8))
        elif l.startswith('- '):
            buf = []
            while i < n and lines[i].startswith('- '):
                buf.append(lines[i][2:])
                i += 1
            for b in buf:
                story.append(Paragraph(inline(b), S['bullet'], bulletText='•'))
            story.append(Spacer(1, 3))
        elif l.strip() == '':
            i += 1
        else:
            buf = []
            while i < n and lines[i].strip() != '' and not lines[i].startswith('## ') \
                    and not lines[i].startswith('- ') and not lines[i].startswith('```') \
                    and not lines[i].startswith('| '):
                buf.append(lines[i])
                i += 1
            story.append(Paragraph(inline(' '.join(buf)), S['body']))


def build_md_table(parsed: list) -> Table:
    """Weight-based column widths + Paragraph cells + repeatRows, per overflow.md."""
    n_cols = max(len(r) for r in parsed)
    for r in parsed:
        while len(r) < n_cols:
            r.append('')
    plain = [[re.sub(r'<[^>]+>', '', c) for c in row] for row in parsed]
    max_widths = [0] * n_cols
    for row in plain:
        for j, cell in enumerate(row):
            w = max(stringWidth(cell, 'FreeSerif', 9.5), 30) + 14
            max_widths[j] = max(max_widths[j], w)
    total_natural = sum(max_widths)
    if total_natural <= AVAIL_W:
        extra = AVAIL_W - total_natural
        col_widths = [w + extra * (w / total_natural) for w in max_widths]
    else:
        col_widths = [max(40, AVAIL_W * (w / total_natural)) for w in max_widths]
        scale = AVAIL_W / sum(col_widths)
        col_widths = [w * scale for w in col_widths]
    assert sum(col_widths) <= AVAIL_W + 0.5, 'table exceeds available width'
    data = []
    for ri, row in enumerate(parsed):
        st = S['cellH'] if ri == 0 else S['cell']
        data.append([Paragraph(c, st) for c in row])
    t = Table(data, colWidths=col_widths, hAlign='CENTER', repeatRows=1)
    style = [
        ('BACKGROUND', (0, 0), (-1, 0), TABLE_HEADER_COLOR),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]
    for ri in range(1, len(parsed)):
        style.append(('BACKGROUND', (0, ri), (-1, ri),
                      TABLE_ROW_ODD if ri % 2 == 1 else TABLE_ROW_EVEN))
    t.setStyle(TableStyle(style))
    return t


def safe_keep_together(elements: list) -> list:
    total_h = 0
    for el in elements:
        try:
            _, h = el.wrap(AVAIL_W, PAGE_H)
        except Exception:
            h = 0
        total_h += h
    if total_h <= MAX_KEEP_HEIGHT:
        return [KeepTogether(elements)]
    if len(elements) >= 2:
        return [KeepTogether(elements[:2])] + list(elements[2:])
    return list(elements)


# ---------------- headings with TOC bookmarks ----------------
def heading(text: str, style_key: str, level: int = 0, toc_text: str | None = None):
    plain = toc_text or text
    key = 'h_' + hashlib.md5(plain.encode()).hexdigest()[:10]
    p = Paragraph(f'<a name="{key}"/>{inline(text)}', S[style_key])
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = plain
    p.bookmark_key = key
    return p


def chapter_head(kicker: str, title: str, toc_text: str | None = None, level: int = 0) -> list:
    """H1 chapter opener: conditional break, kicker, title, accent rule."""
    toc = toc_text or title
    key = 'h_' + hashlib.md5(toc.encode()).hexdigest()[:10]
    p = Paragraph(f'<a name="{key}"/><font size="9.5" color="#2d7ab3">{esc(kicker)}</font><br/>'
                  f'<b>{esc(title)}</b>', S['h1'])
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = toc
    p.bookmark_key = key
    rule = HRFlowable(width='100%', thickness=1.4, color=ACCENT, spaceBefore=2, spaceAfter=10)
    return [CondPageBreak(H1_THRESHOLD), Spacer(1, 14), KeepTogether([p, rule])]


class PartStart(Spacer):
    """Zero-height marker: first flowable of a course part. Lets the running
    header show the current part (page-accurate after the first build pass)."""
    def __init__(self, label: str):
        super().__init__(0, 0)
        self._part_label = label


# ---------------- callout builders ----------------
def callout_box(label: str, body_paras: list, meta_line: str | None = None,
                border_color: colors.Color = ACCENT, bg: colors.Color = CARD_BG) -> Table:
    rows = [[Paragraph(esc(label), S['calloutLabel'])]]
    for bp in body_paras:
        rows.append([bp])
    if meta_line:
        rows.append([Paragraph(esc(meta_line), S['calloutMeta'])])
    t = Table(rows, colWidths=[AVAIL_W])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), bg),
        ('LINEBEFORE', (0, 0), (0, -1), 3, border_color),
        ('LINEABOVE', (0, 0), (-1, 0), 0.5, border_color),
        ('LINEBELOW', (0, -1), (-1, -1), 0.5, border_color),
        ('LINEAFTER', (-1, 0), (-1, -1), 0.5, border_color),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ('TOPPADDING', (0, 0), (-1, 0), 7),
        ('TOPPADDING', (0, 1), (-1, -1), 2),
        ('BOTTOMPADDING', (0, -1), (-1, -1), 7),
        ('BOTTOMPADDING', (0, 0), (-1, -2), 2),
    ]))
    return t


def lab_callout(lab: dict, lab_title: str, intro: str | None = None) -> Table:
    preset = (f"{lab['level']} · {lab['modeName']} · {lab['difficultyName']} · "
              f"{lab['lengthName']} ({lab['lengthMinutes']}) · categories: "
              + ', '.join(c['name'] for c in lab['categories']))
    paras = [Paragraph(inline(lab_title), S['calloutBody'])]
    if intro:
        paras.append(Paragraph(inline(intro), ParagraphStyle(
            'calloutSmall', parent=S['calloutBody'], fontSize=9, leading=12.5, textColor=TEXT_MUTED)))
    return callout_box('HANDS-ON LAB — PRACTICE IN THE SOC', paras, preset)


ANSWER_POLICY_NOTE = (
    'Assessment note: these questions are graded inside the CyberRange SOC app. '
    'Correct answers and explanations are revealed only after you submit, and are intentionally '
    'not printed in this book — answer on paper first, then take the quiz in the app to check yourself.'
)


def quiz_block(quiz: dict, kind: str, story: list) -> None:
    """Render knowledge-check / rewind questions: stems, options A-D, hints."""
    story.append(Spacer(1, 2))
    for qd in quiz['questions']:
        els = [Paragraph(f"<b>Question {qd['n']}.</b> {inline(qd['q'])}", S['question'])]
        for oi, opt in enumerate(qd['options']):
            els.append(Paragraph(f'{chr(65 + oi)}.  {inline(opt)}', S['option']))
        if qd.get('hint'):
            els.append(Paragraph(f'Hint: {inline(qd["hint"])}', S['hint']))
        story.extend(safe_keep_together(els))
    story.append(Spacer(1, 4))
    story.append(callout_box('ABOUT THE ANSWER KEY', [Paragraph(inline(ANSWER_POLICY_NOTE), S['calloutBody'])],
                             border_color=BORDER, bg=SECTION_BG))
    story.append(Spacer(1, 6))


def simple_table(header: list, rows: list, ratios: list | None = None) -> Table:
    data = [[Paragraph(f'<b>{esc(h)}</b>', S['cellH']) for h in header]]
    for r in rows:
        data.append([Paragraph(inline(c), S['cell']) for c in r])
    if ratios:
        scale_ok = abs(sum(ratios) - 1.0) < 0.01
        assert scale_ok, 'ratios must sum to 1'
        col_widths = [r * AVAIL_W for r in ratios]
    else:
        col_widths = [AVAIL_W / len(header)] * len(header)
    t = Table(data, colWidths=col_widths, hAlign='CENTER', repeatRows=1)
    style = [
        ('BACKGROUND', (0, 0), (-1, 0), TABLE_HEADER_COLOR),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]
    for ri in range(1, len(data)):
        style.append(('BACKGROUND', (0, ri), (-1, ri),
                      TABLE_ROW_ODD if ri % 2 == 1 else TABLE_ROW_EVEN))
    t.setStyle(TableStyle(style))
    return t


# ---------------- doc template with TOC + page zones ----------------
class TocDocTemplate(SimpleDocTemplate):
    def __init__(self, *a, **kw):
        super().__init__(*a, **kw)
        self._body_start_page = None
        self._part_starts = []       # [(page, label)] recorded during the current pass
        self._part_starts_prev = []  # snapshot from the previous pass (used by decorations)

    def beforeDocument(self):
        self._body_start_page = None
        self._part_starts_prev = list(self._part_starts)
        self._part_starts = []

    def afterFlowable(self, flowable):
        if getattr(flowable, '_zone_body_start', False) and self._body_start_page is None:
            self._body_start_page = self.page
        label = getattr(flowable, '_part_label', None)
        if label is not None:
            self._part_starts.append((self.page, label))
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))


ROMAN = {1: 'i', 2: 'ii', 3: 'iii', 4: 'iv', 5: 'v', 6: 'vi', 7: 'vii', 8: 'viii', 9: 'ix', 10: 'x'}


def page_decorations(canvas, doc):
    canvas.saveState()
    # header: book title (left) + current part label (right) + accent rule
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    header_left = getattr(doc, '_book_title', 'CyberRange SOC Academy — Complete Coursework')
    canvas.drawString(MARGIN, PAGE_H - 0.55 * inch, header_left)
    part_label = ''
    for pg, lab in getattr(doc, '_part_starts_prev', []):
        if pg <= doc.page:
            part_label = lab
        else:
            break
    if part_label:
        canvas.drawRightString(PAGE_W - MARGIN, PAGE_H - 0.55 * inch, part_label)
    canvas.setStrokeColor(ACCENT)
    canvas.setLineWidth(1.2)
    canvas.line(MARGIN, PAGE_H - 0.62 * inch, PAGE_W - MARGIN, PAGE_H - 0.62 * inch)
    # footer: light rule + book identity + zoned page number
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(MARGIN, 0.62 * inch, PAGE_W - MARGIN, 0.62 * inch)
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, 0.45 * inch,
                      getattr(doc, '_book_footer', 'CyberRange SOC Academy — Complete Coursework'))
    if doc._body_start_page is None or doc.page < doc._body_start_page:
        num = ROMAN.get(doc.page, str(doc.page))
    else:
        num = str(doc.page - doc._body_start_page + 1)
    canvas.drawRightString(PAGE_W - MARGIN, 0.45 * inch, num)
    canvas.restoreState()


# ---------------- cover (cover.md Template 07 — Crystal Blue) ----------------
COVER_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900&family=Inter:wght@300;400;500;700;900&display=swap" rel="stylesheet">
<style>
  @page { size: 794px 1123px; margin: 0; }
  :root {
    --c-bg: #0a1628;
    --c-accent: #4da8da;
    --c-text: #e8f0f8;
    --c-muted: #7a9bb8;
    --c-glow: #2d7ab3;
  }
  html, body { margin: 0; padding: 0; width: 794px; height: 1123px; background: var(--c-bg); color: var(--c-text); font-family: 'Inter', sans-serif; }
  @media screen {
    html { height: auto; display: flex; justify-content: center; min-height: 100vh; background: var(--c-bg); }
    body { transform-origin: top center; scale: min(1, calc(100vw / 794), calc(100vh / 1123)); margin: 0 auto; box-shadow: 0 0 60px rgba(0,0,0,0.3); }
  }
  .cover { width: 794px; height: 1123px; position: relative; box-sizing: border-box; }
  .bg-layer { position: absolute; inset: 0; overflow: hidden; z-index: 1; }
  .glow-a { position: absolute; left: 40px; top: 60px; width: 420px; height: 420px;
            background: radial-gradient(circle, rgba(45,122,179,0.08) 0%, rgba(45,122,179,0) 70%); }
  .glow-b { position: absolute; right: 40px; bottom: 80px; width: 480px; height: 480px;
            background: radial-gradient(circle, rgba(77,168,218,0.07) 0%, rgba(77,168,218,0) 70%); }
  .frame { position: absolute; left: 60px; right: 60px; top: 80px; bottom: 80px;
           border: 2px solid var(--c-accent); z-index: 2; }
  .content { position: absolute; inset: 0; z-index: 3; }
  .kicker { position: absolute; left: 90px; top: 135px; font-size: 11pt; color: var(--c-accent);
            letter-spacing: 5px; text-transform: uppercase; font-weight: 300; }
  .code { position: absolute; left: 90px; top: 236px; font-size: 50pt; font-weight: 900;
          font-family: 'Playfair Display', serif; color: var(--c-text); line-height: 1.15;
          text-shadow: 0 0 24px rgba(77,168,218,0.35); }
  .title { position: absolute; left: 90px; top: 356px; font-size: 21pt; font-weight: 700;
           line-height: 1.35; color: var(--c-text); max-width: 560px; }
  .summary { position: absolute; left: 90px; top: 505px; font-size: 15px; line-height: 1.7;
             color: var(--c-muted); max-width: 520px; }
  .stats { position: absolute; left: 90px; top: 719px; font-size: 13px; line-height: 2.0; color: var(--c-text); font-weight: 500; }
  .stats b { color: var(--c-accent); font-weight: 700; }
  .org { position: absolute; left: 90px; top: 900px; font-size: 18px; color: var(--c-text); font-weight: 500; }
  .org-sub { position: absolute; left: 90px; top: 928px; font-size: 12px; color: var(--c-muted); }
  .footer { position: absolute; left: 90px; right: 90px; bottom: 105px; display: flex;
            justify-content: space-between; font-size: 10px; color: var(--c-muted); letter-spacing: 3px; text-transform: uppercase; }
</style>
</head>
<body>
  <div class="cover">
    <div class="bg-layer"><div class="glow-a"></div><div class="glow-b"></div></div>
    <div class="frame"></div>
    <div class="content">
      <div class="kicker">__KICKER__</div>
      <div class="code">__CODE__</div>
      <div class="title">__TITLE__</div>
      <div class="summary">__SUMMARY__</div>
      <div class="stats">__STATS__</div>
      <div class="org">CyberRange SOC Simulator</div>
      <div class="org-sub">SOC Academy — Career Learning Paths</div>
      <div class="footer"><span>__FOOT_LEFT__</span><span>__FOOT_RIGHT__</span></div>
    </div>
  </div>
</body>
</html>
"""


def cover_html_for(manifest: dict, generated_at: str) -> str:
    c = manifest['course']
    st = c['stats']
    exam_line = (f"Certification exam: <b>{manifest['exam']['name']}</b> — {st['examQuestions']} questions"
                 if manifest.get('exam')
                 else 'Specialist elective — certified by knowledge checks + rewind quizzes')
    stats = (f"<b>{st['modules']}</b> modules  ·  <b>{st['lessons']}</b> lessons "
             f" ·  ~<b>{st['minutes']}</b> minutes<br>"
             f"<b>{st['knowledgeCheckQuestions']}</b> knowledge-check questions  ·  "
             f"<b>{st['rewindQuestions']}</b> rewind questions<br>{exam_line}")
    html = COVER_HTML
    html = html.replace('__KICKER__', 'CyberRange SOC Academy — Complete Course Book')
    html = html.replace('__CODE__', esc(c['code']))
    html = html.replace('__TITLE__', esc(c['name']))
    html = html.replace('__SUMMARY__', esc(c['blurb']))
    html = html.replace('__STATS__', stats)
    html = html.replace('__FOOT_LEFT__', 'SOC ACADEMY · CAREER LEARNING PATHS')
    html = html.replace('__FOOT_RIGHT__', generated_at[:10])
    return html


def cover_html_combined(manifests: list, generated_at: str) -> str:
    """Single-volume cover: same Template 07 layout, all seven course codes."""
    tot = lambda k: sum(m['course']['stats'][k] for m in manifests)  # noqa: E731
    exam_courses = [m for m in manifests if m.get('exam')]
    exam_q = sum(m['course']['stats']['examQuestions'] for m in exam_courses)
    # seven codes do not fit one display line: split career ladder /
    # specialist electives onto two balanced lines at a smaller size
    career = [m['course']['code'] for m in manifests if m['course']['code'].startswith('SOC')]
    specialist = [m['course']['code'] for m in manifests if not m['course']['code'].startswith('SOC')]
    code_html = esc(' · '.join(career))
    if specialist:
        code_html += '<br>' + esc(' · '.join(specialist))
    stats = (f"<b>{len(manifests)}</b> courses  ·  <b>{tot('modules')}</b> modules  ·  "
             f"<b>{tot('lessons')}</b> lessons  ·  ~<b>{tot('minutes')}</b> minutes<br>"
             f"<b>{tot('sections')}</b> lesson sections  ·  <b>{tot('tips')}</b> field tips  ·  "
             f"<b>{tot('knowledgeCheckQuestions')}</b> knowledge-check questions<br>"
             f"<b>{tot('rewindQuestions')}</b> rewind questions  ·  "
             f"<b>{len(exam_courses)} certification exams ({exam_q} questions)</b>  ·  "
             f"<b>{len(manifests[0]['glossary']['terms'])}</b>-term field glossary")
    html = COVER_HTML
    # seven course codes instead of one: smaller code line, two rows
    html = html.replace('font-size: 50pt', 'font-size: 19pt')
    html = html.replace('__KICKER__', 'CyberRange SOC Academy — Complete Coursework')
    html = html.replace('__CODE__', code_html)
    html = html.replace('__TITLE__', 'The Complete SOC Analyst Career Curriculum — '
                                     'Foundations to Specialist Mastery')
    html = html.replace('__SUMMARY__', esc(
        'Seven complete courses in one volume — the three career learning paths and the four '
        'specialist electives: every lesson, field tip, knowledge check, rewind quiz, hands-on '
        'lab preset, capstone exercise and certification-exam question bank, reproduced '
        'verbatim from the CyberRange SOC Academy course source.'))
    html = html.replace('__STATS__', stats)
    html = html.replace('__FOOT_LEFT__', 'SOC ACADEMY · CAREER PATHS + SPECIALIST ELECTIVES')
    html = html.replace('__FOOT_RIGHT__', generated_at[:10])
    return html
