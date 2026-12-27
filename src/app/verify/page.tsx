'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, BadgeCheck, Search } from 'lucide-react'
import { RangeMark } from '@/components/soc/logo'
import { ThemeToggle } from '@/components/soc/theme-toggle'
import { PointerRimTracker } from '@/components/soc/motion-engine'

export default function VerifyLookupPage() {
  const router = useRouter()
  const [credentialId, setCredentialId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shakeKey, setShakeKey] = useState(0)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const cleaned = credentialId.trim().toUpperCase()
    if (!/^CRED-[A-F0-9]{10}$/.test(cleaned)) {
      setError('Enter a valid credential ID in the format CRED- followed by 10 hex characters (for example, CRED-A1B2C3D4E5).')
      setShakeKey((k) => k + 1)
      return
    }
    setError(null)
    router.push(`/verify/${encodeURIComponent(cleaned)}`)
  }

  return (
    <div className="btd-front flex min-h-dvh flex-col">
      <PointerRimTracker />
      <header className="btd-front-header">
        <div className="btd-front-wrap btd-front-bar">
          <Link href="/" className="btd-front-brand">
            <RangeMark className="btd-front-brand-seal" />
            <span><b>BlueTeamDeck</b><small>Credential verify</small></span>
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

      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12 text-sd-ink">
        <div
          key={shakeKey}
          data-rim
          className={`view-sweep w-full max-w-lg rounded-lg border border-sd-line border-t-[3px] border-t-sd-cobalt bg-sd-surface p-7 shadow-sm sm:p-8 ${shakeKey > 0 && error ? 'animate-shake' : ''}`}
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded border border-sd-mint/40 bg-sd-mint/10 px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-sd-mint-text">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Public Verify
            </span>
            <Link href="/login" className="text-xs font-semibold text-sd-cobalt-text hover:underline">
              Analyst sign-in →
            </Link>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-sd-ink">Verify a certificate</h1>
          <p className="mt-2 text-sm leading-relaxed text-sd-sec-mid">
            Enter the credential ID printed on a BlueTeamDeck Academy training certificate to confirm its issue record, holder name, course, and score.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3.5" noValidate>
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
                className="h-12 w-full rounded-md border border-sd-line bg-sd-surface2 px-4 font-mono text-sm uppercase tracking-wider text-sd-ink transition-colors placeholder:text-sd-sec-dim focus:border-sd-cobalt focus:bg-sd-surface focus:outline-none focus:ring-2 focus:ring-sd-cobalt/25"
              />
            </label>
            {error ? (
              <p role="alert" className="animate-fade-up rounded-md border border-sd-sevcrit-btn/40 bg-sd-sevcrit-btn/10 px-3 py-2 text-xs text-sd-sevcrit">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              className="cta-glide inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-sd-cobalt-btn px-5 text-sm font-bold text-sd-on-cobalt transition-all hover:bg-sd-cobalt-btn-deep active:scale-[0.99]"
            >
              <Search className="h-4 w-4" aria-hidden /> Check credential
              <ArrowRight className="cta-arrow h-4 w-4" aria-hidden />
            </button>
          </form>

          <p className="mt-5 border-t border-sd-line pt-4 text-xs leading-relaxed text-sd-sec-dim">
            BlueTeamDeck certificates are internal training credentials issued after completing course modules, capstone, and a certification-mode exam. They are not accredited external industry certifications.
          </p>
        </div>
      </main>
    </div>
  )
}
