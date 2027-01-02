// Shared severity display order (most -> least severe).
// Formerly defined identically in components/soc/bits.tsx,
// components/soc/link-analysis/palette.tsx and lib/soc/after-action.ts.
// sevColor is NOT shared: bits returns a Tailwind class, palette a hex.
import type { Severity } from './ids'

export const SEV_ORDER: Severity[] = ['Critical', 'High', 'Medium', 'Low', 'Info']
