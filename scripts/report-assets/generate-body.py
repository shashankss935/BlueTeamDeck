#!/usr/bin/env python3
"""CyberRange SOC — Complete Project & Technology Report (body PDF).
ReportLab pipeline per pdf-skill briefs/report.md.
Cover: separate Template 07 HTML (rendered via html2poster.js), merged later.
Palette: Template 07 Crystal Blue fixed body palette (typesetting/cover.md).
"""
import os, sys, hashlib
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, PageBreak,
                                Table, TableStyle, Image, KeepTogether,
                                CondPageBreak, HRFlowable, Flowable)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from PIL import Image as PILImage

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_PDF = os.path.join(HERE, 'body.pdf')
ASSETS = HERE

# ── fonts (allowed set only) ────────────────────────────────────
FONT_DIR = '/usr/share/fonts'
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FONT_DIR}/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif', f'{FONT_DIR}/truetype/freefont/FreeSerif.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Bold', f'{FONT_DIR}/truetype/freefont/FreeSerifBold.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-Italic', f'{FONT_DIR}/truetype/freefont/FreeSerifItalic.ttf'))
pdfmetrics.registerFont(TTFont('FreeSerif-BoldItalic', f'{FONT_DIR}/truetype/freefont/FreeSerifBoldItalic.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', f'{FONT_DIR}/truetype/dejavu/DejaVuSansMono.ttf'))
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
registerFontFamily('FreeSerif', normal='FreeSerif', bold='FreeSerif-Bold',
                   italic='FreeSerif-Italic', boldItalic='FreeSerif-BoldItalic')
registerFontFamily('DejaVuSans', normal='DejaVuSans', bold='DejaVuSans')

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

DOC_TITLE = 'CyberRange SOC - Complete Project and Technology Report'

# ── styles ──────────────────────────────────────────────────────
S = {}
S['body'] = ParagraphStyle('Body', fontName='FreeSerif', fontSize=10.5,
                           leading=17, alignment=TA_JUSTIFY,
                           textColor=TEXT_PRIMARY, spaceBefore=0, spaceAfter=9)
S['lead'] = ParagraphStyle('Lead', parent=S['body'], fontSize=11.5, leading=19,
                           textColor=TEXT_PRIMARY, spaceAfter=12)
S['h1'] = ParagraphStyle('H1', fontName='FreeSerif', fontSize=19, leading=24,
                         textColor=HEADER_FILL, spaceBefore=18, spaceAfter=4)
S['h2'] = ParagraphStyle('H2', fontName='FreeSerif', fontSize=14, leading=19,
                         textColor=TEXT_PRIMARY, spaceBefore=14, spaceAfter=7)
S['h3'] = ParagraphStyle('H3', fontName='FreeSerif', fontSize=11.5, leading=16,
                         textColor=TEXT_PRIMARY, spaceBefore=10, spaceAfter=6)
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
S['code'] = ParagraphStyle('Code', fontName='DejaVuSans', fontSize=8.5,
                           leading=13.5, alignment=TA_LEFT, textColor=TEXT_PRIMARY)
S['quote'] = ParagraphStyle('Quote', fontName='FreeSerif-Italic', fontSize=10.5,
                            leading=17, alignment=TA_LEFT, leftIndent=24,
                            textColor=TEXT_MUTED, spaceBefore=6, spaceAfter=10)
S['statBig'] = ParagraphStyle('StatBig', fontName='FreeSerif', fontSize=19,
                              leading=23, textColor=ACCENT, alignment=TA_CENTER)
S['statLabel'] = ParagraphStyle('StatLabel', fontName='FreeSerif', fontSize=8,
                                leading=11, textColor=TEXT_MUTED, alignment=TA_CENTER)
S['tocH'] = ParagraphStyle('TOCTitle', fontName='FreeSerif', fontSize=19,
                           leading=24, textColor=HEADER_FILL, spaceAfter=10)
toc_l0 = ParagraphStyle('TOC0', fontName='FreeSerif-Bold', fontSize=12,
                        leading=17, spaceBefore=9, leftIndent=6, textColor=TEXT_PRIMARY)
toc_l1 = ParagraphStyle('TOC1', fontName='FreeSerif', fontSize=10,
                        leading=14, spaceBefore=4, leftIndent=30, textColor=TEXT_PRIMARY)

# records the internal page number where the body (Arabic 1) begins
BODY_START = {'page': None}

class BodyStartMarker(Flowable):
    def __init__(self):
        super().__init__()
        self.width = 0
        self.height = 0
    def draw(self):
        BODY_START['page'] = self.canv.getPageNumber()

def roman(n):
    m = {1: 'i', 2: 'ii', 3: 'iii', 4: 'iv', 5: 'v'}
    return m.get(n, str(n))

