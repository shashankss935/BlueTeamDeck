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
import { actorFromCookies } from '@/lib/soc/actor-page'
import { WorkflowBoard } from '@/components/soc/workflow-board'

export const dynamic = 'force-dynamic'

export default async function WorkflowPage() {
  const actor = await actorFromCookies()
  if (!actor) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-sd-base px-6 text-center text-sd-ink">
        <h1 className="text-xl font-bold tracking-tight text-sd-ink">L1 → L2 Workflow Desk</h1>
        <p className="max-w-md text-sm text-sd-sec-mid">
          The desk is session-walled — sign in to work the queue: intake, baseline, evidence pivots,
          verdict, the raise packet, then the L2 validation desk.
        </p>
        <div className="flex flex-wrap justify-center gap-3 text-sm">
          <Link href="/login" className="inline-flex min-h-[44px] items-center rounded-md bg-sd-cobalt-btn px-5 py-2 font-semibold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep">
            Log in
          </Link>
          <Link href="/" className="inline-flex min-h-[44px] items-center rounded-md border border-sd-line-soft bg-sd-surface px-5 py-2 font-medium text-sd-sec-strong hover:border-sd-cobalt/50 hover:text-sd-ink">
            Back to the landing page
          </Link>
        </div>
      </main>
    )
  }
  return <WorkflowBoard />
}
