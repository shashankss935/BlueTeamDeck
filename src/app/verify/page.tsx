'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BadgeCheck, Search } from 'lucide-react'
import { RangeMark } from '@/components/soc/logo'

export default function VerifyLookupPage() {
  const router = useRouter()
  const [credentialId, setCredentialId] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleaned = credentialId.trim().toUpperCase()
    if (!/^CRED-[A-F0-9]{10}$/.test(cleaned)) {
      setError('Enter a valid credential ID in the format CRED- followed by 10 hex characters (for example, CRED-A1B2C3D4E5).')
      return
    }
    setError(null)
    router.push(`/verify/${encodeURIComponent(cleaned)}`)
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-sd-base px-5 py-12 text-sd-ink">
      <div className="w-full max-w-lg rounded-2xl border border-sd-line-soft bg-sd-surface p-7 shadow-sm sm:p-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex min-h-[44px] items-center gap-2.5 text-sm font-semibold text-sd-ink no-underline">
            <RangeMark className="h-9 w-9 text-sd-ink" />
            <span>BlueTeamDeck</span>
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full border border-sd-mint/40 bg-sd-mint/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-sd-mint-text">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Public Verify
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-sd-ink">Verify a certificate</h1>
        <p className="mt-2 text-sm leading-relaxed text-sd-sec-mid">
          Enter the credential ID printed on a BlueTeamDeck Academy training certificate to confirm its issue record, holder name, course, and score.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3" noValidate>
          <label className="block">
            <span className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-wider text-sd-sec-strong">
              Credential ID
            </span>
            <input
              type="text"
              value={credentialId}
              onChange={(e) => { setCredentialId(e.target.value); if (error) setError(null) }}
              placeholder="CRED-A1B2C3D4E5"
              autoFocus
              spellCheck={false}
              className="h-12 w-full rounded-xl border border-sd-line-soft bg-sd-base px-4 font-mono text-sm uppercase tracking-wider text-sd-ink placeholder:text-sd-sec-dim focus:border-sd-cobalt focus:outline-none focus:ring-2 focus:ring-sd-cobalt/25"
            />
          </label>
          {error ? (
            <p role="alert" className="rounded-lg border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-3 py-2 text-xs text-sd-sevcrit">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sd-orange-btn px-5 text-sm font-bold text-sd-on-orange transition-colors hover:opacity-95"
          >
            <Search className="h-4 w-4" aria-hidden /> Check credential
          </button>
        </form>

        <p className="mt-5 border-t border-sd-line pt-4 text-xs leading-relaxed text-sd-sec-dim">
          BlueTeamDeck certificates are internal training credentials issued after completing course modules, capstone, and a certification-mode exam. They are not accredited external industry certifications.
        </p>
      </div>
    </main>
  )
}