# ── doc template with TOC support ───────────────────────────────
class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            if level >= 1:
                return  # TOC lists chapters only
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            bsp = BODY_START['page']
            if bsp and self.page >= bsp:
                shown = self.page - bsp + 1  # body resets to Arabic 1
            else:
                shown = self.page
            self.notify('TOCEntry', (level, text, shown, key))

def paint_page(canvas, doc):
    canvas.saveState()
    # full-page light-blue background (Template 07 body tone)
    canvas.setFillColor(PAGE_BG)
    canvas.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
    # header: title + accent rule
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, PAGE_H - 0.55 * inch, DOC_TITLE)
    canvas.setStrokeColor(ACCENT)
    canvas.setLineWidth(1.2)
    canvas.line(MARGIN, PAGE_H - 0.62 * inch, PAGE_W - MARGIN, PAGE_H - 0.62 * inch)
    # footer: author left, page number right (no denominator)
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.5)
    canvas.line(MARGIN, 0.62 * inch, PAGE_W - MARGIN, 0.62 * inch)
    canvas.setFont('FreeSerif', 7.5)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(MARGIN, 0.45 * inch, 'CyberRange SOC Analyst Training Platform')
    bsp = BODY_START['page']
    if bsp and doc.page >= bsp:
        page_label = str(doc.page - bsp + 1)
    else:
        page_label = roman(doc.page)
    canvas.drawRightString(PAGE_W - MARGIN, 0.45 * inch, page_label)
    canvas.restoreState()

# ── helpers ─────────────────────────────────────────────────────
def heading(text, style, level=0):
    key = 'h_' + hashlib.md5(text.encode()).hexdigest()[:8]
    p = Paragraph(f'<a name="{key}"/><b>{text}</b>', style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def h1_block(num_title, first_para=None):
    """H1 with orphan prevention + accent rule; keeps rule+first para attached."""
    items = [heading(num_title, S['h1'], 0),
             HRFlowable(width='100%', color=ACCENT, thickness=1.4,
                        spaceBefore=2, spaceAfter=10)]
    if first_para is not None:
        items.append(first_para)
    return [CondPageBreak(H1_ORPHAN), KeepTogether(items)]

def h2_block(num_title, first=None):
    items = [heading(num_title, S['h2'], 1)]
    if first is not None:
        items.append(first)
    return [CondPageBreak(70), KeepTogether(items)]

def para(text, style='body'):
    return Paragraph(text, S[style])

def bullets(items):
    return [Paragraph(t, S['bullet'], bulletText='\u2022') for t in items]

def make_table(header, rows, ratios, mono_cols=(), caption=None):
    """Safe table: Paragraph cells, proportional widths, striped, centered."""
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

def fit_image(path, max_w=None, max_h=None):
    max_w = max_w or AVAIL_W
    max_h = max_h or A4[1] * 0.35
    im = PILImage.open(path)
    ow, oh = im.size
    ratio = min(max_w / ow if ow > max_w else 1.0, max_h / oh if oh > max_h else 1.0)
    return Image(path, width=ow * ratio, height=oh * ratio)

def figure(path, caption, max_h=None):
    img = fit_image(path, AVAIL_W * 0.96, max_h or A4[1] * 0.33)
    return [Spacer(1, 18), KeepTogether([img, Spacer(1, 8),
            Paragraph(caption, S['caption'])]), Spacer(1, 18)]

def code_block(lines):
    rows = [[Paragraph(ln.replace(' ', ' '), S['code'])] for ln in lines]
    t = Table(rows, colWidths=[AVAIL_W * 0.98], hAlign='CENTER')
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), TABLE_STRIPE),
        ('LINEBEFORE', (0, 0), (0, -1), 2.2, ACCENT),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ('TOPPADDING', (0, 0), (-1, -1), 1.6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 1.6),
    ]))
    return [Spacer(1, 10), t, Spacer(1, 12)]

def stat_row(stats):
    """Row of metric callout boxes (Data-to-Ink rule)."""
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

# ── build story ─────────────────────────────────────────────────
story = []

# TOC page (front matter, page i)
story.append(Paragraph('<b>Table of Contents</b>', S['tocH']))
toc = TableOfContents()
toc.levelStyles = [toc_l0, toc_l1]
story.append(toc)
story.append(PageBreak())
story.append(BodyStartMarker())

# ═══ 1. Executive Summary ═══
story += h1_block('1. Executive Summary', para(
    'CyberRange SOC is a browser-based Security Operations Center (SOC) analyst '
    'training platform that reproduces the daily reality of a working security '
    'operations center: a live alert stream, an evidence-rich triage workspace, '
    'incident response workflows, and a graded career ladder that takes a trainee '
    'from first alert to certified Tier 3 analyst. The platform is a full-stack '
    'web application built with Next.js 16, React 19 and TypeScript, backed by a '
    'SQLite database through Prisma, driven by a dedicated detection-and-telemetry '
    'engine mini-service, and enhanced with a GLM-powered AI mentor that coaches '
    'trainees through every alert without ever giving away the graded answer.',
    'lead'))
