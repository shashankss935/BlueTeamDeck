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
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-sd-ink px-6 text-center text-slate-200">
        <h1 className="text-lg font-semibold tracking-tight">L1 → L2 Workflow Desk</h1>
        <p className="max-w-md text-sm text-slate-400">
          The desk is session-walled — sign in to work the queue: intake, baseline, evidence pivots,
          verdict, the raise packet, then the L2 validation desk.
        </p>
        <div className="flex gap-3 text-sm">
          <Link href="/login" className="rounded-md border border-sd-cobalt-deep/60 px-4 py-2 hover:border-sd-cobalt hover:text-white">
            Log in
          </Link>
          <Link href="/" className="rounded-md border border-slate-500/40 px-4 py-2 text-slate-300 hover:text-white">
            Back to the landing page
          </Link>
        </div>
      </main>
    )
  }
  return <WorkflowBoard />
}
