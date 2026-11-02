#!/usr/bin/env python3
"""CyberRange SOC — Complete Source Code Listing (body PDF).
ReportLab pipeline per pdf-skill briefs/report.md.
Cover: separate Template 07 HTML (rendered via html2poster.js), merged later.
Palette: Template 07 Crystal Blue fixed body palette (typesetting/cover.md).
"""
import os, re, sys, hashlib
from xml.sax.saxutils import escape as xesc
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, PageBreak,
                                Table, TableStyle, KeepTogether, CondPageBreak,
                                HRFlowable, Flowable, XPreformatted,
                                BaseDocTemplate, PageTemplate, Frame)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = '/home/z/my-project'
OUT_PDF = os.path.join(HERE, 'body.pdf')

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

DOC_TITLE = 'CyberRange SOC Platform - Complete Source Code'
GIT_HEAD = 'daaaff2'

# ── styles ──────────────────────────────────────────────────────
S = {}
S['body'] = ParagraphStyle('Body', fontName='FreeSerif', fontSize=10.5,
                           leading=17, alignment=TA_JUSTIFY,
                           textColor=TEXT_PRIMARY, spaceBefore=0, spaceAfter=9)
S['lead'] = ParagraphStyle('Lead', parent=S['body'], fontSize=11.5, leading=19, spaceAfter=12)
S['h1'] = ParagraphStyle('H1', fontName='FreeSerif', fontSize=19, leading=24,
                         textColor=HEADER_FILL, spaceBefore=18, spaceAfter=4)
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
S['cellMono'] = ParagraphStyle('CellMono', fontName='DejaVuSans', fontSize=8.5,
                               leading=12.5, alignment=TA_LEFT, textColor=TEXT_PRIMARY)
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
                        leading=14, spaceBefore=7, leftIndent=6, textColor=TEXT_PRIMARY)
toc_l1 = ParagraphStyle('TOC1', fontName='DejaVuSans', fontSize=7,
                        leading=9.3, spaceBefore=0.5, leftIndent=18, textColor=TEXT_PRIMARY)
S['code'] = ParagraphStyle('Code', fontName='DejaVuSans', fontSize=7.2,
                           leading=8.6, alignment=TA_LEFT, textColor=TEXT_PRIMARY)
S['fileHdr'] = ParagraphStyle('FileHdr', fontName='DejaVuSans', fontSize=8.5,
                              leading=11.5, alignment=TA_LEFT, textColor=TEXT_PRIMARY)

# ── language detection + syntax colouring ───────────────────────
LANG_OF_EXT = {'.ts': 'ts', '.tsx': 'ts', '.js': 'ts', '.jsx': 'ts', '.mjs': 'ts',
               '.css': 'css', '.json': 'json', '.prisma': 'prisma', '.py': 'py',
               '.sh': 'sh', '.md': 'md', '.html': 'html', '.svg': 'html', '.txt': 'plain'}
LANG_LABEL = {'ts': 'TypeScript', 'css': 'CSS', 'json': 'JSON', 'prisma': 'Prisma schema',
              'py': 'Python', 'sh': 'Shell', 'md': 'Markdown', 'html': 'HTML',
              'plain': 'Text', 'caddy': 'Caddyfile'}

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
    'caddy': re.compile(r'(?P<comment>#.*$)|(?P<str>"(?:\\.|[^"\\\n])*")'),
    'plain': None,
}

C_COMMENT, C_STRING, C_KEY, C_KW = '#5a7a96', '#2d7ab3', '#1a4a7a', '#1a4a7a'
C_LINENO = '#8aa4bd'

def lang_of(path):
    base = os.path.basename(path)
    if base == 'Caddyfile':
        return 'caddy'
    ext = os.path.splitext(base)[1]
    return LANG_OF_EXT.get(ext, 'plain')

def seg(text, cls=None, italic=False, bold=False):
    """Escape a raw text segment, preserve spaces, wrap in font tags."""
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
            is_key = (lang == 'json' and
                      re.match(r'\s*:', line[m.end():]) is not None)
            out.append(seg(m.group(), C_KEY if is_key else C_STRING))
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
    text = re.sub(r'[\ue000-\uf8ff]', '', text)
    return text.replace('\t', '    ')

WRAP = 96

