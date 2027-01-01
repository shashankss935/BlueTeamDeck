'use client'

import { useEffect } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { isChunkLoadError, markChunkReload, shouldAutoReloadForChunkError } from '@/components/soc/module-boundary'

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const chunkErr = isChunkLoadError(error)

  useEffect(() => {
    if (chunkErr && shouldAutoReloadForChunkError()) {
      markChunkReload()
      window.location.reload()
    }
  }, [chunkErr])

  return (
    <div className="flex min-h-screen items-center justify-center bg-sd-base p-6 text-sd-ink">
      <div role="alert" className="w-full max-w-lg rounded-xl border border-sd-line bg-sd-surface p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sd-sevcrit-soft" />
          <div className="min-w-0">
            <h1 className="text-base font-bold text-sd-ink">
              {chunkErr ? 'A new build is ready — reload to continue.' : 'Something went wrong loading this view.'}
            </h1>
            <p className="mt-1 text-sm text-sd-sec">
              {chunkErr
                ? 'Your browser tried to load an outdated module script. Reloading fetches the latest version without losing your saved progress.'
                : String(error.message || 'Unexpected render error. Try reloading the page.').slice(0, 160)}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (chunkErr) {
                    markChunkReload()
                    window.location.reload()
                    return
                  }
                  reset()
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-sd-cobalt-btn bg-sd-cobalt-btn px-3 py-1.5 text-xs font-bold text-sd-on-cobalt hover:bg-sd-cobalt-btn-deep"
              >
                <RotateCcw className="h-3.5 w-3.5" /> {chunkErr ? 'Reload app' : 'Try again'}
              </button>
              {!chunkErr ? (
                <button
                  type="button"
                  onClick={() => {
                    markChunkReload()
                    window.location.reload()
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-sd-line bg-sd-surface px-3 py-1.5 text-xs font-semibold text-sd-sec-strong hover:text-sd-ink"
                >
                  Reload page
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
