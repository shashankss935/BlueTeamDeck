#!/usr/bin/env python3
"""Inject the SOC Academy (v3.6) into cybershield-soc-simulator.html.
Every edit is an exact-string replacement that must match exactly once."""
import sys

HTML = '/home/z/my-project/download/cybershield-soc-simulator.html'
P1 = open('/home/z/my-project/scripts/aca_part1.js', encoding='utf-8').read()
P2 = open('/home/z/my-project/scripts/aca_part2.js', encoding='utf-8').read()
P3 = open('/home/z/my-project/scripts/aca_part3.js', encoding='utf-8').read()

ACADEMY_JS = P1 + P2 + P3

CSS = """
/* ===== SOC Academy (v3.6) ===== */
.aca-prog-bar{background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:12px 16px;margin-bottom:14px}
.aca-prog-top{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--tx2);margin-bottom:8px}
.aca-prog-top b{color:var(--accent);font-family:'Rajdhani',sans-serif;font-size:15px}
.aca-chips{display:flex;gap:8px;flex-wrap:wrap}
.aca-chip{font-size:10px;background:var(--bg3);border:1px solid var(--border);border-radius:10px;padding:3px 9px;color:var(--tx2)}
.aca-chip i{color:var(--accent);margin-right:3px}
.aca-track-prog{height:6px;background:var(--bg1);border-radius:3px;overflow:hidden}
.aca-track-prog>div{height:100%;background:linear-gradient(90deg,var(--accent),var(--ok));border-radius:3px;transition:width .4s}
.aca-path{display:flex;flex-direction:column;gap:12px}
.aca-track{background:var(--bg2);border:1px solid var(--border);border-radius:8px;overflow:hidden}
.aca-track-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 16px;cursor:pointer;transition:background .15s}
.aca-track-head:hover{background:var(--bg3)}
.aca-track-l{display:flex;gap:12px;align-items:flex-start;min-width:0}
.aca-code{font-family:'Rajdhani',sans-serif;font-weight:700;font-size:13px;border:1px solid;border-radius:5px;padding:3px 8px;flex-shrink:0;letter-spacing:.05em}
.aca-track-name{font-family:'Rajdhani',sans-serif;font-weight:600;font-size:15px;color:var(--tx1)}
.aca-track-blurb{font-size:10.5px;color:var(--tx3);margin-top:2px;max-width:640px;line-height:1.5}
.aca-track-r{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0}
.aca-tier{font-size:9px;font-weight:700;letter-spacing:.1em;color:#000;border-radius:3px;padding:2px 7px;font-family:'Rajdhani',sans-serif}
.aca-mini{font-size:10px;color:var(--tx3);text-align:right}
.aca-lessons{border-top:1px solid var(--border);padding:6px}
.aca-lesson{border:1px solid var(--border);border-radius:6px;margin:5px 4px;background:var(--bg1);overflow:hidden}
.aca-lesson.open{border-color:var(--border2)}
.aca-lesson-head{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;font-size:12px}
.aca-lesson-head:hover{background:var(--bg2)}
.aca-num{width:22px;height:22px;border-radius:50%;background:var(--bg3);border:1px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;flex-shrink:0;color:var(--tx2)}
.aca-lesson-t{color:var(--tx1);font-weight:600}
.aca-mins{font-size:10px;color:var(--tx3)}
.aca-car{margin-left:auto;color:var(--tx3);font-size:10px}
.aca-quizdone{font-size:9px;color:var(--ok);border:1px solid rgba(16,232,140,.3);border-radius:3px;padding:1px 6px}
.aca-body{padding:4px 14px 14px;border-top:1px solid var(--border);font-size:12px;color:var(--tx2);line-height:1.75}
.aca-body h5{color:var(--accent);font-size:12.5px;margin:14px 0 6px;letter-spacing:.05em;text-transform:uppercase}
.aca-body p{margin:0 0 8px}
.aca-body b{color:var(--tx1)}
.aca-body code{background:var(--bg3);border:1px solid var(--border);border-radius:3px;padding:1px 5px;font-size:11px;color:var(--info);font-family:'JetBrains Mono',monospace}
.aca-tip{display:flex;gap:9px;background:var(--accentGlow);border:1px solid rgba(240,180,41,.25);border-radius:6px;padding:9px 12px;margin:10px 0;font-size:11px;color:var(--tx1);line-height:1.6}
.aca-tip i{color:var(--accent);margin-top:2px}
.aca-readbtn{margin-top:6px}
.aca-quiz{margin-top:12px;background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:11px 13px}
.aca-quiz-h{font-size:11px;color:var(--accent);font-weight:700;margin-bottom:9px}
.aca-q{margin-bottom:11px}
.aca-q-t{font-size:11.5px;color:var(--tx1);margin-bottom:6px}
.aca-opts{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.aca-opt{text-align:left;background:var(--bg1);border:1px solid var(--border);color:var(--tx2);border-radius:5px;padding:7px 10px;font-size:11px;cursor:pointer;font-family:inherit;line-height:1.5;transition:all .15s}
.aca-opt:hover:not(:disabled){border-color:var(--border2);color:var(--tx1);background:var(--bg3)}
.aca-opt.picked{border-color:var(--accent);color:var(--tx1)}
.aca-opt.correct{border-color:var(--ok);color:var(--ok);background:rgba(16,232,140,.07);cursor:default}
.aca-opt.wrongPick{border-color:var(--crit);color:var(--crit);background:rgba(255,61,94,.06);opacity:.75;cursor:default;text-decoration:line-through}
.aca-why{font-size:10.5px;line-height:1.6;margin-top:7px;padding:8px 10px;border-radius:5px;background:var(--bg1);border:1px solid var(--border);color:var(--tx3)}
.aca-why.ok{border-color:rgba(16,232,140,.3);color:var(--tx2)}
.aca-why i{margin-right:5px}
.aca-why:not(.ok) i{color:var(--accent)}
.aca-exam-sec{border:1px solid var(--border2);border-radius:6px;margin:8px 4px 4px;background:var(--bg1);overflow:hidden}
.aca-exam-head{display:flex;align-items:center;gap:9px;padding:11px 13px;cursor:pointer;font-size:12px;color:var(--tx1)}
.aca-exam-head:hover{background:var(--bg2)}
.aca-exam-head i{color:var(--accent)}
.aca-exam{padding:12px 14px;border-top:1px solid var(--border)}
.aca-exam-res{margin-top:10px;padding:10px 13px;border-radius:6px;font-size:11.5px;line-height:1.6}
.aca-exam-res.pass{background:rgba(16,232,140,.08);border:1px solid rgba(16,232,140,.35);color:var(--ok)}
.aca-exam-res.fail{background:rgba(255,61,94,.06);border:1px solid rgba(255,61,94,.3);color:var(--crit)}
.aca-gloss{background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:14px 16px;margin-top:14px}
.aca-gloss-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:11px;gap:12px;flex-wrap:wrap}
.aca-gloss-head h4{font-size:14px}
.aca-gloss-head input{background:var(--bg1);border:1px solid var(--border);border-radius:5px;color:var(--tx1);padding:6px 11px;font-size:11px;font-family:inherit;width:220px;outline:none}
.aca-gloss-head input:focus{border-color:var(--border2)}
.aca-gloss-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.aca-gterm{background:var(--bg1);border:1px solid var(--border);border-radius:6px;padding:9px 11px}
.aca-gterm b{display:block;color:var(--info);font-size:11px;margin-bottom:3px}
.aca-gterm span{font-size:10px;color:var(--tx3);line-height:1.55}
"""

