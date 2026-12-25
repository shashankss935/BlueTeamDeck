'use client'
// Shared conversation memory for the ONE assistant: voice hub and
// Copilot text read/write the same history, so a question asked by
// voice can be followed up by typing (and vice versa).
export interface AssistantTurn { role: 'user' | 'assistant'; content: string; provider?: string }
import { accountScopedKey } from './account-scope'
const BASE_KEY = 'btd-assistant-history-v1'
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
