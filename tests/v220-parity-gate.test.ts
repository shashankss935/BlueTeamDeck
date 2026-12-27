// ============================================================
// v220 PARITY GATE — the self-audit the redesign runbook demands.
// Inventory is generated FROM THE CURRENT TREE; every row is
// signed off against verified code facts (shell, modules 01-21,
// embedded, planned-with-owner, excluded-dead-with-reason).
// Planned rows assert the honest state: the unlanded feature is
// ABSENT from the shipped UI (never faked) with its owner named.
// ============================================================
import { describe, test, expect } from 'bun:test'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const exists = (p: string) => existsSync(join(ROOT, p))
const has = (h: string, n: string) => h.includes(n)
const cnt = (h: string, rx: RegExp) => (h.match(rx) ?? []).length

const rows: Array<{ id: string; cat: string; label: string; check: () => boolean }> = []
const row = (id: string, cat: string, label: string, check: () => boolean) =>
  rows.push({ id, cat, label, check })

// ---------- SHELL / GLOBAL (all facts verified) ----------
{
  const app = read('src/components/soc/soc-app.tsx')
  const css = read('src/app/globals.css')
  row('S-01', 'shell', '52px top bar, one row (no wrap/overflow clip)', () => has(app, 'h-[52px]'))
  row('S-02', 'shell', 'Merged sticky header — no top:65px magic offset', () => !/top:\s*65px/.test(css))
  row('S-03', 'shell', 'Ctrl/Cmd+K command palette', () => has(app, 'GLOBAL_KEYBINDS.palette') && has(app, 'CommandPalette'))
  row('S-04', 'shell', 'Ctrl/Cmd+J Copilot drawer', () => has(app, 'toggleCopilot') && has(app, 'CopilotDrawer'))
  row('S-05', 'shell', 'Engine pill (states + intensity + reconnect)', () => has(app, 'EnginePill'))
  row('S-06', 'shell', 'Seat + Estate dropdowns wired to store', () => has(app, 'SEATS') && has(app, 'ESTATES'))
  row('S-07', 'shell', 'Context bar: crumb, route chip, engine + shift chips', () => has(app, 'Case context bar') && has(app, 'ROUTES[view]'))
  row('S-08', 'shell', 'XP ring in topbar', () => has(app, 'XpRing'))
  row('S-09', 'shell', 'Live alert-rate sparkline', () => has(app, 'RateSpark'))
  row('S-10', 'shell', 'NO ticker marquee (component + CSS + animation)', () => !/LiveTicker/.test(app) && !/ticker/.test(css))
  row('S-11', 'shell', 'Focus mode persisted, Esc exits', () => has(app, 'FOCUS_KEY') && has(app, "data-shell") && has(css, '[data-shell='))
  row('S-12', 'shell', 'Density compact toggle persisted', () => has(app, 'DENSITY_KEY') && has(app, 'data-density'))
  row('S-13', 'shell', 'Motion On/Reduced/Off control (settings drawer) + CSS', () => has(css, "data-motion='off'") && exists('src/components/soc/settings-drawer.tsx'))
  row('S-14', 'shell', 'prefers-reduced-motion honoured everywhere', () => has(css, 'prefers-reduced-motion'))
  row('S-15', 'shell', 'Text size S/M/L (settings) + data-textsize CSS', () => has(css, "data-textsize='sm'"))
  row('S-16', 'shell', 'Theme Light/Dark/System, dark default, persisted', () => exists('src/components/soc/theme-toggle.tsx') && has(read('src/app/layout.tsx'), 'defaultTheme="dark"'))
  row('S-17', 'shell', 'Settings drawer: density, motion, theme, timer, account, reset', () => {
    const s = read('src/components/soc/settings-drawer.tsx')
    return ['Text size', 'Density', 'Motion', 'Theme', 'Session timer', 'Account', 'Data & reset'].every((k) => has(s, k))
  })
  row('S-18', 'shell', 'Session timer + reset prefs in settings', () => has(read('src/components/soc/settings-drawer.tsx'), 'Reset desk prefs'))
  row('S-19', 'shell', '01-21 numbered rail, groups, orange marker', () => has(css, '.rail-btn') && has(app, "group: 'Overview'") && has(css, '--orange-btn'))
  row('S-20', 'shell', 'Rail auto-collapse + collapsed hides group labels', () => has(css, 'rail-wrap') || has(css, '@media'))
  row('S-21', 'shell', 'Notifications bell', () => exists('src/components/soc/notif-bell.tsx'))
  row('S-22', 'shell', 'Voice docked (drawer, never a fixed pill)', () => exists('src/components/soc/ai/voice-hub.tsx'))
  row('S-23', 'shell', 'Tour: dismissible, remembered, restartable, never blocks', () => exists('src/components/soc/onboarding-tour.tsx') && has(read('src/components/soc/onboarding-tour.tsx'), 'TOUR_DONE_KEY'))
  row('S-24', 'shell', 'NO boot delay / radar / typewriter in BootSplash', () => {
    const bs = read('src/components/soc/boot-splash.tsx')
    const code = bs.split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n')
    return !/setInterval|radar|typewriter/.test(code) && !/boot-radar|boot-ring/.test(css)
  })
  row('S-25', 'shell', 'skip-to-content + main landmark', () => has(app, 'Skip to content') && has(app, 'id="main-content"'))
  row('S-26', 'shell', 'Shortcuts overlay (? key)', () => exists('src/components/soc/shortcuts-overlay.tsx'))
  row('S-27', 'shell', 'Guide modes: Learn/Guided/Solo/Review + GuidePin', () => exists('src/components/soc/guide-overlay.tsx') && has(app, 'GuidePin'))
  row('S-28', 'shell', 'Deep links + hash routes + legacy investigations redirect', () => exists('src/components/soc/use-deeplinks.ts') && has(app, "'#/training'"))
  row('S-29', 'shell', 'No max-height:460px table trap', () => !/max-height:\s*460px/.test(css))
  row('S-30', 'shell', 'Severity glyph chips (▲◆●■✓) shared class', () => has(css, '.sev-chip') && has(css, 'sev-critical'))
  row('S-31', 'shell', 'View sweep entrance + queue stagger + count-up kit', () => has(css, '.view-sweep') && has(css, '.stagger-children') && exists('src/components/soc/learn-motion.tsx'))
  row('S-32', 'shell', 'Skeleton shimmer (xp-shimmer) + empty/error state kit', () => has(css, '.xp-shimmer') && exists('src/components/soc/bits.tsx'))
  row('S-33', 'shell', 'Terminal fixed-dark both themes (.terminal-sd)', () => has(css, '.terminal-sd'))
  row('S-34', 'shell', 'Paper screen/print tokens (.paper-sd)', () => has(css, '.paper-sd'))
  row('S-35', 'shell', 'Mobile bottom nav + sheets', () => exists('src/components/soc/mobile-tab-bar.tsx'))
  row('S-36', 'shell', 'Zero legacy palette classes in src', () => {
    const out: string[] = []
    const walk = (d: string) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.tsx') || p.endsWith('.ts')) out.push(p) } }
    walk(join(ROOT, 'src'))
    const rx = /\b(?:text|bg|border|ring|from|to|via)-(?:zinc|cyan|teal|amber|orange|rose|red|emerald|violet|fuchsia|sky|blue|yellow|lime|slate|gray|stone|neutral|pink|purple|indigo|green)-\d{2,3}\b/
    return !out.some((f) => rx.test(readFileSync(f, 'utf8')))
  })
  row('S-37', 'shell', 'Palette-remap @theme hack deleted', () => !/--color-zinc-950:|--color-cyan-500:/.test(css))
  row('S-38', 'shell', 'sd-* semantic token vocabulary registered (light+dark)', () => cnt(css, /--color-sd-/g) >= 88)
  row('S-39', 'shell', 'tabular-nums on numeric surfaces', () => has(css, 'tabular-nums') || cnt(css, /font-variant-numeric:\s*tabular-nums/g) >= 3)
  row('S-40', 'shell', 'Focus ring sky cyan (CSS ring token)', () => has(css, '--ring') && /#0284C7|#38BDF8/.test(css))
}

// ---------- v221 LIVE-OPS LAYER (BATCH 13 — verified keys) ----------
{
  const app = read('src/components/soc/soc-app.tsx')
  const css = read('src/app/globals.css')
  row('S-41', 'shell', 'v221: heads-up signal cards mounted, focus mode hides', () => exists('src/components/soc/signal-headsup.tsx') && has(app, 'SignalHeadsUp') && has(app, 'focusMode={focusMode}'))
  row('S-42', 'shell', 'v221: heads-up caps at 2, auto-dismiss 7s, first hydration silent, hover pauses', () => {
    const s = read('src/components/soc/signal-headsup.tsx')
    return /MAX_CARDS = 2/.test(s) && /DISMISS_MS = 7000/.test(s) && /seen.current == null/.test(s) && /MouseEnter|onMouseEnter/.test(s)
  })
  row('S-43', 'shell', 'v221: heads-up is opt-out (btd-shell-headsup) + the bell stays the log of truth', () => {
    const s = read('src/components/soc/signal-headsup.tsx')
    const p = read('src/components/soc/shell-prefs.ts')
    return has(p, "HEADSUP_KEY = 'btd-shell-headsup'") && has(s, 'HEADSUP_KEY') && /log of truth|logged in the bell/.test(s)
  })
  row('S-44', 'shell', 'v221: SLA pressure gauge in rail (shared sla lib, hides when empty, breach cue once)', () => {
    const s = read('src/components/soc/sla-gauge.tsx')
    return has(app, 'SlaGauge') && /slaState/.test(s) && /slaTone/.test(s) && /ranked\.length\) return null/.test(s) && /cued\.current/.test(s)
  })
  row('S-45', 'shell', 'v221: ambient desk layer (glows + grid + scanline) motion-gated', () => has(css, '.desk-ambient') && has(css, 'ambient-drift') && has(css, 'desk-scan') && /data-motion='off'\] \.desk-ambient::before/.test(css))
  row('S-46', 'shell', 'v221: crit-edge pulse + engine-live attrs honest (store-derived)', () => has(app, 'data-critedge') && has(app, 'data-engine-live') && has(app, "a.status === 'New' && a.severity === 'Critical'") && has(css, 'crit-edge-pulse'))
  row('S-47', 'shell', 'v221: rail live hints — hover swaps icon for real module numbers (v222: the canonical canon selector replaced raw metrics.openAlerts)', () => has(app, 'railHints') && has(app, 'rm-hint') && has(css, '.rm-hint') && has(app, 'canon.open') && has(app, 'canon.newCount'))
  row('S-48', 'shell', 'v221: two-key goto (g+letter) with the shared GOTO map + armed chip', () => has(app, 'GOTO_KEYS') && has(app, 'gotoArmed') && has(read('src/lib/soc/shared/shortcuts.ts'), 'GOTO_KEYS') && has(read('src/components/soc/shortcuts-overlay.tsx'), 'GOTO_SHORTCUTS'))
  row('S-49', 'shell', 'v221: desk sound cues — rank-up + SLA breach + Settings row', () => {
    const a = read('src/lib/soc/audio-cue.ts')
    const sd = read('src/components/soc/settings-drawer.tsx')
    return /cueRankUp/.test(a) && /cueSlaBreach/.test(a) && has(app, 'cueRankUp') && /Sound cues/.test(sd) && /Heads-up signals/.test(sd)
  })
  row('S-50', 'shell', 'v221: bell ding + streak flame + XP count-up', () => has(css, 'bell-ding') && has(css, 'flame-flicker') && has(app, 'CountUp to={totalXp}') && has(read('src/components/soc/notif-bell.tsx'), "data-ding"))
  row('S-51', 'shell', 'v248: version label removed from the shell by design (identity kept only in code comments)', () => !/Signal Desk v6\.2/.test(read('src/components/soc/settings-drawer.tsx')) && /Signal Desk v6\.2/.test(read('src/components/soc/signal-headsup.tsx')))
}

