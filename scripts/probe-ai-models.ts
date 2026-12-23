// v201 model-registry probe: ask the live gateway which model ids it
// actually accepts, so the registry in src/lib/soc/ai-model.ts stays
// grounded instead of forward-declaring ids nobody serves. Run with bun.
import { getZai } from '../src/lib/soc/zai'

async function tryModel(id: string): Promise<{ id: string; ok: boolean; note: string }> {
  try {
    const zai = await getZai()
    const completion = await zai.chat.completions.create({
      model: id,
      messages: [
        { role: 'user', content: 'Reply with exactly: ok' },
      ],
      thinking: { type: 'disabled' },
      max_tokens: 8,
    } as never)
    const text = completion.choices[0]?.message?.content ?? ''
    return { id, ok: text.trim().length > 0, note: text.trim().slice(0, 40) }
  } catch (e) {
    return { id, ok: false, note: String(e).slice(0, 90) }
  }
}

async function main() {
  const ids = [
    '', // SDK default (no model field)
    'glm-4.6',
    'glm-4.5-air',
    'glm-4-voice',
    'glm-4-asr',
    'glm-4.7',
    'glm-5.3',
  ]
  for (const id of ids) {
    if (!id) { console.log('default(no model):', 'skipped — known pre-v147 behavior'); continue }
    // space probes out — the LLM bucket is small and a 429 mid-probe
    // leaves the remaining ids inconclusive
    await new Promise((r) => setTimeout(r, 4_000))
    const r = await tryModel(id)
    console.log(`${r.id.padEnd(14)} -> ${r.ok ? 'ACCEPTED' : 'rejected'} ${r.ok ? `(${r.note})` : r.note}`)
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error('probe failed:', e); process.exit(1) })
