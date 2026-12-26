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
      <main className="flex min-h-dvh items-center justify-center bg-sd-base p-6 text-sd-ink">
        <div className="w-full max-w-xl rounded-2xl border border-sd-sevcrit-btn/35 bg-sd-surface p-8 text-center shadow-sm">
          <ShieldX className="mx-auto h-10 w-10 text-sd-sevcrit" />
          <h1 className="mt-3 text-lg font-bold text-sd-ink">Credential not found</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-sd-sec-mid">
            No certificate exists for <code className="rounded bg-sd-line px-1.5 py-0.5 font-mono text-[11px] text-sd-sec-strong">{decodedId ?? credentialId}</code>.
            Check the id — every real credential reads CRED- followed by ten hex characters.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/verify" className="inline-flex min-h-[44px] items-center rounded-xl bg-sd-cobalt-btn px-5 py-2 text-sm font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep">
              Try another ID
            </Link>
            <Link href="/" className="inline-flex min-h-[44px] items-center rounded-xl border border-sd-line-soft bg-sd-base px-5 py-2 text-sm font-medium text-sd-ink hover:border-sd-cobalt/50">
              Back to BlueTeamDeck
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-sd-base p-6 print:min-h-0 print:bg-white print:p-0">
      <div className="w-full max-w-2xl">
        {/* on-screen chrome */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-4">
            <Link href="/" className="inline-flex min-h-[44px] items-center text-[12.5px] font-semibold text-sd-cobalt-text hover:underline">← BlueTeamDeck</Link>
            <Link href="/verify" className="inline-flex min-h-[44px] items-center text-[12.5px] font-semibold text-sd-sec-mid hover:text-sd-ink">Verify another</Link>
          </div>
          <VerifyPrintButton />
        </div>

        {/* the certificate sheet — high contrast on screen AND on printed white paper */}
        <div className="relative overflow-hidden rounded-2xl border border-sd-sevhigh-btn/40 bg-gradient-to-br from-sd-sevhigh-btn/[0.08] via-sd-surface to-sd-surface p-8 print:rounded-none print:border-2 print:border-[#0a1f4d] print:bg-white print:from-white print:via-white print:to-white">
          <span aria-hidden className="absolute inset-y-0 left-0 w-[5px] bg-sd-sevhigh/70 print:bg-[#0a1f4d]" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <RangeMark className="h-11 w-11 text-sd-ink print:text-[#0a1f4d]" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-sd-sevhigh print:text-[#8a5200]">BlueTeamDeck — verified training certificate</div>
                <div className="text-lg font-bold tracking-tight text-sd-ink print:text-[#0a1f4d]">{view.name}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Award className="h-5 w-5 text-sd-sevhigh print:text-[#8a5200]" />
              <BadgeCheck className="h-8 w-8 text-sd-mint print:text-[#0b6e4d]" />
            </div>
          </div>

          <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-[#42506d]">Certified to</dt>
              <dd className="mt-0.5 text-[15px] font-bold text-sd-ink print:text-[#0a1f4d]">{view.holder ?? 'Learner'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-[#42506d]">Course</dt>
              <dd className="mt-0.5 text-[13.5px] font-semibold text-sd-ink-2 print:text-[#1c2433]">{view.courseCode}{view.examMeta ? ` · ${view.examMeta.name}` : ''}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-[#42506d]">Result</dt>
              <dd className="mt-0.5 text-[13.5px] font-semibold text-sd-ink-2 print:text-[#1c2433]">
                {view.score}% overall{view.scaledScore != null ? ` · scaled ${view.scaledScore}/900` : ''}
                {view.examMeta ? ` · ${view.examMeta.tier} paper` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-[#42506d]">Issued</dt>
              <dd className="mt-0.5 text-[13.5px] font-semibold text-sd-ink-2 print:text-[#1c2433]">{view.issuedAt.toISOString().slice(0, 10)}</dd>
            </div>
          </dl>

          <div className="mt-6 flex items-center gap-2 rounded-xl border border-sd-line-soft/60 bg-sd-base/60 px-4 py-3 print:border-[#0a1f4d]/40 print:bg-[#f6f3ec]">
            <Fingerprint className="h-4 w-4 shrink-0 text-sd-cobalt-text print:text-[#1c3ea8]" />
            <div>
              <div className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-sd-sec-mid print:text-[#42506d]">Credential id — verify at any time</div>
              <div className="font-mono text-[14px] font-bold tracking-wider text-sd-cobalt-pale print:text-[#0a1f4d]">{view.id}</div>
            </div>
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-sd-sec-dim print:text-[#42506d]">
            Internal training credential issued by BlueTeamDeck Academy to the named holder after server-verified completion of the course
            (every module, the capstone at ≥70%) and a passing certification-mode exam. Not an accredited external industry certification.
          </p>
        </div>
      </div>
    </main>
  )
}