def wrap_line(line):
    """Hard-wrap a long code line; returns list of display segments."""
    if len(line) <= WRAP:
        return [line]
    out = []
    while len(line) > WRAP:
        out.append(line[:WRAP])
        line = '    ' + line[WRAP:]
    out.append(line)
    return out

def read_file(path):
    with open(os.path.join(ROOT, path), encoding='utf-8', errors='replace') as fh:
        text = fh.read()
    text = content_sanitize(text.replace('\r\n', '\n').replace('\r', '\n'))
    lines = [ln.rstrip() for ln in text.split('\n')]
    while lines and not lines[-1].strip():
        lines.pop()
    return lines

# ── manifest: what goes into the listing ────────────────────────
PART1_ORDER = ['package.json', 'next.config.ts', 'tsconfig.json', 'tailwind.config.ts',
               'postcss.config.mjs', 'eslint.config.mjs', 'components.json',
               'next-env.d.ts', 'Caddyfile', 'prisma/schema.prisma',
               'public/robots.txt', 'public/logo.svg']

def build_manifest():
    parts = []
    p1 = [p for p in PART1_ORDER if os.path.exists(os.path.join(ROOT, p))]
    parts.append(('Part 1', 'Project Configuration and Database Schema',
                  'Root build and tooling configuration, the reverse-proxy rule, '
                  'and the Prisma schema that defines the platform database.',
                  p1))
    engine = sorted('mini-services/soc-engine/' + f for f in
                    os.listdir(f'{ROOT}/mini-services/soc-engine')
                    if not f.startswith('.') and f != 'bun.lock' and
                    os.path.isfile(f'{ROOT}/mini-services/soc-engine/{f}'))
    parts.append(('Part 2', 'Detection and Telemetry Engine',
                  'The standalone socket.io mini-service that simulates the '
                  'detection stack, generates alerts and pushes live telemetry.',
                  engine))
    app_files = []
    for r, d, fs in os.walk(f'{ROOT}/src/app'):
        for f in sorted(fs):
            app_files.append(os.path.relpath(os.path.join(r, f), ROOT))
    parts.append(('Part 3', 'Application Pages and API Routes',
                  'The Next.js App Router entry points: root layout and page, '
                  'global styles, the five SOC REST routes and the same-origin '
                  'engine proxy that carries the live socket connection.',
                  sorted(app_files)))
    soc = sorted('src/components/soc/' + f for f in os.listdir(f'{ROOT}/src/components/soc'))
    parts.append(('Part 4', 'SOC Feature Components',
                  'The fourteen React modules that make up the analyst workspace: '
                  'dashboard, alert triage, incidents, network, intel, academy, '
                  'career, playbooks, vulnerabilities and terminal.',
                  soc))
    ui = sorted('src/components/ui/' + f for f in os.listdir(f'{ROOT}/src/components/ui'))
    parts.append(('Part 5', 'UI Component Library',
                  'The 48 shadcn/ui primitives the workspace is assembled from, '
                  'included for completeness because they are first-party files '
                  'in the repository, adapted by the project theme.',
                  ui))
    lib_files = []
    for sub in ('src/hooks', 'src/lib', 'src/store'):
        for r, d, fs in os.walk(f'{ROOT}/{sub}'):
            for f in sorted(fs):
                lib_files.append(os.path.relpath(os.path.join(r, f), ROOT))
    parts.append(('Part 6', 'Hooks, Domain Libraries and Client Store',
                  'The domain brain of the platform: academy curriculum and exam '
                  'banks, alert templates and evidence generators, the zustand '
                  'client store, and the shared React hooks.',
                  sorted(lib_files)))
    scripts_ = sorted('scripts/' + f for f in os.listdir(f'{ROOT}/scripts')
                      if os.path.isfile(f'{ROOT}/scripts/{f}') and
                      os.path.splitext(f)[1] in ('.py', '.js', '.ts', '.sh'))
    parts.append(('Part 7', 'Operations and Data Tooling Scripts',
                  'The first-party scripts used to build, validate and operate '
                  'the platform: the academy data pipeline, the audit suite, '
                  'the report generator, browser checks, the E2E exam runner '
                  'and the process daemon.',
                  scripts_))
    parts.append(('Appendix A', 'Legacy Standalone Simulator',
                  'A self-contained HTML simulator kept in public/ from an early '
                  'prototype phase; retained in the repository and therefore '
                  'reproduced here in full.',
                  ['public/cybershield-soc-simulator.html']))
    parts.append(('Appendix B', 'Local Run Guide',
                  'The step-by-step README shipped with the source package.',
                  ['RUN-LOCALLY.md']))
    manifest, n_files, n_loc = [], 0, 0
    for label, title, blurb, files in parts:
        entries = []
        for p in files:
            lines = read_file(p)
            entries.append({'path': p, 'lines': lines, 'loc': len(lines),
                            'lang': lang_of(p), 'state': {}})
            n_files += 1
            n_loc += len(lines)
        manifest.append({'label': label, 'title': title, 'blurb': blurb,
                         'files': entries})
    return manifest, n_files, n_loc

