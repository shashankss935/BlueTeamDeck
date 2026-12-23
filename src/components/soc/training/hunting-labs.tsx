// v195 — hunting labs panel: "practice in REAL data — no build required".
// The complement of the homelab bridge: homelab = build it yourself;
// hunting labs = hunt in the community's free real-world datasets. Each
// card teaches HOW TO COMPLETE the lab (build order, done-when, resume
// line) — the cards' marketing copy is not enough to learn from.
// v195: level-organized. The labs are grouped into the platform's own
// L1/L2/L3 ladder so a trainee picks their tier and gets a master-SOC
// path: every domain of SOC work (alert ops, DFIR, hunting, malware,
// detection engineering, cloud, adversary emulation) covered by a
// verified free external lab, each with how-to-complete steps.
// v195 advance: the path is now PROGRESS-TRACKED like the platform's own
// level tracks — mark a lab done when its done-when is met, watch the
// tier progress bar fill, earn XP per lab and a one-time bonus for
// finishing a whole tier path. Same LabProgress store, same event bus,
// same notification channel as every other lab module.
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  HuntingLab,
  MASTER_PATH,
  DOMAIN_LABEL,
  masterPathFor,
} from "@/lib/soc/shared/hunting-labs";
import {
  LabProgress,
  emptyLabProgress,
  loadLabProgress,
  saveLabProgress,
} from "@/lib/soc/training/module-lessons";
import { useSoc } from "@/store/soc-client";
import { cn } from "@/lib/utils";
import {
  Compass,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  ShieldAlert,
  Clock,
  AlertTriangle,
  Play,
  GraduationCap,
  Award,
} from "lucide-react";

type Tier = HuntingLab["tier"];

const TIER_TONE: Record<Tier, string> = {
  L1: "text-sd-mint-text",
  L2: "text-sd-cobalt-text",
  L3: "text-sd-cobalt-fixed-text",
};

const TIER_CARD: Record<Tier, string> = {
  L1: "border-sd-mint/30 bg-sd-mint/10 text-sd-mint-text",
  L2: "border-sd-cobalt/30 bg-sd-cobalt/10 text-sd-cobalt-text",
  L3: "border-sd-cobalt/30 bg-sd-cobalt/10 text-sd-cobalt-fixed-text",
};

const TIER_BAR: Record<Tier, string> = {
  L1: "bg-sd-mint",
  L2: "bg-sd-cobalt-deep",
  L3: "bg-sd-cobalt-mid",
};

const TIER_NAME: Record<Tier, string> = {
  L1: "L1 · Follow the steps",
  L2: "L2 · Work the case",
  L3: "L3 · Own the outcome",
};

/** XP per lab, tuned to the level-track ladder (5/8/12 per step, 25/40/60
 *  bonus) — one lab is one track's worth of work. */
const HUNT_XP: Record<Tier, number> = { L1: 20, L2: 32, L3: 48 };
const HUNT_PATH_BONUS: Record<Tier, number> = { L1: 40, L2: 64, L3: 96 };

