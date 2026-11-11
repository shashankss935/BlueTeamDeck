# ============================================================
# CyberRange SOC — Course-book generator (Phase 3 + 6)
#
# Reads the per-course manifests produced by extract-courses.ts
# and renders seven complete PDF course books:
#   SOC-101-Complete-Course.pdf
#   SOC-201-Complete-Course.pdf
#   SOC-301-Complete-Course.pdf
#   NET-401-Complete-Course.pdf
#   CLOUD-401-Complete-Course.pdf
#   DET-401-Complete-Course.pdf
#   CTI-401-Complete-Course.pdf
#
# Pipeline per book: ReportLab body (TOC + chapters + appendices,
# auto TOC via TocDocTemplate/multiBuild) → HTML cover (cover.md
# Template 07, rendered by html2poster.js) → pypdf merge →
# download/ + public/courses/.
#
# Run:  python3 scripts/export/generate_books.py [CODE ...]
# ============================================================

import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from book_lib import (  # noqa: E402
    S, AVAIL_W, MARGIN, BORDER, esc, inline, md_to_flowables, safe_keep_together,
    heading, chapter_head, callout_box, lab_callout, quiz_block, simple_table,
    TocDocTemplate, page_decorations, cover_html_for,
)
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (
    Paragraph, Spacer, PageBreak, KeepTogether, CondPageBreak, HRFlowable,
)
from reportlab.platypus.tableofcontents import TableOfContents
from pypdf import PdfReader, PdfWriter

ROOT = '/home/z/my-project'
OUT = f'{ROOT}/scripts/export/out'
DOWNLOAD = f'{ROOT}/download'
PUBLIC_COURSES = f'{ROOT}/public/courses'
PDF_SKILL = f'{ROOT}/skills/pdf'

GENERATED_AT = 'GENERATED_AT_PLACEHOLDER'

BODY_START_ATTR = '_zone_body_start'


class BodyStart(Spacer):
    """Zero-height marker: first flowable of the Arabic-numbered body zone."""
    def __init__(self):
        super().__init__(0, 0)
        setattr(self, BODY_START_ATTR, True)


# ---------------------------------------------------------------- chapter 1
def about_chapter(m: dict) -> list:
    c, st = m['course'], m['course']['stats']
    story = chapter_head('COURSE HANDBOOK', 'About This Course')
    story.append(Paragraph(inline(c['blurb']), S['body']))
    story.append(Spacer(1, 4))

    story.append(Paragraph('<b>Course facts</b>', S['h3']))
    rows = [
        ['Course ID', c['code']],
        ['Full title', c['name']],
        ['Career tier', f"{c['tier']} path"],
        ['Structure', f"{st['modules']} modules → {st['lessons']} lessons, capped by a capstone exercise"],
        ['Reading time', f"~{st['minutes']} minutes of lesson reading"],
        ['Lesson sections', f"{st['sections']} titled sections ({st['sectionChars']:,} characters of source content)"],
        ['Field tips', str(st['tips'])],
        ['Knowledge checks', f"{st['knowledgeCheckQuestions']} questions across {st['lessons']} lesson checks (server-graded)"],
        ['Rewind quizzes', f"{st['rewindQuestions']} questions across {st['modules']} module rewinds (server-graded)"],
        ['Certification exam', (f"{c['examId']} — {st['examQuestions']} questions, 70% pass mark"
                                if c.get('examId') else 'none — specialist elective, certified by checks + rewinds')],
    ]
    story.append(simple_table(['Field', 'Value'], rows, [0.24, 0.76]))
    story.append(Spacer(1, 8))

    story.append(Paragraph('<b>The learning path at a glance</b>', S['h3']))
    story.append(Paragraph(
        'The path follows the same sequence as the Career Learning Paths interface: '
        'each module groups lessons, closes with a Topic Rewind quiz and a hands-on lab '
        'preset, and the path ends with a capstone exercise.', S['body']))
    map_rows = []
    for mod in m['modules']:
        lesson_ids = ', '.join(mod['lessonIds'])
        map_rows.append([f"Module {mod['idx']}", mod['title'], f"{len(mod['lessonIds'])} lessons", lesson_ids])
    story.append(simple_table(['#', 'Module', 'Lessons', 'Lesson IDs (source order)'],
                              map_rows, [0.09, 0.37, 0.12, 0.42]))
    story.append(Spacer(1, 8))

    story.append(Paragraph('<b>Completing this path</b>', S['h3']))
    req = m['completionRequirements']
    story.append(Paragraph(
        'Path completion in the app requires: ' + inline(req['lessonsRead']) + '; '
        + inline(req['knowledgeChecks']) + '; ' + inline(req['rewindQuizzes'])
        + '; and the ' + inline(req['capstone']) + '. '
        + inline(req['certification']) + '.', S['body']))

    story.append(Paragraph('<b>How to use this book</b>', S['h3']))
    story.append(Paragraph(
        'This book is the complete offline edition of the ' + esc(c['code'])
        + ' Career Learning Path. Every lesson is reproduced verbatim from the course source: '
        'all sections, field tips, knowledge checks, rewind quizzes, lab presets, the capstone'
        + (', and the full certification-exam question bank' if m.get('exam') else '')
        + '. Read a lesson, answer its knowledge check on paper, then open the app to have it graded, '
        'close each module with the Topic Rewind quiz, and run every lab preset in the Training Lab. '
        'Answer keys and explanations live in the app and are revealed after submission — they are '
        'deliberately absent from this book, so it can double as a self-assessment workbook.', S['body']))
    return story


