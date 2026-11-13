// ============================================================
// CyberRange SOC — Academy 2026 currency upgrade · DET-401
// (Detection Engineering & Threat Content)
//
// Researched Nov 2026 against primary sources: ATT&CK v18
// (attack.mitre.org, Oct 28 2025 — Detection Strategies and
// Analytics replace technique detections, Data Sources
// deprecated, Data Components v2.0 with named log sources,
// Mutable Elements on analytics; live strategy pages DET0455
// and DET0684), the FBI IC3 FLASH update on Kimsuky quishing
// (Jan 8 2026), Microsoft Digital Defense Report phishing and
// AI-misuse numbers, Proofpoint quishing reporting, YARA-X 1.0
// stable (VirusTotal, Jun 4 2025), SigmaHQ's 3,000+ rule
// corpus, the ECS/OpenTelemetry convergence, and the Suricata
// 8.x line. Sources are listed at the bottom.
// ============================================================
import type { TrackLesson } from '../academy-types'
import type { QuizBankEntry } from '../academy-quiz-types'
import type { TrackUpgrade } from './types'
import type { TrainingSelection } from '../training/types'

const lab = (
  level: TrainingSelection['level'],
  mode: TrainingSelection['mode'],
  categories: string[],
  difficulty: TrainingSelection['difficulty'],
  length: TrainingSelection['length'],
  pathId?: string,
): TrainingSelection => ({ level, mode, categories, difficulty, length, skills: [], pathId })

