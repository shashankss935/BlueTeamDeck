'use client'

import { useEffect } from 'react'
import { isChunkLoadError, markChunkReload, shouldAutoReloadForChunkError } from '@/components/soc/module-boundary'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const chunkErr = isChunkLoadError(error)

  useEffect(() => {
    if (chunkErr && shouldAutoReloadForChunkError()) {
      markChunkReload()
      window.location.reload()
    }
  }, [chunkErr])

  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, -apple-system, sans-serif', margin: 0, padding: '2rem', background: '#0B1020', color: '#E5E7EB' }}>
        <div role="alert" style={{ maxWidth: 520, margin: '15vh auto', padding: '1.5rem', borderRadius: 12, border: '1px solid #334155', background: '#111827' }}>
          <h1 style={{ fontSize: '1rem', fontWeight: 700, margin: '0 0 0.5rem' }}>
            {chunkErr ? 'A new build is ready — reload to continue.' : 'BlueTeamDeck hit an unexpected error.'}
          </h1>
          <p style={{ fontSize: '0.875rem', lineHeight: 1.5, color: '#9CA3AF', margin: '0 0 1rem' }}>
            {chunkErr
              ? 'Your browser requested an outdated module script. Reloading fetches the latest build without losing saved progress.'
              : String(error.message || 'Reload the page to resume.').slice(0, 160)}
          </p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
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
              style={{ padding: '0.5rem 0.875rem', borderRadius: 6, border: 'none', background: '#2563EB', color: '#FFFFFF', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer' }}
            >
              {chunkErr ? 'Reload app' : 'Try again'}
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
