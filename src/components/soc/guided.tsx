// CyberRange SOC — Guided mode, pinned (v88).
//
// WHY: Guided mode existed since v10 but was only reachable from the Alert
// Triage header — a single toggle hidden inside one module. v88 promotes it
// to a platform-wide control:
//   • GuidedPin   — the pinned chip in the app-shell header, visible on every
//     module (Home → Interview Room). Reads/writes the same persisted
//     profile flag (progress.guidedMode) through the same
//     act({ type: 'guided-mode' }) path, so the triage toggle, the header
//     pin and the bell notification all stay in sync.
//   • GuidedHint  — a per-module hint strip rendered by the shell above every
//     view. Each module gets one concrete, truthful pointer to how Guided
//     mode changes THAT module (copy anchored in the real features — KEV
//     prioritization, beacon anomaly flag, IR-Shell whoami, interview
//     rubric, …). When the pin is OFF the strip renders nothing anywhere:
//     exam conditions, trust your methodology.
// The hints map is Record<SocView, string> — adding a view without adding
// its guided hint is a compile error, so the pin can never silently miss a
// module again.
import { Lightbulb } from 'lucide-react'
import { useState } from 'react'
import { Switch } from '@/components/ui/switch'
import { useShallow } from 'zustand/react/shallow'
import { useSoc, type SocView } from '@/store/soc-client'
import { cn } from '@/lib/utils'

// One concrete Guided-mode pointer per module. Written against the real
// feature surface of each view (verified against the source, v88).
const GUIDED_HINTS: Record<SocView, string> = {
  home: 'Guided mode is on: the next-action card explains every recommendation and the 60-second tour is one click away. Flip the header pin off for exam conditions.',
  dashboard: 'Read the shift view left to right — queue pressure, SLA risk, streak — and let the handover card draft itself from what actually happened this shift.',
  triage: 'With Guided mode on, the Triage guide panel (below the queue header) expands every step — read → enrich → correlate → classify — with why-explanations and scoring notes.',
  incidents: 'Work by blast radius: contain before eradicate, and log every action while it happens — the case record is built from your activity, not memory.',
  coldcase: 'Cold cases reward patience: re-read the original evidence chain before opening new queries — old conclusions may not survive new context.',
  network: 'Hunt beacons, not volume: regular-interval flows to one destination outrank raw bandwidth, and the session anomaly flag marks the first conversations worth opening.',
  intel: 'Pivot from the highest-confidence indicator first — tagging an IOC feeds the watchlist and future alert matching automatically.',
  hunt: 'Start from a hypothesis, not a hunch: record what would confirm AND refute it, then let the seeded queue drive your first queries.',
  mail: 'Judge the headers before the body — spoofed From domains and mismatched return-paths are the tell, not the wording of the message.',
  detections: 'Tune the noisiest rule before writing a new one: precision beats coverage, and Sigma Lab tests logic against benign lookalikes.',
  sigma: 'Write rules against patterns you actually saw in the pool, then read the run report: matches confirm the logic, near-misses show what a field disagreement costs you.',
  vulns: 'Prioritize by exploitability in your context — KEV-listed and internet-exposed items jump the CVSS queue, and rescans refresh scores without closing items for you.',
  playbooks: 'Run a playbook end-to-end before adapting it: steps are graded, and add/remove amendments are versioned into the library.',
  terminal: 'The IR-Shell is read-only against the simulation: `help` lists the verbs, `whoami` shows your seat, and every query lands in the case record.',
  aar: 'Write the timeline before the root cause — facts first, interpretation second; the report assembles from closed cases and shift activity.',
  frameworks: 'Training a technique pre-selects L1 · Guided · Standard, and the field drills grade your answer before showing the teaching why.',
  training: 'A first run is already pre-set (L1 · Guided · Phishing · Standard) — start it in one click and read the why-explanation after each decision.',
  academy: 'Guided hints stay on in lessons and practice here; certification exams always run in exam conditions, whatever this pin says.',
  interview: 'Answer out loud, then compare with the model answer — guided mode shows the rubric before you grade yourself.',
  career: 'Set a goal role first: every “do this next” hint across the platform then serves that roadmap.',
  admin: 'Administration is operator surface, not a drill: validate scenario docs against the authored-subset schema before use, and rotate intel keys when the masked tail no longer matches the provider portal.',
  // v224 (PROFILE PAGE): the own-record surface — no investigation to
  // guide; the guided pointer names the honest reading of the numbers.
  profile: 'Your profile numbers come from the same graders as the Academy floor: lessons count when the knowledge check passed, exams when submitted and graded. The shared simulation floor (triage, incidents, hunts) is not per-user — the profile says so instead of inventing per-analyst counts.',
  // v70: legacy deep link — redirected to Training Lab before render; kept
  // so the Record stays exhaustive over SocView.
  investigations: 'Legacy deep link — Investigations now lives in the Training Lab, where Case Room holds the guided, server-graded cases.',
}