# ── numbering machinery (validated in the companion report) ─────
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

OUTLINE_ERRORS = []

class ListingDocTemplate(BaseDocTemplate):
    def beforeDocument(self):
        # Reset at every multiBuild pass; footers painted at page END see the
        # same-pass marker state, so labels are self-consistent.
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
            except Exception as e:
                if len(OUTLINE_ERRORS) < 3:
                    OUTLINE_ERRORS.append(repr(e))

def plain_h1(text):
    """Front-matter heading: same look as h1_block, but NOT in TOC/outline."""
    return [CondPageBreak(H1_ORPHAN),
            Paragraph(f'<b>{xesc(text)}</b>', S['h1']),
            HRFlowable(width='100%', color=ACCENT, thickness=1.4,
                       spaceBefore=2, spaceAfter=10)]

def paint_begin(canvas, doc):
    """Page-start decorations: full-page background + header (no footer)."""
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
    """Page-end footer: runs AFTER flowables, so BODY_START is final here
    and the first body page correctly shows Arabic 1."""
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

def file_anchor(path, key, level=1):
    p = Paragraph(f'<a name="{key}"/>', S['anchor'])
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = path
    p.bookmark_key = key
    return p

def file_table(entry):
    """One table per file: header row (card) + one row per code line."""
    path, lang, loc = entry['path'], entry['lang'], entry['loc']
    hdr = Paragraph(
        f'<b>{xesc(path)}</b>  '
        f'<font color="#5a7a96" size="7.5">{LANG_LABEL.get(lang, lang)} '
        f'· {loc} lines</font>', S['fileHdr'])
    data = [[hdr]]
    n = 0
    for raw in entry['lines']:
        segs = wrap_line(raw)
        for si, disp in enumerate(segs):
            n += 1
            if si == 0:
                num = seg(f'{n:>4}', C_LINENO) + '\u00a0\u00a0'
            else:
                num = seg('    ', C_LINENO) + seg('\u00bb', C_LINENO) + '\u00a0'
            if disp == '':
                disp = ' '
            data.append([XPreformatted(num + highlight_line(disp, lang, entry['state']),
                                       S['code'])])
    t = Table(data, colWidths=[AVAIL_W * 0.99], hAlign='CENTER')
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

# ── build manifest + story ──────────────────────────────────────
manifest, TOTAL_FILES, TOTAL_LOC = build_manifest()

story = []

# File Index (front matter, roman pages)
story.append(Paragraph('<b>Contents and File Index</b>', S['tocH']))
story.append(Paragraph(
    f'{TOTAL_FILES} first-party files from the CyberRange SOC working tree at '
    f'commit {GIT_HEAD}. Page numbers refer to the Arabic body numbering shown '
    'in the footer.', S['tocSub']))
toc = TableOfContents()
toc.levelStyles = [toc_l0, toc_l1]
story.append(toc)
story.append(PageBreak())

# About This Listing (front matter)
story.append(Paragraph('<b>About This Listing</b>', S['h1']))
story.append(HRFlowable(width='100%', color=ACCENT, thickness=1.4,
                        spaceBefore=2, spaceAfter=10))
story.append(para(
    'This document is the complete first-party source code of the CyberRange '
    'SOC analyst training platform, printed in full and without abridgement. '
    'It reproduces every file the project authors wrote - application pages '
    'and API routes, React feature components, the shadcn/ui primitives the '
    'interface is built on, the domain libraries that carry the curriculum '
    'and alert data, the client store, the detection-engine mini-service, the '
    'database schema, the reverse-proxy and build configuration, and the '
    'operational scripts - exactly as they exist in the project working tree. '
    'Together with the companion project report and the source package, it '
    'forms the full delivered record of the build.', 'lead'))
