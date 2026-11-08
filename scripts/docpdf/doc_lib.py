#!/usr/bin/env python3
"""Shared library for the CyberRange SOC Complete Documentation PDF.
Adapted from the proven scripts/codepdf pipeline (ReportLab body +
Template 07 Crystal Blue fixed palette + html2poster.js cover)."""
import os, re, sys, hashlib
from xml.sax.saxutils import escape as xesc
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (Paragraph, Spacer, PageBreak, Table, TableStyle,
                                KeepTogether, CondPageBreak, HRFlowable, Image,
                                XPreformatted, BaseDocTemplate, Flowable)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from PIL import Image as PILImage

ROOT = '/home/z/my-project'
HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, 'shots')

# ── fonts (allowed set only) ────────────────────────────────────
FONT_DIR = '/usr/share/fonts'
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans-Bold', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono-Bold.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans-Oblique', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono-Oblique.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans-BoldOblique', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono-BoldOblique.ttf'))
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold',
                   italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')
registerFontFamily('DejaVuSans', normal='DejaVuSans', bold='DejaVuSans-Bold',
                   italic='DejaVuSans-Oblique', boldItalic='DejaVuSans-BoldOblique')

sys.path.insert(0, '/home/z/my-project/skills/pdf/scripts')
from pdf import install_font_fallback
install_font_fallback()

# ── Template 07 Crystal Blue fixed body palette (cover.md) ──────
PAGE_BG      = colors.HexColor('#f5f8fc')
SECTION_BG   = colors.HexColor('#edf2f9')
CARD_BG      = colors.HexColor('#e4ecf5')
TABLE_STRIPE = colors.HexColor('#eef3fa')
HEADER_FILL  = colors.HexColor('#1a4a7a')
BORDER       = colors.HexColor('#c0d0e2')
ACCENT       = colors.HexColor('#2d7ab3')
TEXT_PRIMARY = colors.HexColor('#142840')
TEXT_MUTED   = colors.HexColor('#5a7a96')
TABLE_HEADER_COLOR = HEADER_FILL
TABLE_ROW_EVEN     = colors.white
TABLE_ROW_ODD      = TABLE_STRIPE

# ── page geometry ───────────────────────────────────────────────
MARGIN = 0.9 * inch
PAGE_W, PAGE_H = A4
AVAIL_W = PAGE_W - 2 * MARGIN
AVAIL_H = PAGE_H - 2 * MARGIN
H1_ORPHAN = AVAIL_H * 0.25

DOC_TITLE = 'CyberRange SOC - Complete Platform Documentation'

# ── styles ──────────────────────────────────────────────────────
S = {}
S['body'] = ParagraphStyle('Body', fontName='FreeSerif', fontSize=10.5,
                           leading=17, alignment=TA_JUSTIFY,
                           textColor=TEXT_PRIMARY, spaceBefore=0, spaceAfter=9)
S['lead'] = ParagraphStyle('Lead', parent=S['body'], fontSize=11.5, leading=19, spaceAfter=12)
S['h1'] = ParagraphStyle('H1', fontName='FreeSerif', fontSize=19, leading=24,
                         textColor=HEADER_FILL, spaceBefore=18, spaceAfter=4)
S['h2'] = ParagraphStyle('H2', fontName='FreeSerif', fontSize=14, leading=19,
                         textColor=TEXT_PRIMARY, spaceBefore=14, spaceAfter=6)
S['h3'] = ParagraphStyle('H3', fontName='FreeSerif', fontSize=11.5, leading=16,
                         textColor=TEXT_PRIMARY, spaceBefore=10, spaceAfter=5)
S['bullet'] = ParagraphStyle('Bullet', parent=S['body'], alignment=TA_LEFT,
                             leftIndent=16, bulletIndent=4, spaceAfter=5,
                             bulletFontName='FreeSerif', bulletFontSize=10.5)