story.append(para(
    'This report documents the complete project: every technology used to build '
    'it, the architecture that ties the moving parts together, the full inventory '
    'of feature modules, the data model, the key algorithms that make the '
    'training experience fair and realistic, the quality-assurance regime that '
    'validates the content, and a step-by-step guide to installing and running '
    'the platform from the accompanying source package.'))
story += stat_row([
    ('16.7K', 'lines of TypeScript'),
    ('10', 'feature modules'),
    ('35', 'academy lessons'),
    ('300', 'certification exam questions'),
    ('2,059', 'automated data checks'),
])
story.append(para(
    'The platform is operational and delivered as a complete source package '
    '(CyberRange-SOC-Complete-Source.zip) that includes all application code, the '
    'detection engine mini-service, the Prisma schema, the SQLite database with '
    'training progress, and the documentation needed to run it locally or in the '
    'cloud. Every number in this report was extracted directly from the codebase '
    'at delivery time and re-verified by the automated audit suite.'))

# ═══ 2. Project Overview ═══
story += h1_block('2. Project Overview', para(
    'Training new SOC analysts is hard because real alert queues are either too '
    'quiet or too dangerous to learn in. CyberRange SOC solves this with a '
    'simulated enterprise - workstations, servers, a DMZ, cloud assets and '
    'identity infrastructure - monitored by a simulated detection stack that '
    'generates realistic alerts around the clock. The trainee sits in the analyst '
    'seat and does the actual job: investigate evidence, classify the alert, '
    'decide on escalation and containment, write notes, and correlate related '
    'detections into campaigns.'))
story.append(para(
    'Unlike a slide-based course, the platform is a doing environment. Every '
    'alert carries full synthetic evidence - raw logs, endpoint process trees, '
    'identity events, network flows, email headers, cloud audit trails - so the '
    'trainee practises reading telemetry rather than memorising multiple-choice '
    'answers. A 100-point investigation score grades how thoroughly and correctly '
    'each alert was worked, and every action feeds an experience-point career '
    'ladder from Rookie to Tier 3 Lead.'))
story += h2_block('2.1 The training loop', para(
    'The core experience is a continuous loop that mirrors a real shift: the '
    'engine emits alerts at a chosen intensity; the trainee triages each one in '
    'the evidence workspace; correct classifications and complete investigations '
    'award XP; generated alerts that belong together form attack campaigns that '
    'reward correlation; and the Academy provides the theory - 35 structured '
    'lessons and three 100-question certification exams - that the practical work '
    'then reinforces.'))
story += h2_block('2.2 Delivery form and project statistics')
story += figure(os.path.join(ASSETS, 'chart-loc.png'),
                'Figure 1. Source code composition - 16,664 lines of TypeScript '
                'across application, engine and tooling.', 200)
story += make_table(
    ['Metric', 'Value', 'Notes'],
    [
        ['Application source', '94 files / 15,977 lines', 'src/ - UI, domain logic, API'],
        ['Detection engine', '1 mini-service / 225 lines', 'mini-services/soc-engine'],
        ['Tooling and audits', '3 scripts / 674 lines', 'audit, E2E, packaging'],
        ['React components', '14 SOC modules + 48 UI primitives', 'dark-theme operations UI'],
        ['API route groups', '5 (state, action, ingest, alert, ai-assist)', 'REST under /api/soc/'],
        ['Database models', '5 Prisma models on SQLite', 'profile, XP, achievements'],
        ['Version history', '26 commits', 'git'],
    ],
    [0.30, 0.32, 0.38],
    caption='Table 1. Project statistics at delivery time.')
story += h2_block('2.3 Design principles', para(
    'Four principles shaped the build and explain most of its engineering '
    'decisions:'))
story += bullets([
    '<b>Zero-popup immersion.</b> Nothing ever interrupts the analyst on screen; '
    'every event - new alerts, XP changes, achievements - lands silently in a '
    'notification bell for review at the analyst\'s own pace.',
    '<b>Deterministic fairness.</b> Exam option order and alert generation are '
    'seeded by stable hashes, never Math.random, so the platform behaves '
    'identically across clients, reloads and graders.',
    '<b>Evidence-first learning.</b> Every detection ships with the telemetry a '
    'real analyst would demand, and the AI mentor explains method while '
    'deliberately withholding the graded verdict.',
    '<b>Resilience under bad networks.</b> Compressed state, lazy evidence '
    'loading and a same-origin engine proxy keep the platform responsive even '
    'over slow or restrictive tunnels.',
])

# ═══ 3. Technology Stack ═══
story += h1_block('3. Technology Stack', para(
    'The platform is built on the modern TypeScript web stack. Every dependency '
    'below is declared in package.json and pinned by the bundled lockfile; the '
    'versions listed are the ones resolved and verified at delivery.'))
