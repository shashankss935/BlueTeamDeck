// ============================================================
// LIVE smoke test of the v40 interview pipeline (dev server):
//   1. TTS generates a spoken answer WAV (simulating a mic take)
//   2. POST it to /api/soc/interview/transcribe — the v40
//      one-request-per-answer path with real quota pacing
//   3. Start a REAL interview session and submit the transcript
//      as a spoken-style answer — verify the merged LLM call
//      returns score + feedback + ack (referencing the answer)
//      + followUp, with semantic (paraphrase-friendly) grading
// ============================================================

const BASE = 'http://localhost:3000'

async function main() {
  /* --- 1. make a spoken answer via TTS (like a mic take) --- */
  const ZAI = (await import('z-ai-web-dev-sdk')).default
  const zai = await ZAI.create()
  const spoken =
    'So, okay — if two alerts come in at once, I would work the domain controller thing first, because if somebody owns that box they basically own the whole network, right. ' +
    'The ransomware canary on the finance laptop, I would not just leave it sitting there — I would hand it straight to tier two and tell them why, then keep an eye on it while I dig into the logon failures on the DC.'
  console.log('1. generating spoken answer via TTS…')
  const tts = await zai.audio.tts.create({ input: spoken, voice: 'chuichui', response_format: 'wav', stream: false })
  const wav = Buffer.from(new Uint8Array(await tts.arrayBuffer()))
  console.log(`   TTS wav: ${wav.length} bytes`)

  /* --- 2. POST to the transcribe route (the real quota path) --- */
  console.log('2. POST /api/soc/interview/transcribe (one take, one upload)…')
  const t0 = Date.now()
  const tr = await fetch(`${BASE}/api/soc/interview/transcribe`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ audio_base64: wav.toString('base64') }),
  })
  const tj = (await tr.json()) as { ok: boolean; text?: string; parts?: { total: number; done: number; failed: number }; code?: string; message?: string }
  console.log(`   status=${tr.status} in ${Date.now() - t0}ms`)
  console.log(`   ok=${tj.ok} parts=${JSON.stringify(tj.parts)} code=${tj.code ?? '-'}`)
  console.log(`   text: "${(tj.text ?? tj.message ?? '').slice(0, 160)}…"`)
  if (!tj.ok || !tj.text || tj.text.length < 40) {
    console.log('   !! transcription problem — investigate')
  }

  /* --- 3. live session + semantic grading of the paraphrase --- */
  console.log('3. starting a real L1 interview session…')
  const st = await fetch(`${BASE}/api/soc/interview/room`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'start', level: 'L1', length: 'quick' }),
  })
  const sj = (await st.json()) as { ok: boolean; session?: { id: string; questions: Array<{ id: string; prompt: string }> } }
  if (!sj.ok || !sj.session) { console.log('   start failed:', JSON.stringify(sj).slice(0, 200)); return }
  const q1 = sj.session.questions[0]!
  console.log(`   Q1: ${q1.prompt.slice(0, 120)}…`)

  // a deliberately SPOKEN-STYLE, non-textbook answer — generated for THIS
  // question by the LLM with instructions to talk like a nervous candidate,
  // never textbook language. This is the exact grading scenario the user
  // reported: "a student or professional won't answer as the book answer".
  const gen = await zai.chat.completions.create({
    messages: [
      {
        role: 'user',
        content:
          `You are a candidate in a spoken job interview. The interviewer asks:\n"${q1.prompt}"\n\n` +
          'Answer OUT LOUD style: conversational, slightly nervous, filler words (um, okay, right), plain language, one personal framing or analogy, ' +
          'NO textbook definitions, NO bullet points, NO jargon recitation — but the substance must be CORRECT and complete. ' +
          '60-110 words. Reply with ONLY the answer text.',
      },
    ],
    thinking: { type: 'disabled' },
  })
  const answer = (gen.choices[0]?.message?.content ?? '').replace(/^["']|["']$/g, '').trim()
  console.log(`4. submitting spoken-style paraphrase answer (${answer.split(/\s+/).length} words):\n   "${answer.slice(0, 200)}…"`)
  const t1 = Date.now()
  const ar = await fetch(`${BASE}/api/soc/interview/room`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'answer', sessionId: sj.session.id, questionId: q1.id, answer }),
  })
  const aj = (await ar.json()) as { ok: boolean; score?: number; feedback?: string; ack?: string; followUp?: { text: string }; aiScored?: boolean; message?: string }
  console.log(`   status=${ar.status} in ${Date.now() - t1}ms  aiScored=${aj.aiScored}`)
  console.log(`   score=${aj.score}`)
  console.log(`   feedback: ${(aj.feedback ?? aj.message ?? '').slice(0, 220)}`)
  console.log(`   ack: ${aj.ack ? aj.ack.slice(0, 160) : '(none — follow-up path)'}`)
  console.log(`   followUp: ${aj.followUp ? aj.followUp.text.slice(0, 160) : '(none — score >= 85)'}`)

  // cleanup
  await fetch(`${BASE}/api/soc/interview/room?session=${sj.session.id}`, { method: 'DELETE' })
  console.log('done.')
}

main().catch((e) => { console.error('FATAL', e); process.exit(1) })
