# ============================================================
# CyberRange SOC — Combined course-book generator (Phases 3-7)
#
# Reads the per-course manifests produced by extract-courses.ts
# and renders ONE complete PDF volume containing all seven Academy
# courses:
#
#   CyberRange-SOC-Academy-Complete-Coursework.pdf
#     Part I   — SOC-101   Foundations
#     Part II  — SOC-201   Investigation & Response
#     Part III — SOC-301   Hunting, Forensics & Detection Engineering
#     Part IV  — NET-401   Networking Mastery (specialist elective)
#     Part V   — CLOUD-401 Cloud & Identity Compromise (specialist)
#     Part VI  — DET-401   Detection Engineering (specialist elective)
#     Part VII — CTI-401   Threat Intelligence Operations (specialist)
#     Appendix A — Hands-On Lab Companion (shared reference, once)
#     Appendix B — Field Glossary (shared, once)
#
# Pipeline: ReportLab body (master TOC + 7 parts + appendices,
# auto TOC via TocDocTemplate/multiBuild) → HTML cover (cover.md
# Template 07, rendered by html2poster.js) → pypdf merge →
# download/ + public/courses/.
#
# Run:  python3 scripts/export/generate_book.py
# ============================================================

import json
import os
import shutil
import subprocess
import sys
import datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from book_lib import (  # noqa: E402
    S, AVAIL_W, MARGIN, BORDER, esc, inline, md_to_flowables, safe_keep_together,
    heading, chapter_head, callout_box, lab_callout, quiz_block, simple_table,
    TocDocTemplate, PartStart, page_decorations, cover_html_combined,
)
from reportlab.lib.pagesizes import A4
from reportlab.platypus import Paragraph, Spacer, PageBreak, KeepTogether, CondPageBreak, HRFlowable, Preformatted
from reportlab.platypus.tableofcontents import TableOfContents
from pypdf import PdfReader, PdfWriter

ROOT = '/home/z/my-project'
OUT = f'{ROOT}/scripts/export/out'
DOWNLOAD = f'{ROOT}/download'
PUBLIC_COURSES = f'{ROOT}/public/courses'
PDF_SKILL = f'{ROOT}/skills/pdf'

BOOK_FILE = 'CyberRange-SOC-Academy-Complete-Coursework.pdf'
BOOK_TITLE = 'CyberRange SOC Academy — Complete Coursework'

ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

BODY_START_ATTR = '_zone_body_start'
GENERATED_AT = ''


class BodyStart(Spacer):
    """Zero-height marker: first flowable of the Arabic-numbered body zone."""
    def __init__(self):
        super().__init__(0, 0)
        setattr(self, BODY_START_ATTR, True)