story += h2_block('3.1 Languages')
story += make_table(
    ['Language', 'Where it is used', 'Share of the codebase'],
    [
        ['TypeScript (strict)', 'All application code: UI, domain logic, API routes, engine', '~97% (16,664 lines)'],
        ['SQL (via Prisma DSL)', 'Schema definition, migrations, queries', 'schema.prisma, generated client'],
        ['CSS / Tailwind DSL', 'Theming, dark operations aesthetic, responsive layout', 'utility classes + theme tokens'],
        ['Bash', 'Build, database and runtime scripts', 'scripts/, package.json scripts'],
    ],
    [0.22, 0.50, 0.28],
    caption='Table 2. Languages used and where they live.')
story += h2_block('3.2 Frameworks and core libraries')
story += make_table(
    ['Technology', 'Version', 'Role in the project'],
    [
        ['Next.js', '16.1.3', 'App Router framework: pages, REST route handlers, static assets, standalone build'],
        ['React', '19.2.3', 'Component model for the entire analyst workspace'],
        ['Tailwind CSS', '4.x', 'Utility-first styling; dark zinc theme with amber accents'],
        ['shadcn/ui + Radix UI', 'latest (48 components)', 'Accessible primitives: tabs, dialogs, tooltips, checkboxes, dropdowns'],
        ['Zustand', '5.0.6', 'Global client store: alerts, metrics, shift state, notifications'],
        ['socket.io-client', '4.8.4', 'Realtime engine connection over same-origin polling proxy'],
        ['Prisma ORM', '6.11.1', 'Type-safe SQLite access for profiles, XP, achievements, playbooks'],
        ['z-ai-web-dev-sdk', '0.0.18', 'Server-side GLM large-language-model calls for the AI Analyst'],
        ['lucide-react', '0.525.0', 'Icon set across all modules'],
        ['recharts', '2.15.4', 'Chart primitives available for dashboard visualisations'],
        ['zod', '4.x', 'Runtime schema validation (forms and API payloads)'],
        ['date-fns', '4.1.0', 'Time formatting for shift clocks and timelines'],
    ],
    [0.24, 0.13, 0.63],
    caption='Table 3. Core technologies and their role.')
story += h2_block('3.3 Runtime, data and tooling')
story += make_table(
    ['Layer', 'Choice', 'Notes'],
    [
        ['JavaScript runtime', 'Bun 1.3 / Node.js 20+', 'Dev via Bun; production standalone server runs on Node'],
        ['Database', 'SQLite (db/custom.db)', 'Zero-operations file database, shipped with the package'],
        ['Dev server', 'next dev (Turbopack)', 'Port 3000, hot reload, dev.log capture'],
        ['Production build', 'next build (standalone)', 'Self-contained .next/standalone output'],
        ['Linting', 'ESLint 9 + eslint-config-next', 'Clean across the repository'],
        ['Type checking', 'TypeScript 5 strict (tsc)', 'Zero errors in application source'],
        ['E2E testing', 'Playwright via agent-browser', 'Real-browser exam and workflow verification'],
        ['Data audit', 'tsx audit-academy.ts', '2,059 assertions over lessons, exams, glossary'],
    ],
    [0.24, 0.30, 0.46],
    caption='Table 4. Runtime and engineering toolchain.')
story += h2_block('3.4 Why this stack', para(
    'Next.js 16 with the App Router was chosen because the platform needs three '
    'server concerns in one deployable: rendered pages, REST route handlers for '
    'the simulation APIs, and a streaming proxy for the realtime engine - all '
    'type-checked against the same domain model as the browser code. React 19 '
    'and Radix primitives give an accessible, keyboard-friendly operations '
    'console without a heavy design-system maintenance burden.'))
story.append(para(
    'Zustand was selected over heavier state managers because the entire client '
    'state is a single realtime store fed by polling and socket events; its '
    'selector model keeps the high-frequency network chart updates cheap. SQLite '
    'keeps the platform self-contained - one file, no database server - while '
    'Prisma adds typed queries and migrations. The AI mentor runs entirely '
    'server-side through the z-ai-web-dev-sdk so no model credentials ever reach '
    'the browser.'))

# ═══ 4. System Architecture ═══
story += h1_block('4. System Architecture', para(
    'The platform runs as two cooperating processes plus a file database. The '
    'Next.js application owns everything the browser talks to; the detection '
    'engine owns simulation and realtime streaming; Prisma bridges the '
    'application to SQLite. The browser only ever speaks to one origin, which is '
    'what makes the platform work identically on localhost, on a corporate '
    'network and behind the preview tunnel.'))
story += figure(os.path.join(ASSETS, 'diagram.png'),
                'Figure 2. Runtime topology - one origin for the browser; the '
                'engine is proxied, the LLM is server-side only.', 265)