# ---------------------------------------------------------------- modules
def lesson_chapter_els(m: dict, mod: dict, lesson: dict, lesson_no: int, running: dict) -> list:
    story = []
    key = f"{m['course']['code']}/lesson/{lesson['id']}"
    running['lesson_no'] = running.get('lesson_no', 0) + 1
    head = heading(f"Lesson {lesson_no}: {lesson['title']}", 'h2', level=1,
                   toc_text=f"Lesson {lesson_no} — {lesson['title']}")
    meta = Paragraph(
        f"<font name='DejaVuSans' size='7.6' color='#5a7a96'>{lesson['id']}</font>"
        f"  ·  ~{lesson['mins']} min read  ·  {len(lesson['sections'])} sections",
        S['meta'])
    first_sec = lesson['sections'][0]
    sec_head = Paragraph(inline(first_sec['h']), S['h3'])
    story.extend(safe_keep_together([head, meta, sec_head]))
    body = []
    md_to_flowables(first_sec['md'], body)
    story.extend(body)
    for sec in lesson['sections'][1:]:
        sh = Paragraph(inline(sec['h']), S['h3'])
        story.extend(safe_keep_together([sh]))
        md_to_flowables(sec['md'], story)

    if lesson.get('tips'):
        story.append(Spacer(1, 2))
        tip_els = [Paragraph('<b>Field tips</b>', S['h4'])]
        for tip in lesson['tips']:
            tip_els.append(Paragraph(inline(tip['text'] if isinstance(tip, dict) else tip), S['bullet'], bulletText='•'))
        story.extend(safe_keep_together(tip_els))

    if lesson.get('_kc'):
        story.append(Paragraph('<b>Knowledge Check</b>', S['h3']))
        story.append(Paragraph(
            'Two questions on this lesson, exactly as served by the app.', S['meta']))
        quiz_block(lesson['_kc'], 'lesson', story)
    return story


def module_chapter(m: dict, mod: dict, lesson_counter: list) -> list:
    story = chapter_head(f"MODULE {mod['idx']} OF {len(m['modules'])}", mod['title'],
                         toc_text=f"Module {mod['idx']} — {mod['title']}")
    story.append(Paragraph(inline(mod['blurb']), S['body']))
    story.append(Paragraph(
        f"<font name='DejaVuSans' size='7.6' color='#5a7a96'>{mod['id']}</font>"
        f"  ·  lessons: {', '.join(mod['lessonIds'])}", S['meta']))
    story.append(Spacer(1, 4))
    for les in mod['lessons']:
        les = dict(les)
        kc = next((k for k in m['knowledgeChecks'] if k['id'] == f"lesson:{les['id']}"), None)
        les['_kc'] = kc
        lesson_counter[0] += 1
        story.extend(lesson_chapter_els(m, mod, les, lesson_counter[0], {}))
    # Topic rewind (mirrors the app's ModuleRewind: takeaways + rewind quiz + lab)
    if mod.get('rewind'):
        story.append(Paragraph('<b>Topic Rewind</b>', S['h3']))
        takeaways = []
        for les in mod['lessons']:
            if les['tips']:
                takeaways.append(les['tips'][0]['text'])
        if takeaways:
            story.append(Paragraph('Before moving on, lock in the key field lessons from this module:', S['meta']))
            for t in takeaways:
                story.append(Paragraph(inline(t), S['bullet'], bulletText='•'))
        story.append(Spacer(1, 4))
        story.append(Paragraph('<b>Topic Rewind Quiz</b>', S['h4']))
        quiz_block(mod['rewind'], 'rewind', story)
    if mod.get('lab'):
        story.append(lab_callout(mod['lab'], mod['labTitle']))
        story.append(Spacer(1, 6))
    return story


