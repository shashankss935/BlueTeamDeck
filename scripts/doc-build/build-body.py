#!/usr/bin/env python3
# ============================================================
# CyberRange SOC — Documentation Update (v37 Home + v38 Interview Room)
# Body PDF via ReportLab. Cover is rendered separately (html2poster.js)
# and merged as page 0. English document.
# ============================================================
import os, sys, hashlib

PDF_SKILL_DIR = '/home/z/my-project/skills/pdf'
sys.path.insert(0, os.path.join(PDF_SKILL_DIR, 'scripts'))

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
                                Image, PageBreak, KeepTogether, XPreformatted)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily

# ---------- fonts ----------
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

from pdf import install_font_fallback
install_font_fallback()

# ---------- Cascade palette (design_engine.py palette-cascade --intent cold --mode minimal --seed 11) ----------
PAGE_BG       = colors.HexColor('#f5f5f6')
SECTION_BG    = colors.HexColor('#edeeef')
CARD_BG       = colors.HexColor('#e8eaeb')
TABLE_STRIPE  = colors.HexColor('#eff0f0')
HEADER_FILL   = colors.HexColor('#405f6f')
COVER_BLOCK   = colors.HexColor('#49616d')
BORDER        = colors.HexColor('#c0ccd2')
ICON          = colors.HexColor('#467f9c')
ACCENT        = colors.HexColor('#227fad')
ACCENT_2      = colors.HexColor('#bd7962')
TEXT_PRIMARY  = colors.HexColor('#1b1c1d')
TEXT_MUTED    = colors.HexColor('#838a8d')
SEM_SUCCESS   = colors.HexColor('#489260')
SEM_WARNING   = colors.HexColor('#9d824c')
SEM_ERROR     = colors.HexColor('#8f4e48')
SEM_INFO      = colors.HexColor('#486684')

TABLE_HEADER_COLOR = HEADER_FILL
TABLE_ROW_ODD      = TABLE_STRIPE

# ---------- geometry ----------
PAGE_W, PAGE_H = A4
LM = RM = 0.9 * inch
TM, BM = 0.85 * inch, 0.8 * inch
AVAIL = PAGE_W - LM - RM          # ~465pt

OUT = '/home/z/my-project/scripts/doc-build/body.pdf'
IMG = '/home/z/my-project/scripts/doc-build/img'

# ---------- styles ----------
h1 = ParagraphStyle('H1', fontName='FreeSerif', fontSize=19, leading=24,
                    textColor=HEADER_FILL, spaceBefore=18, spaceAfter=10)
h2 = ParagraphStyle('H2', fontName='FreeSerif', fontSize=13.5, leading=18,
                    textColor=TEXT_PRIMARY, spaceBefore=14, spaceAfter=6)
body = ParagraphStyle('Body', fontName='FreeSerif', fontSize=10.5, leading=16.5,
                      textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY, spaceAfter=8)
lead = ParagraphStyle('Lead', fontName='FreeSerif', fontSize=11, leading=17.5,
                      textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY, spaceAfter=10)
quote = ParagraphStyle('Quote', fontName='FreeSerif-Italic', fontSize=10.5, leading=16,
                       textColor=TEXT_PRIMARY, leftIndent=24, spaceBefore=4, spaceAfter=10)
caption = ParagraphStyle('Caption', fontName='FreeSerif', fontSize=8.5, leading=12,
                         textColor=TEXT_MUTED, alignment=TA_CENTER, spaceBefore=3, spaceAfter=6)
th = ParagraphStyle('TH', fontName='FreeSerif', fontSize=9.5, leading=13,
                    textColor=colors.white, alignment=TA_LEFT)
td = ParagraphStyle('TD', fontName='FreeSerif', fontSize=9.5, leading=13.5,
                    textColor=TEXT_PRIMARY, alignment=TA_LEFT)
tdc = ParagraphStyle('TDc', fontName='FreeSerif', fontSize=9.5, leading=13.5,
                     textColor=TEXT_PRIMARY, alignment=TA_CENTER)
code = ParagraphStyle('Code', fontName='DejaVuSans', fontSize=7.3, leading=10.2,
                      textColor=TEXT_PRIMARY)