story += h2_block('4.1 The detection engine mini-service', para(
    'The engine (mini-services/soc-engine, port 3004) is a standalone socket.io '
    'service that makes the SOC feel alive. It generates alerts from roughly '
    'fifty hand-written detection templates, groups related detections into '
    'multi-stage attack campaigns, streams one-second network telemetry ticks, '
    'and maintains a rolling SIEM log buffer. Four intensity presets - Calm, '
    'Normal, Busy and Storm - control alert cadence from one alert per 14-26 '
    'seconds up to one per 1.6-3.6 seconds for stress training.'))
story.append(para(
    'Generated alerts are pushed into the application through the ingest API, '
    'which stores them in an in-memory queue with a 300-alert capacity ring; '
    'connected clients receive them instantly through the alert:new socket '
    'event, and slower clients pick them up from the polled state snapshot.'))
story += h2_block('4.2 Same-origin engine proxy', para(
    'Browsers reach the engine through /engine/, a route handler that pipes '
    'plain-HTTP socket.io long-polling to 127.0.0.1:3004. Because the connection '
    'is same-origin plain HTTP, it survives every proxy and tunnel encountered '
    'during deployment - no extra ports, no WebSocket upgrade requirements, no '
    'cross-origin configuration. The Next.js configuration disables trailing '
    'slash redirects so each poll is a single hop.'))
story += h2_block('4.3 Data flow of a training session')
story += bullets([
    '<b>Boot.</b> The browser loads the app, then fetches /api/soc/state - a '
    'gzip-compressed snapshot (about 60 KB on the wire) of the newest 100 alerts '
    'without heavy evidence blobs, plus metrics, progress, shift, vulnerabilities, '
    'playbooks and academy levels.',
    '<b>Live operation.</b> The engine pushes net:tick telemetry, log:line '
    'terminal lines and alert:new detections over the socket; the client also '
    're-polls state every 10 seconds as a self-healing fallback.',
    '<b>Interaction.</b> Every analyst decision (classify, escalate, contain, '
    'resolve, note, playbook step) posts to /api/soc/action, which scores the '
    'action server-side, updates XP and achievements, and returns the result.',
    '<b>Detail on demand.</b> Opening an alert lazily fetches its full evidence '
    'bundle from /api/soc/alert/[id] and merges it into the client store.',
    '<b>AI coaching.</b> The AI Analyst tab posts the alert context to '
    '/api/soc/ai-assist, which calls the GLM model server-side and returns '
    'structured coaching; the verdict fields are stripped from the prompt so the '
    'graded decision stays with the trainee.',
])
story += make_table(
    ['Socket event', 'Direction', 'Purpose'],
    [
        ['engine:status', 'server to client', 'Connection state, intensity, uptime, client count'],
        ['net:tick', 'server to client', 'One-second throughput, packets and connection metrics'],
        ['log:line / log:backlog', 'server to client', 'Live SIEM terminal stream and catch-up buffer'],
        ['alert:new', 'server to client', 'Instant push of each generated detection'],
        ['intensity:set', 'client to server', 'Switch alert cadence (Calm / Normal / Busy / Storm)'],
        ['status:req', 'client to server', 'Request a fresh status snapshot'],
    ],
    [0.26, 0.24, 0.50],
    caption='Table 5. Realtime event catalogue.')
story += h2_block('4.4 Persistence model', para(
    'Durable analyst state lives in SQLite: the AnalystProfile row holds XP, '
    'level, shift and triage counters; achievements, lesson progress, playbook '
    'step records and vulnerability assignments each have their own table. Live '
    'operational state - the alert queue, metrics rollups and campaign graphs - '
    'is intentionally kept in memory on the server, because it is regenerable '
    'simulation state; this keeps the database tiny (about 45 KB) and the '
    'platform trivially resettable for the next class.'))

# ═══ 5. Feature Modules ═══
story += h1_block('5. Feature Modules', para(
    'The analyst console is organised into ten modules behind a single dark-theme '
    'navigation shell. Together they cover the full SOC workflow from first '
    'detection to certification.'))
story += h2_block('5.1 Command Center')
story.append(para(
    'The landing dashboard: shift status and intensity controls, live KPI tiles '
    '(open alerts, incidents, mean time to detect, accuracy), engine health, and '
    'recent-activity context. It is the first screen of every shift and the '
    'launch point for the START SHIFT flow.'))
story += h2_block('5.2 Alert Triage - the investigation workspace')
story.append(para(
    'The heart of the platform. A filterable, searchable, sortable alert queue '
    '(with campaign chips that expose correlated detections) sits beside a '
    'context-sensitive investigation workspace. Depending on what an alert '
    'carries, up to ten evidence tabs open: Overview, Logs, Email, Identity, '
    'Endpoint, Network, Cloud, Timeline, Threat Intel and MITRE. Every tab view '
    'is tracked and scored.'))
story.append(para(
    'Each alert is graded on a 100-point investigation score: alert '
    'classification (15), evidence collection (20), log analysis (15), attack '
    'correlation (15, auto-credited for solo detections), MITRE ATT&CK review '
    '(10), containment decisions (15) and the written investigation report (10). '
    'The AI Analyst tab adds an on-shift GLM mentor that walks the trainee '
    'through what they are seeing, the key questions to answer, where to look, '
    'and first containment moves - while structurally refusing to reveal the '
    'true/false-positive verdict that the trainee is graded on.'))
