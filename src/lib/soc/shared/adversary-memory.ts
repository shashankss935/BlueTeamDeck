// ============================================================
// CyberRange SOC — v52: adversary campaign memory (pure model)
//
// The engine remembers the infrastructure behind every campaign
// it stages (extIP + domain pair). When an adversary RETURNS, the
// new campaign reuses that infrastructure and carries an analyst-
// visible annotation — so link analysis builds a true multi-day
// campaign picture: the same IP/domain links old and new alerts,
// and the entity rail shows the relationship history.
//
// Pure + deterministic: persistence (memory.json) lives in the
// engine; this module only transforms state. Tests drive it
// directly.
// ============================================================

export interface AdversaryEncounter {
  at: string          // ISO — when the encounter was staged
  chainId: string     // CHAIN-… / RETURN-… (the platform groups on this)
  label: string       // chain label (campaign story name)
  techniques: string[] // MITRE ids exercised (for the note)
}

export interface Adversary {
  id: string            // memoryKey(extIP, domain)
  extIP: string
  domain: string
  firstSeen: string     // ISO
  lastSeen: string      // ISO
  encounters: AdversaryEncounter[]
}

export interface AdversaryMemory {
  version: 1
  adversaries: Adversary[]
}

export const MEMORY_VERSION = 1
export const MAX_ADVERSARIES = 12
export const MAX_ENCOUNTERS = 20
/** v60 P1.7: global budget across the whole memory file — belt and braces
 *  on top of the per-adversary / per-pool caps. When the budget is hit, the
 *  OLDEST encounters (least-recently-active adversary first) rotate out. */
export const TOTAL_ENCOUNTERS_CAP = 500

export function memoryKey(extIP: string, domain: string): string {
  return `${extIP}|${domain}`
}

export function emptyMemory(): AdversaryMemory {
  return { version: MEMORY_VERSION, adversaries: [] }
}

function isoMin(a: string, b: string): string {
  return a <= b ? a : b
}

/** Record one staged campaign against an infrastructure pair. Mutates and
 *  returns the same memory (engine-friendly); keyed by extIP+domain so the
 *  SAME attacker keeps ONE timeline regardless of which chain returns. */
export function rememberEncounter(
  mem: AdversaryMemory,
  input: { extIP: string; domain: string; at?: string; chainId: string; label: string; mitreIds?: string[] },
): AdversaryMemory {
  const at = input.at ?? new Date().toISOString()
  const id = memoryKey(input.extIP, input.domain)
  let adv = mem.adversaries.find((a) => a.id === id)
  if (!adv) {
    adv = { id, extIP: input.extIP, domain: input.domain, firstSeen: at, lastSeen: at, encounters: [] }
    mem.adversaries.push(adv)
  }
  adv.lastSeen = at > adv.lastSeen ? at : adv.lastSeen
  adv.firstSeen = isoMin(adv.firstSeen, at)
  adv.encounters.push({ at, chainId: input.chainId, label: input.label, techniques: (input.mitreIds ?? []).slice(0, 6) })
  if (adv.encounters.length > MAX_ENCOUNTERS) adv.encounters.splice(0, adv.encounters.length - MAX_ENCOUNTERS)
  // capacity: keep the 12 most recently active adversaries (the ones an
  // analyst would plausibly see again); evict the stale tail
  if (mem.adversaries.length > MAX_ADVERSARIES) {
    mem.adversaries.sort((a, b) => (a.lastSeen < b.lastSeen ? 1 : -1))
    mem.adversaries.length = MAX_ADVERSARIES
  }
  // v60 P1.7: global encounter budget — rotate the oldest encounters out
  let total = mem.adversaries.reduce((n, a) => n + a.encounters.length, 0)
  if (total > TOTAL_ENCOUNTERS_CAP) {
    const oldestFirst = [...mem.adversaries].sort((a, b) => (a.lastSeen > b.lastSeen ? 1 : -1))
    for (const a of oldestFirst) {
      while (total > TOTAL_ENCOUNTERS_CAP && a.encounters.length) {
        a.encounters.shift()
        total -= 1
      }
      if (total <= TOTAL_ENCOUNTERS_CAP) break
    }
    // drop adversaries left with no encounters at all
    mem.adversaries = mem.adversaries.filter((a) => a.encounters.length > 0)
  }
  return mem
}

export interface ReturningPick {
  adversary: Adversary
  encounterNumber: number   // the NEXT encounter's 1-based number
  daysSinceFirst: number
  hoursSinceLast: number
  previousTechniques: string[]
}

/** Pick an adversary worth resurrecting: idle for at least minAgeMs (they
 *  "went quiet" — a returning actor reappears after a pause), most recently
 *  active first so the multi-day span stays humanly plausible. */
export function pickReturningAdversary(mem: AdversaryMemory, nowMs = Date.now(), minAgeMs = 10 * 60_000): ReturningPick | null {
  const candidates = mem.adversaries
    .filter((a) => nowMs - Date.parse(a.lastSeen) >= minAgeMs)
    .sort((a, b) => (a.lastSeen < b.lastSeen ? 1 : -1))
  const adv = candidates[0]
  if (!adv) return null
  const first = Date.parse(adv.firstSeen)
  const last = Date.parse(adv.lastSeen)
  return {
    adversary: adv,
    encounterNumber: adv.encounters.length + 1,
    daysSinceFirst: Math.max(0, Math.round((nowMs - first) / 86_400_000)),
    hoursSinceLast: Math.max(0, Math.round((nowMs - last) / 3_600_000)),
    previousTechniques: Array.from(new Set(adv.encounters.flatMap((e) => e.techniques))).slice(0, 4),
  }
}

/** The analyst-visible annotation appended to every alert of a returning
 *  campaign — honest, grounded in the recorded memory, no verdict content. */
export function memoryNote(sel: NonNullable<ReturnType<typeof pickReturningAdversary>>, nowMs = Date.now()): string {
  const { adversary: a, encounterNumber, daysSinceFirst, hoursSinceLast, previousTechniques } = sel
  const span = daysSinceFirst >= 1 ? `${daysSinceFirst} day${daysSinceFirst === 1 ? '' : 's'}` : `${Math.max(1, Math.round((nowMs - Date.parse(a.firstSeen)) / 3_600_000))} hours`
  const idle = hoursSinceLast >= 1 ? `${hoursSinceLast}h` : `${Math.max(1, Math.round((nowMs - Date.parse(a.lastSeen)) / 60_000))} min`
  const tech = previousTechniques.length ? ` Previously exercised: ${previousTechniques.join(', ')}.` : ''
  return `INFRASTRUCTURE MATCH: ${a.extIP} / ${a.domain} was observed in this environment before — encounter ${encounterNumber} across a ${span} span, after ~${idle} quiet.${tech} Correlate with the earlier campaign before triaging.`
}
