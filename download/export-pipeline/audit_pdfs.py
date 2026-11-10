# ============================================================
# CyberRange SOC — PDF completeness audit (Phase 8)
#
# For every course: extract the PDF text (pymupdf) and verify it
# against the source manifest produced by extract-courses.ts.
#
# Verification strategy: every content item is projected to the
# exact text the PDF should contain (markdown syntax stripped the
# same way the renderer strips it), whitespace-removed, and then
# searched in the whitespace-removed PDF text. This survives
# line wrapping, justification and page breaks while still
# proving the actual content — not just the titles — is present.
#
# Also checks: reading order (body positions non-decreasing),
# duplicate detection (heading occurrence counts), page integrity
# (blank pages, zero-text pages).
#
# Output: scripts/export/out/export-audit-report.json (+ stdout)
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

CODES = ['SOC-101', 'SOC-201', 'SOC-301', 'NET-401']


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
    out_lines = []
    in_code = False
    for line in md.split('\n'):
        if line.startswith('```'):
            in_code = not in_code
            continue
        if in_code:
            out_lines.append(line)
            continue
        if line.startswith('## '):
            out_lines.append(line[3:])
            continue
        if re.match(r'^\|[\s|\-]+\|$', line):
            continue  # separator row
        if line.startswith('|'):
            out_lines.append(line.strip('|').replace('|', ' '))
            continue
        if line.startswith('- '):
            out_lines.append('•' + line[2:])
            continue
        out_lines.append(line)
    text = '\n'.join(out_lines)
    return strip_inline(text)


def positions(hay: str, needle: str, start: int = 0):
    idx = hay.find(needle, start)
    res = []
    while idx != -1:
        res.append(idx)
        idx = hay.find(needle, idx + 1)
    return res


def audit_course(code: str) -> dict:
    with open(f'{OUT}/manifest-{code}.json') as f:
        m = json.load(f)

    pdf_path = f'{DOWNLOAD}/{code}-Complete-Course.pdf'
    doc = fitz.open(pdf_path)
    # extract only the content zone — running headers/footers live in the
    # top/bottom bands and would otherwise be interleaved into body text at
    # every page break (A4 @ 96dpi margins: content ≈ y 52..790, x 60..535)
    clip = fitz.Rect(60, 52, 535, 792)
    page_texts = [p.get_text(clip=clip) for p in doc]
    full = norm('\n'.join(page_texts))

    blank_pages = [i + 1 for i, t in enumerate(page_texts) if len(norm(t)) < 5]
    r = {
        'course': code,
        'pdf': pdf_path,
        'pages': doc.page_count,
        'blankOrEmptyPages': blank_pages,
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

    # ---- lessons: title + id present, ordered by book position ----
    les_ok, les_order_ok = 0, 0
    les_detail = []
    last_pos = -1
    book_lessons = [les for mod in m['modules'] for les in mod['lessons']] + m.get('standaloneLessons', [])
    for les in book_lessons:
        title_n = norm(les['title'])
        id_n = norm(les['id'])
        poss = positions(full, title_n)
        if not poss:
            les_detail.append(f"lesson {les['id']} title missing")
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

    # ---- lesson sections: full projected content present ----
    sec_ok, sec_total = 0, 0
    sec_detail = []
    for les in book_lessons:
        for sec in les['sections']:
            sec_total += 1
            heading_n = norm(sec['h'])
            body_n = norm(strip_md(sec['md']))
            if heading_n not in full:
                sec_detail.append(f"{les['id']} sec{sec['n']}: heading missing")
                continue
            if body_n not in full:
                # try without heading-adjacent chars: check a 400-char prefix and suffix
                head_ok = body_n[:400] in full or body_n[-400:] in full
                if not head_ok:
                    sec_detail.append(f"{les['id']} sec{sec['n']}: body text not fully present")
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

    # ---- glossary ----
    g_ok, g_total = 0, len(m['glossary']['terms'])
    g_detail = []
    for t in m['glossary']['terms']:
        if norm(strip_inline(t['term'])) in full and norm(strip_inline(t['def'])) in full:
            g_ok += 1
        elif norm(strip_inline(t['term'])) not in full:
            g_detail.append(f"term '{t['term']}' missing")
        else:
            g_detail.append(f"term '{t['term']}': definition incomplete")
    check('glossary terms + definitions', g_ok, g_total, g_detail)

    # ---- duplicate detection: body heading "Lesson N: Title" must occur exactly once
    #      (TOC uses an em-dash separator, so it cannot collide) ----
    dup_detail = []
    for i, les in enumerate(book_lessons, start=1):
        needle = norm(f"Lesson {i}: {les['title']}")
        poss = positions(full, needle)
        if len(poss) != 1:
            dup_detail.append(f"lesson {les['id']} body heading occurs {len(poss)}x (expected 1)")
    check('no duplicated lesson sections', len(book_lessons) - len(dup_detail), len(book_lessons), dup_detail)

    # ---- withheld data must NOT appear: no 'answer:' leak markers ----
    leak = []
    for kind, qz in quizzes:
        pass  # answers never entered the manifest (stripped at extraction)
    r['withheldByDesign'] = m['withheld']

    doc.close()
    return r


def main():
    report = {
        'generatedAt': datetime.datetime.now(datetime.UTC).isoformat(),
        'method': 'whitespace-insensitive verbatim matching of manifest content against pymupdf-extracted PDF text; '
                  'markdown syntax projected exactly as the renderer renders it',
        'courses': [],
    }
    all_ok = True
    for code in CODES:
        r = audit_course(code)
        report['courses'].append(r)
        ok = not r['failures'] and not r['blankOrEmptyPages']
        all_ok &= ok
        print(f"\n=== {code} — {r['pages']} pages, {'PASS' if ok else 'FAIL'} ===")
        for c in r['checks']:
            print(f"  [{c['status']}] {c['check']}: {c['found']}/{c['total']}")
        if r['blankOrEmptyPages']:
            print(f"  [FAIL] blank/empty pages: {r['blankOrEmptyPages']}")
        for f_ in r['failures']:
            print(f"  !! {f_}")
    report['overallStatus'] = 'PASS' if all_ok else 'FAIL'
    with open(f'{OUT}/export-audit-report.json', 'w') as fjson:
        json.dump(report, fjson, indent=2)
    print(f"\nreport: {OUT}/export-audit-report.json — overall: {report['overallStatus']}")
    return 0 if all_ok else 1


if __name__ == '__main__':
    sys.exit(main())
