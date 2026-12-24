// ============================================================
// v213 (G3) — PUBLIC certificate verification.
//
// /verify/CRED-XXXXXXXXXX proves a certificate to anyone: holder,
// certificate name, course, exam tier, raw score + scaled score,
// issue date, credential id. Server-rendered straight from the
// Certificate row (no client fetch, no secrets — the holder's
// private progress is never part of the view).
//
// The certificate sheet is print-optimized: the browser's print
// dialog (Save as PDF) produces the PDF deliverable.
// ============================================================
import { verifyCertificate } from '@/lib/soc/academy-verify'
import { VerifyPrintButton } from './print-button'
import { RangeMark } from '@/components/soc/logo'
import { Award, BadgeCheck, Fingerprint, ShieldX } from 'lucide-react'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export default async function VerifyPage({ params }: { params: Promise<{ credentialId: string }> }) {
  const { credentialId } = await params
  let decodedId: string | null = null
  try { decodedId = decodeURIComponent(credentialId) } catch { decodedId = null }
  const view = decodedId ? await verifyCertificate(decodedId) : null

  if (!view) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-sd-base p-6">
        <div className="w-full max-w-xl rounded-2xl border border-sd-sevcrit-btn-soft/30 bg-sd-sevcrit-btn-soft/[0.04] p-8 text-center">
          <ShieldX className="mx-auto h-10 w-10 text-sd-sevcrit" />
          <h1 className="mt-3 text-lg font-bold text-sd-ink">Credential not found</h1>
          <p className="mt-2 text-[12.5px] leading-relaxed text-sd-sec-mid">
            No certificate exists for <code className="rounded bg-sd-line px-1.5 py-0.5 font-mono text-[11px] text-sd-sec-strong">{credentialId}</code>.
            Check the id — every real credential reads CRED- followed by ten hex characters.
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-sd-base p-6 print:bg-white">
      <div className="w-full max-w-2xl">
        {/* on-screen chrome */}
        <div className="mb-4 flex items-center justify-between print:hidden">
          <Link href="/" className="text-[11.5px] font-semibold text-sd-cobalt-text hover:text-sd-cobalt-pale">← BlueTeamDeck</Link>
          <VerifyPrintButton />
        </div>

        {/* the certificate sheet */}
        <div className="relative overflow-hidden rounded-2xl border border-sd-sevhigh-btn/40 bg-gradient-to-br from-sd-sevhigh-btn/[0.08] via-sd-surface to-sd-surface p-8 print:border-2 print:border-sd-sevhigh-btn/60 print:bg-white">
          <span aria-hidden className="absolute inset-y-0 left-0 w-[5px] bg-sd-sevhigh/70" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <RangeMark className="h-11 w-11 text-sd-ink print:text-[#12110F]" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-sd-sevhigh print:text-sd-sevhigh-text">BlueTeamDeck — verified certificate</div>
                <div className="text-lg font-bold tracking-tight text-sd-ink print:text-sd-surface">{view.name}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Award className="h-5 w-5 text-sd-sevhigh print:text-sd-sevhigh-btn" />
              <BadgeCheck className="h-8 w-8 text-sd-mint print:text-sd-mint" />
            </div>
          </div>

          <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-sd-sec-dim">Certified to</dt>
              <dd className="mt-0.5 text-[15px] font-bold text-sd-ink print:text-sd-surface">{view.holder ?? 'Anonymous learner'}</dd>
            </div>
            <div>
              <dt className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-sd-sec-dim">Course</dt>
              <dd className="mt-0.5 text-[13.5px] font-semibold text-sd-ink-2 print:text-sd-line">{view.courseCode}{view.examMeta ? ` · ${view.examMeta.name}` : ''}</dd>
            </div>
            <div>
              <dt className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-sd-sec-dim">Result</dt>
              <dd className="mt-0.5 text-[13.5px] font-semibold text-sd-ink-2 print:text-sd-line">
                {view.score}% overall{view.scaledScore != null ? ` · scaled ${view.scaledScore}/900` : ''}
                {view.examMeta ? ` · ${view.examMeta.tier} paper` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-sd-sec-dim">Issued</dt>
              <dd className="mt-0.5 text-[13.5px] font-semibold text-sd-ink-2 print:text-sd-line">{view.issuedAt.toISOString().slice(0, 10)}</dd>
            </div>
          </dl>

          <div className="mt-6 flex items-center gap-2 rounded-xl border border-sd-line-soft/60 bg-sd-base/60 px-4 py-3 print:border-sd-sec-strong print:bg-sd-base">
            <Fingerprint className="h-4 w-4 shrink-0 text-sd-cobalt-text print:text-sd-cobalt-btn-deep" />
            <div>
              <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-sd-sec-dim">Credential id — verify at any time</div>
              <div className="font-mono text-[14px] font-bold tracking-wider text-sd-cobalt-pale print:text-sd-surface">{view.id}</div>
            </div>
          </div>
          <p className="mt-4 text-[10.5px] leading-relaxed text-sd-sec-dim print:text-sd-sec-dim">
            Issued by the BlueTeamDeck Academy to the named holder after server-verified completion of the course
            (every module, the capstone at ≥70%) and a passing certification exam. This public page is the record of issue.
          </p>
        </div>
      </div>
    </main>
  )
}