story += h2_block('5.3 Incidents')
story.append(para(
    'Escalated alerts become incidents with phased response plans (identification, '
    'containment, eradication, recovery), step tracking, and closure criteria. '
    'Incident handling ties triage decisions to the longer-arc response workflow '
    'a Tier 2 analyst would recognise.'))
story += h2_block('5.4 Network Monitor and Terminal')
story.append(para(
    'The Network Monitor renders the engine\'s one-second telemetry as live '
    'throughput and anomaly indicators; the Terminal streams the rolling SIEM '
    'event buffer, letting trainees hunt through the same log noise real '
    'analysts wade through. Both views run entirely off the realtime socket.'))
story += h2_block('5.5 Threat Intel, Vulnerabilities and Playbooks')
story.append(para(
    'Threat Intel tracks the malicious infrastructure used by generated '
    'campaigns; the Vulnerabilities module maintains twelve trackable enterprise '
    'weaknesses that analysts can triage and assign; Playbooks provides eight '
    'guided response runbooks whose steps are ticked off inside incidents and '
    'scored.'))
story += h2_block('5.6 Academy - curriculum and certifications')
story.append(para(
    'The Academy is the structured-learning arm: 35 lessons across three tracks '
    '(Tier 1 fundamentals: 14 lessons, 117 minutes; Tier 2 practitioner: 11 '
    'lessons, 100 minutes; Tier 3 leadership: 10 lessons, 93 minutes), a 74-term '
    'field glossary, and three certification exams of exactly 100 questions each '
    'with per-question explanations. Lessons are section-based with tips, '
    'completion tracking and quiz scoring; exams are timed, graded and balanced '
    '(Section 7.1).'))
story += h2_block('5.7 Career progression and the zero-popup bell')
story.append(para(
    'XP is awarded by severity (Critical 25 down to Info 5) with streak '
    'multipliers, level thresholds map to analyst ranks, and achievements unlock '
    'silently. Consistent with the zero-popup principle, every notification - '
    'new alerts, XP, achievements - is queued to the bell panel instead of '
    'interrupting the investigation flow.'))
story += make_table(
    ['Module', 'One-line purpose', 'Primary implementation'],
    [
        ['Command Center', 'Shift dashboard and KPIs', 'dashboard-view.tsx'],
        ['Alert Triage', 'Queue + 10-tab evidence workspace + AI mentor', 'triage-view.tsx, triage-tabs.tsx'],
        ['Incidents', 'Phased incident response', 'incidents-view.tsx'],
        ['Network Monitor', 'Live traffic and anomalies', 'network-view.tsx'],
        ['Terminal', 'SIEM log stream', 'terminal-view.tsx'],
        ['Threat Intel', 'Campaign infrastructure tracking', 'intel-view.tsx, lib/soc/intel.ts'],
        ['Vulnerabilities', 'Enterprise weakness triage', 'vulns-view.tsx'],
        ['Playbooks', 'Guided response runbooks', 'playbooks-view.tsx, lib/soc/playbooks.ts'],
        ['Academy', '35 lessons, glossary, 3 exams', 'academy-view.tsx, lib/soc/academy*.ts'],
        ['Career', 'XP, ranks, achievements', 'career-view.tsx'],
    ],
    [0.20, 0.42, 0.38],
    caption='Table 6. Module inventory.')

# ═══ 6. Data Model ═══
story += h1_block('6. Data Model and Persistence', para(
    'Five Prisma models cover everything that must survive a restart; everything '
    'else is deliberately ephemeral simulation state held in the application '
    'process.'))
story += make_table(
    ['Model', 'Purpose', 'Key fields'],
    [
        ['AnalystProfile', 'One row per analyst: career and shift state', 'xp, totalTriages, correctTriages, escalations, incidentsClosed, guidedMode'],
        ['Achievement', 'Unlocked badges with timestamps', 'code, unlockedAt'],
        ['LessonProgress', 'Academy completion and quiz scores', 'lessonId, completedAt, quizScore'],
        ['PlaybookStep', 'Per-alert playbook execution records', 'alertId, stepId, amended'],
        ['VulnAssignment', 'Vulnerability triage assignments', 'vulnId, assignedTo, status, note'],
    ],
    [0.20, 0.36, 0.44],
    caption='Table 7. Prisma models (prisma/schema.prisma).')
story.append(para(
    'The live alert store keeps up to 300 alerts in memory, each carrying full '
    'evidence: raw logs, endpoint process trees, identity and network telemetry, '
    'attack timelines, a per-alert evidence-collection checklist, response '
    'guidance, and the hidden ground-truth verdict used for scoring. Alerts move '
    'through New, In-Review and Resolved states as the analyst works them.'))

