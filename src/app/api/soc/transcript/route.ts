// ============================================================
// BlueTeamDeck SOC — v51: the training transcript (one-click export)
// GET /api/soc/transcript → standalone printable HTML document
//
// A portfolio-ready record of everything the analyst did on the
// range: shift performance, academy + exams, training-lab attempts,
// interview panels, daily challenges, achievements. All data is the
// analyst's OWN record. Print-to-PDF from the browser dialog —
// zero runtime dependencies (docx was removed in v49).
// ============================================================

import { NextResponse } from 'next/server'
import { getFullState } from '@/lib/soc/store'
import { history, scenarioTitle } from '@/lib/soc/training/engine'
import { lessonKcKey, LESSON_KC_QUESTIONS, QUIZ_PASS_PCT } from '@/lib/soc/academy-quiz-types'
import { db } from '@/lib/db'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function fmtDate(iso: string | Date): string {
  return new Date(iso).toISOString().slice(0, 10)
}

function fmtMin(sec: number): string {
  return `${Math.max(1, Math.round(sec / 60))} min`
}

function row(cells: string[], head = false): string {
  return `<tr${head ? ' class="h"' : ''}>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`
}

function table(headers: string[], rows: string[]): string {
  return `<table><thead>${row(headers, true)}</thead><tbody>${rows.join('') || row(['<span class="dim">no entries yet</span>'])}</tbody></table>`
}

function section(title: string, body: string): string {
  return `<section><h2>${title}</h2>${body}</section>`
}

function kpi(label: string, value: string, sub = ''): string {
  return `<div class="kpi"><div class="kv">${value}</div><div class="kl">${label}</div>${sub ? `<div class="ks">${sub}</div>` : ''}</div>`
}

export async function GET(req: Request) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'transcript', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    const state = await getFullState()
    const [attempts, interviews, dailies] = await Promise.all([
      history(200, g.actor!.id),
      db.interviewRun.findMany({ where: { userId: g.actor!.id }, orderBy: { completedAt: 'desc' }, take: 100 }).catch(() => [] as Awaited<ReturnType<typeof db.interviewRun.findMany>>),
      db.dailyRun.findMany({ orderBy: { date: 'desc' }, take: 200 }).catch(() => [] as Awaited<ReturnType<typeof db.dailyRun.findMany>>),
    ])
    const p = state.progress
    const accuracy = p.totalTriages ? Math.round((p.correctTriages / p.totalTriages) * 100) : 0
    const now = new Date()

    /* ---- academy: lessons + quizzes + exams ---- */
    // v54: verified lessons (knowledge check passed) — matches the career record
    const lessonCount = p.lessonsDone.filter(
      (id) => (p.quizScores[lessonKcKey(id)] ?? 0) >= Math.ceil(LESSON_KC_QUESTIONS * QUIZ_PASS_PCT),
    ).length
    const quizEntries = Object.entries(p.quizScores)
    const examRows = quizEntries.filter(([k]) => k.startsWith('exam:')).map(([k, v]) => {
      const id = k.slice('exam:'.length)
      const best = v >= 80 ? 'passed' : v >= 60 ? 'best attempt' : 'attempted'
      return row([esc(id), `${v}%`, best])
    })
    const lessonQuizRows = quizEntries.filter(([k]) => !k.startsWith('exam:'))
    const quizAvg = lessonQuizRows.length ? Math.round(lessonQuizRows.reduce((s, [, v]) => s + v, 0) / lessonQuizRows.length) : null

    /* ---- training lab ---- */
    const attemptCount = attempts.length
    const attemptAvg = attemptCount ? Math.round(attempts.reduce((s, a) => s + a.pct, 0) / attemptCount) : 0
    const attemptBest = attemptCount ? Math.max(...attempts.map((a) => a.pct)) : 0
    const byLevel = (['L1', 'L2', 'L3'] as const).map((lv) => `${lv}: ${attempts.filter((a) => a.level === lv).length}`).join(' · ')
    const attemptRows = attempts.slice(0, 15).map((a) =>
      row([esc(a.title), esc(a.level), esc(a.mode), `${a.pct}%`, fmtMin(a.durationSec), fmtDate(a.completedAt)]))

    /* ---- interviews ---- */
    const intRows = interviews.map((r) =>
      row([esc(r.level), esc(r.mode), `${r.avgScore}%`, r.voiceUsed ? 'voice' : 'typed', fmtMin(r.durationSec), fmtDate(r.completedAt)]))
    const intAvg = interviews.length ? Math.round(interviews.reduce((s, r) => s + r.avgScore, 0) / interviews.length) : null

    /* ---- daily ---- */
    const dailyBest = dailies.reduce((m, d) => Math.max(m, d.maxScore ? Math.round((d.score / d.maxScore) * 100) : 0), 0)

    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"/>
