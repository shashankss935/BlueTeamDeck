// v120 tests — the alert → investigation-type resolver: every catalog key
// resolves to a registered type, the stamp lands on built alerts, label
// fallbacks behave, track levels honor `alert.levels`, the two program
// types get their own tasks, and the variantKey/variantTell leak stays
// closed in both client paths (redactAlert + toPublicAlert).
import { describe, test, expect } from 'bun:test'
import { ALERT_TEMPLATES, buildAlert } from '../src/lib/soc/shared/templates'
import { TIERED_PATTERN_TEMPLATES } from '../src/lib/soc/shared/patterns-index'
// v120 (v89 correction): the resolver's catalog IS ALERT_TEMPLATES — the
// v104 merge dedupes first-listing-wins over the tiered corpus (729 unique since the v50x waves
// keys; unioning the tiered corpus back in double-counts its 358 keys).
const ALL_TEMPLATES = ALERT_TEMPLATES
import { TYPE_BY_KEY, TYPE_BY_LABEL, CATEGORY_DEFAULT, typeIdFor, typeIdsForKey, isTypeId } from '../src/lib/soc/training/type-map'
import { TRAINING_CATEGORIES } from '../src/lib/soc/training/types'
import {
  typeIdForAlert, lensForAlert, trackLevelsFor, trackLevelFor, practiceStepsFor,
} from '../src/lib/soc/training/methodology'
import { practiceStepsForLevel, trackStepsFor } from '../src/lib/soc/training/practice-tracks'
import { practiceTaskFor, isProgramType, type TaskAlert } from '../src/lib/soc/training/practice-tasks'
import { workedNotesFor, exampleFor, WORKED_EXAMPLES } from '../src/lib/soc/training/practice-examples'
import { redactAlert, type PlatformAlert } from '../src/lib/soc/store'
import { toPublicAlert, visibilityPolicy, type EngineAlert } from '../src/lib/soc/shared/ids'

// ---------- helpers ----------

describe('v120 resolver: full catalog coverage', () => {
  test('every one of the 729 template keys resolves to a REGISTERED type', () => {
    expect(ALL_TEMPLATES.length).toBe(1111) // wave 8: 923 + 188 severity-balance / modern SOC templates
    const unresolved: string[] = []
    for (const t of ALL_TEMPLATES) {
      const ty = typeIdFor(t.key, t.type, undefined)
      if (!isTypeId(ty)) unresolved.push(`${t.key} → ${ty}`)
    }
    expect(unresolved).toEqual([])
  })

  test('no map entry points at a missing type or a renamed key', () => {
    const keys = new Set(ALL_TEMPLATES.map((t) => t.key))
    for (const [k, ty] of Object.entries(TYPE_BY_KEY)) {
      expect(keys.has(k)).toBeTrue()      // the key exists in the catalog
      expect(isTypeId(ty)).toBeTrue()     // the target type is registered
    }
    for (const [label, ty] of Object.entries(TYPE_BY_LABEL)) {
      expect(isTypeId(ty)).toBeTrue()
      const [cat] = label.split('|')
      expect(Object.keys(CATEGORY_DEFAULT)).toContain(cat) // the category is known
    }
    for (const ty of Object.values(CATEGORY_DEFAULT)) expect(isTypeId(ty)).toBeTrue()
  })

  test('per-key decisions override the registry first-listing (spot checks)', () => {
    expect(typeIdFor('suspicious-powershell', undefined, undefined)).toBe('scripting')
    expect(typeIdFor('log-cleared', undefined, undefined)).toBe('impact')
    expect(typeIdFor('dns-tunneling', undefined, undefined)).toBe('c2')
    expect(typeIdFor('recon-tenant-enum', undefined, undefined)).toBe('recon')
    expect(typeIdFor('p3-hunt-unicorn-compound', undefined, undefined)).toBe('hunt-finding')
    expect(typeIdFor('p3-apt-timezone-artifact', undefined, undefined)).toBe('hunt-finding')
  })

  test('label + category fallback chain: label → category → safe default', () => {
    // label decides over the category default
    expect(typeIdFor(undefined, 'Ransomware', 'Endpoint Security')).toBe('ransomware')
    expect(typeIdFor(undefined, 'C2 Communication', 'Network Security')).toBe('c2')
    expect(typeIdFor(undefined, 'Password Spraying', 'Identity Security')).toBe('bruteforce')
    expect(typeIdFor(undefined, 'Detection Engineering', 'Vulnerability')).toBe('detection-engineering')
    // category default when the label is unknown
    expect(typeIdFor(undefined, 'Something New', 'Email Security')).toBe('phishing')
    expect(typeIdFor(undefined, undefined, 'Cloud Security')).toBe('cloud')
    // safe default when nothing is known
    expect(typeIdFor(undefined, undefined, undefined)).toBe('dns-network')
  })

  test('typeIdsForKey: primary first, then every other registry listing', () => {
    const ids = typeIdsForKey('suspicious-powershell', 'Suspicious PowerShell', 'Endpoint Security')
    expect(ids[0]).toBe('scripting')
    expect(new Set(ids).size).toBe(ids.length)
    for (const ty of ids) expect(isTypeId(ty)).toBeTrue()
  })

  test('the catalog is internally consistent (templateKeys → type ids)', () => {
    for (const c of TRAINING_CATEGORIES) {
      for (const k of c.templateKeys) {
        expect(ALL_TEMPLATES.some((t) => t.key === k)).toBeTrue()
      }
    }
  })
})

