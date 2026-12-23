#!/usr/bin/env python3
"""U3 extraction: move newQuiz/newRewind out of the 7 v56 upgrade payload
files into server-only src/lib/soc/academy-upgrade/quizzes/<track>.ts files.

Structure per payload (verified):
    newQuiz: [            <- line '  newQuiz: [' at exactly 2-space indent
      ...body...
    ],                    <- first exact '  ],' line closes the array
    <separator comments>  <- move into the quiz file
    newRewind: {          <- line '  newRewind: {'
      ...body...
    },                    <- first exact '  },' AFTER iRewind closes it
    <separator comments>  <- STAY in the payload (they introduce newModule)
    newModule: {
"""
from pathlib import Path

REPO = Path('/home/z/my-project/btd')
UP = REPO / 'src/lib/soc/academy-upgrade'
QUIZ = UP / 'quizzes'
QUIZ.mkdir(exist_ok=True)

TRACKS = [
    ('soc-101.ts', 'SOC101', 'SOC-101 Foundations'),
    ('soc-201.ts', 'SOC201', 'SOC-201 Investigation & Response'),
    ('soc-301.ts', 'SOC301', 'SOC-301 Hunting / Forensics / Detection'),
    ('net-401.ts', 'NET401', 'NET-401 Networking Mastery'),
    ('cloud-401.ts', 'CLOUD401', 'CLOUD-401 Cloud & Identity'),
    ('det-401.ts', 'DET401', 'DET-401 Detection Engineering'),
    ('cti-401.ts', 'CTI401', 'CTI-401 Threat Intelligence'),
]

HEADER = '''// ============================================================
// U3 (v211.2) — SERVER-ONLY quiz data for the {track} v56 upgrade.
//
// These knowledge-check and module-assessment banks carry the answer
// indices and explanations. Before U3 they lived inside the upgrade
// payload file — which the CLIENT imports (academy-curriculum -> the
// academy-upgrade barrel) — so every answer key shipped in the
// client JS bundle. They are now served exclusively through
// /api/soc/academy/quiz (GET strips answers; POST grades server-side).
//
// NEVER import this file from a client component or from any module
// the client reaches: tests/upgrade-quiz-bundle-leak-u3.test.ts scans
// both the sources and the built client chunks for these strings.
// ============================================================
import type {{ QuizBankEntry }} from '../../academy-quiz-types'

'''

for fname, prefix, track in TRACKS:
    src = UP / fname
    lines = src.read_text().split('\n')
    i0 = next(i for i, l in enumerate(lines) if l == '  newQuiz: [')
    j_quiz = next(i for i in range(i0 + 1, len(lines)) if lines[i] == '  ],')
    i_rewind = next(i for i in range(j_quiz + 1, len(lines)) if lines[i] == '  newRewind: {')
    j_rewind = next(i for i in range(i_rewind + 1, len(lines)) if lines[i] == '  },')
    assert j_rewind > i_rewind > j_quiz > i0
    quiz_body = lines[i0 + 1:j_quiz]
    sep = lines[j_quiz + 1:i_rewind]        # separator comments between the blocks
    rewind_body = lines[i_rewind + 1:j_rewind]
    assert quiz_body and rewind_body, (fname, 'empty body')
    assert not any(l == '  newModule: {' for l in lines[i0:j_rewind]), fname

    out = HEADER.format(track=track)
    out += f'export const {prefix}_NEW_QUIZ: QuizBankEntry[] = [\n'
    out += '\n'.join(quiz_body) + '\n]\n\n'
    if any(l.strip() for l in sep):
        out += '\n'.join(sep) + '\n\n'
    out += f'export const {prefix}_NEW_REWIND: QuizBankEntry = {{\n'
    out += '\n'.join(rewind_body) + '\n}\n'
    (QUIZ / fname).write_text(out)

    # payload: remove [i0 .. j_rewind] inclusive — quiz blocks + their
    # separators; the comments introducing newModule (after j_rewind) stay
    del lines[i0:j_rewind + 1]
    src.write_text('\n'.join(lines))
    print(f'{fname}: extracted {j_rewind + 1 - i0} lines -> quizzes/{fname} (payload {len(lines)} lines)')

print('done')