statnum = ParagraphStyle('StatNum', fontName='FreeSerif', fontSize=21, leading=25,
                         textColor=ACCENT, alignment=TA_CENTER)
statlab = ParagraphStyle('StatLab', fontName='FreeSerif', fontSize=8, leading=11,
                         textColor=TEXT_MUTED, alignment=TA_CENTER)
toc_h = ParagraphStyle('TOCH', fontName='FreeSerif', fontSize=19, leading=24,
                       textColor=HEADER_FILL, spaceAfter=14)
toc0 = ParagraphStyle('TOC0', fontName='FreeSerif', fontSize=11, leading=20,
                      textColor=TEXT_PRIMARY, leftIndent=0)
toc1 = ParagraphStyle('TOC1', fontName='FreeSerif', fontSize=9.5, leading=16,
                      textColor=TEXT_MUTED, leftIndent=16)

# ---------- TOC machinery ----------
from reportlab.platypus.tableofcontents import TableOfContents

class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

def add_heading(text, style, level=0):
    key = f'h_{hashlib.md5(text.encode()).hexdigest()[:8]}'
    p = Paragraph(f'<a name="{key}"/><b>{text}</b>', style)
    p.bookmark_name = key
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

MAX_KEEP = A4[1] * 0.4
def safe_keep(elements):
    total = 0
    for el in elements:
        w, h = el.wrap(AVAIL, A4[1])
        total += h
    if total <= MAX_KEEP:
        return [KeepTogether(elements)]
    if len(elements) >= 2:
        return [KeepTogether(elements[:2])] + list(elements[2:])
    return list(elements)

# ---------- helpers ----------
FIG_N = {'count': 0}
def figure(fname, caption_text, width=AVAIL):
    path = os.path.join(IMG, fname)
    img = Image(path, width=width, height=width * 900 / 1440.0)
    FIG_N['count'] += 1
    cap = Paragraph(f'Figure {FIG_N["count"]} — {caption_text}', caption)
    return safe_keep([img, cap])

def codebox(code_text):
    inner = XPreformatted(code_text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'), code)
    t = Table([[inner]], colWidths=[AVAIL - 8])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), CARD_BG),
        ('LINEBEFORE', (0, 0), (0, -1), 2.2, ACCENT),
        ('TOPPADDING', (0, 0), (-1, -1), 7),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
    ]))
    t.hAlign = 'CENTER'
    return t

def datatable(header, rows, ratios, center_cols=()):
    widths = [r * AVAIL for r in ratios]
    data = [[Paragraph(f'<b>{c}</b>', th) for c in header]]
    for row in rows:
        cells = []
        for i, c in enumerate(row):
            cells.append(Paragraph(c, tdc if i in center_cols else td))
        data.append(cells)
    t = Table(data, colWidths=widths, hAlign='CENTER', repeatRows=1)
    style = [
        ('BACKGROUND', (0, 0), (-1, 0), TABLE_HEADER_COLOR),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('LEFTPADDING', (0, 0), (-1, -1), 7),
        ('RIGHTPADDING', (0, 0), (-1, -1), 7),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]
    for i in range(1, len(data)):
        style.append(('BACKGROUND', (0, i), (-1, i), colors.white if i % 2 else TABLE_ROW_ODD))
    t.setStyle(TableStyle(style))
    return t

def statband(items):
    cells, n = [], len(items)
    for num, lab in items:
        cells.append([Paragraph(f'<b>{num}</b>', statnum), Paragraph(lab, statlab)])
    row_num = [c[0] for c in cells]
    row_lab = [c[1] for c in cells]
    t = Table([row_num, row_lab], colWidths=[AVAIL / n] * n, hAlign='CENTER')
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), SECTION_BG),
        ('LINEABOVE', (0, 0), (-1, 0), 2, ACCENT),
        ('TOPPADDING', (0, 0), (-1, 0), 10),
        ('BOTTOMPADDING', (0, 1), (-1, 1), 9),
        ('TOPPADDING', (0, 1), (-1, 1), 1),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
    ]))
    return t

def callout(text, color=ACCENT):
    p = Paragraph(text, ParagraphStyle('CO', parent=body, alignment=TA_LEFT, spaceAfter=0))
    t = Table([[p]], colWidths=[AVAIL])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), SECTION_BG),
        ('LINEBEFORE', (0, 0), (0, -1), 2.4, color),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
    ]))
    return t

