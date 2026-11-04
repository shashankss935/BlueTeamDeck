# Career Learning Paths → PDF Course Books — Export Report

**Project:** CyberRange SOC Simulator · **Generated:** 2026-11-04
**Scope:** SOC-101, SOC-201, SOC-301, NET-401 — four complete, downloadable PDF course books exporting the existing Career Learning Paths content, verbatim, from the project's source of truth.

---

## 1. Source-of-truth audit (Phase 1)

Career Learning Paths are implemented entirely in TypeScript data modules (no course content lives in Prisma/DB — the database holds only progress rows). Content-loading path verified end-to-end: `academy-view.tsx` → `academy-curriculum*.ts` (lessons) → `academy-modules.ts` (modules/labs/capstones) → `/api/soc/academy/quiz` (server-side quiz bank) → `academy-exam-*.ts` (certification exams) → `academy-glossary.ts` → `training/types.ts` (lab descriptors).

| Course | Name | Modules | Lessons | Lesson sections | Source content | KC questions | Rewind questions | Exam |
|---|---|---|---|---|---|---|---|---|
| SOC-101 | SOC Analyst Level 1 — Foundations | 5 | 14 | 75 (34,519 chars) | 46 KB file | 28 | 15 | easy, 100 q |
| SOC-201 | SOC Analyst Level 2 — Investigation & Response | 4 | 11 | 59 (29,673 chars) | 39 KB file | 22 | 12 | medium, 100 q |
| SOC-301 | SOC Analyst Level 3 — Hunting, Forensics & Detection Eng. | 4 | 10 | 51 (26,361 chars) | 35 KB file | 20 | 12 | hard, 100 q |
| NET-401 | Networking Mastery for SOC Analysts | 6 | 19 | 113 (72,750 chars) | 91 KB file | 38 | 18 | none (specialist elective) |

Shared Academy resources exported into each book (so every book is self-contained): Field Glossary (**135 terms**), Training Lab companion (levels, modes, difficulties, lengths, 16 scenario categories, 13 graded skills), lab presets (module labs + capstone).

**Excluded by audit, with reason:** `src/lib/soc/academy-tracks.ts` — a legacy 94 KB "CyberShield v3.6" curriculum (SOC-100…SOC-501) with **zero imports** anywhere in the project. It is dead code, not part of the live Career Learning Paths, and was not exported.

## 2. Manifests (Phase 2)

`download/export-manifests/` — one JSON manifest per course + `inventory.json`. Every item carries a stable source id (`SOC-101/lesson/l1-03/section/2`, `NET-401/module/net-m3`, `SOC-201/exam/medium/q042`, `academy/glossary/17`). Manifests record original module/lesson/section order, all questions and options, lab presets, capstones, glossary, completion requirements, and per-item character statistics used by the completeness audit.

## 3. The four books (Phases 3, 4, 6)

| File | Pages | Size | Structure |
|---|---|---|---|
| `SOC-101-Complete-Course.pdf` | 62 | ~417 KB | Cover → TOC → About This Course → 5 modules (14 lessons + KCs + rewinds + labs) → Capstone → Certification Exam (100 q) → Appendix A (Lab Companion) → Appendix B (Glossary) |
| `SOC-201-Complete-Course.pdf` | 56 | ~402 KB | same shape, 4 modules, medium exam |
| `SOC-301-Complete-Course.pdf` | 53 | ~398 KB | same shape, 4 modules, hard exam |
| `NET-401-Complete-Course.pdf` | 59 | ~435 KB | same shape, 6 modules, no exam (specialist elective certifies via checks + rewinds) |

