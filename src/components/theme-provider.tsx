'use client'

// ============================================================
// Theme provider — next-themes with the class strategy.
// `defaultTheme="dark"` keeps the Graphite & Electric Cyan
// identity as the baseline; the ThemeToggle flips `light` /
// `dark` on <html>, which globals.css uses to scope the whole
// palette.
// ============================================================

import { ThemeProvider as NextThemesProvider } from 'next-themes'

export function ThemeProvider(props: React.ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props} />
}