# ---------- page furniture ----------
def on_page(canvas, doc):
    canvas.saveState()
    canvas.setFont('FreeSerif', 8)
    canvas.setFillColor(TEXT_MUTED)
    canvas.drawString(LM, PAGE_H - 0.5 * inch, 'CyberRange SOC — Documentation Update · v37 Home + v38 Interview Room')
    canvas.setStrokeColor(BORDER)
    canvas.setLineWidth(0.6)
    canvas.line(LM, PAGE_H - 0.56 * inch, PAGE_W - RM, PAGE_H - 0.56 * inch)
    canvas.line(LM, 0.55 * inch, PAGE_W - RM, 0.55 * inch)
    canvas.drawRightString(PAGE_W - RM, 0.38 * inch, str(canvas.getPageNumber()))
    canvas.drawString(LM, 0.38 * inch, 'Z.ai · SOC Analyst Training Platform')
    canvas.restoreState()

# ============================================================
# STORY
# ============================================================
story = []

# ---- TOC page ----
story.append(Paragraph('<b>Contents</b>', toc_h))
toc = TableOfContents()
toc.levelStyles = [toc0, toc1]
story.append(toc)
story.append(PageBreak())

# ============================================================
# 1. What this update covers
# ============================================================
story.append(add_heading('1. What this update covers', h1))
story.append(Paragraph(
    'This document is the live companion to the Complete Platform Documentation: it records the two newest '
    'chapters of the working product, both built directly from operator feedback. The first request was about '
    'the Interview Room: the single shared interview process with a level selector was not what the platform '
    'needed. Each level — L1, L2 and L3 — required its own complete multi-round interview, with knowledge and '
    'hands-on merged into one continuous process rather than offered as two separate formats. The second '
    'request was simpler and just as fair: the site had no home page at all, and a first-time visitor was '
    'dropped straight onto the operations floor.', lead))
story.append(Paragraph(
    'Both shipped in this update. The Home landing screen (v37) gives the platform a standard entry point that '
    'orients a new analyst before they touch the console. The Interview Room (v38) was rebuilt around a '
    'three-round process per level — technical screening, hands-on lab, capstone panel — where the capstone '
    'round interleaves advanced knowledge questions with a final live case, exactly the hiring-decision round '
    'of a real interview day. The voice pipeline was overhauled in the same pass so the interviewer asks and '
    'answers smoothly and correctly, judged against the platform\u2019s own bar: as close to Siri as this stack '
    'allows.', body))
story.append(Spacer(1, 6))
story.append(statband([
    ('19', 'workspace views (Home included)'),
    ('3 × 3', 'levels × interview rounds'),
    ('227', 'tests passing (bun test)'),
    ('−3.6 dBFS', 'measured interviewer line peak'),
    ('0 dead air', 'voice prefetch pipeline'),
]))
story.append(Spacer(1, 12))
story.append(callout(
    '<b>Scope.</b> This update covers the two new surfaces and everything they touch: the Home landing screen '
    '(v37), the rebuilt Interview Room process (v38), the voice I/O pipeline, the API contract, the verification '
    'evidence collected on the running system, and the code map. The existing Complete Platform Documentation '
    'remains the reference for the other seventeen workspaces.', SEM_INFO))

# ============================================================
# 2. v37 — The Home landing screen
# ============================================================
story.append(add_heading('2. v37 — The Home landing screen', h1))

story.append(add_heading('2.1 Why there was no home page', h2))
story.append(Paragraph(
    'The platform started life as a console-first product: opening the URL dropped the visitor straight into '
    'the Command Center, and every other screen was one sidebar click away. That decision made sense while the '
    'site was a personal simulator, but it left the product without a front door — no orientation, no answer '
    'to "what is this and where do I start", no space that reflects the analyst\u2019s rank and shift state '
    'before the ops floor hits. The single-page shell routes every workspace through a hash URL '
    '(<font name="DejaVuSans" size="8.5">#/dashboard</font>, <font name="DejaVuSans" size="8.5">#/interview</font> '
    'and friends), but the root path had no distinct surface of its own: it simply rendered the console\u2019s '
    'default view.', body))