export const DET401_UPGRADE: TrackUpgrade = {
  trackCode: 'DET-401',

  // --------------------------------------------------------
  // 2026 reality checks — one per existing DET-401 lesson
  // --------------------------------------------------------
  currency: {
    'det-01': {
      h: '2026 reality check',
      md: `ATT&CK v18 (October 28, 2025) gives your spec stage a public reference artifact: **Detection Strategies** — 691 in Enterprise at release — now carry the detection content that used to live on technique pages, each stating the behavior, the log sources and the analytics that implement it. Your lifecycle discipline does not shrink; it gains an upstream input: a published strategy is a pre-written spec you adapt, cite and test against instead of drafting from a blank page. Keep every stage — the FP column, the shadow week, the retirement memo — and update registry entries to cite strategy ids (DET0455, not just T1059.001) so review, coverage mapping and retirement all speak the same language as the source.`,
    },
    'det-02': {
      h: '2026 reality check',
      md: `v18 retires the vocabulary your coverage map was built on: **Data Sources are deprecated**, and log sources now hang off **Data Components (v2.0)** with names like *wineventlog:security* — more precise than the old "Windows Event Log" umbrella. The logging-level ladder and the three coverage zones are unchanged; the map's keys are not. Budget a remap sprint: translate every zone count and data-source requirement to the new component/log-source rows (the PowerShell strategy alone lists three), and re-cut your requirements documents — "Sysmon Event 1 with command line" becomes a component-qualified row a platform team can implement and a coverage dashboard can watch. Zone-two enumeration starts from the new structure, not the deprecated list.`,
    },
    'det-03': {
      h: '2026 reality check',
      md: `Two ecosystem facts reshape authoring economics. **SigmaHQ now carries 3,000+ rules**, so the first move for any common technique is convert-then-adapt, not author-from-scratch — and the review discipline (endswith over contains, trigger-plus-facet selections, per-backend diffs) is exactly what separates an adapted rule from a blindly imported one. Meanwhile v18's **Detection Strategies and Analytics** are the upstream logic Sigma rules increasingly mirror: when you tag, carry both the T-number and, where one exists, the strategy id, and treat a published strategy's structure (behavior alternatives as selections) as the reference shape. Portability is still a test result — the formats around Sigma moved; the YAML discipline did not.`,
    },
    'det-04': {
      h: '2026 reality check',
      md: `Your repo now owns a dependency the maintainers change annually: ATT&CK itself. v18 (October 28, 2025) replaced technique detections with **691 Detection Strategies and 1,739 Analytics** and deprecated Data Sources — any CI stage or pipeline that parses ATT&CK objects needs a migration PR, versioned like every other schema change. Add the checks this era demands: a lint rule validating tag formats (T-numbers plus DET/AN ids), a pinned ATT&CK version field per rule so October upgrades are explicit, and drift alerts on upstream object churn. The console-edit, canary and negative-test disciplines stand — the point of detection-as-code was always that upstream change reaches your rules through review, not through silence.`,
    },
    'det-05': {
      h: '2026 reality check',
      md: `The biggest YARA news in a decade shipped June 4, 2025: **YARA-X 1.0 reached stable** (VirusTotal's Rust rewrite — faster scanning, stricter and earlier syntax errors, a growing module set). The craft lessons hold — independent structural traits, MZ gates before module calls, honest benign corpora — but the toolchain plan changes: pilot yara-x against your rule corpus, expect incompatibilities to surface as errors rather than silent misbehavior, and re-measure scan cost before swapping the gateway or endpoint engine. Keep both engines through a measured transition, version the test corpora, and record which engine validated each rule — a family rule is only as good as the last corpus run that proved it.`,
    },
    'det-06': {
      h: '2026 reality check',
      md: `Test against the wave the numbers describe. Microsoft's Digital Defense Report counts **145M+ QR-code phishing attacks** in its July 2025–June 2026 Defender-for-Office-365 window and found AI-assisted lures roughly three times more effective — while the FBI's January 8, 2026 FLASH on Kimsuky hands you a ready drill script: QR code as attachment, pivot to an unmanaged mobile device, credential harvest, session-token replay. Purple drills should now include a quishing leg (T1660's published strategy **DET0684** with analytics AN1791/AN1792 gives you the atomic shapes) and an MFA-bypass leg (T1550.004). If your drill catalog has no mobile or token-replay techniques, your validated coverage is missing where 2026 attacks actually spend their time.`,
    },
    'det-07': {
      h: '2026 reality check',
      md: `Tuning gained a shared vocabulary: v18's analytics carry **Mutable Elements** — the published knobs a detection expects you to tune (the PowerShell analytics spell out fields like a script-block length threshold instead of burying magic numbers). When you adapt an analytics-backed rule, tune the mutable elements first and record the values in the registry, the way you already document exclusion rationale. The exclusion budget itself faces 2026's arithmetic: with **145M+ QR-phishing attacks** in a single reporting year, QR and redirector rules will see FP pressure from legitimate marketing mail at scale — set those families' precision targets and review dates now, before the queue, not after, decides them.`,
    },
    'det-08': {
      h: '2026 reality check',
      md: `The intel products got better and the extraction targets moved. The FBI's January 8, 2026 FLASH on Kimsuky is a model candidate source: behaviors in telemetry terms (QR codes as attachments that evade URL inspection and link rewriting, device-fingerprinting redirectors, Microsoft 365/Okta/VPN harvest pages, T1550.004 token replay), not just indicators. And v18 gives extraction a new destination: a candidate can anchor to a published **Detection Strategy** (T1660's quishing strategy DET0684) instead of only a technique — adopt, adapt and test rather than authoring from zero. The generalization discipline is unchanged: label what the report observed, what you generalized, and which published object your rule implements.`,
    },
    'det-09': {
      h: '2026 reality check',
      md: `The query-detection backlog has a new center of gravity: **session-token theft**. The FBI's January 8, 2026 FLASH on Kimsuky describes Microsoft 365, Okta and VPN credential-harvest pages followed by session token theft and replay (T1550.004) — activity that defeats MFA and looks, in auth logs, like a legitimate user from the wrong place. Author SPL/KQL content for the replay pattern: fresh token use joined with impossible-travel, new-user-agent or new-ASN context, with conditional-access fields as required schema. The anatomy, scheduling and two-corpus disciplines stand; what changes is volume — Microsoft counted 89-95% of phishing attachments leading to credential theft, so the credential-theft families now route through your auth-log queries, not just your mail rules.`,
    },
    'det-10': {
      h: '2026 reality check',
      md: `The FLASH report gives sensor strategy its hardest lesson: **the pivot to unmanaged mobile devices**. Kimsuky's quishing chain deliberately walks victims off monitored endpoints — the QR is scanned on a phone your fleet may not touch, in a browser your agent cannot see. Grade it honestly on the coverage map: consumer mobile, MDM-off devices and BYOD browsers are zone-one cells for T1660-class chains, and no endpoint sensor closes them. What you can verify at the sensor layer: the Windows-side evidence still lands under the new v18 log-source model (script-block, sign-in and conditional-access rows — *wineventlog:security* class), so the token-replay stage is detectable where your auth sensors ship. Author for the chain you can see; document the stage you cannot.`,
    },
    'det-11': {
      h: '2026 reality check',
      md: `Network content meets the redirector wave. The QR chains IC3 described lean on **device-fingerprinting redirectors** and credential-harvest pages — infrastructure that lives in DNS, TLS and HTTP metadata more than in payload signatures. Suricata's **8.x line is the current rule target**: plan the engine upgrade like any parser change and re-run your pcap CI across both corpora, because rule syntax and protocol coverage move with it. Zeek scripting stays the right tool for redirector-chain behavior — multi-hop sequences, fingerprint-parameter patterns, fresh-domain hosting of harvest pages. A signature on the QR image itself is a non-starter: the code rides as an attachment graphic, and your network content watches the harvest infrastructure it eventually resolves to.`,
    },
    'det-12': {
      h: '2026 reality check',
      md: `Published analytics are now your pattern textbook. v18's **Mutable Elements** make each analytics' tuning surface explicit — the PowerShell execution analytics expose knobs like a script-block length threshold, showing which design pattern the author chose and exactly where you adjust it. Study them the way you studied SigmaHQ rules. The wave also shifts pattern demand: quishing leans on rarity and newness (fresh redirector domains), token replay on sequence and ratio patterns (token use versus device context), and the **145M+ QR-attack volume** moves prevalence math — a QR-scanner user-agent that was rare in 2025 is common in 2026. Re-backtest statistical rules against current baselines before trusting their FP forecasts.`,
    },
    'det-13': {
      h: '2026 reality check',
      md: `The schema layer above your schemas moved. v18 deprecates **Data Sources** and re-keys coverage to **Data Components v2.0** with named log sources — *wineventlog:security*-class rows; the PowerShell strategy's three log-source rows are the worked example. Your CIM/ECS mapping tables need a column that speaks this dialect: which component and log source each normalized field set answers, so coverage statements in the new vocabulary fall out of your pipeline instead of a spreadsheet. The ECS/OpenTelemetry convergence keeps reshaping vendor schemas (ECS 9.x documentation is the current reference), and your drift monitors now watch object-name drift too — a deprecated data-source name that still parses is exactly the silent no-op this course taught you to fear.`,
    },
    'det-14': {
      h: '2026 reality check',
      md: `Cost pressure has a threat-model number attached. Microsoft counted **145M+ QR-code phishing attacks** in one Defender-for-Office-365 year plus 46M+ business-contact impersonation attempts — the mail, proxy and auth telemetry those waves generate is exactly where your scheduled searches burn CPU and license. Re-price the credential-theft family: token-replay and impossible-travel content needs sign-in and conditional-access telemetry at full fidelity, turning the three-meter math (CPU, license, storage) into a threat-model conversation. The efficiency craft is unchanged — indexed fields first, early projection, stats over joins — but the quarterly kill-or-fix list now weighs each zombie search against 2026's real attack volume, and the answer is often "retire the rule, keep the data".`,
    },
    'det-15': {
      h: '2026 reality check',
      md: `Tagging grew a second identifier family. v18's **Detection Strategies (DET…)** and **Analytics (AN…)** are now the canonical objects — "Abuse of PowerShell for Arbitrary Execution" (DET0455) is the T1059.001 behavior's new address — so your tag schema, mapping table and Navigator layers need fields for strategy and analytics ids alongside T-numbers. The metadata discipline is unchanged and more valuable: author, references, evidence-calibrated severity and living FP notes are what make 400 rules governable through exactly the migration v18 demands. Extend CI tag validation to accept — and require, where one exists — the DET/AN id, keep the UUID mapping table authoritative across the rename, and let the registry emit coverage in both vocabularies during the transition.`,
    },
    'det-16': {
      h: '2026 reality check',
      md: `Governance gains an annual, predictable upstream event: the October ATT&CK release. v18 (October 28, 2025) replaced technique detections with strategies and analytics and deprecated Data Sources — a registry that records an attackVersion field per rule turns next year's v19 into a queued migration instead of an archaeology dig. The lifecycle disciplines hold: git versioning, PR review, staged rollouts, deprecation with evidence. Add what the new object world needs: registry entries that link rule → strategy → analytics, a review trigger when upstream objects your rules implement get reworked, and program metrics reported in the v18 vocabulary. With SigmaHQ's 3,000+ rules as the community mirror, your content registry is now also your ATT&CK-version control system.`,
    },
  },

  // --------------------------------------------------------
  // New lessons — topics that emerged after the core track
  // --------------------------------------------------------
  newLessons: [
    {
      id: 'detu-01',
      title: 'Authoring for ATT&CK v18: behavior-driven detection strategies and structured content',
      mins: 18,
      objectives: [
        'Explain what ATT&CK v18 changed: technique detections replaced by Detection Strategies and Analytics, Data Sources deprecated, Data Components v2.0 with named log sources.',
        'Read a published Detection Strategy as a structured spec: behavior statement, log-source rows, implementing analytics and mutable tuning elements.',
        'Map an existing rule registry onto the v18 object model, tagging strategy and analytics ids alongside technique ids.',
        'Use a published strategy as the scaffold for authoring new content instead of drafting from a blank page.',
        'Plan the program migration: pinned ATT&CK versions, CI tag validation, coverage reporting in the new vocabulary.',
      ],
      sections: [
        { h: 'What v18 actually changed', md: `ATT&CK v18 shipped October 28, 2025 and rebuilt the way detection content is published. The per-technique Detections section is gone: it was replaced by two first-class object types — **Detection Strategies** (691 in Enterprise at release) and **Analytics** (1,739), each addressable by its own stable id. Data Sources, the coarse old collection vocabulary, are **deprecated**; the machine-readable representation moved to a new data model, and the coverage side was re-keyed onto Data Components v2.0 with named log sources. For a detection engineer this is not release-note trivia: Navigator layers, coverage tooling, parsers and registry cross-references that consumed the old fields all read a changed schema. The correct mental model is a dependency upgrade — ATT&CK is infrastructure with a version, and v18 is a breaking release you migrate deliberately, not a rebrand you skim.` },
        { h: 'Anatomy of a Detection Strategy', md: `Open a strategy and you find a pre-written detection spec. Take **DET0455, "Abuse of PowerShell for Arbitrary Execution"** — the former T1059.001 detection content, now its own object. The strategy states the **behavior** in telemetry terms, lists the **log sources** it needs through data-component rows (three for PowerShell — DC0032, DC0064, DC0016), and points to the **analytics** that implement it, such as AN1252. Each analytics carries **Mutable Elements** — published tuning knobs like a script-block length threshold — which replace the magic numbers rules used to bury in comments. Read in lifecycle terms: the strategy is your spec's behavior-and-source sections, the analytics are your logic, and the mutable elements are your tuning changelog made standard. A strategy does not replace your registry entry — it is the upstream artifact your entry now cites, adapts and tests against.` },
        { h: 'Data Components v2.0 and the log-source model', md: `The coverage vocabulary changed with the content vocabulary. Log sources now hang off **data components** with qualified names — *wineventlog:security* instead of the old "Windows Event Log" umbrella — and the deprecated data-source list is exactly the set of map keys your coverage dashboard probably still uses. The logging-level ladder and the three coverage zones from the telemetry lesson are untouched; the row keys are not. The granularity is the win: a component-qualified log source names the specific telemetry a detection needs, which makes data-source requirements crisper ("we need wineventlog:security with script-block logging") and coverage statements auditable against the same names MITRE publishes. Remap your dashboards, requirements documents and rule metadata to the new rows, and keep a deprecated-name-to-new-name translation table for the transition quarter.` },
        { h: 'Authoring against strategies', md: `When a strategy already exists for your technique, authoring starts from adaptation, not a blank page. Inherit its behavior statement and sharpen it for your estate, map its log-source rows to what your fleet actually ships, and implement the analytics in your content language — Sigma selections, SPL, KQL — diffing your logic against the published one. Tune the **mutable elements** first and record the values in the registry, the way you record exclusion rationale: a threshold you set deliberately is a decision, a threshold you inherited silently is a future incident-review question. Tag the rule with the full address — technique, strategy id, analytics id — so reviewers, coverage tooling and next year's migration all resolve the same object. The Sigma lesson's house rule still applies: correctness is proven by test events, and a published analytics is no excuse to skip the negative corpus.` },
        { h: 'Migrating the program', md: `Treat v18 as a schema migration with a plan, not a release you read about. Inventory what actually consumes ATT&CK objects: coverage dashboards keyed to data sources, Navigator layers built from old exports, CI lints validating tag formats, any pipeline parsing technique detections or the STIX bundle. Pin an **ATT&CK version field** on every registry entry so October releases become queued migrations instead of silent drift; extend linting to accept the new id formats; regenerate layers and exports from the v18 bundle and re-test downstream tooling before trusting them. Pilot the migration end to end on one high-value family — the PowerShell strategies are the natural pilot given how much content depends on them — then batch the rest by risk. And calendar it: MITRE ships these releases annually, so migration is a standing process, not a heroic one-off.` },
      ],
      tips: [
        'Cite the strategy id (DET0455), not just the T-number — the strategy is where detection content now lives and where reviewers and coverage tools will look.',
        'Treat Mutable Elements as the published tuning contract: set them deliberately, record values in the registry, and treat inherited magic numbers as review findings.',
        'Pin an ATT&CK version field per rule and per tooling component; the annual October release becomes a queued migration instead of silent drift.',
        'When a published strategy exists for your technique, adapt it — inherit the log-source rows and analytics structure instead of authoring from a blank page.',
        'Regenerate Navigator layers and ATT&CK-parsing pipelines from the v18 bundle and re-test them; cached exports carry the deprecated structure until you rebuild.',
      ],
      worked: {
        scenario: 'Your registry holds roughly 400 rules tagged with T-numbers, and the coverage dashboard still keys off deprecated ATT&CK data-source names. The platform team asks when the content will be "v18-aligned". You own the migration for the PowerShell family — the highest-value, most-referenced content in the estate — end to end: strategy adoption, re-keyed coverage, tags, CI and validation.',
        steps: [
          { action: 'Inventory what v18 actually broke', detail: 'The audit runs before any rule is touched: the coverage dashboard groups by data-source names now deprecated; the Navigator layers were generated from a pre-v18 export; CI tag validation rejects unknown id shapes; and nothing in the registry records which ATT&CK version a rule was written against. Four breakage classes, one pilot family chosen.' },
          { action: 'Adopt DET0455 as the pilot strategy', detail: 'The strategy page is pulled and mapped onto the PowerShell rule family: its behavior statement, its analytics AN1252, its three log-source rows (DC0032, DC0064, DC0016). The estate fully ships two of the three log sources; the third is partial — that becomes a telemetry ticket, not a rule change, exactly the zone-two honesty the telemetry lesson taught.' },
          { action: 'Diff your logic against the published analytics', detail: 'The in-house rarity-joined rule covers shapes AN1252 misses (parent-process context); AN1252 catches encoded-payload variants the home rule lacks. The merge plan: adopt their variants as additional selections, keep the rarity term SIEM-native, and document the union so the rule states which published object it implements and where it deliberately differs.' },
          { action: 'Set the mutable elements and record the values', detail: 'The script-block length threshold is tuned from staging measurements, not defaults; the values, rationale and review date are written into the registry entry beside the exclusion rationale. The diff against the default is the tuning changelog — three months later, the question "why is this threshold 8,000?" has an answer with an author and a date.' },
          { action: 'Re-key the coverage rows and extend the tags', detail: 'The dashboard and requirement documents move to component/log-source names; the family rules gain det/an tags beside their T-numbers; the lint rule is updated to accept both formats; and attackVersion is pinned at v18 in every migrated registry entry. The translation table from deprecated names enters the repo as a versioned lookup.' },
          { action: 'Validate with the atomic and negative corpora', detail: 'Canary script-block events fire the re-keyed rule on both backends; the negative corpus stays silent; the Navigator layer is regenerated from the v18 bundle and diffed against the old one for sanity. Two mapping surprises surface — a renamed field and a stale index route — and are fixed in the same PR that carries the migration.' },
          { action: 'Report in both vocabularies and queue the rest', detail: 'The quarterly coverage report emits old and new keys during the transition; the remaining families are queued by risk with the PowerShell pilot as the template; and October ATT&CK releases join the standing migration calendar. The report also closes the loop with the platform team: one log-source row was partial, and its ticket is priced and scheduled.' },
        ],
        verdict: 'A v18-aligned flagship family: DET0455 adopted with its analytics diffed and merged, mutable elements tuned from staging data and recorded, coverage re-keyed to component/log-source rows, tags and lint carrying DET/AN ids, corpora green on both backends, and a registry that now pins ATT&CK versions. The pilot produced the template — the rest of the 400 rules queue behind it, and the next October release lands on a calendar, not in a scramble.',
      },
      mistakes: [
        'Treating v18 as a documentation refresh. Deprecated Data Sources and replaced detection objects silently break tooling that parses them — dashboards keep rendering numbers built on dead keys.',
        'Tagging T-numbers only. The strategy id is the address of the published detection content; without it, your registry cannot link to what MITRE actually maintains.',
        'Inheriting analytics defaults as if they were tuned. Mutable Elements exist so tuning is explicit; shipping untouched defaults is a tuning gap wearing a published label.',
        'Regenerating nothing. Old exports, cached layers and parsers keep serving the deprecated structure until rebuilt — the migration is not done when the rules are done.',
        'Boiling the estate at once. Pilot one family end to end, prove the template, then batch by risk — a 400-rule big-bang is how migrations die.',
      ],
      practice: {
        guided: 'Pull the DET0455 strategy page and write the one-page mapping for your own PowerShell content: the behavior statement, its analytics and three log-source rows, the mutable elements you would tune first — and where each lands in your registry entry.',
        challenge: 'Draft the migration memo for the full registry: the work packages, the pilot family and why it was chosen, the CI and dashboard changes, and the sentence that tells leadership what silently breaks if the team does nothing.',
      },
      takeaway: 'ATT&CK v18 made detection content structured and addressable: strategies state behavior, analytics implement it, data components name the log sources, and mutable elements expose the tuning. Your job is a deliberate migration — pin versions, extend tags, re-key the coverage rows, pilot one family, calendar the annual release. Teams that treat ATT&CK as a versioned dependency get upgrades; teams that treat it as a poster get archaeology.',
      killChain: ['Installation', 'Command and Control'],
    },
    {
      id: 'detu-02',
      title: 'Detecting the AI-assisted attack wave: quishing, deepfake social engineering and LLM-crafted lures',
      mins: 18,
      objectives: [
        'Quantify the 2026 phishing wave from primary reporting: 145M+ QR-code attacks, 46M+ business-contact impersonations, 89-95% attachment-to-credential conversion, 93% of voice-phishing victims kept on the line.',
        'Explain why QR-code phishing defeats the email security pipeline: image-embedded codes leave nothing for URL inspection, link rewriting or sandboxing to act on.',
        'Walk the Kimsuky FLASH chain — QR attachment, unmanaged-mobile pivot, device-fingerprinting redirectors, M365/Okta/VPN harvest pages, T1550.004 token replay — as a detection blueprint.',
        'Author and prioritize content for the wave: the T1660 strategy DET0684 with its analytics, token-replay rules on auth telemetry, and honestly documented mobile telemetry gaps.',
        'Adjust program assumptions for AI-assisted social engineering: lures roughly three times more effective and AI forgeries up 195% per Microsoft reporting.',
      ],
      sections: [
        { h: 'The 2026 phishing ledger', md: `Size the wave from primary reporting before writing a rule. Microsoft's Digital Defense Report counts **145 million-plus QR-code phishing attacks** blocked by Defender for Office 365 in its July 2025–June 2026 window, alongside 46 million-plus business-contact impersonation attacks; it reports 89-95% of phishing attachments led to credential theft, and 93% of voice-phishing victims were kept on the line until payment or credentials were handed over. The prior year's report already flagged the direction: AI-assisted phishing roughly **three times more effective** than unassisted, and AI-generated forgeries up 195%. For a detection engineer these are backlog and budget numbers: the payload class matters less than the outcome — credential capture and session theft — which moves content priorities toward identity, auth and token telemetry, and tells you the queue volume you are staffing for is victims, not malware samples.` },
        { h: 'Why the QR breaks the pipeline', md: `Quishing works because it removes everything your mail pipeline was built to inspect. Proofpoint's reporting describes QR codes **embedded as images** — no URL in the message body, nothing for link rewriting to act on, nothing for scanners to fetch — and **overlay attacks** that plant a malicious code on top of a legitimate one. The FBI's January 8, 2026 FLASH on Kimsuky makes it operational: QRs delivered as attachments or embedded graphics **evade URL inspection, link rewriting and sandboxing**, and the scan shifts activity to the victim's phone — often an unmanaged mobile device your fleet cannot see. The fetch happens on hardware without your agent, the credential page renders on a screen without your telemetry, and the first event your SIEM can witness is usually the sign-in afterwards. That is the design, not an accident: assume the URL never touches your mail stack, and detect the message shape and the aftermath instead.` },
        { h: 'The Kimsuky chain as a blueprint', md: `The FLASH report reads like a detection spec because each stage has a surface. Stage one: the QR rides as an attachment or embedded graphic — the mail-side tell is the attachment shape plus impersonation context, not a link. Stage two: the scan lands on **device-fingerprinting redirectors** that filter victims from analysts — fresh domains, fingerprint parameters, short-lived hosting; a network-visible pattern if proxy or DNS telemetry reaches you from the phone, otherwise a blind cell. Stage three: **Microsoft 365, Okta and VPN credential-harvest pages** — cloned IdP livery on new hosting. Stage four: **session token theft and replay (T1550.004)** — valid credentials or stolen session tokens re-used from infrastructure that does not match the user's baseline, bypassing MFA entirely. The chain teaches a priority order: the earliest reliably observable stage for most estates is the replay, so that is where the highest-precision content goes.` },
        { h: 'Detection content for the wave', md: `Author from the published objects before writing from scratch. Mobile phishing now has technique **T1660** with a published detection strategy (**DET0684**) and analytics (AN1791, AN1792) — inherit their log-source expectations, adapt their logic to your schema, and file the honest gap where your fleet has no mobile telemetry. On the auth side, the token-replay rule is the workhorse: successful sign-in with an existing session token juxtaposed with new user-agent, new ASN or impossible-travel geo, built on sign-in and conditional-access telemetry at full fidelity — with a 90-day backtest before arming, because the QR wave moves every baseline. Mail-side, detect the attachment shape and post-delivery behavior (QR graphic plus urgency language plus first-seen sender) and join it with new-domain redirector hits from the tenant. Document the unmanaged-phone stage as a zone-one cell with compensating controls — an honest blind spot with a named requirement beats a coverage claim nobody can validate.` },
        { h: 'AI-crafted lures and the human factor', md: `The report numbers reprice the human: lures are no longer the naive-typos stage of the craft. AI-assisted phishing is reported roughly three times as effective, forgeries — voice, video and documents — grew 195%, and voice phishing succeeds partly because 93% of victims stayed on the line until it did. For detection engineering the consequences are practical. Triage narratives built on "nobody would fall for that" are obsolete — assume the lure lands, and staff the replay and fraud-handling queues accordingly. Baseline drift accelerates: AI lures clone your executives' style, your helpdesk's scripts and your IdP's pixel-perfect livery, so rarity rules need re-backtesting on current baselines, and the deepfake stage makes identity-verification process telemetry (approval flows, out-of-band confirmations) detection-relevant content. Your program metric shifts with it: track how far each wave reaches into the chain — delivered, harvested, replayed — because that is the number awareness, process and detections must jointly move.` },
      ],
      tips: [
        'Stop writing URL rules for QR attacks: image-embedded codes carry no link for scanners or rewriting — detect the message shape and the harvest infrastructure instead.',
        'Token replay (T1550.004) is the wave\'s MFA bypass: alert on valid-session use from a new user-agent, ASN or geo, and treat sign-in plus conditional-access telemetry as required.',
        'Adopt DET0684 and its analytics rather than authoring quishing logic from zero — the strategy names the log sources and the tuning knobs you would otherwise invent.',
        'The unmanaged phone is a designed blind spot: record it as a zone-one cell with a priced telemetry requirement and compensate on the auth and identity side where victims re-enter monitored space.',
        'Assume the lure works — Microsoft reports AI-assisted phishing roughly three times as effective; price your queue and triage narratives for victims, not for obvious fakes.',
        'Re-backtest every baseline rule against current data: 145 million QR attacks in a year move prevalence math, and 2025 rarity tables now lie.',
      ],
      worked: {
        scenario: 'A finance employee scans a QR code from an email attachment on a personal phone and enters credentials on a Microsoft 365 look-alike page. Forty minutes later your IdP logs show her session token replayed from a new ASN in another country — MFA satisfied, no alert fired, and the first human to notice is a fraud analyst the next morning. You own designing the detection content that catches this chain next time.',
        steps: [
          { action: 'Reconstruct the chain against your telemetry', detail: 'Stage by stage: the mail attachment and QR graphic (mail logs — visible), the scan on an unmanaged phone (no telemetry — a zone-one cell), the redirector and harvest page (partial, if the phone\'s traffic reaches you at all), credential entry (IdP — visible), the replay (sign-in logs — visible and unused). The reconstruction names where content can live and where it cannot.' },
          { action: 'Adopt the published strategy before authoring', detail: 'T1660/DET0684 is pulled with analytics AN1791/AN1792; their log-source expectations are mapped to the estate: mail telemetry present, mobile absent. The mobile requirement goes into the data-source backlog as a priced gap with named unlocks — not a wish, and not an excuse to skip the chain.' },
          { action: 'Author the token-replay rule first', detail: 'Successful sign-in with an existing session token joined to new user-agent, new ASN or impossible-travel context; sign-in and conditional-access fields are required schema. The 90-day backtest shows the clean baseline holds for service identities but breaks on traveling executives — they get a scoped carve-out with review dates, documented like every exclusion in this course.' },
          { action: 'Author the mail-side sibling', detail: 'QR-graphic attachments with impersonation cues joined to first-seen sender rarity. The negative corpus is built from marketing mail with legitimate QRs — ticketing, menus, parking — the FP set enumerated in the spec, not discovered in the queue. The sibling stays low severity on its own: its job is context and the delivery timestamp.' },
          { action: 'Join with the network where telemetry exists', detail: 'Managed-device proxy logs gain the redirector pattern: fresh domain, fingerprint parameters, short-lived hosting. It ships as a low-severity contextual rule that enriches both siblings rather than paging alone — the correlation value shows up when the mail and network timestamps line up inside the replay window.' },
          { action: 'Test end to end and measure the pipeline', detail: 'A purple drill replays the FLASH chain: QR attachment delivered, scan simulated, replay executed against a staging tenant. The replay rule fires in under a minute with correct entities; the mobile stage shows as the expected blind cell; routing and runbook latency are recorded stage by stage, purple-drill discipline from det-06 applied to a 2026 chain.' },
          { action: 'Tune, budget and brief', detail: 'Replay-rule thresholds are set as recorded values with quarterly review; the mail family gets a lower precision target with FP hours budgeted; the triage runbook gains the token-replay escalation path; validated coverage is reported with the mobile gap named — and feedback is filed to CTI with the chain\'s stages for the next FLASH.' },
        ],
        verdict: 'The chain now has standing content at every observable stage: a token-replay rule validated end to end in a purple drill (firing in under a minute with correct entities), a QR mail sibling with an enumerated FP set, a contextual network rule for redirector patterns, and the unmanaged-phone stage honestly filed as a priced telemetry gap instead of a coverage claim. The next replay walks past MFA — and into a rule, a runbook and a measured response.',
      },
      mistakes: [
        'Writing URL-based mail rules for QR attacks. The code is an image; the URL never touches your scanner — that is the design, not an oversight.',
        'Treating valid-credential sign-ins as benign closure. 89-95% of phishing attachments led to credential theft; the replay that follows is the detection event, not a footnote.',
        'Ignoring the mobile stage because "we cannot see it". The gap is a documented zone-one cell with compensating auth-side content — not an excuse to skip the chain.',
        'Deploying replay and QR rules without backtesting current baselines. The QR wave moved prevalence math; 2025 rarity assumptions ship false precision.',
        'Assuming lures are naive. AI-assisted phishing is reported roughly three times as effective — triage narratives built on obvious fakes under-resource the response.',
      ],
      practice: {
        guided: 'Write the token-replay rule spec from the worked case: behavior, sources (sign-in plus conditional-access), threshold logic, the FP set named in advance, and the escalation path. Run the 90-day backtest and record the numbers beside the spec.',
        challenge: 'Design the purple drill for the full Kimsuky chain from the FLASH report: the stages to replay, telemetry parity per stage, the blind cell you expect, and the two registry annotations (validated coverage plus the telemetry requirement) you will file afterwards.',
      },
      takeaway: 'The 2026 wave is credential theft with better craft: QRs that carry no URL, phones outside your fleet, redirectors that fingerprint the device, IdP-perfect harvest pages and replayed session tokens that walk past MFA. Detect the chain where it re-enters monitored space — auth, identity and network — adopt the published T1660 strategy, and document the mobile gap instead of pretending. And price the human: AI-assisted lures are reported roughly three times as effective, so the volume you plan for is victims, not samples.',
      killChain: ['Delivery', 'Exploitation', 'Actions on Objectives'],
    },
  ],

  // --------------------------------------------------------
  // Knowledge checks — 5 questions per new lesson (server-side)
  // --------------------------------------------------------
  newQuiz: [
    {
      id: 'detu-01',
      questions: [
        {
          q: 'What did ATT&CK v18 (October 28, 2025) do to per-technique detection content?',
          options: [
            'Removed all detection content pending a future release',
            'Replaced it with two object types — Detection Strategies and Analytics — each with its own stable id',
            'Renamed Detections to Countermeasures without structural change',
            'Moved all detection content into vendor documentation',
          ],
          answer: 1,
          explain: 'v18 replaced technique-page Detections with Detection Strategies (691 in Enterprise at release) and Analytics (1,739) as first-class, addressable objects — the migration target for anything that parsed the old content.',
          hint: 'Two new object types took over the job, with an object count each.',
        },
        {
          q: 'In DET0455 ("Abuse of PowerShell for Arbitrary Execution"), where do the log-source requirements now live?',
          options: [
            'In the deprecated Data Sources table',
            'In free prose on the technique page',
            'On Data Component rows attached to the strategy (DC0032, DC0064, DC0016)',
            'Inside the analytics code blocks',
          ],
          answer: 2,
          explain: 'v18 re-keyed coverage to Data Components v2.0 with named log sources — the PowerShell strategy lists three component rows — while the old Data Sources vocabulary is deprecated.',
          hint: 'The strategy names its telemetry through component rows, not the old data-source list.',
        },
        {
          q: 'What are Mutable Elements on an analytics object, and what should you do with them?',
          options: [
            'Fields that change per release — ignore them and author from scratch',
            'The published tuning knobs (like a script-block length threshold) — set them deliberately and record the values in the registry',
            'Encrypted configuration values requiring a license',
            'Editorial notes MITRE revises — read-only context',
          ],
          answer: 1,
          explain: 'Mutable Elements expose exactly where a published analytics expects tuning. Set them from your staging measurements and record the values beside your exclusion rationale — inherited defaults are a tuning gap wearing a published label.',
          hint: 'They replace the magic numbers rules used to bury in comments.',
        },
        {
          q: 'Your coverage dashboard still groups techniques by ATT&CK Data Source names. What is the correct v18-era response?',
          options: [
            'Leave it — Data Sources remain the canonical vocabulary',
            'Delete the dashboard; strategy pages make coverage tracking obsolete',
            'Convert the dashboard to static PDFs for audit purposes',
            'Re-key it to Data Components v2.0 with named log sources, keeping a deprecated-name translation table for the transition',
          ],
          answer: 3,
          explain: 'Data Sources are deprecated and log sources now hang off data components with qualified names (wineventlog:security style). Re-key the dashboard and keep a translation table so transition-quarter reports stay comparable.',
          hint: 'The zones and the logging-level ladder stay; the row keys moved.',
        },
        {
          q: 'What is the recommended posture for adopting a published strategy when your technique already has in-house content?',
          options: [
            'Discard in-house content wholesale — published analytics are always superior',
            'Ignore published objects — in-house content predates and outlives them',
            'Diff your logic against the published analytics, merge the variants you lack, keep what your telemetry uniquely supports, and tag with the strategy and analytics ids',
            'Mirror the published logic exactly, including values you cannot test',
          ],
          answer: 2,
          explain: 'Adaptation beats both extremes: the published strategy contributes variants, structure and log-source expectations; your telemetry context contributes terms (like SIEM-native rarity joins) it cannot express. The merge is documented and tagged both ways.',
          hint: 'The worked case merged AN1252 variants with a SIEM-native rarity term.',
        },
      ],
    },
    {
      id: 'detu-02',
      questions: [
        {
          q: 'Why do image-embedded QR codes defeat standard email security controls?',
          options: [
            'They encrypt the URL payload beyond scanner capability',
            'The URL never appears as text or a link — there is nothing to inspect, rewrite or detonate',
            'They expire before sandbox detonation can run',
            'Mail gateways cannot process image attachments at all',
          ],
          answer: 1,
          explain: 'The QR rides as an attachment or embedded graphic, so URL inspection, link rewriting and sandboxing have nothing to act on — and the fetch happens on the victim\'s device, often an unmanaged phone (IC3 FLASH, Jan 8 2026; Proofpoint).',
          hint: 'Ask what the mail pipeline can actually see in the message body.',
        },
        {
          q: 'In the Kimsuky FLASH chain, why do attackers use device-fingerprinting redirectors?',
          options: [
            'To compress QR images for faster scanning',
            'To shorten URLs so they fit inside QR codes',
            'To filter victims from analysts and sandboxes before serving the credential-harvest page',
            'To rotate expired TLS certificates automatically',
          ],
          answer: 2,
          explain: 'The redirector inspects the incoming device and serves the Microsoft 365/Okta/VPN harvest page only to plausible victims — analysts and analysis environments get a dead end. The pattern (fresh domains, fingerprint parameters) is the network-visible tell.',
          hint: 'The filter has two audiences: victims and everyone else.',
        },
        {
          q: 'Which detection does the lesson rank as the highest-precision workhorse for the credential-theft wave?',
          options: [
            'Payload signatures on QR graphics inside attachments',
            'Keyword rules on phishing lure language',
            'DNS entropy scoring on all outbound queries',
            'Token-replay detection: valid session use juxtaposed with new user-agent, ASN or impossible-travel geo',
          ],
          answer: 3,
          explain: 'The earliest reliably observable stage for most estates is the replay (T1550.004) — valid credentials or stolen session tokens re-used from unmatched infrastructure. Sign-in and conditional-access telemetry witness it; the QR and the phone usually do not.',
          hint: 'Where does the chain re-enter monitored space?',
        },
        {
          q: 'Per Microsoft reporting, what changed about phishing effectiveness in the AI-assisted era?',
          options: [
            'AI-assisted phishing is roughly three times more effective, and AI forgeries grew 195%',
            'AI phishing is cheaper but no more effective than legacy lures',
            'AI phishing only works against unmanaged mobile devices',
            'Effectiveness dropped as defenses caught up in 2025',
          ],
          answer: 0,
          explain: 'MDDR 2025 reported AI-driven phishing roughly three times as effective and AI forgeries up 195% — with 145M+ QR attacks and 89-95% of attachments leading to credential theft in the following year\'s window. Price the queue for victims, not obvious fakes.',
          hint: 'One multiplier on effectiveness, one growth number on forgeries.',
        },
        {
          q: 'What is the honest way to handle the unmanaged-mobile stage of a quishing chain?',
          options: [
            'Exclude mobile from the coverage map — it is out of scope for detection engineering',
            'Claim mobile coverage based on desktop sensor capability',
            'Wait for a mobile agent purchase before authoring any content for the chain',
            'Record it as a zone-one telemetry gap with a priced requirement and compensate with auth and identity-side content',
          ],
          answer: 3,
          explain: 'The phone is a designed blind spot. Name it on the map, file the telemetry requirement, and build the high-precision content where victims re-enter monitored space — the token replay and IdP events. Honest gaps beat fictional coverage.',
          hint: 'The det-02 zone system exists for exactly this honesty.',
        },
      ],
    },
  ],

  // --------------------------------------------------------
  // Module assessment (rewind) for the new module — spans both lessons
  // --------------------------------------------------------
  newRewind: {
    id: 'det401-m9',
    questions: [
      {
        q: 'Which pair of new object types did ATT&CK v18 introduce to carry detection content, and what happened to Data Sources?',
        options: [
          'Detection Strategies and Analytics; Data Sources deprecated with log sources re-keyed to Data Components v2.0',
          'Detection Rules and Analytics; Data Sources renamed to Log Sources',
          'Detection Strategies and Playbooks; Data Sources unchanged',
          'Countermeasures and Analytics; Data Sources promoted to techniques',
        ],
        answer: 0,
        explain: 'v18 replaced technique detections with Detection Strategies (691 in Enterprise at release) and Analytics (1,739), and deprecated Data Sources — coverage now keys to Data Components v2.0 with named log sources like wineventlog:security.',
        hint: 'The release counts were 691 strategies and 1,739 analytics.',
      },
      {
        q: 'What do Mutable Elements on a published analytics represent?',
        options: [
          'Randomized fields that defeat automation',
          'The published tuning knobs you are expected to set deliberately and record',
          'Deprecated fields scheduled for removal',
          'License-gated configuration exports',
        ],
        answer: 1,
        explain: 'They are the analytics\' tuning surface — like the script-block length threshold on the PowerShell analytics. Tune them from staging measurements and record the values; untouched defaults are a tuning gap wearing a published label.',
        hint: 'DET0455\'s analytics expose one for script-block length.',
      },
      {
        q: 'Why does quishing evade URL inspection, link rewriting and sandboxing, per the FBI FLASH and Proofpoint reporting?',
        options: [
          'QR codes rotate their payloads faster than sandboxes resolve',
          'QR mail always arrives encrypted',
          'The code rides as an attachment or embedded image, so no URL exists in the message for controls to act on',
          'Mobile devices bypass mail gateway logging entirely',
        ],
        answer: 2,
        explain: 'Image-embedded codes leave the message body URL-free — the scanner has nothing to inspect, rewrite or detonate, and the fetch happens on the victim\'s device, frequently an unmanaged phone outside fleet telemetry.',
        hint: 'Ask what the mail pipeline can even see.',
      },
      {
        q: 'A valid session token is replayed from a new ASN and user-agent 40 minutes after a phish. What should fire, and on what telemetry?',
        options: [
          'Nothing — valid credentials mean the sign-in is legitimate',
          'The QR rule only — replay is a low-severity footnote',
          'A token-replay rule (T1550.004) built on sign-in and conditional-access telemetry: valid session use juxtaposed with new device, ASN or geo context',
          'A DNS entropy rule — replay always tunnels',
        ],
        answer: 2,
        explain: 'The replay is the chain\'s MFA bypass and the earliest reliably observable stage: sign-in and conditional-access logs witness valid-token use from unmatched context. The worked case\'s drill fired it in under a minute with correct entities.',
        hint: 'Valid token, wrong context — which logs hold both halves?',
      },
      {
        q: 'What is the 2026 program posture this module teaches, in one sentence?',
        options: [
          'Author more rules per sprint to match the AI threat pace',
          'Migrate content onto ATT&CK v18\'s structured objects, detect the credential-theft wave where it re-enters monitored space, and document telemetry gaps honestly',
          'Replace the SIEM with an XDR platform and re-baseline',
          'Prioritize deepfake video detection over all phishing content',
        ],
        answer: 1,
        explain: 'Both lessons converge on the same posture: adopt the published object model (strategies, analytics, mutable elements), aim content at the observable stages of the 2026 credential-theft wave, and let honest zone-one gaps drive telemetry requirements instead of fiction.',
        hint: 'Structured content, observable stages, honest gaps.',
      },
    ],
  },

  // --------------------------------------------------------
  // The closing module that slots the new lessons into the navigator
  // --------------------------------------------------------
  newModule: {
    id: 'det401-m9',
    title: 'Content for the 2026 Threats',
    blurb: 'The upgrade module: author detection content against ATT&CK v18\'s structured object model — Detection Strategies, Analytics, Data Components v2.0 and mutable tuning elements — then aim the same discipline at 2026\'s AI-assisted attack wave: quishing chains that evade URL inspection, credential harvesting on unmanaged mobile devices, session-token replay past MFA, and the deepfake social-engineering numbers that reprice the human factor.',
    lessonIds: ['detu-01', 'detu-02'],
    lab: lab('L3', 'detection', ['phishing', 'auth-anomalies'], 'advanced', 'standard', 'academy-lab:det401-m9'),
    labTitle: 'Author v18-aligned content and detect a quishing-to-token-replay chain',
  },

  // --------------------------------------------------------
  // Sources actually opened during research (Nov 2026)
  // --------------------------------------------------------
  sources: [
    'https://attack.mitre.org/',
    'https://attack.mitre.org/techniques/T1059/001/',
    'https://attack.mitre.org/techniques/T1660/',
    'https://attack.mitre.org/techniques/T1550/004/',
    'https://www.ic3.gov/',
    'https://www.proofpoint.com/us/blog/threat-insight',
    'https://learn.microsoft.com/en-us/defender-office-365/',
    'https://virustotal.github.io/yara-x/',
    'https://github.com/SigmaHQ/sigma',
    'https://docs.suricata.io/en/latest/',
    'https://www.elastic.co/guide/en/ecs/current/index.html',
    'https://opentelemetry.io/docs/specs/semconv/',
  ],
}