def capstone_chapter(m: dict) -> list:
    cap = m['capstone']
    story = chapter_head('FINAL EXERCISE', cap['title'], toc_text=cap['title'])
    story.append(Paragraph(inline(cap['blurb']), S['body']))
    story.append(Paragraph(
        'The capstone is flagged "no hand-holding" in the app: no step guidance, no hints — '
        'everything from this path, under real shift conditions.', S['meta']))
    story.append(Spacer(1, 4))
    if cap.get('lab'):
        story.append(lab_callout(cap['lab'], 'Everything from this path, under real shift conditions.'))
    else:
        # exam-based capstones (NET-401 Wire Assessment and the specialist
        # assessments) carry no lab preset — the exam IS the capstone
        story.append(callout_box('ASSESSMENT CAPSTONE', [
            Paragraph(inline('This capstone is the linked certification assessment itself — '
                             'taken in the app, graded on the server, answers never printed here.'), S['calloutBody'])]))
    return story


def exam_chapter(m: dict) -> list:
    exam = m['exam']
    story = chapter_head('CERTIFICATION', exam['name'], toc_text=f"Certification Exam — {exam['name']}")
    story.append(Paragraph(inline(exam['blurb']), S['body']))
    story.append(Spacer(1, 4))
    story.append(Paragraph('<b>Exam facts</b>', S['h3']))
    story.append(simple_table(
        ['Field', 'Value'],
        [
            ['Exam ID', exam['id']],
            ['Difficulty', exam['difficulty']],
            ['Career tier', exam['tier']],
            ['Questions', str(exam['questionCount'])],
            ['Pass mark', f"{exam['passMark']} of {exam['questionCount']} ({round(exam['passPct'] * 100)}%)"],
            ['XP', f"+{exam['xpPerCorrect']} per correct answer (improvement over best score only)"],
            ['Grading', 'graded in the app; best score is kept per exam'],
        ], [0.24, 0.76]))
    story.append(Spacer(1, 8))
    story.append(Paragraph('<b>Knowledge-area breakdown</b>', S['h3']))
    topics = sorted(exam['topicCounts'].items(), key=lambda kv: -kv[1])
    story.append(simple_table(['Knowledge area', 'Questions'],
                              [[t, str(n)] for t, n in topics], [0.7, 0.3]))
    story.append(Spacer(1, 8))
    story.append(callout_box(
        'ABOUT THE ANSWER KEY',
        [Paragraph(inline(
            'All 100 questions and every answer option are printed below, in the exact order the '
            'exam serves them. Correct answers and per-question explanations exist in the source but '
            'are revealed in the app only after you submit an attempt — they are intentionally not '
            'printed here. Sit the exam in the app to be scored.'), S['calloutBody'])],
        border_color=BORDER, bg='#edf2f9'))
    story.append(Spacer(1, 4))
    for q in exam['questions']:
        els = [Paragraph(f"<b>Q{q['n']:03d}</b> <font size='8.5' color='#5a7a96'>[{esc(q['topic'])}]</font>"
                         f"<br/>{inline(q['q'])}", S['question'])]
        for oi, opt in enumerate(q['options']):
            els.append(Paragraph(f'{chr(65 + oi)}.  {inline(opt)}', S['option']))
        story.extend(safe_keep_together(els))
    return story


