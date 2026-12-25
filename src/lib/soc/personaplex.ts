// ============================================================
// src/lib/soc/personaplex.ts — NVIDIA PersonaPlex integration layer
//
// PersonaPlex (github.com/NVIDIA/personaplex, model
// nvidia/personaplex-7b-v1) is a SELF-HOSTED full-duplex
// speech-to-speech model: gated Hugging Face weights on a GPU
// server. There is no hosted NVIDIA_API_KEY endpoint for it, and
// the weights never run in Vercel. BlueTeamDeck therefore treats
// PersonaPlex as an OPTIONAL external voice server:
//
//   PERSONAPLEX_WS_URL=wss://<gpu-host>/...   (Vercel env)
//   PERSONAPLEX_VOICE=NATF0|NATM0|VARF0|...   (preset, optional)
//   PERSONAPLEX_PERSONA=<text prompt>         (optional override)
//   PERSONAPLEX_API_KEY / HF_TOKEN            (GPU server only)
//
// When PERSONAPLEX_WS_URL is unset/unreachable the voice stack
// falls back honestly to Nemotron + Parakeet/Magpie + browser
// speech. Nothing here fakes a PersonaPlex session, and no secret
// value is ever returned to the client (status is set/unset only).
// ============================================================

import { guideIsOff } from './shared/guide-modes'

export const PERSONAPLEX_REPO = 'https://github.com/NVIDIA/personaplex'
export const PERSONAPLEX_MODEL = 'nvidia/personaplex-7b-v1'

/** Preset voice embeddings shipped with PersonaPlex. */
export const PERSONAPLEX_VOICES = [
  'NATF0', 'NATF1', 'NATF2', 'NATF3',
  'NATM0', 'NATM1', 'NATM2', 'NATM3',
  'VARF0', 'VARF1', 'VARF2', 'VARF3', 'VARF4',
  'VARM0', 'VARM1', 'VARM2', 'VARM3', 'VARM4',
] as const

export type PersonaPlexRole = 'mentor' | 'interviewer' | 'guide'

const ROLE_PROMPTS: Record<PersonaPlexRole, string> = {
  mentor:
    'You are a calm SOC mentor in BlueTeamDeck. Teach investigation by asking Socratic questions, ' +
    'keep spoken answers short, and label yourself as AI enrichment.',
  interviewer:
    'You are a SOC hiring interviewer in BlueTeamDeck. Ask one question at a time, follow up on ' +
    'evidence and reasoning, and give feedback only after the candidate answers.',
  guide:
    'You are the BlueTeamDeck guide. Help the learner find and weigh evidence themselves; ' +
    'never do the investigation for them.',
}

/** Hard learning-integrity rules baked into every PersonaPlex persona. */
export const PERSONAPLEX_GUARDRAILS =
  'Hard rules: never reveal a verdict, disposition, or answer key before the learner submits ' +
  'their own verdict. If Guide Mode is off, Solo, or Certification, give zero hints, suggested ' +
  'actions, or coaching; debrief only after submission. You are AI enrichment, not ground truth.'

export function personaPlexPersona(role: PersonaPlexRole = 'mentor', override?: string): string {
  const base = override?.trim() || ROLE_PROMPTS[role]
  return `${base} ${PERSONAPLEX_GUARDRAILS}`
}

export interface PersonaPlexStatus {
  configured: boolean
  /** wss URL for the browser to dial — only when configured; never a secret. */
  wsUrl: string | null
  voice: string
  role: PersonaPlexRole
  model: string
  repo: string
  env: Record<string, 'set' | 'unset'>
  reason: string
  fallback: string
}

function validWsUrl(raw: string | undefined): string | null {
  const v = raw?.trim()
  if (!v) return null
  try {
    const u = new URL(v)
    if (u.protocol !== 'wss:' && u.protocol !== 'ws:') return null
    // Never let credentials ride in the URL to the client.
    u.username = ''
    u.password = ''
    return u.toString()
  } catch {
    return null
  }
}

export function personaPlexStatus(env: NodeJS.ProcessEnv = process.env): PersonaPlexStatus {
  const wsUrl = validWsUrl(env.PERSONAPLEX_WS_URL ?? env.PERSONAPLEX_SERVER_URL)
  const voiceRaw = env.PERSONAPLEX_VOICE?.trim().toUpperCase()
  const voice = (PERSONAPLEX_VOICES as readonly string[]).includes(voiceRaw ?? '') ? voiceRaw! : 'NATF0'
  const roleRaw = env.PERSONAPLEX_ROLE?.trim().toLowerCase()
  const role: PersonaPlexRole = roleRaw === 'interviewer' || roleRaw === 'guide' ? roleRaw : 'mentor'
  return {
    configured: wsUrl !== null,
    wsUrl,
    voice,
    role,
    model: PERSONAPLEX_MODEL,
    repo: PERSONAPLEX_REPO,
    env: {
      PERSONAPLEX_WS_URL: env.PERSONAPLEX_WS_URL?.trim() ? 'set' : 'unset',
      PERSONAPLEX_SERVER_URL: env.PERSONAPLEX_SERVER_URL?.trim() ? 'set' : 'unset',
      PERSONAPLEX_VOICE: env.PERSONAPLEX_VOICE?.trim() ? 'set' : 'unset',
      PERSONAPLEX_PERSONA: env.PERSONAPLEX_PERSONA?.trim() ? 'set' : 'unset',
      // Presence only — values stay server-side and are never returned.
      PERSONAPLEX_API_KEY: env.PERSONAPLEX_API_KEY?.trim() ? 'set' : 'unset',
      HF_TOKEN: env.HF_TOKEN?.trim() ? 'set' : 'unset',
    },
    reason: wsUrl
      ? 'external PersonaPlex GPU server configured'
      : 'PERSONAPLEX_WS_URL not configured — PersonaPlex needs a self-hosted GPU server (see docs/personaplex-voice.md)',
    fallback: 'Nemotron voice brain + Parakeet ASR + Magpie TTS + browser speech',
  }
}

/** Build the client dial URL with voice/persona session params.
 *  Returns null when not configured or Guide OFF blocks coaching —
 *  the caller must fall back to the Nemotron stack / refusal. */
export function personaPlexSessionUrl(opts: {
  guideMode?: string
  postVerdict?: boolean
  role?: PersonaPlexRole
  env?: NodeJS.ProcessEnv
}): { url: string; voice: string; persona: string } | { url: null; reason: 'not-configured' | 'guide-off' } {
  if (guideIsOff(opts.guideMode, opts.postVerdict)) return { url: null, reason: 'guide-off' }
  const env = opts.env ?? process.env
  const st = personaPlexStatus(env)
  if (!st.configured || !st.wsUrl) return { url: null, reason: 'not-configured' }
  const role = opts.role ?? st.role
  const persona = personaPlexPersona(role, env.PERSONAPLEX_PERSONA)
  const u = new URL(st.wsUrl)
  u.searchParams.set('voice', st.voice)
  u.searchParams.set('persona', persona)
  return { url: u.toString(), voice: st.voice, persona }
}
