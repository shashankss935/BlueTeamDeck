'use client'

// ============================================================
// CyberRange SOC — v33: deep-link routing hook
// Wires the zustand workspace state (view + selected alert +
// selected incident) to location.hash, both directions:
//   • store → URL: view switches push a history entry (back
//     button walks views like pages); selection-only changes
//     replace in place so the history stays clean.
//   • URL → store: the initial hash on load + every popstate
//     (browser back/forward) re-applies view + selections.
// Result: refresh-safe location, shareable links like
//   #/triage/alert/ALT-1024   #/incidents/incident/INC-7
// ============================================================

import { useEffect, useRef } from 'react'
import { useSoc } from '@/store/soc-client'
import { hashFor, parseHash } from '@/lib/soc/deeplink'

export function useDeepLinks(): void {
  const view = useSoc((s) => s.view)
  const selectedAlertId = useSoc((s) => s.selectedAlertId)
  const selectedIncidentId = useSoc((s) => s.selectedIncidentId)

  const lastView = useRef<string>('')

  // ---- boot: apply the incoming link, then listen for back/forward ----
  useEffect(() => {
    const apply = (link: ReturnType<typeof parseHash>) => {
      const st = useSoc.getState()
      if (link) {
        if (st.view !== link.view) st.setView(link.view)
        // selections: set exactly what the link asks (null clears)
        if (link.alertId !== undefined && st.selectedAlertId !== link.alertId) st.selectAlert(link.alertId)
        else if (!link.alertId && st.selectedAlertId) st.selectAlert(null)
        if (link.incidentId !== undefined && st.selectedIncidentId !== link.incidentId) st.selectIncident(link.incidentId)
        else if (!link.incidentId && st.selectedIncidentId) st.selectIncident(null)
      } else {
        // bare URL — reset to the default workspace state
        if (st.view !== 'dashboard') st.setView('dashboard')
        if (st.selectedAlertId) st.selectAlert(null)
        if (st.selectedIncidentId) st.selectIncident(null)
      }
    }

    // 1) initial load — the shared link wins over the default view
    apply(parseHash(window.location.hash))
    lastView.current = useSoc.getState().view

    // 2) browser back / forward — the URL is the source of truth
    const onPop = () => apply(parseHash(window.location.hash))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // ---- store → URL ----
  // Selection segments only appear on the views that render them, so the
  // URL reads like a sentence: #/triage/alert/ALT-1024, #/incidents/incident/INC-7.
  useEffect(() => {
    const alertSeg = view === 'triage' ? selectedAlertId : null
    const incidentSeg = view === 'incidents' ? selectedIncidentId : null
    const want = hashFor(view, alertSeg, incidentSeg)
    if (window.location.hash === want) return
    const viewChanged = view !== lastView.current
    lastView.current = view
    try {
      if (viewChanged) window.history.pushState(null, '', want)
      else window.history.replaceState(null, '', want)
    } catch {
      /* file:// or exotic origins — deep links are best-effort */
    }
  }, [view, selectedAlertId, selectedIncidentId])
}