# ---------------------------------------------------------------- appendices
def lab_appendix(m: dict) -> list:
    ref = m['trainingLabReference']
    story = chapter_head('APPENDIX A', 'Hands-On Lab Companion',
                         toc_text='Appendix A — Hands-On Lab Companion')
    story.append(Paragraph(inline(ref['note']), S['body']))
    story.append(Spacer(1, 4))

    story.append(Paragraph('<b>Lab presets referenced by this path</b>', S['h3']))
    preset_rows = []
    for mod in m['modules']:
        lab = mod['lab']
        preset_rows.append([f"Module {mod['idx']} lab", mod['labTitle'],
                            f"{lab['level']} · {lab['modeName']} · {lab['difficultyName']} · {lab['lengthName']}",
                            ', '.join(c['name'] for c in lab['categories'])])
    cap = m['capstone']
    if cap.get('lab'):
        lab = cap['lab']
        preset_rows.append(['Capstone', cap['title'],
                            f"{lab['level']} · {lab['modeName']} · {lab['difficultyName']} · {lab['lengthName']}",
                            ', '.join(c['name'] for c in lab['categories'])])
    else:
        # exam-based capstones carry no lab preset — the exam IS the capstone
        preset_rows.append(['Capstone', cap['title'], 'linked certification assessment (no lab preset)', '—'])
    story.append(simple_table(['Slot', 'Lab title', 'Preset', 'Scenario categories'],
                              preset_rows, [0.13, 0.37, 0.27, 0.23]))
    story.append(Spacer(1, 8))

    story.append(Paragraph('<b>Analyst levels</b>', S['h3']))
    story.append(simple_table(['Level', 'Title', 'Role', 'Target audience'],
                              [[l['id'], l['title'], l['role'], l['target']] for l in ref['levels']],
                              [0.08, 0.28, 0.34, 0.30]))
    story.append(Spacer(1, 8))
    story.append(Paragraph('<b>Learning modes</b>', S['h3']))
    story.append(simple_table(['Mode', 'Name', 'What it means'],
                              [[x['id'], x['name'], x['blurb']] for x in ref['modes']],
                              [0.14, 0.24, 0.62]))
    story.append(Spacer(1, 8))
    story.append(Paragraph('<b>Difficulty tiers</b>', S['h3']))
    story.append(simple_table(['Difficulty', 'Name', 'What changes'],
                              [[x['id'], x['name'], x['blurb']] for x in ref['difficulties']],
                              [0.15, 0.16, 0.69]))
    story.append(Spacer(1, 8))
    story.append(Paragraph('<b>Scenario lengths</b>', S['h3']))
    story.append(simple_table(['Length', 'Name', 'Time budget'],
                              [[x['id'], x['name'], x['minutes']] for x in ref['lengths']],
                              [0.15, 0.35, 0.50]))
    story.append(Spacer(1, 8))
    story.append(Paragraph('<b>Scenario categories</b>', S['h3']))
    story.append(simple_table(['Category', 'Name', 'What it covers'],
                              [[x['id'], x['name'], x['blurb']] for x in ref['categories']],
                              [0.17, 0.27, 0.56]))
    story.append(Spacer(1, 8))
    story.append(Paragraph('<b>Graded skills</b>', S['h3']))
    story.append(simple_table(['Skill', 'Name', 'What is graded'],
                              [[x['id'], x['name'], x['desc']] for x in ref['skills']],
                              [0.18, 0.27, 0.55]))
    return story


def glossary_appendix(m: dict) -> list:
    gl = m['glossary']
    story = chapter_head('APPENDIX B', 'Field Glossary',
                         toc_text='Appendix B — Field Glossary')
    story.append(Paragraph(inline(gl['note']), S['body']))
    story.append(Spacer(1, 6))
    story.append(simple_table(['Term', 'Definition'],
                              [[t['term'], t['def']] for t in gl['terms']], [0.24, 0.76]))
    return story


# ---------------------------------------------------------------- build
def build_body_pdf(m: dict, body_path: str) -> None:
    c = m['course']
    doc = TocDocTemplate(
        body_path, pagesize=A4,
        leftMargin=MARGIN, rightMargin=MARGIN, topMargin=MARGIN, bottomMargin=MARGIN,
        title=f"{c['code']} {c['name']} — Complete Course Book",
        author='Z.ai', creator='Z.ai',
        subject=f"Complete offline course book for the {c['code']} CyberRange SOC Academy career learning path",
    )
    doc._course_code = c['code']
    doc._course_name = c['name']

    story = []
    # --- TOC (front matter, roman numbering) ---
    story.append(Paragraph('<b>Table of Contents</b>', S['tocH']))
    toc = TableOfContents()
    toc.levelStyles = [S['toc0'], S['toc1']]
    story.append(toc)
    story.append(PageBreak())
    story.append(BodyStart())

    # --- chapter 1: About This Course ---
    story.extend(about_chapter(m))

    # --- modules ---
    counter = [0]
    for mod in m['modules']:
        story.extend(module_chapter(m, mod, counter))

    # --- standalone lessons (none expected; kept for completeness) ---
    for les in m.get('standaloneLessons', []):
        counter[0] += 1
        fake_mod = {'idx': 0, 'lessons': [dict(les, _kc=None)], 'rewind': None, 'lab': None,
                    'title': 'Standalone lessons', 'blurb': '', 'id': 'standalone'}
        story.extend(lesson_chapter_els(m, fake_mod, dict(les), counter[0], {}))

    # --- capstone ---
    story.extend(capstone_chapter(m))

    # --- certification exam ---
    if m.get('exam'):
        story.extend(exam_chapter(m))

    # --- appendices ---
    story.extend(lab_appendix(m))
    story.extend(glossary_appendix(m))

    doc.multiBuild(story, onFirstPage=page_decorations, onLaterPages=page_decorations)


