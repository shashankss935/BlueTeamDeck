import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  isChunkLoadError,
  CHUNK_RELOAD_KEY,
  CHUNK_RELOAD_COOLDOWN_MS,
} from '../src/components/soc/module-boundary'
import { MODULE_LABS, LAB_MODULES } from '../src/lib/soc/module-labs'
import { registerViewWarmers, warmView } from '../src/components/soc/view-warmer'

const read = (rel: string) => readFileSync(join(import.meta.dir, '..', rel), 'utf8')

describe('module loading recovery & contrast', () => {
  test('isChunkLoadError detects Turbopack and Webpack dynamic import failures', () => {
    expect(isChunkLoadError(new Error('Failed to load chunk /_next/static/chunks/9adefae2f4078778.js from module 44022'))).toBe(true)
    const named = new Error('boom')
    named.name = 'ChunkLoadError'
    expect(isChunkLoadError(named)).toBe(true)
    expect(isChunkLoadError(new Error('Loading chunk 123 failed.'))).toBe(true)
    expect(isChunkLoadError(new Error('Failed to fetch dynamically imported module: https://x/chunk.js'))).toBe(true)
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })

  test('ModuleBoundary uses high-contrast text-sd-on-cobalt, view-change reset, and loop-guarded reload', () => {
    const src = read('src/components/soc/module-boundary.tsx')
    expect(src).toContain('text-sd-on-cobalt')
    expect(src).not.toContain('text-sd-cobalt-fixed-text')
    expect(src).toContain('componentDidUpdate(prevProps: BoundaryProps)')
    expect(src).toContain('shouldAutoReloadForChunkError()')
    expect(src).toContain('window.location.reload()')
    expect(CHUNK_RELOAD_KEY).toBe('btd-chunk-reload-ts')
    expect(CHUNK_RELOAD_COOLDOWN_MS).toBeGreaterThanOrEqual(15_000)
  })

  test('root error.tsx and global-error.tsx guard against stale chunk deploy loops', () => {
    const appErr = read('src/app/error.tsx')
    const globalErr = read('src/app/global-error.tsx')
    expect(appErr).toContain('isChunkLoadError')
    expect(appErr).toContain('shouldAutoReloadForChunkError')
    expect(appErr).toContain('text-sd-on-cobalt')
    expect(globalErr).toContain('isChunkLoadError')
    expect(globalErr).toContain('shouldAutoReloadForChunkError')
  })

  test('view-warmer clears cache entry when preload fails (no poisoned cache)', async () => {
    const src = read('src/components/soc/view-warmer.ts')
    expect(src).toContain('warmedAt.delete(id)')
    let calls = 0
    registerViewWarmers({
      '__test_retry_view__': () => {
        calls += 1
        if (calls === 1) return Promise.reject(new Error('transient'))
        return Promise.resolve({})
      },
    })
    const prevWindow = (globalThis as { window?: unknown }).window
    ;(globalThis as { window?: unknown }).window = {}
    try {
      warmView('__test_retry_view__')
      await new Promise((r) => setTimeout(r, 15))
      warmView('__test_retry_view__')
      await new Promise((r) => setTimeout(r, 15))
      expect(calls).toBe(2)
    } finally {
      if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window
      else (globalThis as { window?: unknown }).window = prevWindow
    }
  })
})