story.append(Paragraph(
    'v37 fixes this with a proper Home view that is now the first thing the platform renders. It is not a '
    'marketing page bolted in front of the app — it is a live, data-connected landing screen built from the '
    'same zustand store the console runs on, so everything on it is real: the engine status, the alert queue '
    'depth, the analyst\u2019s rank, XP and accuracy, and the shift state. Deep links keep working exactly as '
    'before; Home only appears when no specific workspace was requested.', body))

story.append(add_heading('2.2 What Home shows', h2))
story.append(Paragraph(
    'The hero greets the analyst by rank ("Welcome back, Junior Analyst"), carries the v36 range-mark reticle '
    'as its signature mark, and renders a live status strip: <b>ENGINE LIVE</b>, open alerts, critical alerts '
    'and the current shift state. Four quick actions sit directly under it — jump to the Command Center, go to '
    'triage, start the shift, or replay the onboarding tour. Below, a "Start here" checklist gives first-shift '
    'analysts four concrete steps (learn the console, clear your first alerts, train hands-on, go on shift) '
    'with completion state wired to real progress.', body))
story.extend(figure('home-dark-2.png',
    'Home landing screen (dark theme): live hero, quick actions, Start-here checklist and the workspace grid.'))
story.append(Paragraph(
    'The "Every workspace" grid lists all nineteen screens in four groups (Operations, Intelligence, Process, '
    'Learn) with one honest line of description each, so the Home page doubles as a product map. The right '
    'rail shows the analyst\u2019s progress — rank, XP to next promotion, triage accuracy, alerts worked, '
    'incidents closed, achievements — plus a "Right now on the floor" panel summarizing live queue depth. '
    'Everything is a click away, and nothing on the page is static filler.', body))
story.extend(figure('home-light.png',
    'Home in light theme — the landing screen respects both halves of the Slate Axiom design system.'))

story.append(add_heading('2.3 Mechanism', h2))
story.append(Paragraph(
    'The store\u2019s initial view is now <font name="DejaVuSans" size="8.5">\'home\'</font>, and the hash '
    'router resolves any explicit deep link straight to its workspace — Home is what renders only when the '
    'URL carries no view (or <font name="DejaVuSans" size="8.5">#/home</font>). The view reads live engine '
    'state from the store that the rest of the console shares, so there is no second poll loop, no duplicate '
    'fetch, and no risk of the landing screen disagreeing with the console about queue depth or shift state. '
    'The onboarding tour integrates from Home (replay entry point), and the progress rail reads the same '
    'rank/XP model that drives the Academy and Career screens.', body))
story.append(codebox('''// src/store/soc-client.ts — the landing decision
view: 'home',          // v37: boot to the Home landing screen,
setView: (v) => set({ view: v }),
// …hash deep links still resolve any explicit #/workspace first,
// so /#/triage lands in Alert Triage, never on Home.'''))

# ============================================================
# 3. v38 — The Interview Room, rebuilt
# ============================================================
story.append(add_heading('3. v38 — The Interview Room, rebuilt', h1))

story.append(add_heading('3.1 The requirement', h2))
story.append(Paragraph('The rebuild was driven by one clear requirement:', body))
story.append(Paragraph(
    '"…for L1 separate 2 or 3 rounds, and for L2 separate 2 or 3 rounds, and for L3 separate 2 or 3 rounds '
    'interview process. The interview process should be more advanced, and the knowledge and hands-on part — '
    'merge them as one interview process, so the different levels have different knowledge and hands-on parts. '
    'The voice asking and voice answering part is not good; it needs 100% grade — the voice should be more '
    'smooth and correct, as Siri or Alexa."', quote))
story.append(Paragraph(
    'The pre-v38 room ran one shared question flow; the level card only re-skinned it, and "Knowledge panel" '
    'vs "Hands-on lab" was a format picker. v38 replaces that with three genuinely separate interview '
    'processes — one per level — each of which merges knowledge questions and hands-on investigation into a '
    'single continuous session: knowledge screen first, hands-on lab second, and a capstone round that '
    'interleaves advanced questions with a final live case. A spoken bridge closes each round, a round '
    'scorecard opens before the next, and the whole run ends in a hiring verdict.', body))

