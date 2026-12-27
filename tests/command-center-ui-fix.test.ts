import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
const read=(p:string)=>readFileSync(p,'utf8')
describe('Command Center UI fix',()=>{
 test('rail label is not squeezed into a number column',()=>{const css=read('src/app/globals.css');expect(css).toContain('grid-template-columns: minmax(0, 1fr) auto');expect(css).not.toContain('grid-template-columns: 34px 1fr auto')})
 test('shell hides internal labels and caps badge',()=>{const app=read('src/components/soc/soc-app.tsx');expect(app).not.toContain('{ROUTES[view]}');expect(app).not.toContain('All estates · rotating');expect(app).not.toContain('calc(100%-16px%)');expect(read('src/components/soc/notif-bell.tsx')).toContain("'9+'")})
 test('KPI and queue alignment pins',()=>{expect(read('src/components/soc/bits.tsx')).toContain('min-h-[164px]');expect(read('src/components/soc/dashboard-view.tsx')).toContain('min-w-[640px]')})
})
// global design sweep pins are asserted in the same suite above via source checks