S['caption'] = ParagraphStyle('Caption', fontName='FreeSerif', fontSize=8.5,
                              leading=12, alignment=TA_CENTER,
                              textColor=TEXT_MUTED, spaceBefore=0, spaceAfter=0)
S['cellH'] = ParagraphStyle('CellH', fontName='FreeSerif', fontSize=9.5,
                            leading=13, alignment=TA_LEFT, textColor=colors.white)
S['cell'] = ParagraphStyle('Cell', fontName='FreeSerif', fontSize=9.5,
                           leading=13, alignment=TA_LEFT, textColor=TEXT_PRIMARY)
S['cellMono'] = ParagraphStyle('CellMono', fontName='DejaVuSans', fontSize=8.0,
                               leading=11.5, alignment=TA_LEFT, textColor=TEXT_PRIMARY)
S['statBig'] = ParagraphStyle('StatBig', fontName='FreeSerif', fontSize=19,
                              leading=23, textColor=ACCENT, alignment=TA_CENTER)
S['statLabel'] = ParagraphStyle('StatLabel', fontName='FreeSerif', fontSize=8,
                                leading=11, textColor=TEXT_MUTED, alignment=TA_CENTER)
S['anchor'] = ParagraphStyle('Anchor', fontName='FreeSerif', fontSize=0.5, leading=0.5)
S['tocH'] = ParagraphStyle('TOCTitle', fontName='FreeSerif', fontSize=19,
                           leading=24, textColor=HEADER_FILL, spaceAfter=4)
S['tocSub'] = ParagraphStyle('TOCSub', fontName='FreeSerif', fontSize=9.5,
                             leading=13, textColor=TEXT_MUTED, spaceAfter=10)
toc_l0 = ParagraphStyle('TOC0', fontName='FreeSerif-Bold', fontSize=11.5,
                        leading=14, spaceBefore=5.5, leftIndent=6, textColor=TEXT_PRIMARY)
toc_l1 = ParagraphStyle('TOC1', fontName='DejaVuSans', fontSize=7.5,
                        leading=9.3, spaceBefore=0.2, leftIndent=20, textColor=TEXT_PRIMARY)
S['code'] = ParagraphStyle('Code', fontName='DejaVuSans', fontSize=7.2,
                           leading=8.6, alignment=TA_LEFT, textColor=TEXT_PRIMARY)
S['fileHdr'] = ParagraphStyle('FileHdr', fontName='DejaVuSans', fontSize=8.5,
                              leading=11.5, alignment=TA_LEFT, textColor=TEXT_PRIMARY)
S['quote'] = ParagraphStyle('Quote', fontName='FreeSerif-Italic', parent=S['body'],
                            leftIndent=24, textColor=TEXT_MUTED,
                            borderPadding=(0, 0, 0, 8))

# ── syntax colouring (proven highlighter) ───────────────────────
LANG_OF_EXT = {'.ts': 'ts', '.tsx': 'ts', '.js': 'ts', '.jsx': 'ts', '.mjs': 'ts',
               '.css': 'css', '.json': 'json', '.prisma': 'prisma', '.py': 'py',
               '.sh': 'sh', '.md': 'md', '.html': 'html', '.svg': 'html', '.txt': 'plain'}
LANG_LABEL = {'ts': 'TypeScript', 'css': 'CSS', 'json': 'JSON', 'prisma': 'Prisma schema',
              'py': 'Python', 'sh': 'Shell', 'md': 'Markdown', 'html': 'HTML',
              'plain': 'Text'}

TS_KW = ('as async await abstract bigint break case catch class const continue '
         'declare default delete do else enum export extends false finally for '
         'from function if implements import in infer instanceof interface is '
         'keyof let namespace new null of overrides private protected public '
         'readonly return static super switch symbol this throw true try typeof '
         'undefined unknown var void while yield any boolean never string number '
         'object')
PY_KW = ('and as assert async await break class continue def del elif else except '
         'False finally for from global if import in is lambda None nonlocal not '
         'or pass raise return True try while with yield')