TERM_CASE = """      case 'academy': {
        const rows = ACADEMY.tracks.map(tr => {
          const r = tr.lessons.filter(l=>STATE.academy.read.has(l.id)).length;
          const q = tr.lessons.filter(l=>STATE.academy.quiz.has(l.id)).length;
          const e = STATE.academy.exams.has(tr.code) ? '<span class="info">CERTIFIED</span>' : 'exam pending';
          return `${tr.code} <b>${esc(tr.name)}</b> — lessons ${r}/${tr.lessons.length} · quizzes ${q}/${tr.lessons.length} · ${e}`;
        }).join('<br>');
        this.print(rows + '<br><span class="warn">open the Academy view (press A) to study — lessons, quizzes, certification exams, all inline</span>'); break; }
"""

html = open(HTML, encoding='utf-8').read()

def rep(old, new, label):
    global html
    n = html.count(old)
    if n != 1:
        print(f'FAIL [{label}]: expected exactly 1 match, found {n}')
        sys.exit(1)
    html = html.replace(old, new)
    print(f'ok  {label}')

# ---- 1. CSS ----
rep('</style>', CSS + '</style>', 'academy CSS')

# ---- 2. nav item (Learn section, top of sidebar) ----
rep('    <div class="nav-section">Monitoring</div>',
    '    <div class="nav-section">Learn</div>\n'
    '    <div class="nav-item" data-view="academy"><i class="fa-solid fa-graduation-cap"></i>Academy</div>\n'
    '    <div class="nav-section">Monitoring</div>', 'nav Academy item')

# ---- 3. view container ----
rep('    <!-- TERMINAL -->',
    '    <!-- ACADEMY (v3.6) -->\n'
    '    <div class="view" id="view-academy"><div id="acaRoot"></div></div>\n\n'
    '    <!-- TERMINAL -->', 'academy view div')

# ---- 4. quick-bar item ----
rep('<span class="qb-item" data-goto="siem"><kbd>4</kbd> SIEM</span>',
    '<span class="qb-item" data-goto="siem"><kbd>4</kbd> SIEM</span>\n'
    '  <span class="qb-item" data-goto="academy"><kbd>A</kbd> Academy</span>', 'quick-bar Academy')