describe('v120 stamp: buildAlert carries type + levels', () => {
  test('every built alert has a registered investigationType and valid levels', () => {
    const bad: string[] = []
    const LVL = ['L1', 'L2', 'L3']
    for (const t of ALERT_TEMPLATES) {
      const a = buildAlert(t)
      if (!isTypeId(a.investigationType)) bad.push(`${t.key} → ${String(a.investigationType)}`)
      const lv = a.levels ?? []
      if (!lv.length || !lv.every((x) => LVL.includes(x)) || new Set(lv).size !== lv.length) {
        bad.push(`${t.key} levels ${lv.join(',')}`)
      }
    }
    expect(bad).toEqual([])
  })

  test('the stamp matches the resolver exactly (determinism)', () => {
    // Dec-12: sample the union (live pool + tiered corpus) — indices into
    // ALERT_TEMPLATES alone stopped at 251 after the catalogue split.
    for (const t of [ALERT_TEMPLATES[0]!, ALERT_TEMPLATES[100]!, ALL_TEMPLATES[300]!, ALL_TEMPLATES[608]!]) {
      const a = buildAlert(t)
      // buildAlert resolves with the template meta's category; the built
      // alert carries that category, so parity is checkable end to end
      expect(a.investigationType).toBe(typeIdFor(t.key, t.type, a.category))
    }
  })
})

describe('v120 typeIdForAlert + lens + track levels', () => {
  const live = ALERT_TEMPLATES.find((t) => t.key === 'phishing-attachment')!
  const stamped = buildAlert(live)

  test('stamp wins; example category; templateKey fallback', () => {
    expect(typeIdForAlert(stamped)).toBe(stamped.investigationType)
    // a worked example carries the type id AS its category
    expect(typeIdForAlert({ id: 'X', title: 't', category: 'hunt-finding' })).toBe('hunt-finding')
    // nothing stamped: falls back through the label tables
    expect(typeIdForAlert({ id: 'X', title: 't', category: 'Endpoint Security', type: 'Ransomware' })).toBe('ransomware')
    expect(typeIdForAlert({ id: 'X', title: 't', templateKey: 'dns-tunneling' })).toBe('c2')
  })

  test('lensForAlert resolves a live alert to its REAL lens, never the generic fallback', () => {
    const lens = lensForAlert(stamped)
    expect(lens.id).toBe(stamped.investigationType)
    expect(lens.signals.length).toBeGreaterThanOrEqual(2)
    // unknown type → generic fallback still renders a valid card
    const unknown = lensForAlert({ id: 'X', title: 't', category: 'does-not-exist' })
    expect(unknown.id).toBe('dns-network') // CATEGORY_DEFAULT-free → safe default
  })

  test('trackLevelsFor honors alert.levels, sorted low→high; defaults to the lens level', () => {
    expect(trackLevelsFor({ id: 'X', title: 't', category: 'phishing', levels: ['L3', 'L1'] })).toEqual(['L1', 'L3'])
    expect(trackLevelsFor({ id: 'X', title: 't', category: 'phishing', levels: [] })).toEqual(['L1']) // lens level
    expect(trackLevelsFor({ id: 'X', title: 't', category: 'impact' })).toEqual(['L3'])
  })

  test('trackLevelFor: requested level when suited, else the lowest suited', () => {
    const a = { id: 'X', title: 't', category: 'phishing', levels: ['L1', 'L2'] } as TaskAlert
    expect(trackLevelFor(a, 'L2')).toBe('L2')   // asked and suits → L2
    expect(trackLevelFor(a, 'L3')).toBe('L1')   // L3 not suited → lowest suited
    expect(trackLevelFor(a)).toBe('L1')
    expect(trackLevelFor(a, 'all')).toBe('L1')
  })

  test('practiceStepsForLevel walks the CHOSEN track, not just the lens level', () => {
    const a = { id: 'X', title: 't', category: 'phishing', levels: ['L1', 'L2', 'L3'] } as TaskAlert
    expect(practiceStepsForLevel(a, 'L1')).toHaveLength(5)
    expect(practiceStepsForLevel(a, 'L2')).toHaveLength(7)
    expect(practiceStepsForLevel(a, 'L3')).toHaveLength(9)
    // no levels → the lens level's track
    const b = { id: 'Y', title: 't', category: 'impact' } as TaskAlert
    expect(practiceStepsForLevel(b)).toHaveLength(9)
    // v114 parity for a plain L2 lens
    expect(practiceStepsForLevel({ id: 'Z', title: 't', category: 'c2' } as TaskAlert).map((s) => s.stepId))
      .toEqual(practiceStepsFor({ id: 'Z', title: 't', category: 'c2' } as TaskAlert).map((s) => s.stepId))
  })
})