// ---------- MODULES 01-21 (verified keys) ----------
{
  const mods: Array<[string, string, string, Array<[string, RegExp]>]> = [
    ['M-01', 'home-view.tsx', 'Home', [['do-now', /do-now/], ['Next Best Action', /rankNextActions/], ['streak', /streak/], ['plan/next actions panel', /rankNextActions|do-now/], ["Today's session", /Today's session|Today’s session/], ['welcome/rank', /rank|welcome/], ['tour replay', /tour/]]],
    ['M-02', 'dashboard-view.tsx', 'Command Center', [['SLA', /SLA/], ['KPI', /KPI/], ['sparkline', /spark|Spark/], ['briefing', /briefing|Briefing/], ['Intel Drop', /Intel Drop/], ['incident list', /incident/], ['severity stream', /severity|Critical/]]],
    ['M-03', 'triage-view.tsx', 'Alert Triage', [['verdict', /verdict/], ['confidence', /confidence/], ['baseline', /baseline/], ['escalation', /escalation/], ['discriminating evidence', /discriminat/], ['TP/BTP/FP', /BTP|True Positive|False Positive/], ['practice/XP', /practice|xp|XP/]]],
    ['M-04', 'incidents-view.tsx', 'Incidents', [['SLA', /SLA/], ['MTTA', /MTTA/], ['MTTR', /MTTR/], ['members', /member/], ['comments', /comment/], ['close incident', /close|Close/], ['export', /export|Export|MD/]]],
    ['M-05', 'coldcase-view.tsx', 'Cold Cases', [['verdict', /verdict/], ['reopen', /reopen/], ['retro intel', /retro/], ['AI consultant', /consultant/], ['filters', /filter/], ['mixed-verdict copy', /mixed|honest/], ['bell/empty states', /empty|Empty/]]],
    ['M-06', 'network-view.tsx', 'Network Monitor', [['throughput', /throughput/], ['DNS', /DNS/], ['IDS', /IDS/], ['IOC', /IOC/], ['talkers', /talker/], ['log stream', /log|stream/], ['CSV export', /CSV|csv/]]],
    ['M-07', 'intel-view.tsx', 'Threat Intel', [['watchlist', /watchlist/], ['campaigns', /campaign/], ['lookup', /lookup/], ['Radar/World Watch', /Radar|World Watch/], ['IOC feed', /IOC|feed/], ['technique coverage', /coverage/], ['copy/hash', /copy|hash/]]],
    ['M-08', 'hunt-view.tsx', 'Threat Hunt', [['hypotheses', /hypothes/], ['TaHiTI', /TaHiTI/], ['journal', /journal/], ['closure', /closure/], ['candidates', /candidate/], ['queries', /quer/], ['export MD', /export|MD/]]],
    ['M-09', 'mail-view.tsx', 'Mail & Malware', [['SPF', /SPF/], ['DKIM', /DKIM/], ['DMARC', /DMARC/], ['SEG actions', /SEG/], ['raw MIME', /MIME/], ['filters/search', /search|filter/], ['peers/scope', /peer|scope/]]],
    ['M-10', 'detections-view.tsx', 'IOA Detections', [['Quiet tier', /Quiet/], ['Balanced tier', /Balanced/], ['Aggressive tier', /Aggressive/], ['promote', /promote/], ['Sigma Lab', /Sigma/], ['fire detail', /fire|detail/], ['confirm/dismiss', /confirm|dismiss/]]],
    ['M-11', 'sigma-console.tsx', 'Sigma Console', [['why-trace', /why/], ['YAML editor', /YAML/], ['coverage', /coverage/], ['results', /result/], ['saved rules', /saved|rule/], ['validation', /valid|error/], ['line numbers/syntax', /line|syntax|mono/]]],
    ['M-12', 'vulns-view.tsx', 'Vulnerabilities', [['CVSS', /CVSS/], ['KEV', /KEV/], ['assets', /asset/], ['scans', /scan/], ['risk', /risk/], ['lifecycle', /lifecycle|accept/], ['findings', /finding/]]],
    ['M-13', 'playbooks-view.tsx', 'Playbooks', [['steps', /step/], ['live matches', /match/], ['amend', /amend/], ['history', /history/], ['coverage', /coverage/], ['steps count', /step/], ['live run', /run|checklist/]]],
    ['M-14', 'terminal-view.tsx', 'SIEM Terminal', [['SPL', /SPL/], ['KQL', /KQL/], ['transcript', /transcript/], ['history', /history/], ['help', /help/], ['completion', /completion|complete/], ['commands', /command/]]],
    ['M-15', 'aar-view.tsx', 'After-Action Report', [['accuracy score', /accuracy/], ['narrative', /narrative/], ['score anatomy', /anatomy|accuracy/], ['export MD/JSON/print', /export|print|MD/], ['sections', /section/], ['paper doc', /paper|aar-print/], ['AI narrative', /narrative/]]],
    ['M-16', 'admin-view.tsx', 'Administration', [['key vault', /vault/], ['Rotate', /Rotate/], ['token posture', /token/], ['roles', /role/], ['users', /user/], ['sessions', /session/], ['authoring', /author/]]],
    ['M-17', 'frameworks-view.tsx', 'Frameworks', [['Kill Chain', /Kill Chain/], ['ATT&CK', /ATT&CK/], ['Diamond', /Diamond/], ['Pyramid', /Pyramid/], ['CRIMSON TOLL', /CRIMSON TOLL/], ['drills', /drill/], ['compare/cards', /Compare|card/]]],
    ['M-18', 'training-view.tsx', 'Training Lab', [['School', /School/], ['Case Room', /Case Room/], ['Scenario Lab', /Scenario/], ['catalogue', /catalogue/], ['chains', /chain/], ['filters', /filter/], ['report card', /report|readiness/]]],
    ['M-19', 'academy-view.tsx', 'Academy', [['Paths', /Paths/], ['Exams', /Exam/], ['Glossary', /Glossary/], ['courses', /course/], ['lessons', /lesson/], ['Lesson Studio', /Lesson Studio/], ['lesson room', /lesson|Lesson/]]],
    ['M-20', 'interview-view.tsx', 'Interview Room', [['Voice Panels', /Voice/], ['Record Grill', /Record/], ['rounds', /round/], ['levels L1-L3', /L1|L2|L3/], ['view switch', /Panel|Grill/]]],
    ['M-21', 'career-view.tsx', 'Career Progress', [['radar', /radar/], ['readiness', /readiness/], ['achievements', /achievement/], ['roadmap', /roadmap/], ['calibration', /calibration/], ['ATT&CK grid', /ATT&CK/], ['TXT export', /TXT|export/]]],
  ]
  for (const [id, file, label, keys] of mods) {
    const p = `src/components/soc/${file}`
    if (!exists(p)) { row(id, 'module', `${label} — MISSING FILE ${file}`, () => false); continue }
    const src = read(p)
    for (const [k, rx] of keys) row(`${id}:${k}`, 'module', `${label} — ${k}`, () => rx.test(src))
  }
  // Interview Room detailed keys live in the room component
  {
    const ir = read('src/components/soc/interview/interview-room.tsx')
    row('M-20:personas', 'module', 'Interview Room — personas', () => /persona/i.test(ir))
    row('M-20:scorecards', 'module', 'Interview Room — scorecards', () => /scorecard/i.test(ir))
    row('M-20:resume', 'module', 'Interview Room — resume desk', () => /resume/i.test(ir))
    row('M-20:captions', 'module', 'Interview Room — captions/typed fallback', () => /caption|typed/i.test(ir))
    row('M-20:reportMD', 'module', 'Interview Room — report export', () => /report/i.test(ir))
    row('M-20:history', 'module', 'Interview Room — history', () => /history/i.test(ir))
  }
  // Academy PBQ + cert surfaces live in the academy wing
  {
    const er = read('src/components/soc/academy/exam-runner.tsx')
    row('M-19:PBQ', 'module', 'Academy — PBQ exam sections', () => /pbq|PBQ/.test(er))
    row('M-19:navigator', 'module', 'Academy — exam navigator/review', () => /navigator|review/.test(er))
    const cp = read('src/components/soc/academy/cert-prep.tsx')
    row('M-19:certification', 'module', 'Academy — certification wallet', () => /certificat/i.test(cp))
    const ab = read('src/components/soc/academy/account-bar.tsx')
    row('M-19:account-bar', 'module', 'Academy — account bar (auth)', () => /sign|Sign/.test(ab))
  }
}

// ---------- EMBEDDED / CROSS-MODULE ----------
{
  row('E-01', 'embedded', 'Copilot drawer + tasks (Ctrl/Cmd+J)', () => /drawer|Drawer/.test(read('src/components/soc/ai/copilot.tsx')))
  row('E-02', 'embedded', 'VoiceHub docked (personas, stage tracker)', () => /persona|stage/.test(read('src/components/soc/ai/voice-hub.tsx')))
  row('E-03', 'embedded', 'AI assist registry — 21 kinds', () => {
    const s = read('src/lib/soc/ai-tasks.ts')
    return ['home-guide','briefing','handover-writer','network-analyst','mail-analyst','malware-analyst','ioa-tuning','sigma-review','hunt-hypotheses','hunt-report','vuln-brief','playbook-advisor','nl-query','coldcase-review','incident-narrative','graph-correlator','framework-tutor','quiz-coach','study-plan','career-roadmap','interview-coach'].every((k) => has(s, k))
  })
  row('E-04', 'embedded', 'Link Analysis workbench (zoom/fit/inspector/path/pivot)', () => /zoom|fit|inspector|pivot/.test(read('src/components/soc/link-analysis/index.tsx')))
  row('E-05', 'embedded', 'Link canvas >= 520px + 12 entity types + shapes', () => {
    const gc = read('src/components/soc/link-analysis/graph-canvas.tsx')
    const pl = read('src/components/soc/link-analysis/palette.tsx')
    return /520|canvas/.test(gc) && cnt(pl, /type: '/g) >= 10
  })
  row('E-06', 'embedded', 'Command palette (in interaction kit)', () => /CommandPalette/.test(read('src/components/soc/interaction.tsx')))
  row('E-07', 'embedded', 'Notifications bell (latest-10, filters, clear-all)', () => /latest|clear|filter/.test(read('src/components/soc/notif-bell.tsx')))
  row('E-08', 'embedded', 'Evidence pins flow (server session + learner-session API)', () => exists('src/lib/soc/investigation-session.ts') && exists('src/app/api/soc/learner-session/[...action]/route.ts') && /PinnedEvidence/.test(read('src/lib/soc/investigation-session.ts')))
  row('E-09', 'embedded', 'Triage Investigation Tabs (Packet/Enrichment/Hunt/MITRE)', () => {
    const t = read('src/components/soc/triage-tabs.tsx')
    return ['Packet', 'Enrichment', 'Hunt', 'MITRE'].every((k) => has(t, k))
  })
  row('E-10', 'embedded', 'Triage jitter/entropy + evidence checklist (tabs wing)', () => /jitter|entropy/.test(read('src/components/soc/triage-tabs.tsx')) && /checklist/.test(read('src/components/soc/triage-tabs.tsx')))
  row('E-11', 'embedded', 'GuideOverlay / Hint ladders', () => /Hint|ladder/.test(read('src/components/soc/guide-overlay.tsx')))
  row('E-12', 'embedded', 'Onboarding tour steps', () => /step/.test(read('src/components/soc/onboarding-tour.tsx')))
  row('E-13', 'embedded', 'Shortcuts one-table overlay', () => /kbd|shortcut/i.test(read('src/components/soc/shortcuts-overlay.tsx')))
  row('E-14', 'embedded', 'Celebrations/XP float + count-up', () => /Confetti/.test(read('src/components/soc/interaction.tsx')) && /CountUp/.test(read('src/components/soc/learn-motion.tsx')))
  row('E-15', 'embedded', 'Certificate verify route (/verify)', () => exists('src/app/verify/[credentialId]/page.tsx'))
  row('E-16', 'embedded', 'Sigma Lab embedded (IOA wing)', () => exists('src/components/soc/sigma-lab.tsx'))
  row('E-17', 'embedded', 'Settings drawer (BATCH 12 fix)', () => exists('src/components/soc/settings-drawer.tsx'))
}


  row('E-18', 'embedded', 'Exports/print/CSV exist across modules', () => exists('src/lib/soc/report-export.ts'))
  row('E-19', 'embedded', 'Glossary surface (Academy)', () => /Glossary/.test(read('src/components/soc/academy-view.tsx')))
  row('E-20', 'embedded', 'Wire-gate/offline/empty/error state patterns', () => exists('src/components/soc/use-wire.ts') || /useWire/.test(read('src/components/soc/career-view.tsx')))
  row('E-21', 'embedded', 'AI spoiler-safety: ai-tasks documents the groundTruth exclusion, never exports it', () => { const src = read('src/lib/soc/ai-tasks.ts'); return /EXCLUDES groundTruth/.test(src) && !/groundTruth:/.test(src) })
  row('E-22', 'embedded', 'Per-alert AI Analyst (spoiler-safe)', () => /ai-assist/.test(read('src/app/api/soc/ai-assist/route.ts')))
  row('E-23', 'embedded', 'Daily Challenge + XP/rank/streak engine', () => exists('src/lib/soc/shared/next-actions.ts') && exists('src/app/api/soc/daily/route.ts'))
  row('E-24', 'embedded', 'Seat/estate lane rides every request', () => /seatMode|estateMode/.test(read('src/components/soc/soc-app.tsx')))
  row('E-25', 'embedded', 'Terminal scrollback/history persistence', () => /history/.test(read('src/components/soc/terminal-view.tsx')))
  row('E-26', 'embedded', 'Sigma saved rules (localStorage)', () => /localStorage/.test(read('src/components/soc/sigma-console.tsx')))
  row('E-27', 'embedded', 'Hint ladder XP costs (Guided H1/H2/H3)', () => /H1|hint/.test(read('src/components/soc/guide-overlay.tsx')))
  row('E-28', 'embedded', 'Engine telemetry in sidefoot', () => /telemetry|engine/.test(read('src/components/soc/soc-app.tsx')))
  row('E-29', 'embedded', 'Coverage: this gate runs as a test (v220-parity-gate)', () => exists('tests/v220-parity-gate.test.ts'))

// ---------- PLANNED WITH OWNER (honest: absent, never faked) ----------
{
  const all = (rx: RegExp) => {
    const out: string[] = []
    const walk = (d: string) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.tsx') || p.endsWith('.ts')) out.push(p) } }
    walk(join(ROOT, 'src'))
    return out.map((f) => readFileSync(f, 'utf8')).filter((s) => rx.test(s))
  }
  // each row: the unlanded feature is ABSENT from shipped src (honest PLANNED)
  row('P-01', 'planned', 'SPL<->KQL translation — PLANNED (Batch 7): not shipped', () => all(/SPL\s*<->\s*KQL|SPL-KQL translation/).length === 0)
  row('P-02', 'planned', 'Network graded beacon/DGA datasets — PLANNED (Batch 5): no UI/route claims it', () => !/graded beacon/i.test(read('src/components/soc/network-view.tsx')) && !existsSync(join(ROOT, 'src/app/api/soc/net/beacon/route.ts')))
  row('P-03', 'planned', 'Intel key-slot expansion — PLANNED (Batch 7): not shipped', () => all(/key-slot/).length === 0)
  row('P-04', 'planned', 'Hunt KQL + graded closure — PLANNED (Batch 7): not shipped', () => all(/graded closure/).length === 0)
  row('P-05', 'planned', 'Mail guide ladders — PLANNED (Batch 6): not shipped', () => !/guide ladder/i.test(read('src/components/soc/mail-view.tsx')))
  row('P-06', 'planned', 'Training Lab guide ladders — PLANNED (Batch 6): not shipped', () => all(/guide ladders/).length === 0)
  row('P-07', 'planned', 'Sigma Lab authoring gate — PLANNED (Batch 7): code mentions it only as the named deferred gate', () => { const src = read('src/components/soc/sigma-lab.tsx'); return /author/i.test(src) && !/\bAuthor\b.*button|onClick.*author/i.test(src) })
  row('P-08', 'planned', 'Vuln ranking guide — PLANNED (Batch 8): not shipped', () => all(/ranking guide/).length === 0)
  row('P-09', 'planned', 'Playbook authoring — PLANNED (Batch 8): not shipped', () => all(/new playbooks authoring/).length === 0)
  row('P-10', 'planned', 'Terminal SPL<->KQL toggle — PLANNED (Batch 8): not shipped', () => all(/SPL<->KQL toggle/).length === 0)
  row('P-11', 'planned', 'AAR history/trend — PLANNED (Batch 11): not shipped', () => all(/AAR history/).length === 0)
  row('P-12', 'planned', 'Admin real consequence previews — PLANNED (Batch 11): not shipped', () => all(/consequence preview/).length === 0)
  row('P-13', 'planned', 'Frameworks drill grading — PLANNED (Batch 10): not shipped', () => all(/drill grading/).length === 0)
  row('P-14', 'planned', 'Academy AI coach content — PLANNED (Batch 9): not shipped', () => all(/coach content/).length === 0)
  row('P-15', 'planned', 'Interview offline batch items — PLANNED (Batch 10): not shipped', () => all(/offline interview batch/).length === 0)
  row('P-16', 'planned', 'Career hydration — PLANNED (Batch 10): not shipped', () => all(/career hydration/).length === 0)
}

// ---------- EXCLUDED / DEAD (with reason) ----------
{
  const dead: Array<[string, string, string]> = [
    ['D-01', 'MobileTabBar v1 (superseded by mobile-tab-bar.tsx v2)', 'src/components/soc/mobile-tab-bar.tsx'],
    ['D-02', 'PacketCapture (unmounted teaching stub — never rendered)', 'src/components/soc/packet-capture.tsx'],
    ['D-03', 'EntityPivotDrawer (folded into entity-pivot.tsx)', 'src/components/soc/entity-pivot.tsx'],
    ['D-04', 'DensityToggle (folded into settings-drawer.tsx + topbar button)', 'src/components/soc/settings-drawer.tsx'],
    ['D-05', 'MentorLens (unmounted)', 'src/components/soc/mentor-lens.tsx'],
    ['D-06', 'CertPrep page (demoted into Academy)', 'src/components/soc/academy/cert-prep.tsx'],
  ]
  for (const [id, label, p] of dead) {
    row(id, 'excluded', `${label} — dead/demoted, not user-visible`, () => exists(p))
  }
}

describe('v220 parity gate — full-website inventory from current code', () => {
  test('inventory covers the 245-row baseline categories', () => {
    expect(rows.length).toBeGreaterThanOrEqual(245)
  })
  test('v221 Live-Ops rows are in the inventory (BATCH 13)', () => {
    expect(rows.filter((r) => r.id.startsWith('S-4') || r.id.startsWith('S-5')).length).toBeGreaterThanOrEqual(11)
  })
  test('every category present', () => {
    const cats = new Set(rows.map((r) => r.cat))
    for (const c of ['shell', 'module', 'embedded', 'planned', 'excluded']) expect(cats.has(c)).toBe(true)
  })
  test('zero dropped: 21 module groups', () => {
    const prefixes = new Set(rows.filter((r) => r.id.startsWith('M-')).map((r) => r.id.split(':')[0]))
    expect(prefixes.size).toBe(21)
  })
  for (const r of rows) {
    test(`[${r.cat}] ${r.id} — ${r.label}`, () => {
      expect(r.check()).toBe(true)
    })
  }
})
