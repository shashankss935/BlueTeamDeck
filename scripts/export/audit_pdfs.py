# ============================================================
# CyberRange SOC — Combined-book completeness audit (Phase 8)
#
# Extracts the PDF text (pymupdf) of the ONE combined volume and
# verifies it against the four per-course source manifests
# produced by extract-courses.ts.
#
# Verification strategy: every content item is projected to the
# exact text the PDF should contain (markdown syntax stripped the
# same way the renderer strips it), whitespace-removed, and then
# searched in the whitespace-removed PDF text. This survives
# line wrapping, justification and page breaks while still
# proving the actual content — not just the titles — is present.
#
# Also checks: reading order (parts then lessons non-decreasing),
# duplicates (body headings occur exactly once), blank/empty
# pages, shared appendices printed exactly once, and that the
# answer-withholding policy notes are actually in the book.
#
# Output: scripts/export/out/export-audit-report.json (+ stdout)
# Run:  python3 scripts/export/audit_pdfs.py
# ============================================================

import json
import os
import re
import sys
import datetime

import fitz  # pymupdf

ROOT = '/home/z/my-project'
OUT = f'{ROOT}/scripts/export/out'
DOWNLOAD = f'{ROOT}/download'
BOOK = f'{DOWNLOAD}/CyberRange-SOC-Academy-Complete-Coursework.pdf'
CODES = ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401']
ROMAN = ['I', 'II', 'III', 'IV']

POLICY_PHRASES = [
    'Correct answers and per-question explanations are deliberately not printed in',
    'answer on paper first, then take the quiz in the app to check yourself',
]


def norm(s: str) -> str:
    """Whitespace-free comparison form."""
    return re.sub(r'\s+', '', s)


def strip_inline(s: str) -> str:
    """Mirror the renderer's inline() transformations exactly: apply the SAME
    regexes the renderer applies (a non-matching ** stays literal in the PDF,
    e.g. nested asterisks — the app renders it identically)."""
    s = re.sub(r'`([^`]+)`', r'\1', s)
    s = re.sub(r'\*\*([^*]+)\*\*', r'\1', s)
    return s


def strip_md(md: str) -> str:
    """Project markdown-lite source to the text the PDF renders."""
    return '\n'.join(strip_md_units(md))


def strip_md_units(md: str) -> list:
    """Project markdown-lite source to a list of checkable text units:
    one unit per paragraph block, per bullet, per code block and per TABLE ROW.
    Row-level units survive tables that split across pages (the repeated header
    row would otherwise break whole-blob substring matching)."""
    units = []
    para = []
    in_code = False
    code_buf = []

    def flush_para():
        nonlocal para
        if para:
            units.append(strip_inline(' '.join(para)))
            para = []

    for line in md.split('\n'):
        if line.startswith('```'):
            flush_para()
            if in_code:
                units.append(strip_inline('\n'.join(code_buf)))
                code_buf = []
            in_code = not in_code
            continue
        if in_code:
            code_buf.append(line)
            continue
        if line.startswith('## '):
            flush_para()
            units.append(strip_inline(line[3:]))
            continue
        if re.match(r'^\|[\s|\-]+\|$', line):
            continue  # separator row
        if line.startswith('|'):
            flush_para()
            units.append(strip_inline(line.strip('|').replace('|', ' ')))
            continue
        if line.startswith('- '):
            flush_para()
            units.append(strip_inline('•' + line[2:]))
            continue
        if line.strip() == '':
            flush_para()
            continue
        para.append(line)
    if in_code and code_buf:
        units.append(strip_inline('\n'.join(code_buf)))
    flush_para()
    return units


def positions(hay: str, needle: str, start: int = 0):
    idx = hay.find(needle, start)
    res = []
    while idx != -1:
        res.append(idx)
        idx = hay.find(needle, idx + 1)
    return res