# ═══ 7. Key Algorithms ═══
story += h1_block('7. Key Algorithms and Engineering Decisions', para(
    'Three algorithms carry most of the platform\'s fairness, realism and '
    'resilience. Each was validated with dedicated tests during this delivery.'))
story += h2_block('7.1 Deterministic exam answer balancing', para(
    'Hand-authored exam questions risk an answer-key bias - in this codebase, '
    '93 percent of correct answers were originally option B, which would let a '
    'trainee pass by clicking one button. The fix is a deterministic shuffle '
    'layer applied at module load: each question\'s text is hashed with FNV-1a, '
    'the hash seeds a mulberry32 pseudo-random generator, and a Fisher-Yates '
    'shuffle reorders the four options while remapping the answer index. Because '
    'the seed comes from the question text itself, the produced order is '
    'identical on server, client and every reload - no stored state, no drift.'))
story += figure(os.path.join(ASSETS, 'chart-exams.png'),
                'Figure 3. Correct-option distribution after balancing - all '
                'twelve series sit within five points of the 25-question '
                'perfect-balance line.', 235)
story.append(para(
    'The audit suite enforces the property continuously: no single option may '
    'hold more than 40 percent of any exam\'s answers. All three exams now sit '
    'between 19 and 30 questions per option across their 100 questions.'))
story += h2_block('7.2 Campaign-aware alert generation', para(
    'The engine builds each alert from fifty parameterised templates spanning '
    'EDR, NDR, WAF, DLP, IAM, email and cloud detections. Template choice is '
    'weighted; a chain probability per intensity decides whether a new alert '
    'joins an existing multi-stage campaign (reconnaissance to exploitation to '
    'exfiltration), which is what gives the queue its realistic correlation '
    'structure and rewards analysts who notice the connections.'))
story += h2_block('7.3 State payload optimisation', para(
    'The first state snapshot originally shipped every alert with its full '
    'evidence bundle - 1.13 MB uncompressed, growing toward the 300-alert cap, '
    're-downloaded on every poll. Three changes cut it by 19x: the response is '
    'gzipped by the route handler itself (the dev server does not compress), '
    'evidence blobs were removed from the wire and are lazy-loaded per alert, '
    'and the wire payload is capped at the newest 100 alerts while scoring still '
    'runs over the full set. The result is a roughly 60 KB boot snapshot with a '
    '15-second abort timeout and a 3-second retry cadence until first success.'))
story += stat_row([
    ('1.13 MB to 60 KB', 'state payload (19x smaller)'),
    ('100%', 'deterministic exam order'),
    ('25 +/- 5', 'answers per option (of 100)'),
    ('300', 'in-memory alert capacity'),
])

# ═══ 8. Quality Assurance ═══
story += h1_block('8. Quality Assurance and Testing', para(
    'The project is guarded by four independent quality layers, all of which '
    'were executed against the final build.'))
story += h2_block('8.1 Static gates')
story.append(para(
    'ESLint 9 reports no issues across the repository, and strict TypeScript '
    'compilation (tsc --noEmit) reports zero errors in application source. The '
    'production build (next build) completes cleanly, including the standalone '
    'server output used for deployment.'))
story += h2_block('8.2 Content audit')
story.append(para(
    'The audit script (scripts/audit-academy.ts) asserts 2,059 conditions over '
    'the training content: exact lesson counts per track, unique identifiers and '
    'titles, minimum body length per lesson section, tips presence, three exams '
    'of exactly 100 questions with four unique options and in-range answer '
    'indices, explanations on every question, the 40 percent answer-share cap, '
    'and glossary coverage of at least 70 terms. The final run passes all 2,059 '
    'checks with zero problems.'))
story += h2_block('8.3 End-to-end browser verification')
story.append(para(
    'Real-browser sessions (Playwright via the agent-browser tool) exercised the '
    'full product surface: a complete 100-question certification exam scored '
    '100/100 with the authenticated result surviving reloads, alert triage '
    'including lazy evidence loading and deduplication across poll cycles, the '
    'engine socket reaching Engine Live state with live network telemetry, and '
    'the AI Analyst tab returning structured coaching for a live alert.'))
story += h2_block('8.4 Resilience hardening verified under adverse conditions')
story += make_table(
    ['Failure scenario', 'Behaviour', 'Verification'],
    [
        ['Slow or stalled tunnel', '15 s fetch abort, 3 s retry until ready', 'state API behind preview tunnel'],
        ['Large alert backlog', 'gzip + evidence lazy-load keep boot at ~60 KB', 'wire measurement, 19x reduction'],
        ['Engine unreachable', 'app boots on polling alone; badge shows Offline', 'proxy shutdown test'],
        ['Browser refresh mid-exam', 'exam answers and auth persist', 'E2E reload assertion'],
        ['Port conflict on dev server', 'documented direct-binary recovery', 'isolated-install test'],
    ],
    [0.30, 0.40, 0.30],
    caption='Table 8. Resilience matrix.')

