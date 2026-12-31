'use client'
// Shared conversation memory for the ONE assistant: voice hub and
// Copilot text read/write the same history, so a question asked by
// voice can be followed up by typing (and vice versa).
export interface AssistantTurn { role: 'user' | 'assistant'; content: string; provider?: string; model?: string }
import { accountScopedKey } from './account-scope'
import type { AssistantDialogueState } from './assistant-dialogue'
const BASE_KEY = 'btd-assistant-history-v1'
const STATE_KEY = 'btd-assistant-dialogue-state-v1'
const KEY = () => accountScopedKey(BASE_KEY)
const MAX = 24

export function readAssistantHistory(): AssistantTurn[] {
  try {
    const raw = localStorage.getItem(KEY())
    const parsed = raw ? JSON.parse(raw) as unknown : []
    return Array.isArray(parsed)
      ? parsed.filter((t): t is AssistantTurn => !!t && typeof t === 'object'
        && ((t as AssistantTurn).role === 'user' || (t as AssistantTurn).role === 'assistant')
        && typeof (t as AssistantTurn).content === 'string').slice(-MAX)
      : []
  } catch { return [] }
}

export function appendAssistantTurn(turn: AssistantTurn): AssistantTurn[] {
  const next = [...readAssistantHistory(), { ...turn, content: turn.content.slice(0, 1200) }].slice(-MAX)
  try { localStorage.setItem(KEY(), JSON.stringify(next)) } catch { /* private mode */ }
  return next
}

// Structured dialogue memory: pending topic question, learner level,
// current topic/stage and last lesson, shared by voice + Copilot.
export function readAssistantDialogueState(): AssistantDialogueState {
  try {
    const raw = localStorage.getItem(accountScopedKey(STATE_KEY))
    const parsed = raw ? JSON.parse(raw) as AssistantDialogueState : null
    if (!parsed || typeof parsed !== 'object') return {}
    if (parsed.updatedAt && Date.now() - parsed.updatedAt > 30 * 60 * 1000) return { level: parsed.level }
    return parsed
  } catch { return {} }
}

export function writeAssistantDialogueState(state: AssistantDialogueState | null | undefined): void {
  if (!state) return
  try {
    localStorage.setItem(accountScopedKey(STATE_KEY), JSON.stringify({ ...state, updatedAt: Date.now() }))
  } catch { /* private mode */ }
}