SH_KW = ('case do done echo elif else esac exit export fi for function if in local '
         'return set shift source then trap while read')
PRISMA_KW = ('model enum datasource generator String Int Boolean DateTime Json Float '
             'Bytes Decimal BigInt view map on')

def kw_regex(words):
    return r'\b(?:' + '|'.join(sorted(words.split())) + r')\b'

PAT = {
    'ts': re.compile(r'(?P<comment>//.*$|/\*.*?\*/)|(?P<str>"(?:\\.|[^"\\\n])*"|'
                     r"'(?:\\.|[^'\\\n])*'|`[^`]*`)|(?P<kw>" + kw_regex(TS_KW) + r')'),
    'py': re.compile(r'(?P<comment>#.*$)|(?P<str>"(?:\\.|[^"\\\n])*"|'
                     r"'(?:\\.|[^'\\\n])*')|(?P<kw>" + kw_regex(PY_KW) + r')'),
    'sh': re.compile(r'(?P<comment>#.*$)|(?P<str>"(?:\\.|[^"\\\n])*"|'
                     r"'(?:\\.|[^'\\\n])*')|(?P<kw>" + kw_regex(SH_KW) + r')'),
    'css': re.compile(r'(?P<comment>/\*.*?\*/)|(?P<str>"(?:\\.|[^"\\\n])*")'),
    'json': re.compile(r'(?P<str>"(?:\\.|[^"\\\n])*")|(?P<kw>\b(?:true|false|null)\b)'),
    'prisma': re.compile(r'(?P<comment>//.*$)|(?P<str>"(?:\\.|[^"\\\n])*")|(?P<kw>'
                         + kw_regex(PRISMA_KW) + r')'),
    'html': re.compile(r'(?P<comment><!--.*?-->)|(?P<str>"(?:[^"\\\n])*")|'
                       r'(?P<tag></?[a-zA-Z][^<>]*>)'),
    'plain': None,
}
C_COMMENT, C_STRING, C_KEY, C_KW = '#5a7a96', '#2d7ab3', '#1a4a7a', '#1a4a7a'
C_LINENO = '#8aa4bd'

def lang_of(path):
    ext = os.path.splitext(path)[1]
    return LANG_OF_EXT.get(ext, 'plain')

def seg(text, cls=None, italic=False, bold=False):
    t = xesc(text).replace(' ', '\u00a0')
    if cls:
        t = f'<font color="{cls}">{t}</font>'
    if italic:
        t = f'<i>{t}</i>'
    if bold:
        t = f'<b>{t}</b>'
    return t

def highlight_line(line, lang, state):
    if not line:
        return ''
    if state.get('block'):
        marker = '-->' if lang == 'html' else '*/'
        close = 3 if lang == 'html' else 2
        idx = line.find(marker)
        if idx == -1:
            return seg(line, C_COMMENT, italic=True)
        head, rest = line[:idx + close], line[idx + close:]
        state['block'] = False
        return seg(head, C_COMMENT, italic=True) + highlight_line(rest, lang, state)
    pat = PAT.get(lang)
    if not pat:
        return seg(line)
    out, pos = [], 0
    for m in pat.finditer(line):
        if m.start() > pos:
            out.append(seg(line[pos:m.start()]))
        kind = m.lastgroup
        if kind == 'comment':
            out.append(seg(m.group(), C_COMMENT, italic=True))
        elif kind == 'str':
            out.append(seg(m.group(), C_STRING))
        elif kind == 'tag':
            out.append(seg(m.group(), C_KW))
        else:
            out.append(seg(m.group(), C_KW, bold=True))
        pos = m.end()
    if pos < len(line):
        out.append(seg(line[pos:]))
    if lang in ('ts', 'css') and line.count('/*') > line.count('*/'):
        state['block'] = True
    if lang == 'html' and line.count('<!--') > line.count('-->'):
        state['block'] = True
    return ''.join(out)