# ---------------------------------------------------------------- front matter
def about_coursework(manifests: list) -> list:
    """Book-level 'About This Coursework' chapter (body page 1)."""
    story = chapter_head('CYBER-RANGE SOC ACADEMY', 'About This Coursework')
    tot = lambda k: sum(m['course']['stats'][k] for m in manifests)  # noqa: E731
    story.append(Paragraph(inline(
        'This volume is the complete offline edition of the CyberRange SOC Academy '
        'curriculum. It collects all seven Academy courses — the three career learning '
        'paths plus the four specialist electives — '
        + ', '.join(m['course']['code'] for m in manifests)
        + ' — in a single book, in the same order the platform presents them. Every lesson is '
        'reproduced verbatim from the course source: the practical introduction, learning '
        'objectives, all core sections, the normal-versus-suspicious baseline, the synthetic '
        'evidence artifacts with field-by-field readings, the worked investigation, common '
        'mistakes, guided practice and the solo challenge, field tips, interview preparation, '
        'references, the takeaway and the structured summary, plus the server-graded knowledge '
        'checks, rewind quizzes, lab presets, capstone exercises and the full certification-exam '
        'question banks. Nothing has been summarized, shortened or rewritten.'), S['body']))
    story.append(Spacer(1, 4))

    story.append(Paragraph('<b>The seven courses</b>', S['h3']))
    rows = []
    for i, m in enumerate(manifests):
        c, st = m['course'], m['course']['stats']
        exam = f"{m['exam']['name']} ({m['exam']['questionCount']} questions)" if m.get('exam') \
            else '40-question specialist assessment'
        rows.append([
            f"Part {ROMAN[i]}", c['code'], c['name'], f"{c['tier']} path",
            f"{st['modules']} modules · {st['lessons']} lessons · ~{st['minutes']} min",
            exam,
        ])
    story.append(simple_table(
        ['Part', 'Course ID', 'Full title', 'Tier', 'Size', 'Certification'],
        rows, [0.07, 0.11, 0.24, 0.15, 0.22, 0.21]))
    story.append(Spacer(1, 8))

    story.append(Paragraph('<b>How each part is organized</b>', S['h3']))
    story.append(Paragraph(
        'Each part mirrors the Career Learning Paths interface exactly: the path opens with its '
        'course facts and module map, then walks the modules in order. Every lesson prints the '
        'full Academy 5.0 learning arc — why the lesson exists, what you will be able to do, the '
        'core sections, the normal-versus-suspicious baseline, the evidence artifacts (all '
        'synthetic training data, labeled as such), the worked investigation, common mistakes, '
        'guided practice and the challenge, field tips, interview preparation, references and the '
        'structured summary — and closes with its server-graded Knowledge Check. Every module '
        'closes with a Topic Rewind (the key takeaways plus the rewind quiz) and the hands-on lab '
        'preset that the app launches in the Training Lab. The path ends with its capstone '
        'exercise and the full certification-exam question bank.', S['body']))

    story.append(Paragraph('<b>How to use this book</b>', S['h3']))
    story.append(Paragraph(
        'Read a lesson, answer its knowledge check on paper, then open the app to have it graded '
        '— the checks are graded on the server, so the book alone cannot tell you your score. '
        'Close each module with the Topic Rewind quiz, run every lab preset in the Training Lab, '
        'and finish each course with its capstone. Work the career ladder in order: SOC-101 '
        'assumes no prior SOC experience, SOC-201 builds on it, SOC-301 assumes both. The four '
        'specialist electives — NET-401, CLOUD-401, DET-401 and CTI-401 — are stand-alone '
        'deep dives that can be taken at any point after SOC-201.', S['body']))

    story.append(Paragraph('<b>Where the answers are</b>', S['h3']))
    story.append(Paragraph(
        'Correct answers and per-question explanations are deliberately not printed in this '
        'book. Knowledge checks and rewind quizzes are graded server-side by the platform — the '
        'answer keys never leave the server before submission — and certification-exam answers '
        'are revealed in the app only after you submit an attempt. That design is what makes the '
        'book work as a self-assessment workbook: every question here is still a real, unsolved '
        'question.', S['body']))

    story.append(Paragraph('<b>Staying current</b>', S['h3']))
    story.append(Paragraph(
        'This book is generated directly from the same course source files the platform serves '
        '(scripts/export/extract-courses.ts → generate_book.py). If the curriculum changes, the '
        'book is regenerated from that source of truth — there is no hand-maintained copy of the '
        'content to drift out of date. The download link in SOC Academy always points at the '
        'latest build.', S['body']))
    return story


