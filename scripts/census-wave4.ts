// v603 S14 — wave-4 design census: current bank fingerprints, sources, types
// + proposed-slot emptiness check for the wave-4 candidate stories.
import { ALERT_TEMPLATES } from '../src/lib/soc/shared/templates'
import { metaForKey } from '../src/lib/soc/shared/evidence'

type AlertLike = { source: string; type: string; mitreId: string; groundTruth: string }
function truthClass(t: string): string {
  if (/True Positive/i.test(t) && /Benign/i.test(t)) return 'BTP'
  if (/True Positive/i.test(t)) return 'TP'
  if (/Benign/i.test(t)) return 'BTP'
  return 'FP'
}
function fpOf(a: AlertLike, category: string): string {
  return [a.source, a.type, a.mitreId, category, truthClass(a.groundTruth)].join('|')
}

const gen = (t: { gen: (ctx?: unknown) => unknown; key: string }) => t.gen(undefined) as AlertLike
const fps = new Set<string>()
const sources = new Map<string, number>()
const types = new Map<string, number>()
for (const t of ALERT_TEMPLATES) {
  const a = gen(t as never)
  fps.add(fpOf(a, metaForKey(t.key)?.category ?? 'Network Security'))
  sources.set(a.source, (sources.get(a.source) ?? 0) + 1)
  types.set(a.type, (types.get(a.type) ?? 0) + 1)
}
console.log(`bank: ${ALERT_TEMPLATES.length} templates, ${fps.size} distinct fingerprints`)
console.log(`\nsources (${sources.size}):`)
for (const [s, n] of [...sources.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${s}`)
console.log(`\ntypes (${types.size}):`)
for (const [s, n] of [...types.entries()].sort((a, b) => a[0].localeCompare(b[0]))) console.log(`  ${String(n).padStart(3)}  ${s}`)

// ---- the wave-4 proposal: 18 stories × (TP + benign twin) ----
// [source, type, mitre, category, truth] — a slot is EMPTY if absent above.
const P: Array<[string, string, string, string, string, string]> = [
  // 1. physical security / visitor badging (CAD)
  ['Physical Security', 'Badge Clone', 'T1078', 'Physical Security', 'TP', 'p2-badgemaster-clone-offhours'],
  ['Physical Security', 'Badge Clone', 'T1078', 'Physical Security', 'BTP', 'p1-badge-clone-new-hire-card-reissue'],
  // 2. door forced / prop open
  ['Physical Security', 'Door Prop', 'T1204', 'Physical Security', 'TP', 'p2-serverhall-doorprop-after-hours'],
  ['Physical Security', 'Door Prop', 'T1204', 'Physical Security', 'BTP', 'p1-doorprop-firemarshal-drill'],
  // 3. visitor escort violation (unescorted data-center entry)
  ['Physical Security', 'Unescorted Entry', 'T1078', 'Physical Security', 'TP', 'p2-visitor-unescorted-cagerow'],
  ['Physical Security', 'Unescorted Entry', 'T1078', 'Physical Security', 'FP', 'p1-visitor-escort-scan-lag'],
  // 4. BMS setpoint tamper
  ['BMS/BAS', 'HVAC Setpoint Tamper', 'T0853', 'OT Security', 'TP', 'p2-bms-hvac-setpoint-nightsave-off'],
  ['BMS/BAS', 'HVAC Setpoint Tamper', 'T0853', 'OT Security', 'BTP', 'p1-bms-setpoint-energy-drill'],
  // 5. elevator dispatch anomaly
  ['BMS/BAS', 'Elevator Dispatch Anomaly', 'T0853', 'OT Security', 'TP', 'p2-elevator-dispatch-firerecall-offhours'],
  ['BMS/BAS', 'Elevator Dispatch Anomaly', 'T0853', 'OT Security', 'FP', 'p1-elevator-inspection-mode-afk'],
  // 6. fleet telematics dongle unregistered
  ['Fleet Telematics', 'Telematics Dongle Spoof', 'T1557', 'OT Security', 'TP', 'p2-fleet-dongle-gpsjam-ferry'],
  ['Fleet Telematics', 'Telematics Dongle Spoof', 'T1557', 'OT Security', 'BTP', 'p1-fleet-dongle-swap-maintenance'],
  // 7. route deviation + fuel drain
  ['Fleet Telematics', 'Route Deviation', 'T1021', 'OT Security', 'TP', 'p2-fleet-route-deviation-fuel-card'],
  ['Fleet Telematics', 'Route Deviation', 'T1021', 'OT Security', 'BTP', 'p1-fleet-route-detour-roadworks'],
  // 8. medical device config change
  ['Medical Devices', 'Infusion Pump Config Drift', 'T1562', 'Healthcare Security', 'TP', 'p2-pump-dose-limit-override-offhours'],
  ['Medical Devices', 'Infusion Pump Config Drift', 'T1562', 'Healthcare Security', 'BTP', 'p1-pump-config-biomed-firmware-push'],
  // 9. PACS/DICOM mass export
  ['Medical Devices', 'PACS Mass Export', 'T1567', 'Healthcare Security', 'TP', 'p2-pacs-dicom-export-usb-staging'],
  ['Medical Devices', 'PACS Mass Export', 'T1567', 'Healthcare Security', 'BTP', 'p1-pacs-export-research-consent'],
  // 10. payment terminal tamper
  ['Payment/HSM', 'POS Tamper Event', 'T1556', 'Payment Security', 'TP', 'p2-pos-tamper-switch-openskimmer'],
  ['Payment/HSM', 'POS Tamper Event', 'T1556', 'Payment Security', 'FP', 'p1-pos-tamper-cleaning-crew-bump'],
  // 11. HSM key ceremony deviation
  ['Payment/HSM', 'HSM Key Ceremony Deviation', 'T1552', 'Payment Security', 'TP', 'p2-hsm-mkey-export-ceremony-offscript'],
  ['Payment/HSM', 'HSM Key Ceremony Deviation', 'T1552', 'Payment Security', 'BTP', 'p1-hsm-ceremony-observer-quorum'],
  // 12. payment switch debug mode
  ['Payment/HSM', 'Payment Switch Debug Mode', 'T1562', 'Payment Security', 'TP', 'p2-switch-debug-clearing-bypass'],
  ['Payment/HSM', 'Payment Switch Debug Mode', 'T1562', 'Payment Security', 'BTP', 'p1-switch-debug-cert-vendor-session'],
  // 13. CERT feed expiring-IOC match
  ['Threat Intel', 'CERT Advisory Match', 'T1583', 'Threat Intelligence', 'TP', 'p2-cert-ioc-expiring-range-rehit'],
  ['Threat Intel', 'CERT Advisory Match', 'T1583', 'Threat Intelligence', 'BTP', 'p1-cert-ioc-shared-egress-nat'],
  // 14. (wave 5: mail-flow open-relay + transport-rule stories ship in wave 5
  //     with the v79/v80 email evidence package — not in this wave)
  // 14. DAM service-account credential change
  ['Database Audit', 'DAM Credential Stuff', 'T1078', 'Data Security', 'TP', 'p2-dam-svcacct-pw-rotation-miss'],
  ['Database Audit', 'DAM Credential Stuff', 'T1078', 'Data Security', 'BTP', 'p1-dam-svcacct-rotation-window'],
  // 15. Vault token TTL extend
  ['Secrets Vault', 'Vault Token TTL Extend', 'T1550', 'Data Security', 'TP', 'p2-vault-token-ttl-max-extend'],
  ['Secrets Vault', 'Vault Token TTL Extend', 'T1550', 'Data Security', 'BTP', 'p1-vault-ttl-batch-job-extend'],
  // 16. shadow recovery key mint
  ['Secrets Vault', 'Recovery Key Mint', 'T1098', 'Data Security', 'TP', 'p2-vault-shadow-recovery-key-mint'],
  ['Secrets Vault', 'Recovery Key Mint', 'T1098', 'Data Security', 'BTP', 'p1-vault-dr-drill-recovery-mint'],
  // 17. badge-system password spray (CAD console)
  ['Physical Security', 'Badge Console Spray', 'T1110', 'Identity Security', 'TP', 'p2-cad-console-spray-crew-accounts'],
  ['Physical Security', 'Badge Console Spray', 'T1110', 'Identity Security', 'FP', 'p1-cad-console-new-guard-onboarding'],
  // 18. clinical engineering workstation USB
  ['Medical Devices', 'Clinical Workstation USB', 'T1091', 'Healthcare Security', 'TP', 'p2-clineng-usb-pacs-staging'],
  ['Medical Devices', 'Clinical Workstation USB', 'T1091', 'Healthcare Security', 'BTP', 'p1-clineng-usb-vendor-calibration'],
]

console.log(`\n=== wave-4 proposal: ${P.length} slots (mail-flow lane deferred to wave 5) ===`)
let empty = 0
const collisions: string[] = []
for (const [src, type, mitre, cat, tc, key] of P) {
  const fp = [src, type, mitre, cat, tc].join('|')
  if (fps.has(fp)) collisions.push(`${key}  COLLIDES: ${fp}`)
  else { empty += 1 }
}
console.log(`empty slots: ${empty}/${P.length}`)
if (collisions.length) { console.log('COLLISIONS:'); for (const c of collisions) console.log('  ' + c) }
// also: which proposed TYPES already exist as types anywhere (informational)
const typeClash = P.filter(([src, type]) => types.has(type))
if (typeClash.length) {
  console.log('\nproposed types that ALREADY exist in the bank (must differ in source/category/mitre to be distinct):')
  for (const t of typeClash) console.log(`  ${t[1]} (existing ${types.get(t[1])})`)
}