def content_sanitize(text):
    text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', text)
    text = re.sub(r'[\u200b-\u200f\u2028-\u202f\u2060\ufeff]', '', text)
    text = text.replace('\ufffd', '')
    text = re.sub(r'[\ufe00-\ufe0f]', '', text)
    return text.replace('\t', '    ')

WRAP = 96

def wrap_line(line):
    if len(line) <= WRAP:
        return [line]
    out = []
    while len(line) > WRAP:
        out.append(line[:WRAP])
        line = '    ' + line[WRAP:]
    out.append(line)
    return out

def read_file(path, start=None, end=None):
    """Read a source file (1-based inclusive line range)."""
    with open(os.path.join(ROOT, path), encoding='utf-8', errors='replace') as fh:
        text = fh.read()
    text = content_sanitize(text.replace('\r\n', '\n').replace('\r', '\n'))
    lines = [ln.rstrip() for ln in text.split('\n')]
    while lines and not lines[-1].strip():
        lines.pop()
    if start is not None or end is not None:
        s = max(1, start or 1)
        e = min(len(lines), end or len(lines))
        lines = lines[s - 1:e]
    return lines

def find_anchor(path, pattern, occurrence=1):
    """Return the 1-based line number of the nth regex match in a file."""
    pat = re.compile(pattern)
    n = 0
    with open(os.path.join(ROOT, path), encoding='utf-8', errors='replace') as fh:
        for i, ln in enumerate(fh, 1):
            if pat.search(ln):
                n += 1
                if n == occurrence:
                    return i
    raise RuntimeError(f'anchor not found: {path} :: {pattern}')

# ── code listing blocks ─────────────────────────────────────────
def code_table(path, lines, start_line=1, label=None):
    lang = lang_of(path)
    state = {'block': False}
    hdr_txt = label or path
    meta = f'{LANG_LABEL.get(lang, lang)}'
    if start_line > 1:
        meta += f' · lines {start_line}-{start_line + len(lines) - 1}'
    elif len(lines) and start_line == 1:
        meta += f' · {len(lines)} lines'
    hdr = Paragraph(f'<b>{xesc(hdr_txt)}</b>  '
                    f'<font color="#5a7a96" size="7.5">{meta}</font>', S['fileHdr'])
    data = [[hdr]]
    n = start_line - 1
    for raw in lines:
        segs = wrap_line(raw)
        for si, disp in enumerate(segs):
            n += 1
            if si == 0:
                num = seg(f'{n:>4}', C_LINENO) + '\u00a0\u00a0'
            else:
                num = seg('    ', C_LINENO) + seg('\u00bb', C_LINENO) + '\u00a0'
            if disp == '':
                disp = ' '
            data.append([XPreformatted(num + highlight_line(disp, lang, state), S['code'])])
    t = Table(data, colWidths=[AVAIL_W * 0.99], hAlign='CENTER', repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, 0), CARD_BG),
        ('BACKGROUND', (0, 1), (0, -1), TABLE_STRIPE),
        ('LINEBEFORE', (0, 0), (0, -1), 2.2, ACCENT),
        ('LINEBELOW', (0, 0), (0, 0), 0.6, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (0, 0), 10),
        ('RIGHTPADDING', (0, 0), (0, 0), 8),
        ('TOPPADDING', (0, 0), (0, 0), 5),
        ('BOTTOMPADDING', (0, 0), (0, 0), 5),
        ('LEFTPADDING', (0, 1), (0, -1), 10),
        ('RIGHTPADDING', (0, 1), (0, -1), 8),
        ('TOPPADDING', (0, 1), (0, -1), 0.8),
        ('BOTTOMPADDING', (0, 1), (0, -1), 0.8),
    ]))
    return t

def code_cut(path, start, end, label=None, caption=None):
    """Code excerpt flowables for a 1-based inclusive line range."""
    lines = read_file(path, start, end)
    out = [Spacer(1, 6), code_table(path, lines, start, label)]
    if caption:
        out += [Spacer(1, 5), Paragraph(caption, S['caption'])]
    out += [Spacer(1, 12)]
    return out

