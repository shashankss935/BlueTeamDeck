#!/usr/bin/env python3
"""Splice Academy 3.0 blocks into academy-view.tsx (ExamRunner, Glossary, main view)."""
import re

VIEW = '/home/z/my-project/src/components/soc/academy-view.tsx'
EXAM = '/home/z/my-project/scripts/splice-exam-runner.tsx.txt'
GLOSS = '/home/z/my-project/scripts/splice-glossary.tsx.txt'
MAIN = '/home/z/my-project/scripts/splice-main.tsx.txt'

with open(VIEW) as f:
    lines = f.read().split('\n')

def find(marker, start=0):
    for i in range(start, len(lines)):
        if lines[i].strip() == marker.strip():
            return i
    raise SystemExit(f'marker not found: {marker[:60]!r}')

m1 = find('function ExamRunner({ exam, onBack }: { exam: SocExam; onBack: () => void }) {')
m2 = find('// ---------- field glossary ----------', m1)
m3 = find('function Glossary() {', m2)
m4 = find('// Main view — catalog (course cards) / exams / glossary', m3)
# m4-1 is the '// ====...' opening line of the main-view comment block

with open(EXAM) as f:
    exam_new = f.read().rstrip('\n')
with open(GLOSS) as f:
    gloss_new = f.read().rstrip('\n')
with open(MAIN) as f:
    main_new = f.read().rstrip('\n')

head = lines[:m1]
keep_mid = lines[m2:m3]  # the '// ---------- field glossary ----------' marker + trailing blank
out = head + exam_new.split('\n') + [''] + keep_mid + gloss_new.split('\n') + [''] + main_new.split('\n') + ['']

# head fix-ups: import AcademyExamMeta type in the registry import block
text = '\n'.join(out)
text = text.replace(
    '  EXAM_CATALOG, CAREER_EXAMS, SPECIALIST_EXAMS,\n  examMetaById, examKeyById, passMarkById, isExamPassedById, DIFFICULTY_STYLES,\n  type ExamId,\n',
    '  EXAM_CATALOG, CAREER_EXAMS, SPECIALIST_EXAMS,\n  examMetaById, examKeyById, passMarkById, isExamPassedById, DIFFICULTY_STYLES,\n  type ExamId, type AcademyExamMeta,\n')

with open(VIEW, 'w') as f:
    f.write(text)
print(f'spliced: exam-runner {len(exam_new)}b, glossary {len(gloss_new)}b, main {len(main_new)}b; total lines {text.count(chr(10)) + 1}')