# ---------------------------------------------------------------- parts
def part_opener(m: dict, part_idx: int, part_count: int) -> list:
    """Part opener: part header + About This Course content, merged."""
    c, st = m['course'], m['course']['stats']
    els = chapter_head(f'PART {ROMAN[part_idx]} OF {part_count}',
                       f"{c['code']} — {c['name']}",
                       toc_text=f"PART {ROMAN[part_idx]} — {c['code']} {c['name']}", level=0)
    # PartStart goes after the CondPageBreak so the running header flips on the
    # part's first page, never on the tail page of the previous part.
    els.insert(1, PartStart(f'Part {ROMAN[part_idx]} · {c["code"]}'))
    story = list(els)
    story.append(Paragraph(inline(c['blurb']), S['body']))
    story.append(Spacer(1, 4))

    story.append(Paragraph('<b>Course facts</b>', S['h3']))
    exam_line = (f"{c['examId']} — {st['examQuestions']} questions, 70% pass mark"
                 if c.get('examId') else 'none — specialist elective, certified by checks + rewinds')
    rows = [
        ['Course ID', c['code']],
        ['Full title', c['name']],
        ['Career tier', f"{c['tier']} path"],
        ['Structure', f"{st['modules']} modules → {st['lessons']} lessons, capped by a capstone exercise"],
        ['Reading time', f"~{st['minutes']} minutes of lesson reading"],
        ['Lesson sections', f"{st['sections']} titled sections ({st['sectionChars']:,} characters of source content)"],
        ['Field tips', str(st['tips'])],
        ['Evidence artifacts', f"{st.get('evidenceArtifacts', 0)} synthetic artifacts with {st.get('evidenceFieldDefs', 0)} field definitions"],
        ['Baseline comparisons', f"{st.get('baselineRows', 0)} normal-versus-suspicious rows"],
        ['Interview questions', str(st.get('interviewQuestions', 0))],
        ['References', str(st.get('references', 0))],
        ['Knowledge checks', f"{st['knowledgeCheckQuestions']} questions across {st['lessons']} lesson checks (server-graded)"],
        ['Rewind quizzes', f"{st['rewindQuestions']} questions across {st['modules']} module rewinds (server-graded)"],
        ['Certification exam', exam_line],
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
        map_rows.append([f"Module {mod['idx']}", mod['title'], f"{len(mod['lessonIds'])} lessons",
                         ', '.join(mod['lessonIds'])])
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

    story.append(Paragraph('<b>About this part</b>', S['h3']))
    story.append(Paragraph(
        'This part is the complete offline edition of the ' + esc(c['code'])
        + ' Career Learning Path. Every lesson is reproduced verbatim from the course source: '
        'all sections, field tips, knowledge checks, rewind quizzes, lab presets, the capstone'
        + (', and the full certification-exam question bank' if m.get('exam') else '')
        + '. Answer keys and explanations live in the app and are revealed after submission — '
        'they are deliberately absent from this book, so it can double as a self-assessment '
        'workbook.', S['body']))
    return story


def lesson_chapter_els(m: dict, code: str, lesson: dict, lesson_no: int) -> list:
    story = []
    head = heading(f"Lesson {lesson_no}: {lesson['title']}", 'h2', level=2,
                   toc_text=f"{code} · Lesson {lesson_no} — {lesson['title']}")
    meta = Paragraph(
        f"<font name='DejaVuSans' size='7.6' color='#5a7a96'>{lesson['id']}</font>"
        f"  ·  ~{lesson['mins']} min read  ·  {len(lesson['sections'])} sections",
        S['meta'])

    # ---- Academy 5.0: the complete student-facing lesson ----
    intro_els = [head, meta]

    # 1) why this lesson exists (+ prerequisites)
    if lesson.get('intro'):
        intro_els.append(Spacer(1, 4))
        story.extend(safe_keep_together(intro_els))
        story.append(callout_box('WHY THIS LESSON EXISTS', [Paragraph(inline(lesson['intro']), S['calloutBody'])]))
        if lesson.get('prereqs'):
            story.append(Paragraph('Builds on: ' + esc(', '.join(lesson['prereqs'])), S['meta']))
    else:
        story.extend(safe_keep_together(intro_els))

    # 2) objectives
    if lesson.get('objectives'):
        story.append(Paragraph('<b>What you will be able to do</b>', S['h4']))
        for o in lesson['objectives']:
            story.append(Paragraph(inline(o), S['bullet'], bulletText='✓'))

    # 3) core sections
    first_sec = lesson['sections'][0]
    sec_head = Paragraph(inline(first_sec['h']), S['h3'])
    story.extend(safe_keep_together([sec_head]))
    body = []
    md_to_flowables(first_sec['md'], body)
    story.extend(body)
    for sec in lesson['sections'][1:]:
        sh = Paragraph(inline(sec['h']), S['h3'])
        story.extend(safe_keep_together([sh]))
        md_to_flowables(sec['md'], story)

    # 4) normal vs suspicious baseline
    if lesson.get('baseline'):
        story.append(Paragraph('<b>Normal versus suspicious — build the baseline first</b>', S['h3']))
        story.append(Paragraph(
            'No single row is evidence of compromise on its own; the last column names the evidence '
            'that settles each reading.', S['meta']))
        rows = [[b['context'], b['normal'], b['suspicious'], b['note']] for b in lesson['baseline']]
        story.append(simple_table(['Activity', 'Normal looks like', 'Suspicious looks like', 'What settles it'],
                                  rows, [0.17, 0.27, 0.28, 0.28]))

    # 5) evidence artifacts (synthetic training data, always labeled)
    if lesson.get('evidence'):
        story.append(Paragraph('<b>The evidence you will actually see</b>', S['h3']))
        story.append(Paragraph(
            'All artifacts below are synthetic training data written for this lesson — realistic in '
            'structure and field semantics, but not real captures.', S['meta']))
        for ev in lesson['evidence']:
            ev_els = [Paragraph(inline(f"Artifact {ev['n']}: {ev['label']}"), S['h4']),
                      Paragraph(f"Source: {esc(ev['source'])} · kind: {esc(ev['kind'])} · SYNTHETIC TRAINING DATA", S['meta'])]
            story.extend(safe_keep_together(ev_els))
            code = [Paragraph('```', S['code']), Preformatted(ev['content'], S['code']), Paragraph('```', S['code'])]
            story.extend(safe_keep_together(code))
            if ev.get('fields'):
                story.append(simple_table(
                    ['Field', 'Meaning'],
                    [[f['name'], f['meaning']] for f in ev['fields']], [0.24, 0.76]))
            story.append(Paragraph(f"<b>Supports (when correlated):</b> {esc(ev['proves'])}", S['body']))
            story.append(Paragraph(f"<b>Does not prove alone:</b> {esc(ev['doesNotProve'])}", S['body']))
            if ev.get('correlateWith'):
                story.append(Paragraph('Correlate with: ' + esc(', '.join(ev['correlateWith'])), S['meta']))
            story.append(Spacer(1, 4))

    # 6) worked investigation
    if lesson.get('worked'):
        w = lesson['worked']
        story.append(Paragraph('<b>Worked investigation — watch the reasoning</b>', S['h3']))
        story.append(callout_box('THE SITUATION HANDED TO YOU', [Paragraph(inline(w['scenario']), S['calloutBody'])]))
        for st in w['steps']:
            story.append(Paragraph(f"<b>Step {st['n']} — {inline(st['action'])}</b>", S['body']))
            story.append(Paragraph(inline(st['detail']), S['body']))
        story.append(callout_box('VERDICT — AND THE EVIDENCE BEHIND IT',
                                 [Paragraph(inline(w['verdict']), S['calloutBody'])]))

    # 7) common mistakes
    if lesson.get('mistakes'):
        story.append(Paragraph('<b>Common mistakes</b>', S['h4']))
        for mi in lesson['mistakes']:
            story.append(Paragraph(inline(mi), S['bullet'], bulletText='✕'))

    # 8) guided practice + challenge
    if lesson.get('practice'):
        story.append(Paragraph('<b>Guided practice</b>', S['h4']))
        story.append(Paragraph(inline(lesson['practice']['guided']), S['body']))
        story.append(Paragraph('<b>Your challenge (solo)</b>', S['h4']))
        story.append(Paragraph(inline(lesson['practice']['challenge']), S['body']))

    # 9) field tips
    if lesson.get('tips'):
        story.append(Spacer(1, 2))
        tip_els = [Paragraph('<b>Field tips</b>', S['h4'])]
        for tip in lesson['tips']:
            tip_els.append(Paragraph(inline(tip['text'] if isinstance(tip, dict) else tip),
                                     S['bullet'], bulletText='•'))
        story.extend(safe_keep_together(tip_els))

    # 10) interview preparation
    if lesson.get('interview'):
        story.append(Paragraph('<b>Interview preparation</b>', S['h4']))
        story.append(Paragraph(
            'Answer out loud, with evidence. Strong answers name the evidence, state what it cannot '
            'prove, and finish with the next action.', S['meta']))
        for i, q in enumerate(lesson['interview'], 1):
            story.append(Paragraph(inline(q), S['bullet'], bulletText=f'{i}.'))

    # 11) references
    if lesson.get('refs'):
        story.append(Paragraph('<b>References — verify it at the source</b>', S['h4']))
        for r in lesson['refs']:
            label = r['label'] if isinstance(r, dict) else r
            note = r.get('note') if isinstance(r, dict) else None
            txt = f"<b>{esc(label)}</b>" + (f" — {esc(note)}" if note else '')
            story.append(Paragraph(inline(txt), S['bullet'], bulletText='▪'))

    # 12) takeaway
    if lesson.get('takeaway'):
        story.append(callout_box('KEY TAKEAWAY — HOW YOU WILL USE THIS ON SHIFT',
                                 [Paragraph(inline(lesson['takeaway']), S['calloutBody'])]))

    # 13) structured summary + next
    if lesson.get('summary'):
        story.append(Paragraph('<b>Lesson summary — what you can now do</b>', S['h4']))
        for k in lesson['summary']['keyPoints']:
            story.append(Paragraph(inline(k), S['bullet'], bulletText='✓'))
        story.append(Paragraph('<b>Where this goes next:</b> ' + inline(lesson['summary']['next']), S['body']))

    # 14) knowledge check (questions only; answers withheld by policy)
    if lesson.get('_kc'):
        story.append(Paragraph('<b>Knowledge Check</b>', S['h3']))
        story.append(Paragraph(
            'Questions exactly as served by the app — graded there, answers never printed here.', S['meta']))
        quiz_block(lesson['_kc'], 'lesson', story)
    return story


def module_chapter(m: dict, mod: dict, lesson_counter: list) -> list:
    code = m['course']['code']
    story = chapter_head(f"MODULE {mod['idx']} OF {len(m['modules'])}", mod['title'],
                         toc_text=f"{code} · Module {mod['idx']} — {mod['title']}", level=1)
    story.append(Paragraph(inline(mod['blurb']), S['body']))
    story.append(Paragraph(
        f"<font name='DejaVuSans' size='7.6' color='#5a7a96'>{mod['id']}</font>"
        f"  ·  lessons: {', '.join(mod['lessonIds'])}", S['meta']))
    story.append(Spacer(1, 4))
    for les in mod['lessons']:
        les = dict(les)
        kc = next((k for k in m['knowledgeChecks'] if k['id'] == f"lesson:{les['id']}"), None)
        les['_kc'] = kc
        lesson_counter[0] += 1
        story.extend(lesson_chapter_els(m, code, les, lesson_counter[0]))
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
    code = m['course']['code']
    story = chapter_head('FINAL EXERCISE', cap['title'],
                         toc_text=f"{code} Capstone — {cap['title'].split('—')[-1].strip()}", level=1)
    story.append(Paragraph(inline(cap['blurb']), S['body']))
    story.append(Paragraph(
        'The capstone is flagged "no hand-holding" in the app: no step guidance, no hints — '
        'everything from this path, under real shift conditions.', S['meta']))
    story.append(Spacer(1, 4))
    if cap.get('lab'):
        story.append(lab_callout(cap['lab'], 'Everything from this path, under real shift conditions.'))
    else:
        # exam-based capstones (NET-401 Wire Assessment) carry no lab preset
        story.append(callout_box('ASSESSMENT CAPSTONE', [
            Paragraph(inline('This capstone is the linked certification assessment itself — '
                             'taken in the app, graded on the server, answers never printed here.'), S['calloutBody'])]))
    return story


def exam_chapter(m: dict) -> list:
    exam = m['exam']
    code = m['course']['code']
    story = chapter_head('CERTIFICATION', exam['name'],
                         toc_text=f"{code} Certification Exam — {exam['name']}", level=1)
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
            'All %d questions and every answer option are printed below, in the exact order the '
            'exam serves them. Correct answers and per-question explanations exist in the source '
            'but are revealed in the app only after you submit an attempt — they are '
            'intentionally not printed here. Sit the exam in the app to be scored.'
            % exam['questionCount']), S['calloutBody'])],
        border_color=BORDER, bg='#edf2f9'))
    story.append(Spacer(1, 4))
    for q in exam['questions']:
        els = [Paragraph(f"<b>Q{q['n']:03d}</b> <font size='8.5' color='#5a7a96'>[{esc(q['topic'])}]</font>"
                         f"<br/>{inline(q['q'])}", S['question'])]
        for oi, opt in enumerate(q['options']):
            els.append(Paragraph(f'{chr(65 + oi)}.  {inline(opt)}', S['option']))
        story.extend(safe_keep_together(els))
    return story