function HuntingLabCard({
  lab,
  n,
  done,
  onMarkDone,
}: {
  lab: HuntingLab;
  n?: number;
  done: boolean;
  onMarkDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const stopped =
    lab.status === "workaround" || lab.status === "verified-remote";
  return (
    <div
      className={cn(
        "g-well rounded-lg border",
        done ? "border-sd-mint/30" : "border-sd-line",
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left"
        aria-expanded={open}
      >
        {n ? (
          <span
            className={cn(
              "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[9px] font-bold",
              done
                ? "border-sd-mint/40 bg-sd-mint/15 text-sd-mint-text"
                : "border-sd-line-soft bg-sd-surface text-sd-sec",
            )}
          >
            {done ? <CheckCircle2 className="h-2.5 w-2.5" /> : n}
          </span>
        ) : (
          <Compass className="h-3.5 w-3.5 shrink-0 text-sd-cobalt-fixed-text/80" />
        )}
        <span
          className={cn(
            "text-[12px] font-semibold",
            done ? "text-sd-mint-wash/80" : "text-sd-ink",
          )}
        >
          {lab.title}
        </span>
        <span className="rounded bg-sd-line px-1.5 py-0.5 text-[9px] font-bold text-sd-sec">
          {lab.skill}
        </span>
        <span className="hidden rounded border border-sd-line-soft bg-sd-surface/60 px-1.5 py-0.5 text-[9px] text-sd-sec-mid sm:inline">
          {DOMAIN_LABEL[lab.domain]}
        </span>
        <span
          className={cn("font-mono text-[9px] font-bold", TIER_TONE[lab.tier])}
        >
          {lab.tier}
        </span>
        {stopped ? (
          <span
            className="flex items-center gap-1 rounded border border-sd-sevhigh-btn-yellow/30 bg-sd-sevhigh-btn-yellow/10 px-1.5 py-0.5 text-[9px] font-bold text-sd-sevhigh/90"
            title={lab.statusNote}
          >
            <AlertTriangle className="h-2.5 w-2.5" />
            {lab.status === "workaround" ? "route change" : "check site"}
          </span>
        ) : null}
        {done ? (
          <span className="flex items-center gap-1 rounded border border-sd-mint/30 bg-sd-mint/10 px-1.5 py-0.5 text-[9px] font-bold text-sd-mint-text">
            <Award className="h-2.5 w-2.5" />
            done
          </span>
        ) : null}
        <span className="ml-auto flex items-center gap-1 font-mono text-[9px] text-sd-sec-mid">
          <Clock className="h-2.5 w-2.5" />~{lab.estHours}h
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
          />
        </span>
      </button>
      {open ? (
        <div className="space-y-2 border-t border-sd-line/80 px-3 py-2.5">
          {stopped ? (
            <div className="flex items-start gap-1.5 rounded border border-sd-sevhigh-btn-yellow/25 bg-sd-sevhigh-btn-yellow/5 px-2 py-1.5 text-[10px] leading-snug text-sd-sevhigh-text/80">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              <span>{lab.statusNote}</span>
            </div>
          ) : null}
          <div>
            <div className="mb-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">
              You&apos;ll practise
            </div>
            <div className="flex flex-wrap gap-1">
              {lab.practice.map((p, i) => (
                <span
                  key={i}
                  className="flex items-center gap-1 rounded border border-sd-line bg-sd-surface/70 px-1.5 py-0.5 text-[9px] text-sd-sec"
                >
                  <CheckCircle2 className="h-2.5 w-2.5 text-sd-mint" />
                  {p}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-0.5 text-[9px] font-bold uppercase tracking-wider text-sd-sec-mid">
              How to complete it
            </div>
            <ol className="list-decimal space-y-0.5 pl-4 text-[10px] leading-snug text-sd-sec">
              {lab.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
          <div className="rounded border border-sd-mint/20 bg-sd-mint/5 px-2 py-1.5 text-[10px] leading-snug text-sd-sec-strong">
            <CheckCircle2 className="mr-1 inline h-3 w-3 text-sd-mint" />
            <span className="font-bold text-sd-mint-text/90">
              Done when
            </span>{" "}
            {lab.doneWhen}
          </div>
          <div className="text-[10px] italic leading-snug text-sd-sec-mid">
            Resume line:{" "}
            <span className="text-sd-sec">
              &ldquo;{lab.resumeLine}&rdquo;
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded border border-sd-cobalt-deep/25 bg-sd-cobalt-deep/10 px-2 py-1.5 text-[10px] leading-snug text-sd-cobalt-wash-2/90">
            <Play className="h-3 w-3 shrink-0 fill-current text-sd-sevhigh" />
            <span>
              <span className="font-bold">Start with:</span> {lab.firstCase}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <a
              href={lab.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 rounded border border-sd-cobalt-deep/30 bg-sd-cobalt-deep/10 px-2 py-1 text-[10px] font-semibold text-sd-cobalt-fixed-text hover:bg-sd-cobalt-deep/20"
            >
              <ExternalLink className="h-3 w-3" />
              {lab.url.replace(/^https?:\/\//, "").slice(0, 32)}
            </a>
            <span className="text-[10px] leading-snug text-sd-sec-mid">
              {lab.freeForm}
            </span>
          </div>
          {/* mark-done — the platform contract: tick it only when the
              done-when is genuinely met; the tick is what pays the XP */}
          <button
            type="button"
            onClick={onMarkDone}
            disabled={done}
            className={cn(
              "flex w-full items-center justify-center gap-1.5 rounded border px-2 py-1.5 text-[10px] font-bold transition-colors",
              done
                ? "cursor-default border-sd-mint/30 bg-sd-mint/10 text-sd-mint-text"
                : "border-sd-mint/30 bg-sd-mint/5 text-sd-mint-text/90 hover:bg-sd-mint/15",
            )}
            title={
              done
                ? "Already completed — XP awarded"
                : "Tick only when the done-when is met"
            }
          >
            <CheckCircle2 className="h-3 w-3" />
            {done
              ? `Completed · +${HUNT_XP[lab.tier]} XP`
              : `Mark done · +${HUNT_XP[lab.tier]} XP`}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Training-lab panel: real-world free hunting labs, taught as
 *  completions (not just links), organized into the platform's L1/L2/L3
 *  ladder — pick your tier, walk the master-SOC path, tick labs off as
 *  their done-whens are met. Sits next to the homelab bridge. */
export function HuntingLabsPanel() {
  const [tier, setTier] = useState<Tier>("L1");
  const [progress, setProgress] = useState<LabProgress>(emptyLabProgress);
  const pushNotif = useSoc((s) => s.pushNotif);

  // reload on the shared progress bus — same contract as the level tracks
  useEffect(() => {
    const reload = () => setProgress(loadLabProgress());
    reload();
    window.addEventListener("soc-lab-progress", reload);
    return () => window.removeEventListener("soc-lab-progress", reload);
  }, []);

  function mutate(fn: (p: LabProgress) => LabProgress) {
    const next = fn(loadLabProgress());
    saveLabProgress(next);
    setProgress(next);
    window.dispatchEvent(new Event("soc-lab-progress"));
  }

  function markDone(lab: HuntingLab) {
    if (progress.hunts[lab.id]) return;
    const xp = HUNT_XP[lab.tier];
    mutate((cur) => ({
      ...cur,
      hunts: { ...cur.hunts, [lab.id]: true },
      xp: cur.xp + xp,
    }));
    pushNotif(
      "ok",
      `${lab.title} complete`,
      `+${xp} XP · ${lab.doneWhen.slice(0, 80)}…`,
    );
    // tier-path bonuses fire once per tier — for EVERY tier whose path
    // contains this lab (a lab can sit in two paths, e.g. DFIR Report in
    // both L1 and L2; completing it counts wherever it appears).
    const after = loadLabProgress();
    (["L1", "L2", "L3"] as Tier[]).forEach((t) => {
      const ids = MASTER_PATH[t].labIds;
      if (!ids.includes(lab.id)) return;
      const allDone = ids.every((id) => after.hunts[id]);
      if (allDone && !after.huntPathDone[t]) {
        const bonus = HUNT_PATH_BONUS[t];
        mutate((cur) => ({
          ...cur,
          huntPathDone: { ...cur.huntPathDone, [t]: true },
          xp: cur.xp + bonus,
        }));
        pushNotif(
          "achievement",
          `${TIER_NAME[t]} hunting path complete`,
          `+${bonus} XP bonus — every lab in the ${t} path walked end to end.`,
        );
      }
    });
  }

  const path = useMemo(() => masterPathFor(tier), [tier]);
  const doneCount = path.filter((l) => progress.hunts[l.id]).length;
  const pathComplete = doneCount >= path.length;
  const totalDone = Object.values(progress.hunts).length;
  const masterComplete = (["L1", "L2", "L3"] as Tier[]).every(
    (t) => progress.huntPathDone[t],
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-sd-sec-mid">
          <GraduationCap className="mr-1 inline h-3 w-3" />
          Master-SOC path — 11 verified free labs across every domain
        </span>
        <span className="rounded bg-sd-line/80 px-1.5 py-0.5 text-[9px] text-sd-sec-mid">
          all free tiers · every lab verified Dec 2026
        </span>
        <span className="ml-auto flex items-center gap-1 rounded border border-sd-line-soft bg-sd-surface/60 px-1.5 py-0.5 font-mono text-[9px] text-sd-sec">
          <Award className="h-2.5 w-2.5 text-sd-sevhigh" />
          {totalDone}/11 labs · {progress.xp} XP
        </span>
      </div>
      <p className="text-[10px] leading-snug text-sd-sec-mid">
        The homelab builds make the tools real; these public labs make the
        THREAT real. Pick your level and walk the whole path — alert queues,
        real intrusions, real malware traffic, ATT&amp;CK validation, cloud
        misconfigurations — each card is a complete how-to-finish-it walkthrough
        on genuine data you can put on a CV. Tick a lab only when its done-when
        is genuinely met: that tick is what pays the XP and fills the path.
      </p>
      {/* tier picker — mirrors the platform's own ladder, now with per-tier progress */}
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
        {(["L1", "L2", "L3"] as Tier[]).map((t) => {
          const labs = masterPathFor(t);
          const done = labs.filter((l) => progress.hunts[l.id]).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTier(t)}
              className={cn(
                "rounded border px-2.5 py-1.5 text-left transition-colors",
                tier === t
                  ? TIER_CARD[t]
                  : "border-sd-line bg-sd-surface/60 text-sd-sec-mid hover:border-sd-line-soft hover:text-sd-sec-strong",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold">{TIER_NAME[t]}</span>
                <span className="font-mono text-[9px] opacity-70">
                  {done}/{labs.length}
                </span>
              </div>
              <div className="text-[9px] leading-snug opacity-80">
                {MASTER_PATH[t].labIds.length} labs · {MASTER_PATH[t].blurb}
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-sd-line">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    TIER_BAR[t],
                  )}
                  style={{ width: `${(done / labs.length) * 100}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
      {/* the active path */}
      <div className="space-y-1.5">
        {path.map((l, i) => (
          <HuntingLabCard
            key={l.id}
            lab={l}
            n={i + 1}
            done={Boolean(progress.hunts[l.id])}
            onMarkDone={() => markDone(l)}
          />
        ))}
      </div>
      {pathComplete ? (
        <div className="flex items-center gap-2 rounded border border-sd-mint/30 bg-sd-mint/10 px-2.5 py-2 text-[10px] leading-snug text-sd-mint-wash">
          <Award className="h-3.5 w-3.5 shrink-0 text-sd-mint" />
          <span>
            <span className="font-bold">
              {TIER_NAME[tier]} — path complete.
            </span>{" "}
            {masterComplete
              ? "All three tiers done: every domain of SOC work proven on real data. That is the master-SOC path, end to end."
              : `Bonus paid. The next tier's path is already unlocked — switch above and keep walking.`}
          </span>
        </div>
      ) : null}
      <p className="flex items-start gap-1.5 rounded border border-sd-sevhigh-btn-yellow/25 bg-sd-sevhigh-btn-yellow/5 px-2.5 py-1.5 text-[10px] leading-snug text-sd-sevhigh-text/80">
        <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
        These labs contain real attacker traffic — study it, never reuse its
        tooling outside your own lab. Sites&apos; free tiers verified December
        2026; pricing and availability can change — check each site before
        relying on it.
      </p>
    </div>
  );
}