story.append(add_heading('3.2 Three rounds per level', h2))
story.append(Paragraph(
    'Each level defines its own round labels, personas and question banks. The L1 interview is an entry-level '
    'screening with live alert triage; L2 is a mid-level investigation day; L3 is a principal-level hunt and '
    'detection deep-dive. The three processes share the room\u2019s machinery (voice, grading, scorecards) but '
    'nothing else — content, difficulty, persona voice and round naming are all per-level.', body))
story.extend(safe_keep([
    datatable(
        ['Round', 'L1 — SOC Analyst (Entry)', 'L2 — Incident Investigator (Mid)', 'L3 — Threat Hunter (Senior)'],
        [
            ['R1 · knowledge screen',
             'Technical Screening — fundamentals, networking, SIEM and triage judgment.',
             'Investigation Screening — investigation depth, lateral movement, detection queries.',
             'Methodology Screen — hunt design, detection engineering, intel application.'],
            ['R2 · hands-on lab',
             'Hands-on Triage Lab — phishing, failed-logon bursts, SIEM and EDR work, walked out loud.',
             'Hands-on Case Lab — scope, pivots, artifacts, containment, in order with the why.',
             'Hunt & Detection Lab — build hunts and detections live; C2 and malware triage.'],
            ['R3 · capstone',
             'Judgment & Escalation Panel — advanced scenarios plus a capstone case: how you call it, escalate it, close it.',
             'Senior Judgment Panel — ransomware calls, cloud identity, stakeholders, closed with a capstone case.',
             'Principal Deep-Dive — evasion tradecraft, program leadership and a capstone hunt that decides the hire.'],
        ],
        [0.16, 0.28, 0.28, 0.28]),
    Paragraph('Table 3.1 — the three-round process, per level (from interview-persona.ts ROUND_SPECS).', caption),
]))
story.extend(figure('iv-select.png',
    'Level select: each card is a complete interview process with its own hiring titles, persona, round structure and question depth.'))

story.append(add_heading('3.3 Process lengths', h2))
story.append(Paragraph(
    'The same three-round skeleton supports three session lengths, so a candidate can run a full interview day '
    'or a fifteen-minute screen. The mix controls how many questions each round contributes; the capstone\u2019s '
    'knowledge and case counts scale with the chosen depth.', body))
story.extend(safe_keep([
    datatable(
        ['Length', 'Wall time', 'R1 screen', 'R2 lab cases', 'R3 capstone Qs', 'R3 capstone cases', 'Total'],
        [
            ['Quick', '~15 min', '2', '2', '1', '1', '6'],
            ['Standard', '~25 min', '3', '2', '2', '1', '8'],
            ['Deep', '~40 min', '4', '3', '2', '2', '11'],
        ],
        [0.14, 0.14, 0.15, 0.16, 0.17, 0.18, 0.06], center_cols={2, 3, 4, 5, 6}),
    Paragraph('Table 3.2 — question mix per process length (PROCESS_LENGTHS in interview-persona.ts).', caption),
]))

story.append(add_heading('3.4 The run, step by step', h2))
story.append(Paragraph(
    'The interviewer opens with a spoken ack that names the level and the process ("this is the complete '
    'interview for the Tier 1 analyst job — three rounds, back to back"), then Round 1 begins. Every prompt is '
    'spoken aloud and captioned; the candidate answers by voice (auto-listen arms the mic the moment the '
    'interviewer finishes) or by typing. The AI panel grades each answer with kind-aware directives — hands-on '
    'answers are graded on investigation specificity, capstone answers on judgment stretch — and a weak answer '
    'earns a spoken follow-up probe before the panel moves on, exactly like a real interviewer digging in.', body))
story.extend(figure('iv-l1-q2.png',
    'Round 1, technical screening: spoken prompt, auto-listen mic panel, and the answer box with a type-instead fallback.'))

story.append(Paragraph(
    'Scores arrive with panel feedback and a tag ("the panel digs in") that signals a follow-up is coming. The '
    'grader is deliberately honest: a vague answer lands in the 40s even when its vocabulary is right, and the '
    'feedback says precisely what a strong answer would have contained. Follow-ups are real second turns — the '
    'panel quotes the candidate\u2019s own answer and asks for the missing specificity.', body))
