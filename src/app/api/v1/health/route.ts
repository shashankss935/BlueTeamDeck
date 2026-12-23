// v155 P1-5 (final audit): the audit probed /api/v1/health and got the
// SPA's 404 HTML — the real route lives at /api/health. Monitors (and the
// audit's own checklist) will probe the v1 path, so it aliases the same
// supervision payload. Same shape, same legs, never a 404 again.
import { GET } from '../../health/route'
export { GET }
export const dynamic = 'force-dynamic'
