// ============================================================
// BlueTeamDeck SOC Simulator — v125: the per-course CERTIFICATE (one-click)
// GET /api/soc/certificate/[examId] → standalone printable HTML
//
// The TryHackMe/LetsDefend-style completion proof the certificate
// wallet hinted at but never delivered: a named document with the
// course, the certificate title, the score that earned it, the
// pass date, and a VERIFICATION ID (deterministic from the exam +
// best score — a proctor can re-request the URL and get the same
// document, and the score on it is re-read from the server-side
// store, so a tampered URL cannot mint a passing certificate).
//
// AUDIT 2026-12-31 (MUST 1 — answer-oracle cert mint CLOSED): the
// printable document is now served ONLY from the learner's issued
// Certificate row — the record the certification flow writes after a
// passed CERT-MODE attempt with the course complete (G3). The legacy
// shared-floor `exam:<id>` quiz-score read is RETIRED from this route:
// that key is banked by the no-mode legacy grading surface, which
// returns the full answer key, so it must never mint a credential.
// Anonymous requests are refused (no shared-floor certificates).
// ============================================================

import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { examMetaById } from '@/lib/soc/academy-exam-meta'
import { parseExamRef, EXAM_LEVELS_OF, LEVEL_CHECK_DISCLOSURE } from '@/lib/soc/academy-exam-level'
import { userForRequest } from '@/lib/soc/auth'
import { guard } from '@/lib/soc/request-guard'

export const dynamic = 'force-dynamic'

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Deterministic verification id — same exam+score+date → same id. */
function verifyId(examId: string, best: number, date: string): string {
  let h = 0x811c9dc5
  const s = `${examId}:${best}:${date}`
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `CRS-${h.toString(36).toUpperCase().padStart(8, '0').slice(0, 8)}`
}