- **Lesson text is verbatim** — every section, example, table, code block, bullet and field tip reproduced exactly (the renderer mirrors the app's own markdown-lite component; nothing summarized, shortened or rewritten).
- **Interactive content handling:** markdown tables → styled PDF tables (all rows/columns preserved); code blocks → monospace blocks with wrapping; knowledge checks/rewind/exam → full questions, options A–D, hints, topics and scoring rules; labs → complete preset (level · mode · difficulty · length · categories) + lab title + Training Lab companion appendix. The Training Lab generates scenario content dynamically at runtime — this is documented inside the books and in §5 below rather than silently dropped. The source contains no images and no markdown links (URLs appear only inside code examples and are preserved verbatim).
- **Design:** unified "Crystal Blue" system — dark blue cover with course ID as hero, full course title, blurb, and course stats; auto-generated clickable Table of Contents with page numbers (roman front matter, arabic body); running headers with course ID/title; footers with page numbers; striped tables; callout boxes for labs and assessment notes. Quality gate `pdf_qa.py`: **PASS, all checks, all four books**; font/glyph check: 0 issues; no blank pages; TOC validation: 0 warnings.

## 4. Assessment & answer-key policy (Phase 5)

The app's design is **server-authoritative**: the quiz bank file is explicitly server-side-only ("correct answers can never be read from the bundle"), and the grading API strips answers from every GET and reveals answer + explanation only **after submission**. Exam answers/explanations are likewise shown in-app only after an attempt. Respecting that behavior (per the export rules), the books print **every question, every option, every hint, every topic and all scoring rules — but no answer keys or explanations**. Nothing was invented to fill that gap. Counts withheld by design: SOC-101 143 · SOC-201 134 · SOC-301 132 · NET-401 56. Each quiz section and the exam chapter carry an explicit "About the answer key" note telling the learner to sit the quiz/exam in the app for grading. No instructor answer-key PDF was produced (not authorized).

## 5. Omissions and unsupported-in-PDF features (explicit, none silent)

1. **Answer keys + explanations (see §4)** — intentionally withheld, revealed in-app after submission.
2. **Dynamic lab scenario content** — Training Lab scenarios are procedurally generated per run (engine: `training/engine.ts`). A static book cannot carry a specific run; the books carry the full static preset and all mode/difficulty/length/category/skill descriptors instead, and the lab appendix states this explicitly.
3. **Legacy `academy-tracks.ts`** — dead code, not part of the live paths (see §1).
4. Nothing else. No lesson, section, tip, question, option, hint, lab, module, capstone or glossary term was dropped.

## 6. Completeness verification (Phase 8) — machine-checked

`download/export-audit-report.json` — automated audit extracting each PDF's text (content zone, header/footer excluded) and matching it against the manifests, whitespace-insensitively, with markdown projected exactly as the renderer renders it. **Every check below passed for every course.**

| Check (per course) | SOC-101 | SOC-201 | SOC-301 | NET-401 |
|---|---|---|---|---|
| Modules exported / in source order | 5/5 ✅ | 4/4 ✅ | 4/4 ✅ | 6/6 ✅ |
| Lessons exported / in path order | 14/14 ✅ | 11/11 ✅ | 10/10 ✅ | 19/19 ✅ |
| Lesson sections — verbatim content | 75/75 ✅ | 59/59 ✅ | 51/51 ✅ | 113/113 ✅ |
| Field tips | 28/28 ✅ | 22/22 ✅ | 20/20 ✅ | 38/38 ✅ |
| Knowledge-check stems + options + hints | 28 q / 112 opt ✅ | 22 q / 88 opt ✅ | 20 q / 80 opt ✅ | 38 q / 152 opt ✅ |
| Rewind stems + options + hints | 15 q / 60 opt ✅ | 12 q / 48 opt ✅ | 12 q / 48 opt ✅ | 18 q / 72 opt ✅ |
| Exam stems + options | 100 q / 400 opt ✅ | 100 q / 400 opt ✅ | 100 q / 400 opt ✅ | n/a |
| Lab titles + capstone | 6/6 ✅ | 5/5 ✅ | 5/5 ✅ | 7/7 ✅ |
| Glossary terms + definitions | 135/135 ✅ | 135/135 ✅ | 135/135 ✅ | 135/135 ✅ |
| No duplicated sections / no blank pages / page sizes | ✅ | ✅ | ✅ | ✅ |

**Completeness verdict per PDF: SOC-101 VERIFIED · SOC-201 VERIFIED · SOC-301 VERIFIED · NET-401 VERIFIED** (content-level verification, not title-level). A visual page-by-page render inspection was additionally performed on covers, TOC, lesson bodies, tables, quizzes, exam pages and appendices.

## 7. Pipeline & regeneration (Phase 7)

Reusable, source-driven pipeline (never re-run `code.sanitize` on `book_lib.py` — it HTML-decodes string literals; the escaper is written sanitize-proof):

```
bun   scripts/export/extract-courses.ts    # source → manifests (answers stripped here)
python3 scripts/export/generate_books.py   # manifests → body PDFs + covers → merged books
python3 scripts/export/audit_pdfs.py       # PDFs vs manifests → export-audit-report.json
```

The generator reads the live TS modules each run, so future lesson edits are re-exported by re-running the three commands. Copies ship with the PDFs in `public/courses/` and are linked from the Career Learning Paths tab ("Offline course books" chips, added in `academy-view.tsx`).

## 8. Code changes made

1. `src/components/soc/academy-view.tsx` — added the "Offline course books" download strip (4 PDF links) to the Career Learning Paths tab. No course content touched.
2. Pre-existing runtime crash fix verified in-browser this session: NET-401 (no `examId`) no longer hits `examKey(undefined)` — the exam lookups are guarded and the SPECIALIST tier renders ("specialist elective · no exam"). `tsc --noEmit`, eslint and a live browser session (all four track cards + download links) pass.
3. New files: `scripts/export/{extract-courses.ts, book_lib.py, generate_books.py, audit_pdfs.py}` and `public/courses/*.pdf`. No existing curriculum, quiz, exam, progress or simulator code was modified.
