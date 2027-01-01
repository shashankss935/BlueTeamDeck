'use client'
// ============================================================
// Reusable in-app confirmation & prompt modal helper.
// Replaces blocking native window.confirm() / window.prompt()
// dialogs with keyboard-accessible, theme-matched modals.
// ============================================================
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface ConfirmOptions {
  title?: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
}

export interface PromptField {
  key: string
  label: string
  defaultValue?: string
  placeholder?: string
  required?: boolean
  multiline?: boolean
}

export interface PromptOptions {
  title: string
  message?: string
  fields: PromptField[]
  confirmLabel?: string
  cancelLabel?: string
}

type PendingState =
  | { kind: 'confirm'; opts: ConfirmOptions; resolve: (ok: boolean) => void }
  | { kind: 'prompt'; opts: PromptOptions; resolve: (vals: Record<string, string> | null) => void }

/**
 * Drop-in hook providing async `confirm(...)` and `prompt(...)` modals
 * plus a `dialog` element to render once inside the component tree.
 */
export function useDeskDialog() {
  const [pending, setPending] = useState<PendingState | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const firstInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)

  const confirm = useCallback((input: string | ConfirmOptions): Promise<boolean> => {
    const opts: ConfirmOptions = typeof input === 'string' ? { message: input } : input
    return new Promise<boolean>((resolve) => {
      setPending({ kind: 'confirm', opts, resolve })
    })
  }, [])

  const prompt = useCallback((opts: PromptOptions): Promise<Record<string, string> | null> => {
    const init: Record<string, string> = {}
    for (const f of opts.fields) init[f.key] = f.defaultValue ?? ''
    setValues(init)
    return new Promise<Record<string, string> | null>((resolve) => {
      setPending({ kind: 'prompt', opts, resolve })
    })
  }, [])

  const close = useCallback((result: boolean | Record<string, string> | null) => {
    setPending((prev) => {
      if (!prev) return null
      if (prev.kind === 'confirm') prev.resolve(Boolean(result))
      else prev.resolve(result && typeof result === 'object' ? result : null)
      return null
    })
  }, [])

  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => firstInputRef.current?.focus(), 20)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        close(pending.kind === 'confirm' ? false : null)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [pending, close])

  const dialog =
    pending && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="btd-desk-dialog-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) close(pending.kind === 'confirm' ? false : null)
            }}
          >
            <div className="w-full max-w-md rounded-xl border border-sd-line bg-sd-surface p-5 text-sd-ink shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {pending.kind === 'confirm' && pending.opts.tone === 'danger' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sd-sevcrit" />
                  ) : null}
                  <div>
                    <h2 id="btd-desk-dialog-title" className="text-[14px] font-semibold leading-snug text-sd-ink">
                      {pending.opts.title ?? (pending.kind === 'confirm' ? 'Confirm action' : 'Input required')}
                    </h2>
                    {pending.opts.message ? (
                      <p className="mt-1.5 text-[12.5px] leading-relaxed text-sd-sec">{pending.opts.message}</p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close dialog"
                  onClick={() => close(pending.kind === 'confirm' ? false : null)}
                  className="rounded-md p-1 text-sd-sec hover:bg-sd-surface-2 hover:text-sd-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {pending.kind === 'prompt' ? (
                <form
                  className="mt-4 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    for (const f of pending.opts.fields) {
                      if (f.required && !values[f.key]?.trim()) return
                    }
                    close({ ...values })
                  }}
                >
                  {pending.opts.fields.map((f, idx) => (
                    <label key={f.key} className="block space-y-1">
                      <span className="text-[11.5px] font-medium text-sd-sec">{f.label}</span>
                      {f.multiline ? (
                        <textarea
                          ref={idx === 0 ? (el) => { firstInputRef.current = el } : undefined}
                          rows={4}
                          required={f.required}
                          placeholder={f.placeholder}
                          value={values[f.key] ?? ''}
                          onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                          className="w-full rounded-md border border-sd-line bg-sd-bg px-3 py-2 text-[12.5px] text-sd-ink outline-none focus:border-sd-cobalt"
                        />
                      ) : (
                        <Input
                          ref={idx === 0 ? (el) => { firstInputRef.current = el } : undefined}
                          required={f.required}
                          placeholder={f.placeholder}
                          value={values[f.key] ?? ''}
                          onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                          className="h-9 bg-sd-bg text-[12.5px]"
                        />
                      )}
                    </label>
                  ))}
                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => close(null)}>
                      {pending.opts.cancelLabel ?? 'Cancel'}
                    </Button>
                    <Button type="submit" size="sm">
                      {pending.opts.confirmLabel ?? 'Submit'}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="mt-5 flex justify-end gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => close(false)}>
                    {pending.opts.cancelLabel ?? 'Cancel'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={pending.opts.tone === 'danger' ? 'destructive' : 'default'}
                    onClick={() => close(true)}
                  >
                    {pending.opts.confirmLabel ?? 'Confirm'}
                  </Button>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )
      : null

  return { confirm, prompt, dialog }
}