<title>BlueTeamDeck SOC — Training Transcript</title>
<style>
  @media print { .noprint { display: none } body { background: #fff } }
  body { margin: 0; background: #f4f4f5; color: #18181b; font: 13px/1.55 -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
  .page { max-width: 760px; margin: 24px auto 48px; background: #fff; padding: 40px 48px; border: 1px solid #e4e4e7; border-radius: 8px; }
  h1 { font-size: 21px; margin: 0 0 2px; letter-spacing: -0.01em; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.12em; color: #0e7490; border-bottom: 1px solid #e4e4e7; padding-bottom: 6px; margin: 28px 0 12px; }
  .sub { color: #71717a; font-size: 12px; margin-bottom: 18px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .kpi { border: 1px solid #e4e4e7; border-radius: 6px; padding: 10px 12px; }
  .kv { font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .kl { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #71717a; }
  .ks { font-size: 10px; color: #a1a1aa; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #f0f0f2; }
  tr.h td { font-weight: 700; color: #52525b; text-transform: uppercase; font-size: 10px; letter-spacing: 0.06em; }
  .dim { color: #a1a1aa; }
  .printbar { position: sticky; top: 0; display: flex; justify-content: flex-end; padding: 10px 0; }
  .printbar button { border: 1px solid #0e7490; color: #0e7490; background: #fff; border-radius: 6px; padding: 7px 14px; font-weight: 600; font-size: 12px; cursor: pointer; }
  footer { margin-top: 28px; font-size: 10.5px; color: #a1a1aa; border-top: 1px solid #e4e4e7; padding-top: 12px; }
</style></head>
<body>
<div class="page">
  <div class="printbar noprint"><button onclick="window.print()">Print / Save as PDF</button></div>
  <h1>BlueTeamDeck SOC — Training Transcript</h1>
  <div class="sub">SOC analyst training record · generated ${esc(now.toISOString().slice(0, 16).replace('T', ' '))} UTC${p.targetTrack ? ` · goal role: ${esc(p.targetTrack)}` : ''}</div>

  ${section('Performance summary', `<div class="kpis">
    ${kpi('Triage accuracy', `${accuracy}%`, `${p.correctTriages}/${p.totalTriages} classified`)}
    ${kpi('Experience points', `${p.xp}`)}
    ${kpi('Shifts completed', `${p.shiftCount}`)}
    ${kpi('Escalations', `${p.escalations}`, `${p.incidentsClosed} incident${p.incidentsClosed === 1 ? '' : 's'} closed`)}
  </div>`)}

  ${section('Academy', `<div class="kpis" style="margin-bottom:10px">
    ${kpi('Lessons completed', `${lessonCount}`)}
    ${kpi('Lesson quiz average', quizAvg !== null ? `${quizAvg}%` : '—', `${lessonQuizRows.length} quizzes`)}
    ${kpi('Certification exams', `${examRows.length}`)}
    ${kpi('Daily challenges', `${dailies.length}`, `best ${dailyBest}% · streak ${p.streak}d (best ${p.bestStreak}d)`)}
  </div>
  ${table(['Exam', 'Best score', 'Status'], examRows)}`)}

  ${section('Training Lab — scenario attempts', `<div class="sub" style="margin-bottom:8px">${attemptCount} attempt${attemptCount === 1 ? '' : 's'} · average ${attemptAvg}% · best ${attemptBest}% · ${byLevel}</div>
  ${table(['Scenario', 'Tier', 'Mode', 'Score', 'Duration', 'Completed'], attemptRows)}`)}

  ${section('Interview Room — hiring panels', `<div class="sub" style="margin-bottom:8px">${interviews.length} panel${interviews.length === 1 ? '' : 's'}${intAvg !== null ? ` · average ${intAvg}%` : ''}</div>
  ${table(['Level', 'Type', 'Average', 'Mode', 'Duration', 'Completed'], intRows)}`)}

  ${section('Achievements', `<div class="sub">${p.achievements.length ? p.achievements.map((a) => `<span style="display:inline-block;border:1px solid #e4e4e7;border-radius:5px;padding:3px 9px;margin:0 6px 6px 0;font-size:11.5px">${esc(a.id)} <span class="dim">· ${fmtDate(a.unlockedAt)}</span></span>`).join('') : '<span class="dim">none unlocked yet</span>'}</div>`)}

  <footer>Generated by BlueTeamDeck SOC — the SOC training simulator. This transcript is a record of training-simulator activity, not an industry certification. Scores are graded by the platform's detection-scenario engine and AI interview panels.</footer>
</div>
</body></html>`

    return new NextResponse(html, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
    })
  } catch (e) {
    console.error('[transcript] failed', e)
    return new NextResponse('transcript generation failed', { status: 500 })
  }
}