story.extend(figure('iv-l1-feedback.png',
    'Panel grading: 65/100 on a correct-but-generic TCP answer, with a spoken follow-up probe quoting the candidate\u2019s own words.'))

story.append(Paragraph(
    'When a round\u2019s questions are done, the interviewer says a scripted round close ("that closes the '
    'technical screen") and the scorecard appears: per-question scores, the round average, and what comes '
    'next. The candidate can continue or end the interview there and keep the report so far — the multi-round '
    'day is real, not cosmetic.', body))
story.extend(figure('iv-l1-breakcard.png',
    'Round 1 complete: scorecard (76 · 43 · 95, average 71%), spoken round close, and the bridge into the hands-on lab.'))

story.append(Paragraph(
    'Round 2 is the level\u2019s hands-on lab. Cases are live and concrete — the SIEM work case asks which log '
    'sources the candidate queries against a flagged IP, what the actual search for each is, and what question '
    'each source answers. Round 3 mixes advanced knowledge ("what is a Golden Ticket attack and what makes it '
    'so devastating?") with a final capstone case, then the interview closes with a hiring verdict: overall '
    'score, score by round, performance by track, the full transcript and a downloadable report.', body))
story.extend(figure('iv-r2-open.png',
    'Round 2, hands-on triage lab: a live SIEM case with tags (Hands-on · SIEM Work · Case) and warm-up difficulty.'))
story.extend(figure('iv-r3-open.png',
    'Round 3, capstone: advanced AD knowledge inside the hiring round — level-deep content, not a re-skin.'))
story.extend(figure('iv-report-a.png',
    'Hiring verdict: 71% overall, score by round (71 / 73 / 68) and performance by track — the weakest tracks are named.'))

story.append(add_heading('3.5 Record Grill', h2))
story.append(Paragraph(
    'Beside the voice interview, the room keeps its written drill: Record Grill builds a five-question panel '
    'from the candidate\u2019s actual record — the calls they made, the skills they missed — and asks them to '
    'defend it in writing. It is the written mirror of the v38 process: same per-level targeting, same honest '
    'grading, same evidence-first feedback.', body))
story.extend(figure('iv-grill.png',
    'Record Grill: a written panel drill generated from the candidate\u2019s weakest record area.'))

story.append(add_heading('3.6 Server-side bank and privacy', h2))
story.append(Paragraph(
    'The question bank — including every goodAnswer and grading rubric — lives only on the server and never '
    'ships in the client bundle; the browser receives prompts, ids and round metadata, never grading material. '
    'A completed run persists a sanitized InterviewRun (scores, feedback, transcript metadata) suitable for the '
    'report and the candidate\u2019s record; the raw rubric never touches the client. Sessions expire after an '
    'hour and the room caps concurrent sessions, so a stale tab cannot resurrect a half-finished panel.', body))
story.append(codebox('''// src/app/api/soc/interview/room/route.ts — the merged process
if (type === 'start') {
  const level = body.level                       // 'L1' | 'L2' | 'L3'
  const length = typeof body.length === 'string' ? body.length : 'standard'
  // v38: ONE merged process per level — knowledge screen + hands-on lab
  // + capstone. Any legacy 'mode' field in the request is ignored.
  const process = buildProcess(level, length, Math.random)
  …
  return NextResponse.json({ ok: true, session: sessionPayload(session) })
}'''))

# ============================================================
# 4. The voice pipeline
# ============================================================
story.append(add_heading('4. The voice pipeline', h1))

story.append(add_heading('4.1 What "smooth as Siri" means here', h2))
story.append(Paragraph(
    'Voice smoothness is not a single feature; it is the sum of the dead air the listener never hears. The '
    'v38 pipeline attacks every source of gap and distortion in order. The interviewer\u2019s next line is '
    'prefetched in the background the moment the current one starts playing, so when a question finishes the '
    'next line\u2019s audio is already local and playback begins with no network round-trip. Lines are split '
    'at sentence boundaries, joined with 260 ms pauses and a 90 ms lead-in breath so nothing starts clipped, '
    'and loudness-normalized across the line so every persona sits at the same perceived volume. Domain '
    'tokens that trip TTS engines are rewritten before synthesis — "ATT&CK" becomes "ATT and CK", "C2" '
    'becomes "C-two", percentages and symbols are spelled out — which is the difference between a robotic '
    'mispronunciation and a sentence that lands.', body))
