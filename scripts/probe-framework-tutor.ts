// Probe: what does the LLM actually return for the framework-tutor prompt?
// (SOC_AI_TEST=1 keeps AI live in a test-like context)
import { runAiTask } from '../src/lib/soc/ai-tasks'

async function main() {
  const out = await runAiTask('framework-tutor', { techniqueId: process.argv[2] ?? 'T1059' })
  console.log('source:', out.source, '| ok:', out.ok, '| error:', out.error ?? 'none')
  console.log(JSON.stringify(out.data).slice(0, 300))
  process.exit(0)
}
void main()

