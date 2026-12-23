#!/usr/bin/env python3
# v193: insert the FEATURE_STATUS row + HANDOVER note (idempotent).
PATH_FS = '/home/z/my-project/docs/FEATURE_STATUS.md'
PATH_HO = '/home/z/my-project/docs/HANDOVER.md'

row = (
    "| **v193 — cert learning courses: every cert gets its own course, at its level, with practical labs** "
    "(user demand: every cert should have its own course and lessons to learn and earn that cert, at its "
    "appropriate level, with practical knowledge — upgrade the entire learn model) | Implemented | "
    "**Model:** `lib/soc/academy-cert-courses.ts` — NINE cert learning courses, one per rung of the 39-cert "
    "roadmap: CERT-NET-A (L1: Network+/CWNA/WCNA/CCST-Networking; 5 chapters/18 lessons), CERT-NET-B (L2: "
    "CCNA/DevNet/JNCIA/ACE-A/Aruba ACA; 5/17), CERT-NET-C (L3: ENCOR/CCIE-EI/ANS-C01/AZ-700/GCP-Net/VCP-NV; "
    "5/19), CERT-NET-D (L3: GCIA/GMON; 5/15), CERT-SOC-A (L1: ISC2 CC/Google Cyber/Sec+/CCST-Cyber; 5/22), "
    "CERT-SOC-B (L2: CySA+/CBROPS/CSA/CND/GSEC; 5/22), CERT-SOC-C (L2: SC-200/BTL1/SAL1/CDSA/CCD; 5/27), "
    "CERT-SOC-D (L3: BTL2/OSDA/CCNP-Cyber/SecurityX/GCED; 5/28), CERT-SOC-E (L3: GCIH/GSOC/GSE; 5/33). "
    "Each chapter: blueprint-named blurb + REAL lesson REFERENCES from the canonical curriculum (shared "
    "objects — reading in a cert course marks it read in the core course; quizzes/KCs/glossary/progress key "
    "by the same lesson ids) + a hands-on Training Lab preset (`academy-lab:<chapterId>`, level-matched: "
    "L1 guided, L2 independent, L3 hunt/ir/detection) + a milestone. Capstone per course = the readiness "
    "drills. **Data layer:** `academy-curriculum.ts` exports `ALL_TRACKS` (7 core + 9 cert) + "
    "`anyTrackByCode`; `ACADEMY_TRACKS`/`TOTAL_LESSONS` (7/181) untouched; `academy-modules.ts` "
    "`trackExtras` resolves cert chapters as modules with `hasRewinds:false` + drill capstone. **UI:** "
    "`academy/cert-course-section.tsx` (Courses tab: the 9 cards — level badge, certs covered, chapter "
    "list with lesson counts + lab titles, honest read %, open/continue deep-links), `cert-prep.tsx` "
    "(per-cert 'its own course' card with read progress + Open/Continue button, KPI 'cert courses: 9'), "
    "`lesson-studio.tsx` (opens cert courses via anyTrackByCode; skips the module-rewind block where no "
    "bank exists — `hasRewinds`; ends the course on `CertDrillCard` — one readiness-drill button per "
    "certification the course covers, ref `cert:<slug>`), `academy-view.tsx` routes course opens through "
    "`anyTrackByCode`. **Audits:** `scripts/check-cert-courses.ts` (lesson ids all real, no in-course "
    "repeats, all 39 slugs covered exactly once) + `tests/academy-v193.test.ts` x13 (data integrity, "
    "shared-lesson object identity, barrel contract, trackExtras shape, KC-bank coverage of every "
    "referenced lesson, UI source wiring). | n/a (views over existing server APIs — quizzes/exams/labs "
    "unchanged) | progress keys unchanged (lessons/KCs/labs by existing ids; drills by "
    "`exam:cert:<slug>`) | **Verified-Auto** (13/13 new tests; full suite 1,563/1,563 green; tsc 0 errors; "
    "check-cert-courses OK) + **Verified-Run** (production build + reboot; in-browser: Courses tab -> Cert "
    "Prep Courses section renders all 9 cards -> CERT-NET-A expanded shows 5 blueprint-named chapters with "
    "labs + Open -> Lesson Studio opens CERT-NET-A; Cert Prep tab -> Network+ expanded -> 'its own course "
    "CERT-NET-A; 5 chapters; 18 lessons' + Open the course -> deep-link opens the studio at the next "
    "unread lesson) | cert courses are CURATED VIEWS, not new content — lessons/quiz banks/KCs are the "
    "canonical ones (scripts/audit-academy.ts has pre-existing stale spec-count mismatches from v152, "
    "unrelated); cross-course lesson overlap is by design (entry and associate rungs share fundamentals) |"
)

fs = open(PATH_FS).read()
if 'v193 — cert learning courses' not in fs:
    lines = fs.split('\n')
    idx = next(i for i, l in enumerate(lines) if 'v191 — phone voice assistant' in l)
    lines.insert(idx, row)
    open(PATH_FS, 'w').write('\n'.join(lines))
    print('FEATURE_STATUS: v193 row inserted')

ho = open(PATH_HO).read()
if 'v193' not in ho:
    anchor = '## '
    # append a short handover note at the end
    note = (
        "\n## v193 — cert learning courses (2026-12-10)\n"
        "Every certification now has its own course: 9 cert learning courses "
        "(CERT-NET-A..D, CERT-SOC-A..E) built as curated views over the 181 canonical lessons, "
        "each chapter pairing blueprint-ordered lessons with a level-matched hands-on Training Lab, "
        "capped by the per-cert readiness drills. Data: `lib/soc/academy-cert-courses.ts` "
        "(ALL_TRACKS/anyTrackByCode in the curriculum barrel; trackExtras resolves chapters as modules "
        "with hasRewinds:false). UI: Courses tab cert-course section, Cert Prep 'its own course' "
        "deep-links, studio CertDrillCard capstone. Verification: `tests/academy-v193.test.ts` (13), "
        "`scripts/check-cert-courses.ts`, full suite 1,563/1,563, tsc 0, in-browser E2E on the rebuilt "
        "standalone server. ACADEMY_TRACKS/TOTAL_LESSONS untouched (7/181) — progress keys are shared, "
        "so reading a lesson in a cert course counts everywhere.\n"
    )
    open(PATH_HO, 'a').write(note)
    print('HANDOVER: v193 section appended')
print('docs updated')