/** v88 — the pinned Guided-mode chip for the app-shell header. Mounted once,
 *  visible on every module; same persisted flag + action as the triage toggle. */
export function GuidedPin() {
  const { progress, act } = useSoc(useShallow((s) => ({ progress: s.progress, act: s.act })))
  const guided = progress?.guidedMode ?? true
  return (
    <div
      className="tip flex items-center gap-2 rounded-md border border-sd-line/60 bg-sd-surface/60 px-2.5 py-1.5"
      data-tip={guided
        ? 'Guided mode is ON — every module shows hints and why-explanations. Click the switch for exam conditions.'
        : 'Guided mode is OFF — exam conditions, no hints anywhere. Click the switch to turn coaching back on.'}
    >
      <Lightbulb className={cn('h-3.5 w-3.5', guided ? 'text-sd-mint' : 'text-sd-sec-dim')} />
      <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-sd-sec sm:inline">Guided</span>
      <Switch
        checked={guided}
        onCheckedChange={(v) => void act({ type: 'guided-mode', enabled: v })}
        aria-label="Pinned guided mode"
        className="h-6 w-10 data-[state=checked]:bg-sd-mint"
      />
    </div>
  )
}

/** v88 → v222 P1-1 SLIM STRIP — the per-module guided hint, rendered by the
 *  shell above every view. Self-subscribing: reads the same profile flag,
 *  renders null when the pin is OFF (exam conditions). v222: the hint box is
 *  now a ONE-LINE strip (10.5px, single row, py-1) — the full teaching text
 *  sits in the title tooltip and a click expands it in place, so the strip
 *  stops eating vertical space on every module while keeping every word
 *  one click away. */
export function GuidedHint({ view }: { view: SocView }) {
  const progress = useSoc((s) => s.progress)
  const [expanded, setExpanded] = useState(false)
  if (!(progress?.guidedMode ?? true)) return null
  return (
    <div data-testid="guided-hint" className="flex items-start gap-1.5 rounded-md border border-sd-mint/25 bg-sd-mint/[0.04] px-2.5 py-1">
      <Lightbulb className="mt-[3px] h-3 w-3 shrink-0 text-sd-mint" aria-hidden />
      <p
        className={cn('text-[10.5px] leading-normal text-sd-mint-text', !expanded && 'line-clamp-1')}
        title={GUIDED_HINTS[view]}
        onClick={() => setExpanded((v) => !v)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setExpanded((v) => !v) } }}
        aria-expanded={expanded}
      >
        {GUIDED_HINTS[view]}
      </p>
      <button
        onClick={() => setExpanded((v) => !v)}
        aria-label={expanded ? 'Collapse the guided hint' : 'Expand the guided hint'}
        className="ml-auto shrink-0 self-center rounded px-1 text-[9px] font-bold uppercase tracking-wider text-sd-mint-text hover:bg-sd-mint/10"
      >
        {expanded ? 'less' : 'more'}
      </button>
    </div>
  )
}