def code_file(path, label=None, caption=None):
    lines = read_file(path)
    out = [Spacer(1, 6), code_table(path, lines, 1, label)]
    if caption:
        out += [Spacer(1, 5), Paragraph(caption, S['caption'])]
    out += [Spacer(1, 12)]
    return out

def code_at(path, anchor, before=2, after=40, label=None, caption=None, occurrence=1):
    """Excerpt centred on a regex anchor (anchor line +/- context)."""
    ln = find_anchor(path, anchor, occurrence)
    return code_cut(path, max(1, ln - before), ln + after, label, caption)

# ── screenshots ─────────────────────────────────────────────────
def embed_image(path, max_width=None, max_height=None):
    if max_width is None:
        max_width = AVAIL_W
    if max_height is None:
        max_height = A4[1] * 0.35
    pil = PILImage.open(path)
    ow, oh = pil.size
    ratio = min(max_width / ow if ow > max_width else 1.0,
                max_height / oh if oh > max_height else 1.0)
    return Image(path, width=ow * ratio, height=oh * ratio)

def shot(fname, caption, max_height=None):
    path = os.path.join(SHOTS, fname)
    img = embed_image(path, max_width=AVAIL_W * 0.98, max_height=max_height or A4[1] * 0.34)
    img.hAlign = 'CENTER'
    frame = Table([[img]], colWidths=[AVAIL_W * 0.99], hAlign='CENTER')
    frame.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.white),
        ('BOX', (0, 0), (-1, -1), 0.8, BORDER),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
    ]))
    return [Spacer(1, 10), KeepTogether([frame, Spacer(1, 6),
            Paragraph(caption, S['caption'])]), Spacer(1, 12)]

# ── generic content helpers ─────────────────────────────────────
def heading(text, style, level=0):
    key = 'h_' + hashlib.md5(text.encode()).hexdigest()[:10]
    p = Paragraph(f'<a name="{key}"/><b>{xesc(text)}</b>', style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def h1_block(num_title, first_para=None):
    items = [heading(num_title, S['h1'], 0),
             HRFlowable(width='100%', color=ACCENT, thickness=1.4,
                        spaceBefore=2, spaceAfter=10)]
    if first_para is not None:
        items.append(first_para)
    return [CondPageBreak(H1_ORPHAN), KeepTogether(items)]

def h2_block(text, first=None):
    items = [heading(text, S['h2'], 1)]
    if first is not None:
        items.append(first)
    return [CondPageBreak(70), KeepTogether(items)]

def para(text, style='body'):
    return Paragraph(text, S[style])

def bullets(items):
    return [Paragraph(t, S['bullet'], bulletText='\u2022') for t in items]

def make_table(header, rows, ratios, mono_cols=(), caption=None):
    assert abs(sum(ratios) - 1.0) < 0.01, 'ratios must sum to 1'
    col_w = [r * AVAIL_W * 0.98 for r in ratios]
    data = [[Paragraph(f'<b>{h}</b>', S['cellH']) for h in header]]
    for row in rows:
        cells = []
        for ci, val in enumerate(row):
            st = S['cellMono'] if ci in mono_cols else S['cell']
            cells.append(Paragraph(str(val), st))
        data.append(cells)
    t = Table(data, colWidths=col_w, hAlign='CENTER', repeatRows=1)
    style = [
        ('BACKGROUND', (0, 0), (-1, 0), TABLE_HEADER_COLOR),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('LEFTPADDING', (0, 0), (-1, -1), 7),
        ('RIGHTPADDING', (0, 0), (-1, -1), 7),
        ('TOPPADDING', (0, 0), (-1, -1), 5.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5.5),
    ]
    for i in range(1, len(data)):
        style.append(('BACKGROUND', (0, i), (-1, i),
                      TABLE_ROW_EVEN if i % 2 == 1 else TABLE_ROW_ODD))
    t.setStyle(TableStyle(style))
    out = [Spacer(1, 12), t]
    if caption:
        out += [Spacer(1, 6), Paragraph(caption, S['caption']), Spacer(1, 14)]
    else:
        out += [Spacer(1, 14)]
    return out

def stat_row(stats):
    n = len(stats)
    gap = 10
    box_w = (AVAIL_W * 0.98 - gap * (n - 1)) / n
    cells, widths = [], []
    for i, (big, label) in enumerate(stats):
        inner = Table([[Paragraph(f'<b>{big}</b>', S['statBig'])],
                       [Paragraph(label, S['statLabel'])]], colWidths=[box_w])
        inner.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), CARD_BG),
            ('BOX', (0, 0), (-1, -1), 1, ACCENT),
            ('TOPPADDING', (0, 0), (-1, 0), 9),
            ('BOTTOMPADDING', (0, 1), (-1, 1), 9),
            ('TOPPADDING', (0, 1), (-1, 1), 1),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 1),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        cells.append(inner)
        widths.append(box_w)
        if i < n - 1:
            cells.append(Spacer(gap, 1))
            widths.append(gap)
    wrap = Table([cells], colWidths=widths, hAlign='CENTER')
    wrap.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                              ('LEFTPADDING', (0, 0), (-1, -1), 0),
                              ('RIGHTPADDING', (0, 0), (-1, -1), 0),
                              ('TOPPADDING', (0, 0), (-1, -1), 0),
                              ('BOTTOMPADDING', (0, 0), (-1, -1), 0)]))
    return [Spacer(1, 10), KeepTogether(wrap), Spacer(1, 14)]

