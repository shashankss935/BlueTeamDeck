// ============================================================
// v50x Part C — the standalone /workflow page.
//
// The L1→L2 Workflow Desk is mounted OUTSIDE the app shell on
// purpose: every byte of it talks to /api/soc/workflow through the
// session cookie, so the desk is reachable directly (and shareable
// as a deep link) while staying server-walled:
//   anonymous → a plain sign-in prompt (no desk JS data fetched)
//   signed-in → the full L1/L2 desk (intake → raise → validate →
//               handover)
// The shell's module rail will link here when the remaining view
// batches land (see RESUME-PUSH-50x).
// ============================================================
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import { actorFromCookies } from '@/lib/soc/actor-page'
import { WorkflowBoard } from '@/components/soc/workflow-board'
import { RangeMark } from '@/components/soc/logo'
import { ThemeToggle } from '@/components/soc/theme-toggle'

export const dynamic = 'force-dynamic'

export default async function WorkflowPage() {
  const actor = await actorFromCookies()
  if (!actor) {
    return (
      <div className="btd-front flex min-h-dvh flex-col">
        <header className="btd-front-header">
          <div className="btd-front-wrap btd-front-bar">
            <Link href="/" className="btd-front-brand">
              <RangeMark className="btd-front-brand-seal" />
              <span><b>BlueTeamDeck</b><small>Workflow Desk</small></span>
            </Link>
            <div className="btd-front-nav-links">
              <ThemeToggle className="h-9 w-9 sm:w-9" />
              <Link href="/" className="btd-front-ghost">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                <span className="hidden sm:inline">Front page</span>
                <span className="sm:hidden">Home</span>
              </Link>
            </div>
          </div>
        </header>
        <main className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center text-sd-ink">
          <div className="view-sweep w-full max-w-md rounded-lg border border-sd-line border-t-[3px] border-t-sd-cobalt bg-sd-surface p-7 shadow-sm sm:p-8">
            <span className="mx-auto mb-4 inline-flex items-center gap-1.5 rounded border border-sd-cobalt/30 bg-sd-cobalt-wash px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-sd-cobalt-text">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Session walled
            </span>
            <h1 className="text-xl font-bold tracking-tight text-sd-ink">L1 → L2 Workflow Desk</h1>
            <p className="mt-2 text-sm leading-relaxed text-sd-sec-mid">
              Sign in to work the queue: intake, baseline, evidence pivots, verdict, the raise packet, then the L2 validation desk.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link href="/login" className="cta-glide inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-sd-cobalt-btn px-5 py-2 text-sm font-semibold text-sd-on-cobalt transition-colors hover:bg-sd-cobalt-btn-deep">
                Log in <ArrowRight className="cta-arrow h-4 w-4" aria-hidden />
              </Link>
              <Link href="/" className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-sd-line bg-sd-surface2 px-5 py-2 text-sm font-medium text-sd-ink transition-colors hover:border-sd-cobalt/50">
                Front page
              </Link>
            </div>
          </div>
        </main>
      </div>
    )
  }
  return <WorkflowBoard />
}