# ---------------------------------------------------------------- appendices
def lab_appendix(manifests: list) -> list:
    ref = manifests[0]['trainingLabReference']
    story = chapter_head('APPENDIX A', 'Hands-On Lab Companion',
                         toc_text='Appendix A — Hands-On Lab Companion', level=1)
    story.append(Paragraph(inline(ref['note']), S['body']))
    story.append(Spacer(1, 4))

    story.append(Paragraph('<b>Lab presets referenced by each path</b>', S['h3']))
    for m in manifests:
        code = m['course']['code']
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
            preset_rows.append(['Capstone', cap['title'], 'linked certification assessment (no lab preset)', '—'])
        story.append(Paragraph(f"<b>{code}</b>", S['h4']))
        story.append(simple_table(['Slot', 'Lab title', 'Preset', 'Scenario categories'],
                                  preset_rows, [0.13, 0.37, 0.27, 0.23]))
        story.append(Spacer(1, 6))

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
                         toc_text='Appendix B — Field Glossary', level=1)
    story.append(Paragraph(inline(gl['note']), S['body']))
    story.append(Spacer(1, 6))
    story.append(simple_table(['Term', 'Definition'],
                              [[t['term'], t['def']] for t in gl['terms']], [0.24, 0.76]))
    return story


# ---------------------------------------------------------------- build
def build_body_pdf(manifests: list, body_path: str) -> None:
    doc = TocDocTemplate(
        body_path, pagesize=A4,
        leftMargin=MARGIN, rightMargin=MARGIN, topMargin=MARGIN, bottomMargin=MARGIN,
        title=f"{BOOK_TITLE} ({' · '.join(m['course']['code'] for m in manifests)})",
        author='Z.ai', creator='Z.ai',
        subject='Complete offline coursework book for the CyberRange SOC Academy: '
                'the three career learning paths and four specialist electives — '
                + ', '.join(m['course']['code'] for m in manifests),
    )
    doc._book_title = BOOK_TITLE
    doc._book_footer = BOOK_TITLE

    story = []
    # --- master TOC (front matter, roman numbering) ---
    story.append(Paragraph('<b>Table of Contents</b>', S['tocH']))
    toc = TableOfContents()
    toc.levelStyles = [S['toc0'], S['toc1'], S['toc2']]
    story.append(toc)
    story.append(PageBreak())
    story.append(BodyStart())

    # --- about the coursework ---
    story.extend(about_coursework(manifests))

    # --- the four parts ---
    for i, m in enumerate(manifests):
        story.extend(part_opener(m, i, len(manifests)))
        counter = [0]
        for mod in m['modules']:
            story.extend(module_chapter(m, mod, counter))
        for les in m.get('standaloneLessons', []):
            counter[0] += 1
            story.extend(lesson_chapter_els(m, m['course']['code'], dict(les), counter[0]))
        story.extend(capstone_chapter(m))
        if m.get('exam'):
            story.extend(exam_chapter(m))

    # --- shared appendices (printed once for the whole volume) ---
    story.extend(lab_appendix(manifests))
    story.extend(glossary_appendix(manifests[0]))

    doc.multiBuild(story, onFirstPage=page_decorations, onLaterPages=page_decorations)