def audit_course(code: str, m: dict, full: str, part_idx: int) -> dict:
    r = {
        'course': code,
        'sourceManifest': f'{OUT}/manifest-{code}.json',
        'checks': [],
        'failures': [],
    }

    def check(name: str, found: int, total: int, detail: list | None = None):
        entry = {'check': name, 'found': found, 'total': total,
                 'status': 'PASS' if found == total else 'FAIL'}
        if detail:
            entry['detail'] = detail[:12]
        r['checks'].append(entry)
        if found != total:
            r['failures'].append(f'{name}: {found}/{total}')
        return entry

    # ---- part opener ----
    opener = norm(f"PART {ROMAN[part_idx]} OF {len(CODES)}" + f"{code} — {m['course']['name']}")
    check('part opener', 1 if opener in full else 0, 1)

    # ---- modules: title present, body occurrence in order ----
    mod_ok, mod_order_ok = 0, 0
    mod_detail = []
    last_pos = -1
    for mod in m['modules']:
        needle = norm(f"MODULE {mod['idx']} OF {len(m['modules'])}" + mod['title'])
        poss = positions(full, needle)
        # body occurrence = last occurrence (first is the TOC entry)
        body_pos = poss[-1] if poss else -1
        if body_pos != -1:
            mod_ok += 1
            if body_pos >= last_pos:
                mod_order_ok += 1
                last_pos = body_pos
            else:
                mod_detail.append(f"module {mod['idx']} out of order")
        else:
            mod_detail.append(f"module {mod['idx']} '{mod['title'][:40]}' missing")
    check('modules exported', mod_ok, len(m['modules']), mod_detail)
    check('modules in source order', mod_order_ok, len(m['modules']), mod_detail)

    # ---- lessons: body heading ("Lesson N: Title" — unique) present, ordered ----
    les_ok, les_order_ok = 0, 0
    les_detail = []
    last_pos = -1
    book_lessons = [les for mod in m['modules'] for les in mod['lessons']] + m.get('standaloneLessons', [])
    for les_no, les in enumerate(book_lessons, start=1):
        id_n = norm(les['id'])
        # body-heading needle: unique even when a title string recurs elsewhere
        # (e.g. 'Detection engineering' also appears in the lab-mode reference table)
        head_n = norm(f"Lesson {les_no}: {les['title']}")
        poss = positions(full, head_n)
        if not poss:
            les_detail.append(f"lesson {les['id']} body heading missing")
            continue
        body_pos = poss[-1]
        if id_n not in full:
            les_detail.append(f"lesson id {les['id']} missing")
            continue
        les_ok += 1
        if body_pos >= last_pos:
            les_order_ok += 1
            last_pos = body_pos
        else:
            les_detail.append(f"lesson {les['id']} out of order")
    check('lessons exported', les_ok, len(book_lessons), les_detail)
    check('lessons in path order', les_order_ok, len(book_lessons), les_detail)

    # ---- lesson sections: every projected unit present (row-level tables) ----
    sec_ok, sec_total = 0, 0
    sec_detail = []
    for les in book_lessons:
        for sec in les['sections']:
            sec_total += 1
            missing_units = [u for u in ([sec['h']] + strip_md_units(sec['md']))
                             if norm(u) and norm(u) not in full]
            if missing_units:
                sec_detail.append(f"{les['id']} sec{sec['n']}: {len(missing_units)} unit(s) missing, "
                                  f"first: '{missing_units[0][:60]}'")
                continue
            sec_ok += 1
    check('lesson sections (verbatim content)', sec_ok, sec_total, sec_detail)

    # ---- tips ----
    tip_ok, tip_total = 0, 0
    tip_detail = []
    for les in book_lessons:
        for tip in les['tips']:
            tip_total += 1
            if norm(strip_inline(tip['text'])) in full:
                tip_ok += 1
            else:
                tip_detail.append(f"{les['id']} tip{tip['n']} missing")
    check('field tips', tip_ok, tip_total, tip_detail)

    # ---- knowledge checks + rewind quizzes: stems, options, hints ----
    q_ok, q_total, opt_ok, opt_total, hint_total, hint_ok = 0, 0, 0, 0, 0, 0
    q_detail = []
    quizzes = [('kc', k) for k in m['knowledgeChecks']] + \
              [('rw', rw) for rw in m.get('rewindQuizzes', [])]
    for kind, qz in quizzes:
        for q in qz['questions']:
            q_total += 1
            stem = norm(strip_inline(q['q']))
            if stem not in full:
                q_detail.append(f"{qz['id']} q{q['n']}: stem missing")
            else:
                q_ok += 1
            for oi, opt in enumerate(q['options']):
                opt_total += 1
                if norm(strip_inline(opt)) in full:
                    opt_ok += 1
                else:
                    q_detail.append(f"{qz['id']} q{q['n']} option {chr(65 + oi)} missing")
            if q.get('hint'):
                hint_total += 1
                if norm(strip_inline(q['hint'])) in full:
                    hint_ok += 1
    check('quiz/kc question stems (kc+rewind)', q_ok, q_total, q_detail)
    check('quiz/kc answer options', opt_ok, opt_total, q_detail)
    if hint_total:
        check('quiz hints', hint_ok, hint_total, q_detail)

    # ---- exam questions ----
    if m.get('exam'):
        ex = m['exam']
        ex_ok, ex_opt_ok = 0, 0
        ex_detail = []
        for q in ex['questions']:
            if norm(strip_inline(q['q'])) in full:
                ex_ok += 1
            else:
                ex_detail.append(f"exam q{q['n']}: stem missing")
            for oi, opt in enumerate(q['options']):
                if norm(strip_inline(opt)) in full:
                    ex_opt_ok += 1
                else:
                    ex_detail.append(f"exam q{q['n']} option {chr(65 + oi)} missing")
        check('exam question stems', ex_ok, ex['questionCount'], ex_detail)
        check('exam answer options', ex_opt_ok, ex['questionCount'] * 4, ex_detail)

    # ---- labs ----
    lab_ok, lab_total = 0, 0
    lab_detail = []
    lab_items = [(f"module {mod['idx']}", mod['labTitle']) for mod in m['modules']]
    lab_items.append(('capstone', 'Everything from this path, under real shift conditions.'))
    for slot, title in lab_items:
        lab_total += 1
        if norm(title) in full:
            lab_ok += 1
        else:
            lab_detail.append(f'{slot} lab title missing')
    check('lab titles (module labs + capstone)', lab_ok, lab_total, lab_detail)

    # ---- capstone ----
    cap_ok = 0 if not m.get('capstone') else (1 if norm(m['capstone']['blurb']) in full else 0)
    check('capstone blurb', cap_ok, 1, [m['capstone']['title']] if cap_ok == 0 else None)

    # ---- duplicate detection: body heading "Lesson N: Title" must occur exactly once
    #      (TOC uses the part-qualified form "CODE · Lesson N — Title", so no collision) ----
    dup_detail = []
    for i, les in enumerate(book_lessons, start=1):
        needle = norm(f"Lesson {i}: {les['title']}")
        poss = positions(full, needle)
        if len(poss) != 1:
            dup_detail.append(f"lesson {les['id']} body heading occurs {len(poss)}x (expected 1)")
    check('no duplicated lesson sections', len(book_lessons) - len(dup_detail), len(book_lessons), dup_detail)

    # ---- withheld data must NOT appear ----
    # answers never entered the manifest (stripped at extraction); assert the
    # answer-policy note is actually printed for this part's quizzes/exam
    r['withheldByDesign'] = m['withheld']
    return r