# ---- 5. STATE.academy ----
rep('  ach:new Set(), campaigns:[], counters:{}',
    '  ach:new Set(), academy:{read:new Set(),quiz:new Set(),qOK:new Set(),exams:new Set()}, campaigns:[], counters:{}',
    'STATE.academy')

# ---- 6. achievements ----
rep("  {id:'master', icon:'fa-crown', name:'SOC Master', desc:'Finish a HARD shift with ≥80% accuracy and ≥10 triaged'}",
    "  {id:'master', icon:'fa-crown', name:'SOC Master', desc:'Finish a HARD shift with ≥80% accuracy and ≥10 triaged'},\n"
    "  {id:'student', icon:'fa-graduation-cap', name:'Student', desc:'Read your first Academy lesson'},\n"
    "  {id:'scholar', icon:'fa-book-open-reader', name:'Scholar', desc:'Pass every lesson quiz in one Academy track'},\n"
    "  {id:'graduate', icon:'fa-certificate', name:'Certified', desc:'Pass a SOC Academy certification exam'},\n"
    "  {id:'valedictorian', icon:'fa-award', name:'Valedictorian', desc:'Pass all five SOC Academy certification exams'}",
    '4 Academy achievements')

# ---- 7. switchView ----
rep("  if(v === 'achievements') renderAchievements();",
    "  if(v === 'achievements') renderAchievements();\n  if(v === 'academy') renderAcademy();", 'switchView academy')

# ---- 8. keyboard shortcut A ----
rep("  else if(e.key.toLowerCase() === 's') toggleSound();",
    "  else if(e.key.toLowerCase() === 's') toggleSound();\n  else if(e.key.toLowerCase() === 'a') switchView('academy');", 'key A shortcut')

# ---- 9. terminal help ----
rep("  kb &lt;tech&gt;       ATLAS knowledge base, e.g. kb T1059.001",
    "  kb &lt;tech&gt;       ATLAS knowledge base, e.g. kb T1059.001\n  academy         curriculum progress — your SOC Academy study plan", 'terminal help line')

# ---- 10. terminal command ----
rep("      case 'whoami':", TERM_CASE + "      case 'whoami':", 'terminal academy cmd')

# ---- 11. version bump ----
rep('<title>CyberShield SOC Simulator v3.5 — Fully Zero-Popup</title>',
    '<title>CyberShield SOC Simulator v3.6 — SOC Academy Edition</title>', 'title')
rep('<span class="ver">SOC v3.5</span>', '<span class="ver">SOC v3.6 · ACADEMY</span>', 'logo ver')
rep('   CyberShield SOC Simulator v3.5 — FULLY ZERO-POPUP · LEARNING LEVELS · ATLAS AI',
    '   CyberShield SOC Simulator v3.6 — SOC ACADEMY · FULLY ZERO-POPUP · ATLAS AI', 'header comment')
rep('     Trend data grounded in Red Canary 2025 TDR + CrowdStrike 2025/2026 GTR.',
    '     Trend data grounded in Red Canary 2025 TDR + CrowdStrike 2025/2026 GTR.\n'
    '   - NEW v3.6: SOC ACADEMY — 5-track professional curriculum (SOC-100 → SOC-501):\n'
    '     22 deep lessons with field notes, 66 inline quiz questions, per-track\n'
    '     certification exams, curriculum progress, 4 new achievements and a\n'
    '     searchable field glossary. Everything inline — zero popups.', 'academy bullet')
rep("'Welcome to CyberShield SOC v3.5 — learn your way up'",
    "'Welcome to CyberShield SOC v3.6 — learn your way up'", 'welcome title')
rep('v3.5: the last covering dialogs are gone — details now open inline. Zero popups, completely.',
    'v3.6 adds the SOC ACADEMY (sidebar): a 5-track professional curriculum — lessons, quizzes and certification exams, all inline. Zero popups, completely.',
    'welcome body')
rep('IR-Shell v3.5 (fully zero-popup · ATLAS Gen-5)', 'IR-Shell v3.6 (SOC Academy · ATLAS Gen-5 · zero-popup)', 'terminal banner')
rep('Try <span class="cmd-line">trends</span> or <span class="cmd-line">kb T1078.004</span>.',
    'Try <span class="cmd-line">academy</span>, <span class="cmd-line">trends</span> or <span class="cmd-line">kb T1078.004</span>.', 'terminal hint')

# ---- 12. academy script block before </body> ----
rep('</body>\n</html>',
    '<script>\n/* ============================================================\n'
    '   SOC ACADEMY (v3.6) — professional curriculum engine\n'
    '   Data: 5 tracks · 22 lessons · 66 quiz questions · 30 exam questions\n'
    '   All rendering is inline expansion — zero popups by construction.\n'
    '============================================================ */\n'
    + ACADEMY_JS + '\n</script>\n</body>\n</html>', 'academy script block')

open(HTML, 'w', encoding='utf-8').write(html)
print(f'\ndone — new size: {len(html)} bytes')