# ---------------------------------------------------------------- cover + merge
def sh(cmd: list) -> None:
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"command failed: {' '.join(cmd)}\n{r.stdout[-2000:]}\n{r.stderr[-2000:]}")


def render_cover(manifests: list) -> str:
    html_path = f'{OUT}/cover-combined.html'
    pdf_path = f'{OUT}/cover-combined.pdf'
    with open(html_path, 'w') as f:
        f.write(cover_html_combined(manifests, GENERATED_AT))
    # pre-render validation (mandatory per skill)
    r = subprocess.run(['python3', f'{PDF_SKILL}/scripts/poster_validate.py', 'check-html', html_path],
                       capture_output=True, text=True)
    out = (r.stdout or '') + (r.stderr or '')
    if 'ERROR' in out:
        raise RuntimeError(f'cover HTML validation errors:\n{out[-2500:]}')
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
def main() -> None:
    global GENERATED_AT
    GENERATED_AT = datetime.datetime.now(datetime.UTC).strftime('%Y-%m-%d')
    os.makedirs(DOWNLOAD, exist_ok=True)
    os.makedirs(PUBLIC_COURSES, exist_ok=True)

    manifests = []
    for code in ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401', 'CLOUD-401', 'DET-401', 'CTI-401']:
        with open(f'{OUT}/manifest-{code}.json') as f:
            manifests.append(json.load(f))

    body_path = f'{OUT}/body-combined.pdf'
    if os.environ.get('SKIP_BODY') != '1':
        build_body_pdf(manifests, body_path)

    cover_path = render_cover(manifests)
    title = f"{BOOK_TITLE} ({' · '.join(m['course']['code'] for m in manifests)})"
    subject = ('Complete offline coursework book for the CyberRange SOC Academy: the three '
               'career learning paths and four specialist electives — '
               + ', '.join(m['course']['code'] for m in manifests))
    final = f'{DOWNLOAD}/{BOOK_FILE}'
    merge_with_cover(cover_path, body_path, final, title, subject)
    shutil.copyfile(final, f'{PUBLIC_COURSES}/{BOOK_FILE}')

    n_pages = len(PdfReader(final).pages)
    size_kb = os.path.getsize(final) // 1024
    print(f'built combined book: {n_pages} pages, {size_kb} KB -> {final}')
    print('done')


if __name__ == '__main__':
    main()
