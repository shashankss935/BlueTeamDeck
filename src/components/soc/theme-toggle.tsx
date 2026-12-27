'use client'

// ============================================================
// Theme toggle — sun/moon button for the SOC top bar.
// Matches the NotifBell chrome (h-7 w-7 zinc chip) and exposes
// useThemeToggle() so the command palette can drive it too.
// Icons render only after mount to avoid hydration mismatch.
// ============================================================

import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'

export function useThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme !== 'light' // pre-mount assume dark (defaultTheme)
  const toggle = () => setTheme(isDark ? 'light' : 'dark')
  return { isDark, resolvedTheme, setTheme, toggle }
}

export function ThemeToggle({ className }: { className?: string }) {
  const { isDark, toggle } = useThemeToggle()
  const [mounted, setMounted] = useState(false)

  // schedule outside the effect body (async setState — lint-clean)
  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true))
    return () => cancelAnimationFrame(raf)
  }, [])

  // Pre-mount the button keeps constant attributes (theme is unknown during
  // hydration — next-themes resolves it from <html> before React attaches),
  // and the icon stays invisible; both settle right after mount.
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle light / dark theme"
      title="Toggle light / dark theme"
      data-tip="Light / dark"
      className={cn(
        'press tip bg-sd-surface2 relative flex h-8 w-7 shrink-0 items-center justify-center rounded-md border border-sd-line/60 text-sd-sec transition-colors hover:border-sd-cobalt-deep/40 hover:text-sd-ink-2 sm:w-8',
        className,
      )}
    >
      {mounted ? (
        <span key={isDark ? 'dark' : 'light'} className="animate-icon-swap inline-flex items-center justify-center">
          {isDark ? <Sun className="h-3.5 w-3.5" aria-hidden /> : <Moon className="h-3.5 w-3.5" aria-hidden />}
        </span>
      ) : (
        <Sun className="h-3.5 w-3.5 opacity-0" aria-hidden />
      )}
    </button>
  )
}