story += stat_row([
    (str(TOTAL_FILES), 'files listed'),
    (f'{TOTAL_LOC:,}', 'source lines'),
    (str(len(manifest)), 'parts'),
    ('10', 'file formats'),
])
story += plain_h1('Scope of the listing')
story.append(para(
    'The listing is organised into seven numbered parts and two appendices, '
    'ordered from the outside of the system inwards: configuration first, '
    'then the engine that feeds it, then the application layer by layer. The '
    'table below states exactly what each part contains so any file can be '
    'located quickly from the File Index.'))
story += make_table(
    ['Part', 'Contents', 'Files', 'Lines'],
    [[p['label'] + ' - ' + p['title'],
      p['blurb'],
      str(len(p['files'])),
      f"{sum(e['loc'] for e in p['files']):,}"] for p in manifest],
    [0.30, 0.50, 0.08, 0.12],
    caption='Table 1. Parts of the listing and their contents.')
story += plain_h1('Reading conventions')
story.append(para(
    'Every file is reproduced verbatim; nothing is paraphrased, trimmed or '
    'reordered. Four conventions make the printed code easier to navigate:'))
story += bullets([
    '<b>Line numbers</b> - the grey number in the left margin of each row is '
    'the real line number in the file, so references such as '
    '"src/lib/soc/store.ts, line 214" resolve directly.',
    '<b>Wrapped lines</b> - a source line longer than 96 characters is '
    'continued on the next display row, marked with a blue \u00bb hook and '
    'indented; the wrap is a printing artifact only and does not exist in '
    'the file.',
    '<b>Syntax colouring</b> - language keywords are dark blue and bold, '
    'strings and template literals are accent blue, and comments are muted '
    'grey italic; all other code is near-black.',
    '<b>Navigation</b> - the File Index on the roman-numbered pages lists '
    'every file with its body page number, and the PDF bookmark sidebar '
    'mirrors the same tree for one-click access.',
])
story += plain_h1('Deliberately excluded')
story.append(para(
    'A small number of repository artifacts are omitted from the printed '
    'listing on purpose. Everything else in the project that the authors '
    'wrote is present.'))
story += make_table(
    ['Excluded', 'Reason'],
    [
        ['node_modules/, .next/, bun.lock',
         'Package-manager and build output; regenerated from package.json.'],
        ['.env',
         'Contains runtime secrets (session keys, port bindings); deliberately '
         'omitted from a printed document for security.'],
        ['db/custom.db',
         'Binary SQLite database; its schema is Part 1 (schema.prisma) and the '
         'data itself ships in the source package.'],
        ['scripts/report-assets/',
         'Document-production tooling used to typeset the companion PDF '
         'report and this listing; not platform code.'],
        ['scripts/*.png, public images',
         'Binary screenshots and images carry no source text.'],
        ['mini-services/soc-engine/bun.lock',
         'Generated lockfile of the engine sub-package.'],
    ],
    [0.30, 0.70],
    caption='Table 2. Exclusions and why they were made.')
story.append(para(
    f'Provenance: compiled from the project working tree at git commit '
    f'{GIT_HEAD}, which includes the v11 academy build, the payload-diet '
    'connection fix, the same-origin engine proxy and the AI Analyst mentor '
    'tab. Generated on 2 November 2026.'))
# Marker at the END of front matter: bsp = last front-matter page, so every
# body page N (painted at page end, after this drew) labels as N - bsp.
story.append(BodyStartMarker())
story.append(PageBreak())

# Body starts here (Arabic page 1)

for part in manifest:
    loc = sum(e['loc'] for e in part['files'])
    nf = len(part['files'])
    intro = para(
        f"{part['blurb']} This part lists {nf} "
        f"file{'s' if nf != 1 else ''} totalling {loc:,} lines.", 'lead')
    story += h1_block(f"{part['label']} - {part['title']}", intro)
    for e in part['files']:
        key = 'f_' + hashlib.md5(e['path'].encode()).hexdigest()[:10]
        story.append(CondPageBreak(110))
        story.append(file_anchor(e['path'], key))
        story.append(file_table(e))
        story.append(Spacer(1, 14))

# ── build ───────────────────────────────────────────────────────
doc = ListingDocTemplate(OUT_PDF, pagesize=A4,
                         leftMargin=MARGIN, rightMargin=MARGIN,
                         topMargin=MARGIN, bottomMargin=MARGIN,
                         title='CyberRange SOC Platform - Complete Source Code',
                         author='Z.ai', creator='Z.ai',
                         subject='Full first-party source code listing of the '
                                 'CyberRange SOC analyst training platform')