describe('shell efficiency & AdminView boundary coverage', () => {
  test('soc-app warms admin, wraps AdminView inside ModuleBoundary, and gates ModuleConclusionLab', () => {
    const app = read('src/components/soc/soc-app.tsx')
    expect(app).toContain("admin: () => import('./admin-view')")
    expect(app).toContain("onTouchStart={() => { if (n.id === 'training') prefetchTrainingLab(); warmView(n.id) }}")
    // AdminView must appear BEFORE </ModuleBoundary>
    const adminIdx = app.indexOf("{view === 'admin' ? <AdminView /> : null}")
    const closeIdx = app.indexOf('</ModuleBoundary>')
    expect(adminIdx).toBeGreaterThan(0)
    expect(closeIdx).toBeGreaterThan(adminIdx)
    // LAB_VIEW_SET covers every module in LAB_MODULES
    for (const mod of LAB_MODULES) {
      expect(app).toContain(`'${mod}'`)
    }
    expect(app).toContain('LAB_VIEW_SET.has(view)')
  })

  test('no bare useSoc() calls remain in src/components/soc/', () => {
    const files = [
      'src/components/soc/vulns-view.tsx',
      'src/components/soc/career-view.tsx',
      'src/components/soc/guide-loop.tsx',
      'src/components/soc/tier-workbench.tsx',
      'src/components/soc/academy-view.tsx',
      'src/components/soc/guided.tsx',
      'src/components/soc/packet-capture.tsx',
      'src/components/soc/academy/account-bar.tsx',
      'src/components/soc/academy/quiz.tsx',
      'src/components/soc/academy/panels.tsx',
      'src/components/soc/academy/catalog.tsx',
      'src/components/soc/academy/exam-runner.tsx',
      'src/components/soc/academy/lesson-studio.tsx',
      'src/components/soc/academy/taskroom.tsx',
      'src/components/soc/interview/record-grill.tsx',
      'src/components/soc/training/scenario-workspace.tsx',
    ]
    for (const f of files) {
      expect(read(f)).not.toMatch(/=\s*useSoc\(\)/)
    }
  })

  test('module-labs pre-verdict teach strings do not leak exact ATT&CK IDs or verdict phrases', () => {
    const fw = MODULE_LABS.find((l) => l.id === 'framework-attack-1')
    expect(fw).toBeTruthy()
    expect(fw!.teach).not.toContain('T1053.005')
    expect(fw!.teach).not.toContain('Persistence')
    for (const lab of MODULE_LABS) {
      expect(lab.teach).not.toMatch(/\bT1\d{3}(?:\.\d{3})?\b/)
      expect(lab.teach.toLowerCase()).not.toContain('is a malicious chain')
      expect(lab.teach.toLowerCase()).not.toContain('together they convict')
      expect(lab.teach.toLowerCase()).not.toContain('fix before publish')
    }
  })

  test('SlaGauge skips hidden tabs and ticks at 10s (minute-granularity display)', () => {
    const src = read('src/components/soc/sla-gauge.tsx')
    expect(src).toContain('document.hidden')
    expect(src).toContain('10_000')
  })
})

describe('AI budget completeness, zero-503 probe & 3MB chunk decoupling', () => {
  test('ASR routes and AI gateway enforce daily AI budget across all configured providers', () => {
    const transcribe = read('src/app/api/soc/interview/transcribe/route.ts')
    const tutorAsk = read('src/app/api/soc/tutor/ask/route.ts')
    const aiRoute = read('src/app/api/soc/ai/route.ts')
    const resumeAi = read('src/lib/soc/interview-resume-ai.ts')
    const roomRoute = read('src/app/api/soc/interview/room/route.ts')
    expect(transcribe).toContain('checkAndConsumeAiBudget')
    expect(tutorAsk).toContain('checkAndConsumeAiBudget')
    expect(aiRoute).toContain('KIMI_API_KEY')
    expect(aiRoute).toContain('MINIMAX_API_KEY')
    expect(resumeAi).toContain('userId: actor?.id')
    expect(roomRoute).toContain('readResume(text, undefined, wall)')
  })

  test('probeEngineUnavailable checks /api/health before /engine/ to avoid 503 console spam', () => {
    const client = read('src/store/soc-client.ts')
    const healthIdx = client.indexOf("fetch('/api/health'")
    const engineIdx = client.indexOf("fetch('/engine/?EIO=4&transport=polling'")
    expect(healthIdx).toBeGreaterThan(0)
    expect(engineIdx).toBeGreaterThan(healthIdx)
  })

  test('visible internal version labels removed and packet-capture reports serverless auto feed truthfully', () => {
    expect(read('src/components/soc/admin-view.tsx')).not.toContain('v223: ADMIN role')
    const pcap = read('src/components/soc/packet-capture.tsx')
    expect(pcap).not.toContain('v89 · Wireshark model')
    expect(pcap).toContain('auto feed live')
  })

  test('ACADEMY_TRACK_META matches ACADEMY_TRACKS 1:1 and non-Academy surfaces avoid static 3MB import', async () => {
    const { ACADEMY_TRACK_META, TOTAL_LESSONS_META } = await import('../src/lib/soc/academy-track-meta')
    const { ACADEMY_TRACKS, TOTAL_LESSONS } = await import('../src/lib/soc/academy-curriculum')
    expect(TOTAL_LESSONS_META).toBe(TOTAL_LESSONS)
    expect(ACADEMY_TRACK_META.map((t) => ({ code: t.code, name: t.name, lessonCount: t.lessonCount })))
      .toEqual(ACADEMY_TRACKS.map((t) => ({ code: t.code, name: t.name, lessonCount: t.lessons.length })))
    for (const rel of [
      'src/components/soc/ai/voice-hub.tsx',
      'src/components/soc/terminal-view.tsx',
      'src/components/soc/career-view.tsx',
      'src/components/soc/training/cert-drills.tsx',
    ]) {
      expect(read(rel)).not.toMatch(/^import\s+.*from\s+['"]@\/lib\/soc\/academy-curriculum['"]/m)
    }
  })
})