# ═══ 9. Installation & Run Guide ═══
story += h1_block('9. Installation and Run Guide', para(
    'The complete source package (CyberRange-SOC-Complete-Source.zip) contains '
    'everything needed to run the platform: application source, the engine '
    'mini-service, the Prisma schema, the SQLite database, configs and '
    'documentation. Dependencies are not bundled; they are restored from the '
    'lockfile in one command.'))
story += h2_block('9.1 Prerequisites')
story += bullets([
    'Node.js 20 or newer, or Bun 1.3 or newer (either runtime works)',
    'npm 10+ (ships with Node) - used for installs below',
    'About 500 MB of free disk space for dependencies',
])
story += h2_block('9.2 Run locally - step by step')
story += code_block([
    '# 1. unzip and enter the project',
    'unzip CyberRange-SOC-Complete-Source.zip',
    'cd CyberRange-SOC-Complete-Source',
    '',
    '# 2. install application dependencies',
    'npm install',
    '',
    '# 3. prepare the database (idempotent)',
    'npx prisma generate',
    'npx prisma db push',
    '',
    '# 4. start the detection engine (second terminal)',
    'cd mini-services/soc-engine',
    'npm install && npx tsx index.ts',
    '',
    '# 5. start the app (first terminal)',
    'npm run dev',
    '',
    '# 6. open http://localhost:3000',
])
story.append(para(
    'The database ships with training progress intact; delete db/custom.db and '
    'rerun npx prisma db push for a factory-fresh classroom image.'))
story += h2_block('9.3 Production build')
story += code_block([
    'npm run build',
    'npm start',
    '# serves the standalone server on port 3000',
])
story += h2_block('9.4 Deployment options', para(
    'The application deploys anywhere Node runs - a VM, a container, or a '
    'Node-capable PaaS. Two things to remember when moving beyond localhost: the '
    'engine must run on the same host as the app (the proxy targets '
    '127.0.0.1:3004), and DATABASE_URL in .env must point at the SQLite file '
    'path on that host. For a fully managed front-end deployment on Vercel, '
    'deploy the app there and host the engine on a small VM, adjusting the proxy '
    'target to its address. Full hosting notes live in RUN-LOCALLY.md inside the '
    'package.'))
story += h2_block('9.5 Common operations')
story += make_table(
    ['Task', 'Command'],
    [
        ['Reset training progress', 'rm db/custom.db && npx prisma db push'],
        ['Re-run content audit', 'npx tsx scripts/audit-academy.ts'],
        ['Lint / type-check', 'npm run lint ; npx tsc --noEmit'],
        ['Regenerate Prisma client', 'npm run db:generate'],
    ],
    [0.42, 0.58],
    mono_cols=(1,),
    caption='Table 9. Operations quick reference.')

# ═══ Appendix A ═══
story += h1_block('Appendix A. Project File Map', para(
    'The source package mirrors the repository layout below; excluded are only '
    'third-party dependencies (node_modules), build output (.next) and version '
    'metadata (.git), all of which are restored or generated on install.'))
story += make_table(
    ['Path', 'Contents'],
    [
        ['src/app/', 'App Router pages and REST route handlers (soc APIs, engine proxy, ai-assist)'],
        ['src/components/soc/', '14 feature modules: dashboard, triage, incidents, network, terminal, intel, vulns, playbooks, academy, career'],
        ['src/components/ui/', '48 shadcn/ui primitives'],
        ['src/lib/soc/', 'Domain logic: store, scoring, academy curricula, exams, glossary, templates, evidence, intel, playbooks, exam balancing'],
        ['src/store/', 'Zustand client store (soc-client.ts)'],
        ['mini-services/soc-engine/', 'Detection and telemetry engine (socket.io, port 3004)'],
        ['prisma/', 'Schema and migration state for SQLite'],
        ['db/', 'custom.db - shipped database with training progress'],
        ['scripts/', 'audit-academy.ts, e2e-exam-run.sh, packaging and report tooling'],
        ['public/', 'Static assets (logo, robots.txt)'],
        ['RUN-LOCALLY.md', 'Condensed run and self-hosting guide'],
        ['Caddyfile', 'Optional same-host reverse-proxy configuration'],
    ],
    [0.30, 0.70],
    mono_cols=(0,),
    caption='Table 10. Package layout.')

# ── build ───────────────────────────────────────────────────────
doc = TocDocTemplate(
    OUT_PDF, pagesize=A4,
    leftMargin=MARGIN, rightMargin=MARGIN,
    topMargin=0.95 * inch, bottomMargin=0.85 * inch,
    title=DOC_TITLE, author='Z.ai', creator='Z.ai',
    subject='Complete project and technology report for the CyberRange SOC analyst training platform',
)
doc.multiBuild(story, onFirstPage=paint_page, onLaterPages=paint_page)
print('body pdf written:', OUT_PDF)