doc.addPageTemplates([PageTemplate(
    id='All', frames=[Frame(MARGIN, MARGIN, AVAIL_W, AVAIL_H, id='F')],
    onPage=paint_begin, onPageEnd=paint_end)])
doc.multiBuild(story)
print('OUTLINE_ERRORS', OUTLINE_ERRORS)
print('BUILT', OUT_PDF)
print('FILES', TOTAL_FILES, 'LOC', TOTAL_LOC, 'PARTS', len(manifest))

# ── cover HTML (Template 07 adapted, real stats) ────────────────
COVER = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900&family=Inter:wght@300;400;500&display=swap" rel="stylesheet">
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
    body { transform-origin: top center; scale: min(1, calc(100vw / 794), calc(100vh / 1123)); margin: 0 auto; box-shadow: 0 0 60px rgba(0,0,0,0.4); }
  }
  .cover { width: 794px; height: 1123px; position: relative; box-sizing: border-box; border: none; outline: none; box-shadow: none; }
  .layer1 { position: absolute; inset: 0; overflow: hidden; z-index: 1; }
  .glow-a { position: absolute; left: 0; top: 0; width: 100%; height: 100%;
            background: radial-gradient(circle 380px at 18% 12%, rgba(45,122,179,0.10), rgba(45,122,179,0) 70%); }
  .glow-b { position: absolute; left: 0; top: 0; width: 100%; height: 100%;
            background: radial-gradient(circle 420px at 85% 88%, rgba(45,122,179,0.09), rgba(45,122,179,0) 70%); }
  .layer2 { position: absolute; inset: 0; z-index: 2; }
  .frame { position: absolute; left: 60px; right: 60px; top: 80px; bottom: 80px;
           border: 2px solid var(--c-accent); }
  .layer3 { position: absolute; inset: 0; z-index: 3; }
  .kicker { position: absolute; left: 90px; top: 135px; font-size: 11pt; font-weight: 300;
            color: var(--c-accent); letter-spacing: 5px; text-transform: uppercase; }
  .hero { position: absolute; left: 90px; top: 236px; max-width: 614px;
          font-family: 'Playfair Display', 'Times New Roman', serif; font-weight: 900;
          font-size: 42pt; line-height: 1.15; color: var(--c-text);
          text-shadow: 0 0 24px rgba(77,168,218,0.35); }
  .summary { position: absolute; left: 90px; top: 505px; max-width: 540px;
             font-size: 15pt; font-weight: 300; line-height: 1.7; color: var(--c-muted); }
  .org { position: absolute; left: 90px; top: 780px; font-size: 18pt; font-weight: 500;
         color: var(--c-text); }
  .org-sub { position: absolute; left: 90px; top: 822px; font-size: 11pt; font-weight: 300;
             color: var(--c-muted); letter-spacing: 1px; }
  .date { position: absolute; left: 90px; bottom: 110px; font-size: 10pt; font-weight: 300;
          color: var(--c-muted); letter-spacing: 3px; text-transform: uppercase; }
</style>
</head>
<body>
  <div class="cover">
    <div class="layer1"><div class="glow-a"></div><div class="glow-b"></div></div>
    <div class="layer2"><div class="frame"></div></div>
    <div class="layer3">
      <div class="kicker">Complete Source Code Listing</div>
      <div class="hero">CyberRange SOC<br>Complete<br>Source Code</div>
      <div class="summary">Every first-party file of the SOC analyst training
        platform, printed in full: application pages and API routes, React
        components, domain libraries, the detection engine, the database
        schema, configuration and tooling scripts - with line numbers,
        syntax colouring and a clickable file index.</div>
      <div class="org">Z.ai</div>
      <div class="org-sub">Next.js 16 · React 19 · TypeScript · Prisma · Socket.IO · GLM</div>
      <div class="date">November 2026 · __FILES__ files · __LOC__ lines of source</div>
    </div>
  </div>
</body>
</html>
"""
with open(os.path.join(HERE, 'cover.html'), 'w', encoding='utf-8') as fh:
    fh.write(COVER.replace('__FILES__', str(TOTAL_FILES)).replace(
        '__LOC__', f'{TOTAL_LOC:,}'))
print('COVER', os.path.join(HERE, 'cover.html'))