# ---------------------------------------------------------------- cover + merge
def sh(cmd: list) -> None:
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"command failed: {' '.join(cmd)}\n{r.stdout[-2000:]}\n{r.stderr[-2000:]}")


def render_cover(manifest: dict, code: str) -> str:
    html_path = f'{OUT}/cover-{code}.html'
    pdf_path = f'{OUT}/cover-{code}.pdf'
    with open(html_path, 'w') as f:
        f.write(cover_html_for(manifest, GENERATED_AT))
    # pre-render validation (mandatory per skill)
    r = subprocess.run(['python3', f'{PDF_SKILL}/scripts/poster_validate.py', 'check-html', html_path],
                       capture_output=True, text=True)
    out = (r.stdout or '') + (r.stderr or '')
    if 'ERROR' in out:
        raise RuntimeError(f'cover HTML validation errors for {code}:\n{out[-2500:]}')
    sh(['node', f'{PDF_SKILL}/scripts/cover_validate.js', html_path])
    sh(['node', f'{PDF_SKILL}/scripts/html2poster.js', html_path, '--output', pdf_path, '--width', '794px'])
    return pdf_path


A4_W, A4_H = 595.28, 841.89


def normalize_page_to_a4(page):
    box = page.mediabox
    w, h = float(box.width), float(box.height)
    # tight threshold: even sub-point mismatches are normalized so all pages are exactly A4
    if abs(w - A4_W) > 0.3 or abs(h - A4_H) > 0.3:
        page.scale_to(A4_W, A4_H)
        page.mediabox.lower_left = (0, 0)
        page.mediabox.upper_right = (A4_W, A4_H)
    return page


def merge_with_cover(cover_pdf: str, body_pdf: str, output_pdf: str, title: str, subject: str) -> None:
    writer = PdfWriter()
    writer.add_page(normalize_page_to_a4(PdfReader(cover_pdf).pages[0]))
    for page in PdfReader(body_pdf).pages:
        writer.add_page(normalize_page_to_a4(page))
    writer.add_metadata({'/Title': title, '/Author': 'Z.ai', '/Creator': 'Z.ai', '/Subject': subject})
    with open(output_pdf, 'wb') as f:
        writer.write(f)


# ---------------------------------------------------------------- main
def build_course(code: str) -> str:
    with open(f'{OUT}/manifest-{code}.json') as f:
        m = json.load(f)
    body_path = f'{OUT}/body-{code}.pdf'
    build_body_pdf(m, body_path)
    cover_path = render_cover(m, code)
    title = f"{m['course']['code']} {m['course']['name']} — Complete Course Book"
    subject = f"Complete offline course book for the {code} CyberRange SOC Academy career learning path"
    final = f'{DOWNLOAD}/{code}-Complete-Course.pdf'
    merge_with_cover(cover_path, body_path, final, title, subject)
    os.makedirs(PUBLIC_COURSES, exist_ok=True)
    import shutil
    shutil.copyfile(final, f'{PUBLIC_COURSES}/{code}-Complete-Course.pdf')
    return final


def main():
    global GENERATED_AT
    import datetime
    GENERATED_AT = datetime.datetime.utcnow().strftime('%Y-%m-%d')
    os.makedirs(DOWNLOAD, exist_ok=True)
    codes = sys.argv[1:] or ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']
    results = []
    for code in codes:
        path = build_course(code)
        n_pages = len(PdfReader(path).pages)
        size_kb = os.path.getsize(path) // 1024
        results.append((code, path, n_pages, size_kb))
        print(f'built {code}: {n_pages} pages, {size_kb} KB -> {path}')
    print('\nall books built')


if __name__ == '__main__':
    main()