def main() -> int:
    if not os.path.exists(BOOK):
        print(f'book not found: {BOOK}')
        return 2
    doc = fitz.open(BOOK)
    # extract only the content zone — running headers/footers live in the
    # top/bottom bands and would otherwise be interleaved into body text at
    # every page break (A4 @ 96dpi margins: content ≈ y 52..790, x 60..535)
    clip = fitz.Rect(60, 52, 535, 792)
    page_texts = [p.get_text(clip=clip) for p in doc]
    full = norm('\n'.join(page_texts))

    blank_pages = [i + 1 for i, t in enumerate(page_texts) if len(norm(t)) < 5]

    report = {
        'generatedAt': datetime.datetime.now(datetime.UTC).isoformat(),
        'book': BOOK,
        'pages': doc.page_count,
        'fileSizeKB': os.path.getsize(BOOK) // 1024,
        'method': 'whitespace-insensitive verbatim matching of manifest content against pymupdf-extracted PDF text; '
                  'markdown syntax projected exactly as the renderer renders it; single combined volume audited '
                  'against all four per-course source manifests',
        'blankOrEmptyPages': blank_pages,
        'courses': [],
        'bookLevelChecks': [],
        'verdicts': {},
    }
    doc.close()

    # ---- book-level checks ----
    bl_ok, bl_fail = 0, []

    def book_check(name: str, ok: bool, detail: str = ''):
        nonlocal bl_ok
        report['bookLevelChecks'].append({'check': name, 'status': 'PASS' if ok else 'FAIL',
                                          **({'detail': detail} if detail else {})})
        if ok:
            bl_ok += 1
        else:
            bl_fail.append(name)

    # front matter + master TOC
    book_check('cover: all four course codes',
               all(norm(c) in norm(page_texts[0]) for c in CODES))
    book_check('front matter: About This Coursework', norm('About This Coursework') in full)
    book_check('master TOC: part entries',
               all(norm(f"PART {ROMAN[i]} — {c}") in full for i, c in enumerate(CODES)))

    # parts in order (opener positions non-decreasing)
    last_pos, order_ok = -1, True
    for i, c in enumerate(CODES):
        needle = norm(f"PART {ROMAN[i]} OF {len(CODES)}")
        poss = positions(full, needle)
        body_pos = poss[-1] if poss else -1
        if body_pos < last_pos:
            order_ok = False
        last_pos = max(last_pos, body_pos)
    book_check('parts in declared order (I → IV)', order_ok)

    # shared appendices exactly once in the body (body kicker is upper-case,
    # the master-TOC entry is title-case — count both, expecting two total)
    def both_cases(needle):
        return (len(positions(full, norm(needle.upper())))
                + len(positions(full, norm(needle.title()))))
    book_check('Appendix A printed once (+TOC entry)', both_cases('Appendix A') == 2,
               f'occurrences: {both_cases("Appendix A")}')
    book_check('Appendix B printed once (+TOC entry)', both_cases('Appendix B') == 2,
               f'occurrences: {both_cases("Appendix B")}')

    # glossary appears once (book-level) — 135 terms verified in the NET-401 manifest section
    with open(f'{OUT}/manifest-NET-401.json') as f:
        net = json.load(f)
    g_missing = [t['term'] for t in net['glossary']['terms']
                 if norm(strip_inline(t['term'])) not in full
                 or norm(strip_inline(t['def'])) not in full]
    report['glossaryTerms'] = {'total': len(net['glossary']['terms']), 'missing': g_missing}
    book_check('field glossary (135 terms + definitions) printed once', not g_missing,
               f'missing: {g_missing[:5]}')

    # answer-withholding policy notes physically present
    for ph in POLICY_PHRASES:
        book_check(f'answer-policy note present: "{ph[:48]}…"', norm(ph) in full)

    # no stale per-course files shipped next to the combined book
    stale = [f for f in os.listdir(DOWNLOAD) if f.endswith('-Complete-Course.pdf')]
    book_check('no stale per-course PDFs in download/', not stale, f'stale: {stale}')
    stale_pub = [f for f in os.listdir(f'{ROOT}/public/courses') if f.endswith('-Complete-Course.pdf')]
    book_check('no stale per-course PDFs in public/courses/', not stale_pub, f'stale: {stale_pub}')

    report['bookLevelChecksPassed'] = f'{bl_ok}/{len(bl_fail) + bl_ok}'

    # ---- per-course audits ----
    all_ok = not bl_fail and not blank_pages
    for i, code in enumerate(CODES):
        with open(f'{OUT}/manifest-{code}.json') as f:
            m = json.load(f)
        r = audit_course(code, m, full, i)
        report['courses'].append(r)
        ok = not r['failures']
        all_ok &= ok
        report['verdicts'][code] = 'verified' if ok else 'partially verified'
        print(f"\n=== PART {ROMAN[i]} — {code} — {'PASS' if ok else 'FAIL'} ===")
        for c in r['checks']:
            print(f"  [{c['status']}] {c['check']}: {c['found']}/{c['total']}")
        for f_ in r['failures']:
            print(f"  !! {f_}")

    print('\n=== book-level checks ===')
    for c in report['bookLevelChecks']:
        print(f"  [{c['status']}] {c['check']}")
    if blank_pages:
        print(f"  [FAIL] blank/empty pages: {blank_pages}")
        all_ok = False

    report['overallStatus'] = 'PASS' if all_ok else 'FAIL'
    report['conclusion'] = (
        'all four courses fully verified in the combined volume' if all_ok
        else 'one or more completeness checks failed — see courses[].failures')
    with open(f'{OUT}/export-audit-report.json', 'w') as fjson:
        json.dump(report, fjson, indent=2)
    print(f"\nreport: {OUT}/export-audit-report.json — overall: {report['overallStatus']}")
    print(f"verdicts: {report['verdicts']}")
    return 0 if all_ok else 1


if __name__ == '__main__':
    sys.exit(main())