story.append(codebox('''// src/app/api/soc/interview/voice/route.ts — line conditioning
const wav = concatWavs(bufs, {
  pauseMs: 260,        // sentence-boundary pauses
  leadInMs: 90,        // unclipped line starts
  targetRms: 0.1,      // consistent perceived loudness
})
// LRU cache: 96 entries, 2 h TTL — repeats are instant
// TTS retries with backoff (0 / 900 / 2200 ms) ride out 429 bursts'''))
story.append(Paragraph(
    'Measured on a live line: 6.42 s of 24 kHz mono WAV, peak at −3.6 dBFS (loud, no clipping), 2.4 s server '
    'latency — which the prefetch pipeline hides entirely. A 96-entry LRU cache with a two-hour TTL means '
    'repeated lines (acknowledgements, round closes) are served instantly. When the TTS backend throttles, '
    'the client retries once with backoff and, in the worst case, degrades gracefully to subtitle-only mode '
    'so the interview never stalls.', body))

story.append(add_heading('4.2 The answering side: mic conditioning before ASR', h2))
story.append(Paragraph(
    'The answering half got the same treatment, because "correct" transcripts start with clean input. Capture '
    'runs through echo cancellation, noise suppression and auto gain control, then an 85 Hz high-pass filter '
    'kills desk rumble and hum before it ever reaches the recognizer. Voice-activity detection auto-stops '
    'after silence, and before encoding the clip is silence-trimmed and peak-normalized (with a capped gain) '
    'so quiet or distant microphones still transcribe correctly. The finished clip is downsampled to 16 kHz '
    'mono WAV and sent to the transcribe route.', body))
story.append(codebox('''// src/components/soc/interview/voice.ts — finalize()
const conditioned = conditionSamples(merged, rate) // silence trim + peak normalize
const pcm16k = downsample(conditioned, rate, 16000)
const wav = encodeWav(pcm16k, 16000)
return { wavBase64: arrayBufferToBase64(wav), durationSec }'''))
story.append(Paragraph(
    'Auto-listen ties both halves together: the moment the interviewer finishes speaking, the recorder arms '
    'itself, so the candidate just answers out loud. A live level meter and a "your turn is coming" state '
    'make the hand-off legible, and a checkbox disables the behavior for candidates who prefer manual '
    'control.', body))

# ============================================================
# 5. Verification evidence
# ============================================================
story.append(add_heading('5. Verification evidence', h1))

story.append(add_heading('5.1 Test suite and API smoke tests', h2))
story.append(Paragraph(
    'The full suite passes at 227 tests across 10 files (bun test, 0 failures). The three-level process was '
    'smoke-tested against the running server by starting a session per level and inspecting the returned '
    'round structure — every level returns its own three rounds with the per-level labels and the correct '
    'question mix for the requested length.', body))
story.extend(safe_keep([
    datatable(
        ['Level', 'Round 1 (screen)', 'Round 2 (lab)', 'Round 3 (capstone)', 'Items'],
        [
            ['L1', 'Technical Screening · 3 Qs', 'Hands-on Triage Lab · 2 Qs', 'Judgment & Escalation Panel · 3 Qs', '8'],
            ['L2', 'Investigation Screening · 3 Qs', 'Hands-on Case Lab · 2 Qs', 'Senior Judgment Panel · 3 Qs', '8'],
            ['L3', 'Methodology Screen · 3 Qs', 'Hunt & Detection Lab · 2 Qs', 'Principal Deep-Dive · 3 Qs', '8'],
        ],
        [0.08, 0.27, 0.25, 0.30, 0.10], center_cols={0, 4}),
    Paragraph('Table 5.1 — POST /api/soc/interview/room {type:"start"} responses, standard length, live server.', caption),
]))

story.append(add_heading('5.2 A full L1 run, live', h2))
story.append(Paragraph(
    'The evidence in Chapter 3 is one continuous, real run against the production build: eight items answered '
    'across three rounds, honest grading both ways (a 95 on a specific malware answer, a 25 on a misread '
    'case), spoken follow-ups, two round scorecards, and a final verdict of 71% with per-round and per-track '
    'breakdowns. The run also exercised the failure path — the sandbox browser has no microphone, so the room '
    'fell back to "Type instead" cleanly, exactly the graceful degradation the pipeline promises.', body))