export async function GET(req: NextRequest) {
  // v223 AUTH WALL: the session gate is the default path.
  const g = await guard(req, { route: 'certificate', auth: 'user' })
  if (!g.ok) return g.response!

  try {
    const rawId = req.nextUrl.pathname.split('/').pop() ?? ''
    const { examId, level } = parseExamRef(rawId)
    const meta = examMetaById(examId)
    if (!meta || (level && !(EXAM_LEVELS_OF[examId] ?? []).includes(level))) {
      return NextResponse.json({ ok: false, message: 'unknown exam' }, { status: 404 })
    }
    // Specialist level variants (wire@L1 …) are shared-pool level
    // checks and never issue certificates, so there is no variant
    // certificate to print — not even relabelled from a core-exam
    // credential the learner may also hold. Bare core ids only.
    if (level) {
      return NextResponse.json(
        {
          ok: false,
          code: 'level-check-no-certificate',
          message: `No certificate is issued for the ${examId}@${level} level check. ${LEVEL_CHECK_DISCLOSURE}`,
        },
        { status: 403 },
      )
    }
    // AUDIT 2026-12-31 (MUST 1): the credential is the ISSUED Certificate
    // row — written only by the certification flow (passed cert-mode
    // attempt + course complete, G3). No legacy quiz-score read, no
    // anonymous shared-floor certificates.
    const actor = await userForRequest(req)
    if (!actor) {
      return NextResponse.json({ ok: false, message: 'Sign in to view your certificate — certificates are issued to learner accounts.', needAuth: true }, { status: 401 })
    }
    if (actor.isGuest) return NextResponse.json({ ok: false, message: 'Certificates need a full learner account — guest progress is temporary.' }, { status: 403 })
    const credential = await db.certificate.findUnique({
      where: { userId_examId: { userId: actor.id, examId } },
    })
    if (!credential) {
      return NextResponse.json(
        {
          ok: false,
          message: `not earned yet — pass the ${meta.name} certification exam (certification mode, with the course complete) to issue this certificate.`,
        },
        { status: 403 },
      )
    }
    const count = meta.count
    const best = Math.round((credential.score / 100) * count)
    const passMark = Math.ceil(count * meta.passPct)
    const pct = count ? Math.round((best / count) * 100) : 0
    const now = new Date()
    const date = credential.issuedAt.toISOString().slice(0, 10)
    // Never echo an unverified URL level claim onto the printed credential:
    // the Certificate row stores examId (not level variant), so anchor the
    // verification ID and printed tier strictly to server-verified records.
    const vid = verifyId(examId, best, date)
    const verifyUrl = `/verify/${encodeURIComponent(credential.id)}`

    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"/>
<title>${esc(meta.certificate)} — BlueTeamDeck</title>
<style>
  @media print { .noprint { display: none } body { background: #fff } }
  body { margin: 0; background: #f4f4f5; color: #18181b; font: 13px/1.55 -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
  .page { max-width: 860px; margin: 24px auto 48px; background: #fff; padding: 56px 64px; border: 1px solid #e4e4e7; border-radius: 10px; }
  .seal { display: flex; justify-content: center; margin-bottom: 8px; }
  .seal .ring { width: 54px; height: 54px; border: 2px solid #0e7490; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #0e7490; font-weight: 800; font-size: 12px; letter-spacing: 0.02em; }
  h1 { font-size: 26px; margin: 6px 0 2px; text-align: center; letter-spacing: -0.01em; }
  .sub { text-align: center; color: #71717a; font-size: 12px; margin-bottom: 26px; }
  .cert { border: 3px double #0e7490; border-radius: 8px; padding: 36px 44px; text-align: center; }
  .cert .k { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.22em; color: #0e7490; font-weight: 700; }
  .cert .v { font-size: 22px; font-weight: 800; margin: 6px 0 18px; letter-spacing: -0.01em; }
  .score { display: inline-block; border: 1px solid #e4e4e7; border-radius: 6px; padding: 8px 18px; font-size: 13px; }
  .score b { font-size: 16px; font-variant-numeric: tabular-nums; }
  .printbar { position: sticky; top: 0; display: flex; justify-content: flex-end; padding: 10px 0; }
  .printbar button { border: 1px solid #0e7490; color: #0e7490; background: #fff; border-radius: 6px; padding: 7px 14px; font-weight: 600; font-size: 12px; cursor: pointer; }
  footer { margin-top: 24px; font-size: 10.5px; color: #a1a1aa; text-align: center; }
</style></head>
<body>
<div class="page">
  <div class="printbar noprint"><button onclick="window.print()">Print / Save as PDF</button></div>
  <div class="seal"><div class="ring">CRS</div></div>
  <h1>BlueTeamDeck Academy</h1>
  <div class="sub">Certificate of Completion · generated ${esc(now.toISOString().slice(0, 16).replace('T', ' '))} UTC</div>

  <div class="cert">
    <div class="k">This certifies completion of</div>
    <div class="v">${esc(meta.name)}</div>${actor ? `
    <div class="k" style="margin-top:8px">awarded to</div>
    <div class="v" style="font-size:18px">${esc(actor.displayName || actor.username)}</div>` : ''}
    <div class="k">course ${esc(meta.certifies)} · tier ${esc(meta.tier)}</div>
    <div style="height:22px"></div>
    <div class="k">awarded</div>
    <div class="v" style="font-size:18px">${esc(meta.certificate)}</div>
    <div style="height:22px"></div>
    <div class="score">passed with <b>${pct}%</b> — ${best}/${count} correct · pass mark ${passMark}</div>
  </div>

  <footer>
    Verification ID <b>${vid}</b> · Credential <b>${esc(credential.id)}</b> · <a href="${verifyUrl}" style="color:#0e7490">verify online</a> · scores are graded server-side by the platform's exam engine.<br/>
    This certificate records completion of a training simulator's certification exam, not an industry accreditation.
  </footer>
</div>
</body></html>`

    return new NextResponse(html, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
    })
  } catch (e) {
    console.error('[certificate] failed', e)
    return NextResponse.json({ ok: false, message: 'certificate generation failed' }, { status: 500 })
  }
}