def callout(text):
    inner = Table([[Paragraph(text, S['body'])]], colWidths=[AVAIL_W * 0.96])
    inner.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), SECTION_BG),
        ('LINEBEFORE', (0, 0), (0, -1), 3, ACCENT),
        ('TOPPADDING', (0, 0), (-1, -1), 9),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 9),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
    ]))
    return [Spacer(1, 8), KeepTogether(inner), Spacer(1, 10)]

# ── document template (roman front matter + arabic body) ────────
BODY_START = {'page': None}

class BodyStartMarker(Flowable):
    def __init__(self):
        super().__init__()
        self.width = 0
        self.height = 0
    def draw(self):
        BODY_START['page'] = self.canv.getPageNumber()

def roman(n):
    m = {1: 'i', 2: 'ii', 3: 'iii', 4: 'iv', 5: 'v', 6: 'vi', 7: 'vii',
         8: 'viii', 9: 'ix', 10: 'x', 11: 'xi', 12: 'xii'}
    return m.get(n, str(n))

class DocDocTemplate(BaseDocTemplate):
    def beforeDocument(self):
        BODY_START['page'] = None
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            bsp = BODY_START['page']
            shown = self.page - bsp if (bsp and self.page > bsp) else self.page
            self.notify('TOCEntry', (level, text, shown, key))
            try:
                self.canv.addOutlineEntry(text, key, level=level, closed=(level > 0))
            except Exception:
                pass

def paint_begin(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(PAGE_BG)
    canvas.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, PAGE_H - 0.55 * inch, DOC_TITLE)
    canvas.setStrokeColor(ACCENT)
    canvas.setLineWidth(1.2)
    canvas.line(MARGIN, PAGE_H - 0.62 * inch, PAGE_W - MARGIN, PAGE_H - 0.62 * inch)
    canvas.restoreState()

def paint_end(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(MARGIN, 0.62 * inch, PAGE_W - MARGIN, 0.62 * inch)
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, 0.45 * inch, 'CyberRange SOC Analyst Training Platform')
    bsp = BODY_START['page']
    if bsp and doc.page > bsp:
        page_label = str(doc.page - bsp)
    else:
        page_label = roman(doc.page)
    canvas.drawRightString(PAGE_W - MARGIN, 0.45 * inch, page_label)
    canvas.restoreState()