story.extend(safe_keep([
    datatable(
        ['Check', 'Result'],
        [
            ['bun test (unit + integration)', '227 pass / 0 fail across 10 files'],
            ['tsc --noEmit + lint', 'clean'],
            ['Room API start (L1 / L2 / L3)', '3 rounds each, per-level labels, correct mix'],
            ['TTS line', '24 kHz mono WAV · peak −3.6 dBFS · 2.4 s latency'],
            ['Voice failure path', 'subtitle-only fallback, interview continues'],
            ['Public URL', 'HTTPS 200, new build served'],
        ],
        [0.34, 0.66]),
    Paragraph('Table 5.2 — verification summary for the v37 + v38 update.', caption),
]))

# ============================================================
# 6. Code map and deployment notes
# ============================================================
story.append(add_heading('6. Code map and deployment notes', h1))
story.append(Paragraph(
    'The update touches one new view, one rebuilt room and its server. LOC counts are from the shipped '
    'build; the interview module (client room + server bank + voice I/O) totals roughly 5,600 lines.', body))
story.extend(safe_keep([
    datatable(
        ['File', 'LOC', 'Role'],
        [
            ['src/components/soc/home-view.tsx', '367', 'v37 Home landing: hero, checklist, workspace grid, progress rail'],
            ['src/components/soc/interview/interview-room.tsx', '1,473', 'v38 room client: level select, 3-round state machine, scorecards, verdict'],
            ['src/components/soc/interview/voice.ts', '461', 'Voice I/O hooks: TTS speak + prefetch, mic recorder conditioning'],
            ['src/components/soc/interview/record-grill.tsx', '278', 'Written panel drill built from the record'],
            ['src/lib/soc/interview-wav.ts', '254', 'WAV encode/downsample, concat with pauses, lead-in, RMS target'],
            ['src/lib/soc/interview-bank.ts', '350', 'Bank assembly: buildProcess merges knowledge + hands-on per level'],
            ['src/lib/soc/interview-bank-l1/l2/l3.ts', '1,397', 'Per-level question banks (server-only)'],
            ['src/lib/soc/interview-bank-hands-on.ts', '492', 'Hands-on case bank (server-only)'],
            ['src/lib/soc/interview-persona.ts', '166', 'Client-safe persona copy, ROUND_SPECS, PROCESS_LENGTHS'],
            ['src/app/api/soc/interview/room/route.ts', '529', 'Session lifecycle, AI grading, follow-ups, sanitized payload'],
            ['src/app/api/soc/interview/voice/route.ts', '136', 'TTS with speakable rewrites, conditioning, LRU cache'],
            ['src/app/api/soc/interview/transcribe/route.ts', '35', 'ASR endpoint for mic answers'],
        ],
        [0.42, 0.09, 0.49], center_cols={1}),
    Paragraph('Table 6.1 — the update\u2019s footprint.', caption),
]))
story.append(Paragraph(
    'Deployment follows the standard loop for this project: build the Next.js standalone bundle, stop the old '
    'server process, and restart the daemonized production server (a stale in-memory process serving an old '
    'build is the classic footgun — the restart is mandatory, not optional). The public URL then serves the '
    'new build; every screenshot in this document was captured from that running production server, in both '
    'themes, with the interview walkthrough executed end-to-end.', body))
story.append(Paragraph(
    'Where the process goes next is a straight list: more depth per level (fourth rounds for the Deep track), '
    'additional persona voices per round, and recorded-answer playback inside the final report. The machinery '
    'added in v38 — per-level round specs, merged banks, conditioned voice — is the substrate all of that '
    'builds on.', body))

# ---------- build ----------
doc = TocDocTemplate(OUT, pagesize=A4, leftMargin=LM, rightMargin=RM,
                     topMargin=TM, bottomMargin=BM,
                     title='CyberRange SOC — Documentation Update (v37 Home + v38 Interview Room)',
                     author='Z.ai')
doc.multiBuild(story, onFirstPage=on_page, onLaterPages=on_page)
print('body built:', OUT)