describe('v120 program types (detection-engineering, hunt-finding)', () => {
  const de: TaskAlert = { id: 'ALR-DE-1', title: 'Rule storm: 400 fires overnight from one fleet', category: 'detection-engineering', source: 'Detection Engineering · Metrics', severity: 'Medium', hostname: 'rule-1337' }
  const hf: TaskAlert = { id: 'ALR-HF-1', title: 'Hunt result: hypothesis refuted, coverage gap found', category: 'hunt-finding', source: 'Threat Hunting · Program', severity: 'High', entities: [{ value: 'crowdstrike-falcon', type: 'dataset' }] }

  test('both program types are L3 lenses with real signals', () => {
    expect(isProgramType('detection-engineering')).toBeTrue()
    expect(isProgramType('hunt-finding')).toBeTrue()
    expect(isProgramType('phishing')).toBeFalse()
    expect(lensForAlert(de).level).toBe('L3')
    expect(lensForAlert(hf).level).toBe('L3')
  })

  test('program steps replace the generic step content (the subject is a rule/hypothesis)', () => {
    const plan = practiceStepsForLevel(de)
    expect(plan).toHaveLength(9)
    expect(plan[0].what).toContain(de.title) // read interpolates the real title
    const enrich = practiceStepsForLevel(hf)[1]
    expect(enrich.how.length).toBeGreaterThan(20)
  })

  test('program tasks: enrich + correlate + decide are program-specific', () => {
    const deLens = lensForAlert(de)
    const dePlan = practiceStepsForLevel(de)
    const en = practiceTaskFor(de, dePlan[1], deLens)
    expect(en.options?.map((o) => o.id)).toContain('en-rule')
    expect(en.options?.map((o) => o.id)).toContain('en-pop')
    const co = practiceTaskFor(de, dePlan[2], deLens)
    expect(co.options?.map((o) => o.id)).toContain('co-pop')

    const hfLens = lensForAlert(hf)
    const hfPlan = practiceStepsForLevel(hf)
    const hfEn = practiceTaskFor(hf, hfPlan[1], hfLens)
    expect(hfEn.options?.map((o) => o.id)).toContain('en-hyp')
    expect(hfEn.options?.map((o) => o.id)).toContain('en-cov')
    const hfCo = practiceTaskFor(hf, hfPlan[2], hfLens)
    expect(hfCo.options?.map((o) => o.id)).toContain('hu-cov')
  })

  test('worked examples exist for both program types with L3 track notes', () => {
    const deEx = exampleFor('detection-engineering')
    const hfEx = exampleFor('hunt-finding')
    expect(deEx && hfEx).toBeTruthy()
    const notes = workedNotesFor(deEx!, 'L3')
    expect(Object.keys(notes).sort()).toEqual(trackStepsFor('L3').map((s) => s.id).sort())
    expect(WORKED_EXAMPLES.filter((e) => isProgramType(e.typeId))).toHaveLength(2)
  })
})

describe('v120 leak fix: variantKey/variantTell never reach the client', () => {
  // pick a template that HAS variants applied (the spread at build time)
  const withVariant = ALERT_TEMPLATES.map((t) => buildAlert(t)).find((a) => a.variantKey && a.variantTell) as EngineAlert | undefined

  function asPlatform(a: EngineAlert): PlatformAlert {
    const p = a as unknown as PlatformAlert
    p.status = 'New'; p.triageNotes = []; p.timeline = []; p.viewedTabs = []
    p.peerOpened = false; p.checklistDone = []; p.containment = []
    return p
  }

  test('variantKey embeds the hidden templateKey — both must be ALWAYS-hidden', () => {
    expect(withVariant).toBeTruthy()
    expect(withVariant!.variantKey).toContain('#')
  })

  test('redactAlert strips variantKey/variantTell (classified AND unclassified)', () => {
    if (!withVariant) return
    const full = asPlatform(withVariant)
    const pre = redactAlert({ ...full, classification: undefined })
    expect(pre.templateKey).toBeUndefined()
    expect(pre.variantKey).toBeUndefined()
    expect(pre.variantTell).toBeUndefined()
    expect(pre.groundTruth).toBeUndefined()
    const post = redactAlert({ ...full, classification: 'True Positive' })
    expect(post.variantKey).toBeUndefined()  // variant material stays hidden even post-classification
    expect(post.variantTell).toBeUndefined()
  })

  test('toPublicAlert (socket path) also strips them, under every policy', () => {
    if (!withVariant) return
    for (const d of ['training', 'interview'] as const) {
      const pub = toPublicAlert(withVariant, visibilityPolicy(d))
      expect(pub).not.toHaveProperty('templateKey')
      expect((pub as Record<string, unknown>).variantKey).toBeUndefined()
      expect((pub as Record<string, unknown>).variantTell).toBeUndefined()
    }
  })
})
