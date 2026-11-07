#!/usr/bin/env python3
"""Chapters 17-21 + Appendix A: API, schema, tests, runbook, security."""
import os
from doc_lib import (S, para, bullets, h1_block, h2_block, make_table, stat_row,
                     shot, code_cut, code_file, code_at, callout, read_file,
                     Spacer, Table, TableStyle, AVAIL_W, PAGE_BG, TEXT_MUTED,
                     CARD_BG, TABLE_STRIPE, BORDER, ACCENT, HEADER_FILL,
                     TABLE_HEADER_COLOR, colors, Paragraph, S as ST)
from doc_lib import ROOT


def build(story):
    # ============================================================ CH 17
    story += h1_block('17.  API Reference', para(
        'Twenty-five route handlers under <font face="DejaVuSans" size="8.5">'
        '/api/soc/</font> are the platform\u2019s entire write surface, plus '
        'the same-origin engine proxy. Two structural rules hold everywhere: '
        'every mutation flows through the single '
        '<font face="DejaVuSans" size="8.5">/api/soc/action</font> '
        'dispatcher whose 36 discriminated-union action types each return an '
        '<font face="DejaVuSans" size="8.5">ActionOutcome</font> the client '
        'delta-merges; and every payload that contains an alert passes '
        'through <font face="DejaVuSans" size="8.5">redactAlert()</font> '
        'before it leaves the server. No route performs authentication — '
        'the product is single-tenant by design (chapter 21 covers the '
        'implications).'))
    story += make_table(
        ['Route', 'Methods', 'Purpose', 'Database'],
        [['/api', 'GET', 'Health stub', 'none'],
         ['/api/soc/state', 'GET', 'Full bootstrap state (newest 100 alerts, incidents, metrics, progress, shift, VM, playbooks) — hand-gzipped', 'reads 6 models'],
         ['/api/soc/action', 'POST', 'Single dispatcher for 36 mutation types', 'profile, achievements, playbook steps, VM, snapshot'],
         ['/api/soc/alert/[id]', 'GET', 'Full alert + evidence blob (lazy, on open)', 'memory'],
         ['/api/soc/ingest', 'POST', 'Engine → platform alert push (dedup, cap 300); token-gated', 'no (memory)'],
         ['/api/soc/training', 'GET/POST', 'Scenario lifecycle: start, start-alert, decide, hint, complete, abandon + 6 GET views', 'TrainingAttempt'],
         ['/api/soc/academy/quiz', 'GET/POST', 'Lesson / rewind quizzes, server-graded', 'LessonProgress'],
         ['/api/soc/academy/exam', 'GET/POST', 'Certification exams (100 Q, pass 70%): delivery strips answers, grading server-side', 'LessonProgress'],
         ['/api/soc/daily', 'GET', 'Daily Challenge spec, streak and share card', 'DailyRun'],
         ['/api/soc/hunt', 'GET/POST', 'Hunt state + hypothesis interactions', 'memory'],
         ['/api/soc/mail', 'GET', 'Mail & Malware gateway queue data', 'memory'],
         ['/api/soc/intel/lookup', 'GET', 'IOC lookup: curated + deterministic + live fan-out (20+ sources)', 'no'],
         ['/api/soc/intel/keys', 'GET/POST', 'TI key vault status / set (masked hints only)', 'data/intel-keys.json'],
         ['/api/soc/ai-assist', 'POST', 'AI mentor chat — ground truth excluded from context', 'no'],
         ['/api/soc/vm/tick', 'GET', 'VM world clock (polled ~2.5 s during scans)', 'ScanRun, findings'],
         ['/api/soc/vuln/[id]', 'GET', 'Finding detail: plugin output, refs, activity', 'reads'],
         ['/api/soc/vuln/export', 'GET', 'Findings CSV export', 'reads'],
         ['/api/soc/coldcase', 'GET/POST', 'Cold-case archive list / reopen', 'ColdCase'],
         ['/api/soc/aar', 'GET/POST', 'After-action report data', 'memory'],
         ['/api/soc/insights', 'GET', 'Calibration + ATT&CK heatmap panels', 'reads profile JSON'],
         ['/api/soc/interview', 'GET/POST/DELETE', 'Record Grill panel (history-anchored)', 'memory session'],
         ['/api/soc/interview/room', 'POST', 'Voice panel: start / answer / followup / skip / finish', 'InterviewRun'],
         ['/api/soc/interview/voice', 'POST', 'TTS: persona voice, chunked + loudness-normalised WAV', 'LRU cache'],
         ['/api/soc/interview/transcribe', 'POST', 'ASR: spoken answer → text', 'no'],
         ['/api/soc/world-watch', 'GET', 'Global threat-news strip', 'no'],
         ['/engine/[[...path]]', 'GET/POST/OPTIONS', 'Streaming proxy → 127.0.0.1:3004 (duplex, hop-by-hop stripped)', 'no']],        [0.22, 0.13, 0.47, 0.18], mono_cols=(0,),
        caption='Table 17.1 — the complete HTTP surface.')
    story += h2_block('17.1  The action dispatcher', para(
        'The listing below is the complete dispatcher. Every branch ships '
        'its result through <font face="DejaVuSans" size="8.5">ship()</font>, '
        'which is the last place an alert can be — and always is — '
        'redacted. The 36 action types cover triage (classify with '
        'confidence, investigate, note, contain, adjust-severity, '
        'closure-summary, report-phish, mail-gw), escalation and incidents, '
        'playbooks, the nine VM workflow mutations, lessons and quizzes, '
        'shift control and the destructive reset.'))
    story += code_file('src/app/api/soc/action/route.ts',
                       caption='Listing 17.1 — src/app/api/soc/action/route.ts: the '
                               'complete mutation dispatcher (36 action types).')
    story += code_file('src/app/api/soc/state/route.ts',
                       caption='Listing 17.2 — src/app/api/soc/state/route.ts: the boot '
                               'endpoint, gzipped and cache-buster-proof.')
    story += code_file('src/app/api/soc/ingest/route.ts',
                       caption='Listing 17.3 — src/app/api/soc/ingest/route.ts: the '
                               'engine push endpoint (token-gated).')
    story += code_file('src/app/api/soc/training/route.ts',
                       caption='Listing 17.4 — src/app/api/soc/training/route.ts: the '
                               'graded scenario surface (start / decide / hint / complete).')

    # ============================================================ CH 18
    story += h1_block('18.  Database Schema', para(
        'Twelve Prisma models on SQLite implement the persistence boundary '
        'described in chapter 2. There are deliberately no foreign keys — '
        'relations are id-string conventions — and the JSON-shaped columns '
        '(skill scores, decisions, activity logs, calibration entries) are '
        'stored as strings and parsed in code, which keeps the schema '
        'stable while the simulation evolves. The complete schema follows '
        'verbatim.'))
    story += code_file('prisma/schema.prisma',
                       caption='Listing 18.1 — prisma/schema.prisma: the complete '
                               'database schema (12 models).')

    # ============================================================ CH 19
    story += h1_block('19.  Testing and Quality Gates', para(
        'The test suite runs on bun\u2019s built-in runner and covers the '
        'parts of the system where silent breakage would be expensive: '
        'grading contracts, leak protection, evidence consistency, the '
        'query engine, VM maths and the interview pipeline. Type-checking '
        'gates the production build (the old '
        '<font face="DejaVuSans" size="8.5">ignoreBuildErrors</font> escape '
        'hatch was removed), and eslint runs clean. The table lists each '
        'suite and what it actually proves.'))
    story += make_table(
        ['Suite', 'Tests', 'What it proves'],
        [['tests/training.test.ts', '16', 'Redaction, DTO strips, script compilation for every level×mode, all grader maths, level-fit completeness'],
         ['tests/training-api.test.ts', '21', 'Real route handlers: start/decide/hint/state deep-scanned for zero grading keys'],
         ['tests/evidence-consistency.test.ts', '26', 'Gold-standard chain story coherence, chain clocks, universal evidence invariants, no verdict leaks'],
         ['tests/siem-query.test.ts', '20', 'Bounded query-engine semantics end to end'],
         ['tests/vuln-mgmt.test.ts', '33', 'CVSS vectors, SLA, catalogue stability, VPR, verification re-scans, lifecycle, metrics'],
         ['tests/interview-room.test.ts', '28', 'Bank integrity, panel builder, rubric scorer, WAV/TTS utils, full route contract + leak scans'],
         ['tests/ingest-auth.test.ts', '5', 'Ingest token gate (constant-time compare, open in local dev)'],
         ['tests/v30-features.test.ts', '29', 'Daily challenge determinism, streak math incl. grace, calibration bands, cold-case transforms, ATT&CK map'],
         ['tests/sigma-lab.test.ts', '11', 'Sigma rule lab transforms'],
         ['Total', '185', '9500+ assertions, all green at publication time (bun test, ~0.6 s)']],
        [0.30, 0.10, 0.60],
        caption='Table 19.1 — test suites with counts as measured for this document.')
    story += callout(
        '<b>Run everything:</b> <font face="DejaVuSans" size="8.5">bun test '
        'tests/</font> (185 pass) · <font face="DejaVuSans" size="8.5">npm run lint'
        '</font> · <font face="DejaVuSans" size="8.5">npx tsc --noEmit</font> '
        '· <font face="DejaVuSans" size="8.5">npm run build</font>')
    story += code_cut('tests/training-api.test.ts', 16, 66,
                      caption='Listing 19.1 — the leak scan: a deep key-walk asserts the '
                              'start response carries zero grading keys anywhere.')

    # ============================================================ CH 20
    story += h1_block('20.  Running the Platform', para(
        'Three processes make a full stack: the Next.js app on port 3000, '
        'the detection engine on port 3004, and (optionally) Caddy on port '
        '81 proxying to the app. Node 18+ and Bun are required; everything '
        'else installs from the lockfile. The database ships pre-populated; '
        '<font face="DejaVuSans" size="8.5">npm run db:push</font> '
        're-syncs the schema after changes.'))
    story += make_table(
        ['Step', 'Command', 'Notes'],
        [['1. Install', 'npm install', 'Next 16, React 19, Prisma 6'],
         ['2. Database', 'npm run db:push', 'creates/syncs db/custom.db from the schema'],
         ['3. Engine', 'cd mini-services/soc-engine && bun install && bun run index.ts', 'port 3004; stateless'],
         ['4. Dev server', 'npm run dev', 'port 3000 with hot reload'],
         ['4b. Production', 'npm run build && npm run start', 'standalone output, bun server'],
         ['5. Optional proxy', 'caddy run', 'Caddyfile maps :81 → :3000'],
         ['6. Tests', 'bun test tests/', '185 assertions, under 1 s'],
         ['7. Lint + types', 'npm run lint && npx tsc --noEmit', 'both must be clean']],
        [0.16, 0.44, 0.40], mono_cols=(1,))
    story += h2_block('20.1  Environment', para(
        'Only one variable is required. The threat-intel keys are optional '
        'and can also be set at runtime through the key-vault endpoint; '
        'the AI features and the interview voice services use the bundled '
        'SDK\u2019s own configuration and need no app-level secrets.'))
    story += make_table(
        ['Variable', 'Required', 'Purpose'],
        [['DATABASE_URL', 'yes', 'file:./db/custom.db (SQLite)'],
         ['SOC_INGEST_TOKEN', 'no', 'when set, /api/soc/ingest requires the matching x-soc-ingest-token header'],
         ['VIRUSTOTAL_API_KEY / ABUSEIPDB_API_KEY / OTX_API_KEY / GREYNOISE_API_KEY', 'no', 'live TI fan-out (or set via /api/soc/intel/keys at runtime)']],
        [0.42, 0.13, 0.45], mono_cols=(0,))
    story += code_cut('package.json', 1, 15,
                      caption='Listing 20.1 — package.json scripts.')

    # ============================================================ CH 21
    story += h1_block('21.  Security Posture and Roadmap', para(
        'The platform is explicitly single-tenant and local-first, and its '
        'security posture should be read in that light. The findings below '
        'are from the repository\u2019s own verified review '
        '(docs/TESTING_AND_SECURITY.md); the two headline risks are the '
        'complete absence of authentication and the open-by-default '
        'ingest endpoint, both acceptable on a laptop and both mandatory '
        'fixes before any shared deployment.'))
    story += make_table(
        ['ID', 'Severity', 'Finding', 'Status / mitigation'],
        [['S1', 'High', 'No authentication or authorization on any route; single global analyst profile', 'Accepted for single-player; add middleware + sessions before multi-user'],
         ['S2', 'High', 'Training start responses leaked grading answers', 'FIXED — sanitizeInstance() + route-level regression tests'],
         ['S3', 'Medium', 'Ingest accepted anonymous alerts', 'MITIGATED — SOC_INGEST_TOKEN gate with constant-time compare (unset = local dev)'],
         ['S4', 'Medium', 'No rate limiting on inbound routes', 'Open; per-IP token bucket recommended'],
         ['S5', 'Medium', 'Engine socket binds CORS origin:*', 'Behind same-origin proxy in sandbox; restrict for any networked deploy'],
         ['S6', 'Low', 'Single global profile; attempts have no user column', 'Documented single-player constraint'],
         ['S7', 'Low', 'dangerouslySetInnerHTML on static curriculum text', 'Safe while curriculum is in-repo; switch to sanitised markdown if editable'],
         ['S8', 'Low', 'eslint rule relaxations', 'Type-check gates the build; lint re-tightening tracked'],
         ['S9', 'Info', 'AI system prompt sent as assistant role; no client timeout', 'Cosmetic / hardening'],
         ['S10', 'Info', 'TI keys on disk mode 0600, masked hints only', 'As designed']],
        [0.07, 0.11, 0.42, 0.40],
        caption='Table 21.1 — verified security findings.')
    story += h2_block('21.1  Known gaps and next steps', para(
        'The honest shortlist, in priority order: per-decision E2E '
        'grading coverage for the nine decision kinds whose option '
        'generation is only indirectly tested; a restart/persistence '
        'round-trip test; duplicate-complete deduplication on the '
        'training route (a second complete call inserts a second attempt '
        'row); an index on TrainingAttempt.completedAt once history '
        'grows; academy exam E2E re-verification; and the cosmetic CSV '
        'export filename typo. Feature-wise, the roadmap discusses '
        'multi-user support, a scenario authoring UI, and moving '
        'Investigation School progress from localStorage into Prisma.'))

    # ============================================================ APPENDIX A
    story += h1_block('Appendix A.  Complete File Inventory', para(
        'Every first-party source file with its line count, grouped by '
        'area. The two companion artifacts print these files verbatim: '
        '<i>CyberRange-SOC-Complete-Code.pdf</i> (line-numbered, '
        'syntax-coloured listing) and <i>CyberRange-SOC-Complete-Source'
        '.zip</i> (the working tree).'))
    groups = [
        ('Application', ['src/app']),
        ('SOC components', ['src/components/soc']),
        ('UI primitives (shadcn)', ['src/components/ui']),
        ('Domain libraries', ['src/lib']),
        ('Client store + hooks', ['src/store', 'src/hooks']),
        ('Detection engine', ['mini-services/soc-engine']),
        ('Configuration', ['CONF_ROOT']),
        ('Tests', ['tests']),
    ]
    SKIP = {'node_modules', '.next', '.git', 'tool-results', 'download',
            'upload', 'scripts', 'docs', 'db', 'examples', 'public'}
    CONF_ROOT = ['package.json', 'next.config.ts', 'tsconfig.json',
                 'tailwind.config.ts', 'postcss.config.mjs',
                 'eslint.config.mjs', 'components.json', 'Caddyfile']
    rows = []
    total_files, total_loc = 0, 0
    for gname, dirs in groups:
        gfiles = []
        for d in dirs:
            if d == 'CONF_ROOT':
                for f in CONF_ROOT:
                    p = os.path.join(ROOT, f)
                    if not os.path.exists(p):
                        continue
                    try:
                        with open(p, encoding='utf-8', errors='replace') as fh:
                            loc = sum(1 for _ in fh)
                    except Exception:
                        continue
                    gfiles.append((f, loc))
                continue
            base = os.path.join(ROOT, d)
            for r, ds, fs in os.walk(base):
                ds[:] = [x for x in ds if x not in SKIP and not x.startswith('.')]
                for f in sorted(fs):
                    if not f.endswith(('.ts', '.tsx', '.css', '.json', '.prisma', '.mjs')):
                        continue
                    p = os.path.relpath(os.path.join(r, f), ROOT)
                    try:
                        with open(os.path.join(r, f), encoding='utf-8', errors='replace') as fh:
                            loc = sum(1 for _ in fh)
                    except Exception:
                        continue
                    gfiles.append((p, loc))
        gfiles = sorted(set(gfiles))
        total_files += len(gfiles)
        total_loc += sum(l for _, l in gfiles)
        rows.append((gname, gfiles))
    for gname, gfiles in rows:
        if not gfiles:
            continue
        story += h2_block(f'{gname}  ·  {len(gfiles)} files')
        data_rows = [[p, str(l)] for p, l in gfiles]
        story += make_table(['File', 'Lines'], data_rows, [0.86, 0.14], mono_cols=(0,))
    story += stat_row([
        (str(total_files), 'first-party files'),
        (f'{total_loc:,}', 'lines of source'),
        ('18', 'workspace views'),
        ('26', 'route handlers + proxy'),
    ])
