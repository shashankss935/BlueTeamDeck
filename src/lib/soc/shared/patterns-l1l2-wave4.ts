// ============================================================
// v603 wave 4 — L1/L2 ALERT WAVE 4 (the 1000-distinct-types mandate).
//
// 36 new PatternSpecs: 18 detection stories, each with a TP template
// AND a same-observable benign twin — the bank's pairing discipline.
// Every story was chosen against the FULL 779-template bank + the 677
// distinct behaviour fingerprints to occupy GENUINELY EMPTY detection
// space (the distinctness rule: detection logic + telemetry source +
// attacker/benign behaviour + evidence pivots + analyst decision all
// differ from every existing template).
//
// WAVE 5 NOTE: the mail-flow lane (open-relay backscatter wave +
// transport-rule BCC exfil, 2 stories / 4 templates) is designed and
// gate-verified but ships in wave 5 — those stories live on the
// 'Mail Transport' source, which pulls them into the v79/v80 email
// evidence + inbox-message contract (EMAIL_V79_KEYS + PROFILES in
// evidence.ts and the classifier + body profiles in mail-message.ts);
// that package gets its own dedicated push wave.
//
// The 18 stories and why each is NEW (no existing lane shares the
// source + behaviour + decision):
//   1  acs-badge-clone-offhours       badge system: turnstile saw the
//                                  same credential at two doors 40
//                                  seconds apart (clone, not tailgate
//                                  — tailgating has no second read)
//   2  acs-doorprop-serverhall       server-hall door held open past
//                                  the prop delay after hours, badge
//                                  owner badged OUT earlier
//   3  acs-visitor-unescorted        visitor badge scanned into the
//                                  cage row with no escort badge
//                                  within the window
//   4  bms-hvac-setpoint-tamper      BMS: night-setback disabled +
//                                  hall setpoint raised 08:xx by an
//                                  engineering account off change
//   5  bms-elevator-dispatch         elevator group: fire-recall
//                                  mode cleared + dispatch overridden
//                                  off-hours by a front-desk account
//   6  fleet-dongle-gpsjam           telematics: one vehicle's GPS
//                                  feed flatlined while its dongle
//                                  kept POSTing from another tower
//   7  fleet-route-deviation         fleet: truck left the geofenced
//                                  lane, fuel card spent at an
//                                  off-route station same hour
//   8  med-pump-dose-override        infusion pump: hard dose-limit
//                                  overridden at 02:xx by a non-
//                                  biomed account from the nursing
//                                  VLAN
//   9  med-pacs-mass-export          PACS: {n1}K DICOM studies
//                                  exported to USB from a reading
//                                  station by a non-radiology login
//  10  pay-pos-tamper                payment terminal opened mid-
//                                  shift (tamper switch), card data
//                                  then showed a new BIN capture
//                                  profile
//  11  pay-hsm-mkey-offscript        HSM: MKEK export attempted with
//                                  quorum credentials that were
//                                  rotated AFTER the ceremony agenda
//                                  was frozen
//  12  pay-switch-debug              payment switch: debug mode
//                                  enabled during the clearing window
//                                  (PIN-verify bypass flag set)
//  13  ti-cert-advisory-expiring     national-CERT advisory: egress
//                                  re-hit an IOC range in its final
//                                  validity window after a 40-day
//                                  quiet gap
//                                  (the mail-flow lane — relay
//                                  backscatter + transport-rule BCC
//                                  exfil — moves to wave 5, see the
//                                  note above)
//  14  dam-svcacct-rotation-miss     DAM: service account used a
//                                  fallback password path after its
//                                  rotation job failed silently
//  15  vault-token-ttl-extend        Vault: a prod token's TTL
//                                  extended to the max by a human
//                                  account (tokens renew; they do
//                                  not need maxing)
//  16  vault-shadow-recovery-key     Vault: a recovery key minted for
//                                  a sealed namespace by an account
//                                  with no DR-drill reference
//  17  acs-console-spray             badge-console logins: one
//                                  source tried crew accounts in
//                                  sequence (spray), no MFA on the
//                                  legacy console
//  18  med-clineng-usb-staging       clinical-engineering workstation:
//                                  USB write of a PACS staging tool
//                                  by a vendor-support account off
//                                  calibration schedule
//
// Registration is automatic (compilePattern): LEVEL_FIT, KEY_META,
// frequency class and difficulty stamp at import time, exactly like
// waves 1-3. All stories are L1/L2 (easy|medium) — no L3 content.
// Five NEW sensing surfaces get honest SOURCE_PRODUCT lanes (see
// siem.ts): Physical Security (LenelS2 OnGuard), BMS/BAS (Johnson
// Controls Metasys), Fleet Telematics (Geotab), Medical Devices
// (clinical device telemetry), Payment/HSM (Thales payShield).
// Categories stay inside the closed AlertCategory union (Insider
// Threat for physical per the wave-2 precedent, Data Security for
// OT/DAM/Vault per the wave-3 precedent, Network Security for the
// TI lane per the rd-* precedent).
// ============================================================
import type { PatternSpec } from './patterns'

export const L1L2_WAVE4_PATTERNS: PatternSpec[] = [

  // ---------------- 1. Badge clone at the turnstile ----------------
  {
    key: 'p2-acs-badge-clone-offhours', type: 'Badge Clone', source: 'Physical Security', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Insider Threat', rule: 'ACS-BADGE-CLONE-OFFHOURS', zone: 'Building perimeter', role: 'Access-control turnstiles', confidence: 'High', device: 'LenelS2 OnGuard reader join' },
    titles: ['Same badge at two doors {n3} seconds apart — clone geometry', 'Turnstile read door 3, then lab door 9 in under a minute (one badge)', '{user}\'s badge read at both the lobby and the lab inside {n3}s', 'Anti-passback violated: impossible walk time between readers'],
    description: 'Badge {user} badged through turnstile 3 at {company}, then the same credential read at lab door 9 only {n3} seconds later — a walk the floor plan says takes over three minutes. The badge owner badged OUT at 17:5x and is off-shift; both reads happened after hours, and no held-open event sits between them, so this is not tailgating — the credential itself exists in two places.',
    rawLog: 'ts={sha8} acs rule=ACS-BADGE-CLONE-OFFHOURS badge={user} read1="turnstile-3 (lobby)" read2="lab-door-9 (restricted)" gap_sec={n3} walk_time_sec=195 owner_status="badged-out 17:5x" after_hours=yes held_open_event=none mfa=none reader_fw="signo-6.4" site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'Two reads of one credential with impossible walk time is the clone signature — tailgating shows a held-open event, clones show two clean reads. Suspend the badge, pull both reader cameras, and check what the lab-door credential touched afterwards.',
    why: 'The geometry is the evidence: {n3} seconds between a lobby turnstile and a restricted lab door cannot be one person walking, and the owner being badged-out rules the badge genuine use out entirely.',
    actions: ['Suspend badge {user} at the OnGuard console', 'Pull turnstile-3 and lab-door-9 camera footage for the read window', 'List every access the lab-door credential made after the second read', 'Check the reader tamper latches (clones are usually skimmed at the reader)', 'Re-issue the credential and audit recent PIN changes'],
  },
  {
    key: 'p1-acs-badge-reader-test-wave', type: 'Badge Clone', source: 'Physical Security', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Insider Threat', rule: 'ACS-BADGE-CLONE-OFFHOURS', zone: 'Building perimeter', role: 'Access-control turnstiles', confidence: 'Low', device: 'LenelS2 OnGuard reader join' },
    titles: ['Reader commissioning wave: badge test reads across doors (WO-{n3})', 'Anti-passback test batch under work order WO-{n3}', 'Door-to-door reader latency tests with the master test badge', 'Badge-system acceptance run: paired reads in seconds'],
    description: 'The two-reads-in-seconds pattern fired during the badge-reader commissioning wave at {company}: the installer\'s master test badge was presented at turnstile 3 and lab door 9 back-to-back to measure reader latency, all under work order WO-{n3}, with the integrator on the sign-in sheet and both readers in test mode.',
    rawLog: 'ts={sha8} acs rule=ACS-BADGE-CLONE-OFFHOURS badge="itg-master-test" read1="turnstile-3 (lobby)" read2="lab-door-9 (restricted)" gap_sec={n3} walk_time_sec=195 work_order="WO-{n3}" reader_mode="commissioning" integrator_signed_in=yes after_hours=yes held_open_event=none site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'Paired reads under a commissioning work order with an integrator-signed test badge and readers in test mode is the acceptance-test pattern. Verify the work order lists both readers and close.',
    why: 'The discriminator: the credential is the integrator\'s master test badge, the reads sit inside the WO window, and both readers were in commissioning mode — clones read with employee badges at production readers.',
    actions: ['Verify work order WO-{n3} covers both readers', 'Confirm the badge is the integrator master test credential', 'Check the reader commissioning log matches the read times', 'Close with the work-order reference'],
  },

  // ---------------- 2. Server-hall door prop after hours ----------------
  {
    key: 'p2-acs-doorprop-serverhall', type: 'Door Prop', source: 'Physical Security', severity: 'Medium', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Insider Threat', rule: 'ACS-DOORPROP-SERVERHALL', zone: 'Data-centre hall', role: 'Door contact + REX sensor', confidence: 'Medium', device: 'LenelS2 OnGuard door controller' },
    titles: ['Server-hall door propped {mins} minutes past the alarm delay', 'Door 22 open past prop-delay after hours — no REX follow', 'Held-open alarm on the data-centre aisle, badge owner already out', 'Aisle door wedged: contact open, no exit read'],
    description: 'The data-centre aisle door at {company} has been held open {mins} minutes, past the 30-second prop alarm delay. The last credential through was {user}, who badged OUT of the building before the prop window started — so whoever holds the door came in earlier and stayed, or came through a gap the readers never saw. {n1} racks sit behind that door.',
    rawLog: 'ts={sha8} acs rule=ACS-DOORPROP-SERVERHALL door="aisle-22 (data-centre)" contact=open minutes_open={mins} prop_delay_sec=30 rex_follow=none last_credential={user} last_credential_direction=out after_hours=yes camera="aisle-22 (recording)" racks={n1} site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'A propped data-centre door after hours with the last credential heading OUT means someone is inside who did not badge in through that door. Dispatch the patrol, pull the aisle camera, and close the door before touching anything else.',
    why: 'The prop itself is the alert: physical access that the badge trail cannot account for, in the one room where unlogged hands on consoles matter most.',
    actions: ['Dispatch security patrol to aisle 22 and re-seat the door', 'Pull the aisle-22 camera for the whole open window', 'List console/KVM sessions on racks {n1} behind the door during the window', 'Sweep the hall for staged hardware or skimmer taps', 'Interview the last credential holder only if the camera shows a second person'],
  },
  {
    key: 'p1-acs-doorprop-fire-drill', type: 'Door Prop', source: 'Physical Security', severity: 'Low', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Insider Threat', rule: 'ACS-DOORPROP-SERVERHALL', zone: 'Data-centre hall', role: 'Door contact + REX sensor', confidence: 'Low', device: 'LenelS2 OnGuard door controller' },
    titles: ['Fire-marshal walkthrough: aisle door held for the sweep', 'Held-open during the fire drill (DR-{n3} schedule)', 'Marshal escort held door 22 open for the inspection', 'Aisle door prop under the quarterly fire walk'],
    description: 'Aisle door 22 stood open {mins} minutes during the scheduled fire-marshal walkthrough at {company} — drill reference DR-{n3}, the marshal escort badge present at the door the whole window, and the facilities log shows the walkthrough slot booked in advance. The door re-seated the minute the sweep finished.',
    rawLog: 'ts={sha8} acs rule=ACS-DOORPROP-SERVERHALL door="aisle-22 (data-centre)" contact=open minutes_open={mins} escort_badge="facilities-marshal-{n3}" drill_ref="DR-{n3}" facilities_log="booked slot" reseat="on sweep end" after_hours=no site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'A booked fire-marshal walkthrough with the escort badge at the door and a clean re-seat at the sweep end is the drill pattern. Verify DR-{n3} and the escort credential, then close.',
    why: 'The discriminator: the escort badge stood at the door for the entire window and the facilities schedule explains the prop before the analyst has to ask.',
    actions: ['Verify drill reference DR-{n3} in the facilities log', 'Confirm the escort badge was present for the full window', 'Confirm the door re-seated at sweep end', 'Close with the drill reference'],
  },

  // ---------------- 3. Unescorted visitor in the cage row ----------------
  {
    key: 'p2-acs-visitor-unescorted-cagerow', type: 'Unescorted Entry', source: 'Physical Security', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Insider Threat', rule: 'ACS-VISITOR-UNESCORTED-CAGEROW', zone: 'Colocation cage row', role: 'Visitor badge + escort correlation', confidence: 'High', device: 'LenelS2 OnGuard visitor join' },
    titles: ['Visitor badge alone in the cage row — escort read missing', 'Visitor V-{n3} scanned cage row 4 with no escort badge near', 'Unescorted visitor inside the colocation corridor for {mins} min', 'Escort gap: visitor credential at the cages, host credential elsewhere'],
    description: 'Visitor badge V-{n3} scanned into the colocation cage row at {company} and moved down the corridor for {mins} minutes — but the assigned escort\'s credential last read at the loading dock and never followed. The cage-row rule requires the host badge within 10 metres of every visitor read; this window has {n1} visitor reads and zero escort reads.',
    rawLog: 'ts={sha8} acs rule=ACS-VISITOR-UNESCORTED-CAGEROW visitor="V-{n3}" zone="cage-row-4" visitor_reads={n1} escort_reads=0 escort_badge_last="loading-dock" window_min={mins} rule_requirement="escort within 10m" host_meeting="none booked" site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'A visitor credential moving alone through a cage row with the host badge provably elsewhere is the escort violation that precedes tampering. Page the escort, send the patrol to the row, and pull the cage cameras for every visitor read.',
    why: 'The escort correlation IS the control: the visitor badge is valid, but every read came without the host credential the rule requires, so the entry was unescorted by definition.',
    actions: ['Page the assigned escort and confirm their location', 'Dispatch the patrol to cage row 4', 'Pull cage cameras for all {n1} visitor reads', 'List cage doors and interlocks opened during the window', 'Revoke the visitor badge if the escort cannot account for the gap'],
  },
  {
    key: 'p1-acs-visitor-escort-scan-lag', type: 'Unescorted Entry', source: 'Physical Security', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'False Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Insider Threat', rule: 'ACS-VISITOR-UNESCORTED-CAGEROW', zone: 'Colocation cage row', role: 'Visitor badge + escort correlation', confidence: 'Low', device: 'LenelS2 OnGuard visitor join' },
    titles: ['Escort badge read {n3}s after the visitor (reader lag)', 'Visitor/escort pairing with a reader sync gap', 'Corridor hand-off: escort badge caught the next reader', 'Escort follow lag on the cage-row join (clock skew)'],
    description: 'The escort-violation rule fired on visitor V-{n3} at {company}, but the join window is a reader sync artefact: the escort badge read at the SAME corridor reader {n3} seconds after the visitor (the pair walked together), and the visitor reads stop the moment the escort reads begin. The corridor reader pair runs {n3}s of clock skew between its two heads.',
    rawLog: 'ts={sha8} acs rule=ACS-VISITOR-UNESCORTED-CAGEROW visitor="V-{n3}" zone="cage-row-4" escort_badge="emp-{n2}" escort_first_read="same corridor reader" escort_gap_sec={n3} reader_clock_skew_sec={n3} pattern="paired walk" host_meeting="booked" site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'When the escort badge reads at the same reader seconds after the visitor and the pattern pairs up, the violation is reader clock skew, not a missing escort. Confirm the paired-walk shape and file the reader sync ticket.',
    why: 'The discriminator: escort reads EXIST in the window — the rule just paired them late. A real violation has zero escort reads for the whole corridor.',
    actions: ['Confirm the escort badge read within the corridor window', 'Verify the reader pair clock skew against the maintenance log', 'File the reader sync ticket with the skew figure', 'Close as a pairing artefact'],
  },

  // ---------------- 4. BMS HVAC setpoint tamper ----------------
  {
    key: 'p2-bms-hvac-setpoint-tamper', type: 'HVAC Setpoint Tamper', source: 'BMS/BAS', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'BMS-HVAC-SETPOINT-NIGHTSAVE-OFF', zone: 'OT/Building segment', role: 'BMS controller (HVAC)', confidence: 'High', device: 'Metasys setpoint anomaly watch' },
    titles: ['Night-setback disabled and hall setpoint raised to 08:xx', 'BMS setpoint rewrite outside the change window', 'Server-hall cooling target raised by an engineering account', 'HVAC schedule overridden — hall drift +{n1}°C by morning'],
    description: 'The building-management controller at {company} shows the server hall\'s night-setback schedule disabled and its cooling setpoint raised to 28°C at 02:xx by the engineering account {user} — no change ticket matches the window, and the account\'s normal BMS activity is read-only trend pulls. The hall temperature drifted +{n1}°C before the morning shift caught it; thermal shutdowns in that hall trip at 32°C.',
    rawLog: 'ts={sha8} bms rule=BMS-HVAC-SETPOINT-NIGHTSAVE-OFF controller="fadc-hall-2" night_setback=disabled setpoint_old="21C" setpoint_new="28C" actor={user} actor_history="read-only trends" change_ticket=none window="02:xx" hall_drift_c={n1} thermal_trip_c=32 site={host}',
    mitreId: 'T0853', mitreName: 'System Reprogramming', mitreTactic: 'Defense Impairment',
    triageGuide: 'A setpoint rewrite with no change ticket by an account that never writes is a control-system intrusion until proven otherwise. Restore the setpoint from the BMS, rotate the engineering credentials, and diff the controller\'s schedule table against the last backup.',
    why: 'Raising a server hall\'s cooling target is sabotage with a thermometer: no malware, no exfil — just heat walking the hall toward its thermal trip while everything still looks "up".',
    actions: ['Restore the 21°C setpoint and re-enable night setback', 'Suspend the {user} BMS credential and rotate the engineering password', 'Diff the FADC schedule table against the last known-good backup', 'Pull the BMS operator audit log for every write in the past 48h', 'Check the other halls for the same rewrite pattern'],
  },
  {
    key: 'p1-bms-setpoint-energy-drill', type: 'HVAC Setpoint Tamper', source: 'BMS/BAS', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'BMS-HVAC-SETPOINT-NIGHTSAVE-OFF', zone: 'OT/Building segment', role: 'BMS controller (HVAC)', confidence: 'Low', device: 'Metasys setpoint anomaly watch' },
    titles: ['Energy-curtailment drill: hall setpoints raised (EN-{n3})', 'Demand-response test window raised the cooling target', 'Facilities energy drill EN-{n3} on the hall setpoints', 'BMS setpoint shift under the demand-response schedule'],
    description: 'The setpoint shift on hall 2 at {company} matches the facilities energy-curtailment drill EN-{n3}: the demand-response window raised cooling targets building-wide per the drill plan, the change reference sits on the BMS event, and the hall never left the drill\'s +{n1}°C cap. The server hall was explicitly exempted in the plan but the controller applied the shift anyway — a drill-plan bug, not tampering.',
    rawLog: 'ts={sha8} bms rule=BMS-HVAC-SETPOINT-NIGHTSAVE-OFF controller="fadc-hall-2" setpoint_old="21C" setpoint_new="24C" actor="facilities-energy-{n3}" drill_ref="EN-{n3}" drill_cap_c=3 actual_drift_c={n1} exemption="server halls (misapplied)" site={host}',
    mitreId: 'T0853', mitreName: 'System Reprogramming', mitreTactic: 'Defense Impairment',
    triageGuide: 'A setpoint shift carrying a drill reference, authored by the facilities energy account, and staying inside the drill cap is the demand-response pattern — but a server hall should never be in it. Restore the hall and file the exemption-bug ticket.',
    why: 'The discriminator: the write carries the drill reference and stays inside the plan\'s cap; the real defect is the exemption the controller ignored.',
    actions: ['Restore the hall setpoint per the exemption list', 'File the exemption bug against drill EN-{n3}', 'Confirm the drift stayed inside the drill cap', 'Ask facilities to pin hall exclusions in the next drill plan'],
  },

  // ---------------- 5. Elevator dispatch anomaly ----------------
  {
    key: 'p2-bms-elevator-dispatch-firerecall', type: 'Elevator Dispatch Anomaly', source: 'BMS/BAS', severity: 'Medium', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'BMS-ELEVATOR-DISPATCH-FIRERECALL', zone: 'OT/Building segment', role: 'Elevator group controller', confidence: 'Medium', device: 'Elevator group dispatch watch' },
    titles: ['Fire-recall cleared and dispatch overridden off-hours', 'Elevator group taken out of recall mode by a lobby account', 'Car dispatch rewrite: express to floor 9, cameras dark', 'Group controller override — recall disabled at 23:xx'],
    description: 'The elevator group controller at {company} left fire-recall mode at 23:xx via a front-desk credential {user} — recall clears require the fire panel or facilities engineering, never the lobby console — and a dispatch override then made car 2 express to floor 9 (the executive floor) with the car camera flagged "maintenance" at the same minute.',
    rawLog: 'ts={sha8} bms rule=BMS-ELEVATOR-DISPATCH-FIRERECALL group="tower-a-cars" fire_recall="cleared" cleared_by={user} cleared_by_role="front-desk" allowed_clearers="fire-panel,facilities-eng" dispatch_override="car-2 express floor-9" car_camera="maintenance flag" window="23:xx" exec_floor=yes site={host}',
    mitreId: 'T0853', mitreName: 'System Reprogramming', mitreTactic: 'Defense Impairment',
    triageGuide: 'A front-desk credential clearing fire-recall and an express dispatch to the executive floor with the camera dark is someone arranging unobserved access. Pull the car camera "maintenance" flag author, hold car 2 at the lobby, and check floor 9 badge reads.',
    why: 'The three writes together are the story: recall cleared by a credential that cannot, a car sent express to the executive floor, and the one camera that would see it switched off.',
    actions: ['Hold car 2 at the lobby and restore fire-recall', 'Identify who set the car camera maintenance flag', 'Pull floor-9 badge reads for the window', 'Suspend the {user} lobby credential pending review', 'Diff the group controller schedule against last known-good'],
  },
  {
    key: 'p1-bms-elevator-inspection-mode', type: 'Elevator Dispatch Anomaly', source: 'BMS/BAS', severity: 'Low', weight: 3,
    levels: ['L1'], truth: 'False Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'BMS-ELEVATOR-DISPATCH-FIRERECALL', zone: 'OT/Building segment', role: 'Elevator group controller', confidence: 'Low', device: 'Elevator group dispatch watch' },
    titles: ['Recall test with the inspection crew (EI-{n3})', 'Fire-panel recall drill cleared by the inspector badge', 'Elevator inspection mode: recall cycled under EI-{n3}', 'Group controller in inspector hands — recall clear logged'],
    description: 'The recall clear on the tower-A group at {company} was the statutory elevator inspection EI-{n3}: the inspector badge cycled fire-recall as part of the test sequence, the "maintenance" camera flag is the inspection mode the standard requires, and the express dispatch was the inspector\'s car-call test to the top floor with the crew inside.',
    rawLog: 'ts={sha8} bms rule=BMS-ELEVATOR-DISPATCH-FIRERECALL group="tower-a-cars" fire_recall="cleared" cleared_by="inspector-badge-{n3}" inspection_ref="EI-{n3}" camera_flag="inspection mode (standard)" dispatch="car-call test, crew aboard" destination="floor-9 (top)" after_hours=no site={host}',
    mitreId: 'T0853', mitreName: 'System Reprogramming', mitreTactic: 'Defense Impairment',
    triageGuide: 'An inspector badge cycling recall under a statutory inspection reference, with the camera in the inspection mode the standard mandates, is the test sequence. Verify EI-{n3} and close.',
    why: 'The discriminator: the clear came FROM the inspector badge on the fire-panel path, and every anomaly in the event maps to a line in the inspection checklist.',
    actions: ['Verify inspection reference EI-{n3} and the inspector roster', 'Confirm the camera flag matches inspection mode', 'Confirm the crew was aboard for the car-call test', 'Close with the inspection reference'],
  },

  // ---------------- 6. Fleet telematics dongle spoof ----------------
  {
    key: 'p2-fleet-dongle-gpsjam', type: 'Telematics Dongle Spoof', source: 'Fleet Telematics', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'FLEET-DONGLE-GPSJAM-DUP-READER', zone: 'Fleet / telematics', role: 'OBD telematics dongle', confidence: 'Medium', device: 'Geotab dongle anomaly watch' },
    titles: ['GPS feed flatlined while the dongle kept POSTing from another tower', 'Vehicle {n3}: position frozen, heartbeat moving', 'Telematics split: no GPS fixes but live cellular handoffs', 'Dongle heartbeat says tower B, the truck was booked at yard A'],
    description: 'Vehicle {n3}\'s telematics feed at {company} shows GPS fixes flatlined for {mins} minutes while its dongle heartbeat kept POSTing normally — through a cellular tower 14 km from the truck\'s last position. GPS jamming plus a live heartbeat from elsewhere means either the dongle moved to another vehicle or someone is spoofing the position the fleet portal sees.',
    rawLog: 'ts={sha8} fleet rule=FLEET-DONGLE-GPSJAM-DUP-READER vehicle="veh-{n3}" gps_fixes=0 window_min={mins} heartbeat="normal cadence" tower_last="tower-B (14km from last fix)" last_fix="yard-A geofence" ignition=on odometer="unchanged" portal_position="frozen at last fix" site={host}',
    mitreId: 'T1557', mitreName: 'Adversary-in-the-Middle', mitreTactic: 'Collection',
    triageGuide: 'A heartbeat that keeps moving while GPS stands still is jam-or-spoof, not device failure — dead dongles go quiet, jammed ones keep talking. Call the driver, compare odometer against the frozen position, and check whether a second dongle serial surfaced on the account.',
    why: 'The split IS the detection: cellular handoffs prove the dongle physically moved while the reported position never changed, so the position the fleet believes is a lie.',
    actions: ['Call the driver and confirm the vehicle\'s real location', 'Compare odometer movement against the frozen position window', 'Check the account for a second dongle serial (clone swap)', 'Pull the tower handoff sequence for the {mins}-minute window', 'Flag the vehicle for physical dongle inspection at next depot stop'],
  },
  {
    key: 'p1-fleet-dongle-swap-maintenance', type: 'Telematics Dongle Spoof', source: 'Fleet Telematics', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'FLEET-DONGLE-GPSJAM-DUP-READER', zone: 'Fleet / telematics', role: 'OBD telematics dongle', confidence: 'Low', device: 'Geotab dongle anomaly watch' },
    titles: ['Dongle swap under the maintenance slot (WO-{n3})', 'Depot dongle R&R — GPS gap during the changeover', 'Telematics unit replacement on veh-{n3}, work order WO-{n3}', 'Position freeze during the dongle bench test'],
    description: 'The GPS/heartbeat split on vehicle {n3} at {company} sits exactly in the depot maintenance slot WO-{n3}: the technician pulled the dongle for replacement, the unit kept running on the bench (hence the live heartbeat from the workshop tower), and the new dongle serial registered on the account at the end of the window. The vehicle itself never left yard A.',
    rawLog: 'ts={sha8} fleet rule=FLEET-DONGLE-GPSJAM-DUP-READER vehicle="veh-{n3}" gps_fixes=0 window_min={mins} heartbeat="bench power (workshop tower)" work_order="WO-{n3}" job="dongle R&R" new_serial_registered=yes vehicle_movement="none (yard-A)" ignition=off site={host}',
    mitreId: 'T1557', mitreName: 'Adversary-in-the-Middle', mitreTactic: 'Collection',
    triageGuide: 'A GPS gap inside a dongle R&R slot with the heartbeat on bench power, the vehicle never moving, and a new serial registering at the end is the maintenance pattern. Verify the work order and the new serial, then close.',
    why: 'The discriminator: ignition off, zero vehicle movement, and the account gaining the replacement serial — a spoofed truck keeps driving.',
    actions: ['Verify work order WO-{n3} covers the dongle replacement', 'Confirm the new serial registered on the account', 'Confirm the vehicle never left yard A (no odometer movement)', 'Close with the work-order reference'],
  },

  // ---------------- 7. Fleet route deviation + fuel card ----------------
  {
    key: 'p2-fleet-route-deviation-fuelcard', type: 'Route Deviation', source: 'Fleet Telematics', severity: 'Medium', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'FLEET-ROUTE-DEV-FUELCARD', zone: 'Fleet / telematics', role: 'Geofence + fuel-card join', confidence: 'Medium', device: 'Geotab geofence watch' },
    titles: ['Truck left the lane and the fuel card spent at an off-route stop', 'Geofence exit + fuel purchase the manifest cannot explain', 'Route deviation with a same-hour fuel draw at an unscheduled stop', 'Cargo run detoured {mins} min — fuel card says the driver stopped'],
    description: 'Vehicle {n3} on the {app} run left its geofenced lane for {mins} minutes at {company}, and the paired fuel card drew twice at a station {n1} km off the manifest route in the same hour — the second draw was {mins} minutes after the first at a pump the route never touches. The driver\'s duty log shows "en route" for the whole window.',
    rawLog: 'ts={sha8} fleet rule=FLEET-ROUTE-DEV-FUELCARD vehicle="veh-{n3}" run={app} geofence="lane-7" exit_min={mins} fuel_card="card-{n2}" draws=2 station="off-route +{n1}km" duty_log="en route" dispatch_contact=none cargo_manifest="sealed" site={host}',
    mitreId: 'T1496', mitreName: 'Resource Hijacking', mitreTactic: 'Impact',
    triageGuide: 'A sealed-cargo truck off its lane with unexplained fuel draws and the duty log claiming en-route is either fuel fraud or the vehicle being used for something the manifest never authorised. Call the driver, check the station receipts against the draws, and pull the cab camera if fitted.',
    why: 'The fuel-card join turns a GPS detour into evidence: two draws at an unscheduled station mean someone paid for something the run does not include.',
    actions: ['Call the driver and log the account of the detour', 'Match the two card-{n2} draws to station receipts', 'Pull cab-camera footage for the deviation window', 'Check the tachograph against the duty log', 'Escalate to fleet ops for the cargo-integrity decision'],
  },
  {
    key: 'p1-fleet-route-detour-roadworks', type: 'Route Deviation', source: 'Fleet Telematics', severity: 'Low', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'FLEET-ROUTE-DEV-FUELCARD', zone: 'Fleet / telematics', role: 'Geofence + fuel-card join', confidence: 'Low', device: 'Geotab geofence watch' },
    titles: ['Signed detour on lane-7 (roadworks advisory RD-{n3})', 'Route deviation matching the roadworks advisory', 'Highway closure reroute — fuel stop on the posted detour', 'Geofence exit under the traffic advisory, driver log updated'],
    description: 'The lane-7 deviation at {company} matches the posted roadworks advisory RD-{n3}: the highway authority closed the segment at short notice, the posted detour is exactly the path the truck took, and the single fuel draw sits at the rest area ON the detour. The driver updated the duty log at the start of the reroute and dispatch acknowledged it.',
    rawLog: 'ts={sha8} fleet rule=FLEET-ROUTE-DEV-FUELCARD vehicle="veh-{n3}" run={app} geofence="lane-7" exit_min={mins} advisory="RD-{n3} highway closure" posted_detour="matched" fuel_draws=1 station="rest area on detour" duty_log="updated at reroute" dispatch_ack=yes site={host}',
    mitreId: 'T1496', mitreName: 'Resource Hijacking', mitreTactic: 'Impact',
    triageGuide: 'A deviation that tracks the posted closure advisory, with one fuel draw at a detour rest area and an acknowledged duty-log update, is the reroute pattern. Verify the advisory and close.',
    why: 'The discriminator: the route matches the official detour exactly, the fuel stop is on that detour, and the paperwork was updated while it happened — fraud updates logs afterwards.',
    actions: ['Verify advisory RD-{n3} covers the closed segment', 'Confirm the path matches the posted detour', 'Confirm the single draw was at the detour rest area', 'Close with the advisory reference'],
  },

  // ---------------- 8. Infusion pump dose-limit override ----------------
  {
    key: 'p2-med-pump-dose-override', type: 'Infusion Pump Config Drift', source: 'Medical Devices', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Endpoint Security', rule: 'MED-PUMP-DOSE-LIMIT-OVERRIDE', zone: 'Clinical VLAN', role: 'Infusion pump (DERS)', confidence: 'High', device: 'Clinical device config watch' },
    titles: ['Pump hard dose-limit overridden at 02:xx by a non-biomed login', 'DERS limit bypassed on pump {n3} — nursing-VLAN credential', 'Infusion guardrail disabled outside the biomed window', 'Dose-error guard off: config write from the wrong VLAN'],
    description: 'Infusion pump {n3} at {company} had its hard dose-limit (the DERS guardrail) overridden at 02:xx by credential {user} from the nursing VLAN — biomed engineering owns those writes from the engineering segment, and no calibration slot covers the window. The pump\'s drug library still shows the limit active in the UI while the runtime guard is off: the config drift between what the screen says and what the pump enforces.',
    rawLog: 'ts={sha8} meddev rule=MED-PUMP-DOSE-LIMIT-OVERRIDE pump="infusion-{n3}" library="icu-adult-v{mins}" guard_limit_old="5.0 mg/kg/hr" guard_runtime=off written_by={user} writer_vlan="nursing" owner_vlan="biomed-eng" calibration_slot=none ui_shows="limit active" window="02:xx" site={host}',
    mitreId: 'T1685', mitreName: 'Impair Defenses', mitreTactic: 'Defense Impairment',
    triageGuide: 'A safety guardrail switched off by a credential from the wrong VLAN with the UI still showing it active is a patient-safety incident first and an intrusion second. Send biomed to the pump, restore the limit, and pull the nursing-VLAN credential\'s whole session history.',
    why: 'The drift is the danger: the screen reassures the nurse while the runtime enforces nothing — and the write came from a segment that never legitimately touches pump config.',
    actions: ['Dispatch biomed to pump {n3} and restore the DERS limit now', 'Suspend the {user} nursing credential pending review', 'Pull the pump\'s config audit trail for every write this week', 'Check sibling pumps for the same runtime/UI drift', 'File the patient-safety event per clinical protocol'],
  },
  {
    key: 'p1-med-pump-config-biomed-push', type: 'Infusion Pump Config Drift', source: 'Medical Devices', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'MED-PUMP-DOSE-LIMIT-OVERRIDE', zone: 'Clinical VLAN', role: 'Infusion pump (DERS)', confidence: 'Low', device: 'Clinical device config watch' },
    titles: ['Biomed library push re-baselined the pump limits (CAL-{n3})', 'Drug-library update under calibration slot CAL-{n3}', 'Firmware + library night push from biomed engineering', 'Pump config write inside the biomed maintenance window'],
    description: 'The pump {n3} config write at {company} sits inside biomed engineering\'s calibration slot CAL-{n3}: the library push re-baselined the dose limits per the quarterly drug-library review, the write came from the biomed VLAN with the engineering service account, and the runtime guard and the UI agree after the push (both show the new baseline).',
    rawLog: 'ts={sha8} meddev rule=MED-PUMP-DOSE-LIMIT-OVERRIDE pump="infusion-{n3}" library="icu-adult-v{mins}" guard_limit_new="5.0 mg/kg/hr (re-baseline)" guard_runtime=on written_by="biomed-svc" writer_vlan="biomed-eng" calibration_slot="CAL-{n3}" ui_runtime_agree=yes window="scheduled night push" site={host}',
    mitreId: 'T1685', mitreName: 'Impair Defenses', mitreTactic: 'Defense Impairment',
    triageGuide: 'A library push from the biomed VLAN inside a calibration slot, with the runtime guard and UI agreeing after the write, is the quarterly re-baseline. Verify CAL-{n3} and the new library version, then close.',
    why: 'The discriminator: right VLAN, right service account, scheduled slot, and — the part the malicious story cannot fake — the runtime and the UI agree.',
    actions: ['Verify calibration slot CAL-{n3} and the library version', 'Confirm the write came from the biomed service account', 'Confirm runtime guard and UI agree on the new baseline', 'Close with the calibration reference'],
  },

  // ---------------- 9. PACS DICOM mass export ----------------
  {
    key: 'p2-med-pacs-mass-export', type: 'PACS Mass Export', source: 'Medical Devices', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'MED-PACS-DICOM-MASS-EXPORT', zone: 'Clinical imaging', role: 'PACS reading station', confidence: 'High', device: 'PACS export audit watch' },
    titles: ['{n1}K DICOM studies exported to USB from a reading station', 'Non-radiology login bulk-exported imaging studies', 'PACS export spike to removable media off-hours', 'Study dump: {n1}K exams, one USB serial, no research ref'],
    description: 'PACS reading station {host} at {company} exported {n1}K DICOM studies to removable media in a {mins}-minute window, started by login {user} — an account with no radiology role. No research protocol covers the export, the studies span {n2} different patients across three departments, and the USB serial had never touched the imaging segment before.',
    rawLog: 'ts={sha8} pacs rule=MED-PACS-DICOM-MASS-EXPORT station={host} login={user} login_role="non-radiology" studies={n1} patients={n2} departments=3 window_min={mins} dest="usb serial SN-{n3}" research_protocol=none prior_serial_use=none site={host}',
    mitreId: 'T1052.001', mitreName: 'Exfiltration Over USB', mitreTactic: 'Exfiltration',
    triageGuide: 'A bulk study export by a non-radiology login to a first-seen USB serial with no research protocol is health-data exfiltration until the protocol appears. Quarantine the station, pull the USB write log, and involve privacy/legal — this is a breach-notification decision, not just a ticket.',
    why: 'Volume plus role plus medium is the triad: {n1}K studies is not a case review, a non-radiology login has no reading business, and removable media is the exfil path of choice where egress is watched.',
    actions: ['Quarantine reading station {host} (keep the export logs intact)', 'Suspend the {user} account and pull its full session history', 'Identify the USB serial and chase its chain of custody', 'Enumerate the exported studies for the privacy impact assessment', 'Escalate to privacy officer per breach-notification policy'],
  },
  {
    key: 'p1-med-pacs-export-research-consent', type: 'PACS Mass Export', source: 'Medical Devices', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'MED-PACS-DICOM-MASS-EXPORT', zone: 'Clinical imaging', role: 'PACS reading station', confidence: 'Low', device: 'PACS export audit watch' },
    titles: ['Research cohort export under protocol RES-{n3}', 'IRB-approved study dump to the research share (de-identified)', 'PACS bulk export with a research protocol reference', 'Consented cohort export from the study workstation'],
    description: 'The bulk export from the imaging segment at {company} carries research protocol RES-{n3}: the IRB approval lists this exact cohort ({n2} patients, three departments), the export ran from the dedicated study workstation to the research share (not removable media), and the de-identification step logged completion before the transfer. The operator login belongs to the research coordinator on the protocol roster.',
    rawLog: 'ts={sha8} pacs rule=MED-PACS-DICOM-MASS-EXPORT station="research-ws-{n3}" login="research coordinator (protocol roster)" studies={n1} patients={n2} protocol="RES-{n3}" irb="approved" dest="research share" deident="logged complete" dest_type="network share" site={host}',
    mitreId: 'T1052.001', mitreName: 'Exfiltration Over USB', mitreTactic: 'Exfiltration',
    triageGuide: 'An export that matches its IRB protocol on cohort, destination and operator, with de-identification logged, is the research pipeline. Spot-check the protocol reference and close.',
    why: 'The discriminator: protocol reference, approved cohort size, rostered operator, network destination and a logged de-id step — every element the unauthorised story lacks.',
    actions: ['Verify protocol RES-{n3} and the approved cohort scope', 'Confirm the operator is on the protocol roster', 'Confirm the destination is the research share (not removable)', 'Spot-check the de-identification log entry'],
  },

  // ---------------- 10. POS terminal tamper ----------------
  {
    key: 'p2-pay-pos-tamper-skimmer', type: 'POS Tamper Event', source: 'Payment/HSM', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'PAY-POS-TAMPER-SKIMMER', zone: 'Retail lane', role: 'POS terminal (tamper switch)', confidence: 'High', device: 'Terminal tamper + BIN watch' },
    titles: ['Lane terminal opened mid-shift — new card-capture profile followed', 'POS tamper switch tripped, then an unknown BIN capture profile', 'Terminal case open during trading: skimmer geometry', 'Tamper event + unregistered capture profile on lane {n3}'],
    description: 'POS terminal on lane {n3} at {company} tripped its case tamper switch at 14:xx — mid-shift, with no service order on the lane — and within {mins} minutes the terminal\'s config showed a card-capture BIN profile that the estate manager never registered. Opening the case in trading hours plus a foreign capture profile is the skimmer installation sequence, not a fault.',
    rawLog: 'ts={sha8} pos rule=PAY-POS-TAMPER-SKIMMER lane="lane-{n3}" tamper="case open" service_order=none trading_hours=yes capture_profile="BIN-{n2} (unregistered)" profile_age_min={mins} pinpad_seal="intact (no entry)" previous_tamper="none in 400 days" site={host}',
    mitreId: 'T1557', mitreName: 'Adversary-in-the-Middle', mitreTactic: 'Collection',
    triageGuide: 'A tamper event with no service order during trading, followed by a capture profile the estate never registered, is a physical man-in-the-middle being installed on the card path. Take the lane out of service, keep the terminal for forensics (do not re-seat the case), and pull the profile\'s first captured transactions.',
    why: 'The sequence tells it: the case opened while customers were standing there, and the capture profile that appeared minutes later is the skimmer starting to eat card data.',
    actions: ['Take lane {n3} out of service and bag the terminal for forensics', 'Do NOT re-seat the case — preserve the tamper evidence', 'Pull the first transactions under BIN profile {n2} for the card-issuer list', 'Check every lane terminal for the same capture profile', 'Reconstruct lane camera coverage for the tamper minute'],
  },
  {
    key: 'p1-pay-pos-tamper-cleaning-bump', type: 'POS Tamper Event', source: 'Payment/HSM', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'False Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'PAY-POS-TAMPER-SKIMMER', zone: 'Retail lane', role: 'POS terminal (tamper switch)', confidence: 'Low', device: 'Terminal tamper + BIN watch' },
    titles: ['Tamper blip while the lane was being cleaned (no profile change)', 'Case-switch blip: cleaning crew bumped lane {n3}', 'Tamper event with the terminal back online in seconds', 'Single tamper transition, config unchanged — mechanical knock'],
    description: 'The tamper transition on lane {n3} at {company} lasted under {mins} seconds with the terminal back online by itself: the cleaning crew\'s cart clipped the pedestal at 06:xx per the lane camera, the terminal config is byte-identical before and after, and no capture profile changed. The switch that tripped is the case-contact sensor doing its job on a mechanical knock.',
    rawLog: 'ts={sha8} pos rule=PAY-POS-TAMPER-SKIMMER lane="lane-{n3}" tamper="case-contact blip" duration_sec={n3} self_recovered=yes config_diff=none capture_profile="unchanged" camera="cleaning cart 06:xx" pinpad_seal="intact" site={host}',
    mitreId: 'T1557', mitreName: 'Adversary-in-the-Middle', mitreTactic: 'Collection',
    triageGuide: 'A blip that self-recovers in seconds with a byte-identical config and the camera showing a cart bump is a mechanical knock. Verify the config diff is clean and close.',
    why: 'The discriminator: nothing changed — no profile, no seal break, no service anomaly — and the camera explains the physical event.',
    actions: ['Verify the terminal config diff is empty', 'Check the lane camera for the knock event', 'Confirm the pin-pad seal is intact', 'Close as a mechanical blip'],
  },

  // ---------------- 11. HSM key-ceremony deviation ----------------
  {
    key: 'p2-pay-hsm-mkey-offscript', type: 'HSM Key Ceremony Deviation', source: 'Payment/HSM', severity: 'Critical', weight: 4,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'PAY-HSM-MKEY-OFFSCRIPT', zone: 'Payment core / HSM', role: 'Hardware security module', confidence: 'High', device: 'payShield ceremony audit' },
    titles: ['MKEK export attempted with pre-rotation quorum credentials', 'Key ceremony off-script: export path with stale quorum cards', 'HSM: two-officer ceremony, one officer\'s card already rotated', 'Master-key export blocked — but the quorum tried anyway'],
    description: 'The payment HSM at {company} logged an MKEK export attempt whose quorum used officer {user}\'s smart card from the PREVIOUS rotation — the ceremony agenda froze credential versions a week ago, and that card version was retired at the last rotation. Export was blocked (the HSM rejects retired cards), but the attempt with a retired quorum credential means someone is holding ceremony material that should have been destroyed, and knows the two-officer procedure.',
    rawLog: 'ts={sha8} hsm rule=PAY-HSM-MKEY-OFFSCRIPT operation="MKEK export" result=blocked quorum_officers=2 card_user={user} card_version="v{n2} (retired)" agenda_frozen_version="v{n3}" attempt_path="offline ceremony mode" last_rotation="72h ago" card_destruction="logged as destroyed" site={host}',
    mitreId: 'T1552', mitreName: 'Unsecured Credentials', mitreTactic: 'Credential Access',
    triageGuide: 'A blocked export with a card the destruction log says no longer exists means the ceremony controls have leaked. Freeze the HSM, pull the physical ceremony records, and treat every key the retired quorum could have touched as suspect — the block proves the HSM held, not that the material is contained.',
    why: 'The attempt IS the incident: nobody legitimately attempts a master-key export with a card that was destroyed — the destruction log being wrong is itself a payment-network reportable event.',
    actions: ['Freeze the HSM and halt all ceremony operations', 'Pull the physical ceremony + destruction logs for card v{n2}', 'Interview the ceremony officers and the key-custodian chain', 'Assess every key the retired quorum could reach for re-ceremony', 'Prepare the payment-network notification per scheme rules'],
  },
  {
    key: 'p1-pay-hsm-ceremony-observer-quorum', type: 'HSM Key Ceremony Deviation', source: 'Payment/HSM', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'PAY-HSM-MKEY-OFFSCRIPT', zone: 'Payment core / HSM', role: 'Hardware security module', confidence: 'Low', device: 'payShield ceremony audit' },
    titles: ['Ceremony observer\'s card presented out of role (CER-{n3})', 'Trainee observer card tripped the ceremony-order rule', 'Key ceremony CER-{n3}: observer slot read as officer slot', 'Ceremony-order deviation — observer card, no quorum weight'],
    description: 'The ceremony-order rule fired at {company} when the OBSERVER card in ceremony CER-{n3} was presented in the officer slot sequence: the trainee observer inserted their card at step 4 instead of merely witnessing it. The card carries no quorum weight (the HSM ignored it for authorisation), the ceremony completed with the correct officer cards, and the deviation is a training note on the ceremony record.',
    rawLog: 'ts={sha8} hsm rule=PAY-HSM-MKEY-OFFSCRIPT ceremony="CER-{n3}" event="observer card presented at step 4" card_role="observer (no quorum weight)" quorum_result="not counted" ceremony_result="completed with officer cards v{n2}" deviation_class="training note" audit_witness=yes site={host}',
    mitreId: 'T1552', mitreName: 'Unsecured Credentials', mitreTactic: 'Credential Access',
    triageGuide: 'An observer card read in the wrong slot that carries no quorum weight and changes nothing about the authorisation is a ceremony-order training note. Verify the ceremony record shows the officer cards carried the quorum and close.',
    why: 'The discriminator: the card had no weight — the HSM counted the right officer cards — and the ceremony record already carries the deviation as a training note.',
    actions: ['Verify the ceremony record shows the officer quorum carried', 'Confirm the observer card has no authorisation weight', 'File the training note for the ceremony team', 'Close with the ceremony reference'],
  },

  // ---------------- 12. Payment switch debug mode ----------------
  {
    key: 'p2-pay-switch-debug-clearing', type: 'Payment Switch Debug Mode', source: 'Payment/HSM', severity: 'Critical', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'PAY-SWITCH-DEBUG-CLEARING', zone: 'Payment core', role: 'Payment switch (clearing)', confidence: 'High', device: 'Payment-switch integrity watch' },
    titles: ['Switch debug mode ON during the clearing window', 'PIN-verify bypass flag set mid-clearing at the switch', 'Debug profile enabled while transactions were flowing', 'Clearing run with integrity checks disabled — config delta'],
    description: 'The payment switch at {company} entered debug mode at 13:xx — inside the live clearing window — with the PIN-verify bypass flag set. Debug mode drops the transaction-integrity assertions; the config delta was pushed by {user}, an account whose change window expired at midnight, and the clearing run kept flowing the whole time the checks were down.',
    rawLog: 'ts={sha8} switch rule=PAY-SWITCH-DEBUG-CLEARING profile="debug" pin_verify_bypass=yes window="13:xx (live clearing)" pushed_by={user} change_window="expired at 00:00" integrity_assertions=off transactions_during="continued" config_delta="pin_verify, dual_auth" previous_debug_use="none in 2 years" site={host}',
    mitreId: 'T1685', mitreName: 'Impair Defenses', mitreTactic: 'Defense Impairment',
    triageGuide: 'Debug mode on a live payment switch with the PIN-verify bypass is payment integrity turned off while money moves. Fail back to the production profile NOW, reconcile every transaction from the window against the issuer records, and treat the pusher account as compromised until proven otherwise.',
    why: 'The bypass flag is not a debugging convenience in this window — it is the difference between a switch that proves transactions and one that trusts them.',
    actions: ['Restore the production profile immediately (fail-over path)', 'Suspend the {user} switch account', 'Reconcile all clearing-window transactions against issuer records', 'Pull the config-audit history for the exact delta and its source session', 'Notify the payment scheme per the integrity-incident policy'],
  },
  {
    key: 'p1-pay-switch-debug-vendor-session', type: 'Payment Switch Debug Mode', source: 'Payment/HSM', severity: 'High', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'PAY-SWITCH-DEBUG-CLEARING', zone: 'Payment core', role: 'Payment switch (clearing)', confidence: 'Low', device: 'Payment-switch integrity watch' },
    titles: ['Cert vendor session on the standby switch (SUP-{n3})', 'Debug profile on the STANDBY switch under vendor support', 'Payment vendor bench session — clearing unaffected', 'Switch debug under support ticket SUP-{n3}, standby node only'],
    description: 'The debug-mode event at {company} was the payment-vendor certification session SUP-{n3}: it ran on the STANDBY switch node, the live clearing stream never touched the debug profile, the session carried the vendor support ticket and a screenshare record, and the production node\'s config is untouched through the whole window.',
    rawLog: 'ts={sha8} switch rule=PAY-SWITCH-DEBUG-CLEARING node="standby-{n3}" profile="debug" pin_verify_bypass="lab dataset only" live_clearing="unaffected (production node)" ticket="SUP-{n3}" vendor_session="screenshare on record" production_config="untouched" window="scheduled support slot" site={host}',
    mitreId: 'T1685', mitreName: 'Impair Defenses', mitreTactic: 'Defense Impairment',
    triageGuide: 'Debug on the standby node under a vendor support ticket, with the production config untouched and the bypass scoped to lab data, is the certification-session pattern. Verify SUP-{n3} and the node split, then close.',
    why: 'The discriminator: it is the STANDBY node — the node whose job is to be rebuilt — and the bypass never saw a real transaction.',
    actions: ['Verify ticket SUP-{n3} and the vendor session record', 'Confirm the debug profile ran on the standby node only', 'Confirm the production node config is untouched', 'Close with the support reference'],
  },

  // ---------------- 13. CERT advisory expiring-IOC re-hit ----------------
  {
    key: 'p2-ti-cert-advisory-expiring', type: 'CERT Advisory Match', source: 'Threat Intel', severity: 'Medium', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Network Security', rule: 'TI-CERT-ADVISORY-IOC-EXPIRY', zone: 'Internet egress', role: 'Egress + national-CERT feed join', confidence: 'Medium', device: 'CERT advisory feed correlation' },
    titles: ['Egress re-hit an advisory IOC range in its final validity window', 'Quiet for 40 days, then the CERT range again — twice', 'Advisory IOC match after a long silence: check the host, not the feed', 'Expiring CERT indicator re-hit from {host}'],
    description: 'Egress from {host} at {company} hit the national-CERT advisory range in its FINAL validity window — the indicator expires this week, traffic to it was quiet for 40 days, and now {n1} connections appeared in {mins} minutes. Expiring-range re-hits after long silences are usually a late callback: the adversary assumes the indicator will age out before anyone correlates.',
    rawLog: 'ts={sha8} ti rule=TI-CERT-ADVISORY-IOC-EXPIRY src={int} host={host} advisory_range="cert-block-{n2}" indicator_state="final validity window" prior_silence_days=40 connections={n1} window_min={mins} egress_bytes={n3} first_seen="advisory day 1" site={host}',
    mitreId: 'T1583', mitreName: 'Acquire Infrastructure', mitreTactic: 'Resource Development',
    triageGuide: 'Do not dismiss an indicator because it is about to expire — re-hits in the final window are chosen for exactly that. Isolate {host}, pull the process that made the {n1} connections, and ask the CERT contact whether the range appeared in fresher intelligence under a different name.',
    why: 'The timing is the tell: 40 days of silence breaking in the indicator\'s last week is behaviour tuned to feed hygiene, not coincidence.',
    actions: ['Isolate {host} pending the process pull', 'Identify the process + binary behind the {n1} connections', 'Query the CERT platform for successor indicators on the same range', 'Extend the indicator locally so it cannot expire mid-investigation', 'Check the 40-day silence window for DNS-only contact (the beacon may have changed ports)'],
  },
  {
    key: 'p1-ti-cert-advisory-shared-nat', type: 'CERT Advisory Match', source: 'Threat Intel', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Network Security', rule: 'TI-CERT-ADVISORY-IOC-EXPIRY', zone: 'Internet egress', role: 'Egress + national-CERT feed join', confidence: 'Low', device: 'CERT advisory feed correlation' },
    titles: ['Advisory range hit from the shared NAT pool — cloud egress', 'CERT IOC match on the NAT egress IP (no per-host attribution)', 'Shared-egress match: the range hosts a legitimate SaaS CDN', 'Feed hit explained: NAT IP + CDN overlap on the advisory range'],
    description: 'The advisory-range match at {company} attributes to the shared NAT egress pool: the "internal" source is the NAT exit itself, the destination range overlaps a legitimate SaaS CDN front (the advisory notes the range is shared infrastructure), and the per-host logs show {app} update traffic in the same window — the CDN explains the hit, and the advisory\'s own footnote flags the overlap.',
    rawLog: 'ts={sha8} ti rule=TI-CERT-ADVISORY-IOC-EXPIRY src="nat-egress-pool" advisory_range="cert-block-{n2}" advisory_footnote="shared CDN infrastructure" per_host="updates for {app} in window" cdn_overlap=yes connections={n1} indicator_state="final validity window" attribution="none per-host" site={host}',
    mitreId: 'T1583', mitreName: 'Acquire Infrastructure', mitreTactic: 'Resource Development',
    triageGuide: 'When the match sits on the NAT exit, the advisory itself flags shared infrastructure, and per-host logs show routine traffic to the overlapping CDN, the hit is attribution loss, not compromise. Document the CDN overlap for the feed-maintenance note and close.',
    why: 'The discriminator: no per-host attribution exists to investigate — the exit IP is shared, the advisory footnote admits the overlap, and the per-host window contains only update traffic.',
    actions: ['Confirm the source is the NAT exit (no per-host match)', 'Read the advisory footnote on the shared CDN overlap', 'Confirm per-host logs show {app} updates only', 'File the feed-maintenance note so the CDN range gets a hygiene flag'],
  },

  // ---------------- 14. DAM service-account rotation miss ----------------
  {
    key: 'p2-dam-svcacct-rotation-miss', type: 'DAM Credential Stuff', source: 'Database Audit', severity: 'Medium', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'DAM-SVCACCT-PW-ROTATION-MISS', zone: 'Database tier', role: 'Database activity monitoring', confidence: 'Medium', device: 'DAM credential-path watch' },
    titles: ['Service account used the fallback password path after rotation failed', 'DAM: app service account on the legacy auth path post-rotation', 'Rotation job failed silently — the fallback path is now the only path', 'Database login via fallback path by the finance-app account'],
    description: 'DAM at {company} shows the finance-app service account {user} authenticating through the LEGACY fallback password path — the path the rotation policy retired — after the nightly rotation job failed silently at 02:xx. The account\'s Kerberos path is dead, the fallback accepts the OLD password hash, and the session that got in ran a schema listing plus a {n1}-row table read from the payments schema within {mins} minutes.',
    rawLog: 'ts={sha8} dam rule=DAM-SVCACCT-PW-ROTATION-MISS account={user} auth_path="legacy fallback (retired)" rotation_job="failed 02:xx (silent)" kerberos_path="dead" session_source={int} first_actions="schema listing, {n1}-row read (payments)" window_min={mins} old_hash_accepted=yes site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'A rotation failure that quietly leaves the old password working is a standing credential leak, and the first session through it is the question. Kill the fallback path, force the rotation, and forensically review the {n1}-row read before deciding whether the session was the app or someone with the old hash.',
    why: 'The fallback path accepting a retired hash means anyone who ever captured that password still has access — and the schema-plus-read session is not the application\'s normal startup shape.',
    actions: ['Disable the legacy fallback auth path at the database tier', 'Force the rotation and verify the new hash on the Kerberos path', 'Pull the full session SQL for the {mins}-minute window', 'Diff the session source against the app-tier known IPs', 'Fix the rotation job to alert loudly instead of failing silently'],
  },
  {
    key: 'p1-dam-svcacct-rotation-window', type: 'DAM Credential Stuff', source: 'Database Audit', severity: 'Low', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'DAM-SVCACCT-PW-ROTATION-MISS', zone: 'Database tier', role: 'Database activity monitoring', confidence: 'Low', device: 'DAM credential-path watch' },
    titles: ['Rotation-window fallback use by the finance app (CHG-{n3})', 'Service account on the fallback path inside the change window', 'Scheduled rotation: fallback path used during cutover', 'DAM sees the legacy path during the approved change CHG-{n3}'],
    description: 'The fallback-path logins at {company} sit inside the approved rotation window CHG-{n3}: the rotation runbook deliberately keeps the legacy path warm until the app tier confirms the new hash on every node, the logins cluster in the first 10 minutes of the window, and the runbook\'s verification checklist closed green at the end — the fallback then went dark.',
    rawLog: 'ts={sha8} dam rule=DAM-SVCACCT-PW-ROTATION-MISS account={user} auth_path="legacy fallback (window)" ticket="CHG-{n3}" logins_cluster="first 10 min of window" runbook="keep-warm-until-confirmed" verification="checklist green" fallback_after_window="none" session_shape="app startup reads only" site={host}',
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
    triageGuide: 'Fallback use inside an approved rotation window, clustered at cutover with the checklist closing green and the path going dark afterwards, is the runbook working. Verify CHG-{n3} and the post-window silence, then close.',
    why: 'The discriminator: the runbook EXPECTS the fallback during cutover — the alert-worthy pattern is fallback use after the window, which the log shows never happened.',
    actions: ['Verify change ticket CHG-{n3} and the runbook keep-warm step', 'Confirm the verification checklist closed green', 'Confirm zero fallback logins after the window', 'Close with the change reference'],
  },

  // ---------------- 15. Vault token TTL max-extend ----------------
  {
    key: 'p2-vault-token-ttl-max-extend', type: 'Vault Token TTL Extend', source: 'Secrets Vault', severity: 'Medium', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'VAULT-TOKEN-TTL-MAX-EXTEND', zone: 'Secrets tier', role: 'Vault token store', confidence: 'Medium', device: 'Vault audit log watch' },
    titles: ['Prod token TTL extended to the maximum by a human login', 'Token renewal pushed to the ceiling — {user} hand-extended it', 'Vault token maxed out: 32-day TTL on a prod namespace', 'Token that should live 1 hour now lives a month'],
    description: 'Vault at {company} shows a production namespace token\'s TTL extended to the 32-day maximum by human login {user} — the token was minted by the deploy pipeline with a one-hour TTL, tokens renew automatically and never need hand-extension, and the extension happened at 21:xx with no deploy running. A maxed token is a standing key to every secret in the namespace.',
    rawLog: 'ts={sha8} vault rule=VAULT-TOKEN-TTL-MAX-EXTEND token="hvs-token (prod ns)" ttl_old="1h (pipeline mint)" ttl_new="768h (max)" extended_by={user} extended_via="human login" deploy_running=none window="21:xx" renewal_policy="auto (no hand-extension)" namespace="prod/payments" site={host}',
    mitreId: 'T1550', mitreName: 'Use Alternate Authentication Material', mitreTactic: 'Lateral Movement',
    triageGuide: 'Nobody hand-extends a token that renews itself — maxing a TTL is buying time on a stolen key. Revoke the token, check every secret it read, and forensically review the {user} session that did the extension.',
    why: 'The TTL jump is the whole story: one hour of pipeline access became a month of standing access, granted by a human at an hour when no pipeline had business in the namespace.',
    actions: ['Revoke the token immediately and audit its full read history', 'Suspend {user} and pull its Vault session records', 'Diff the namespace policy — was self-extension even allowed?', 'Check every secret the token touched for downstream credential rotation', 'Add an alert on any TTL extension beyond policy default'],
  },
  {
    key: 'p1-vault-ttl-batch-job-extend', type: 'Vault Token TTL Extend', source: 'Secrets Vault', severity: 'Low', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'VAULT-TOKEN-TTL-MAX-EXTEND', zone: 'Secrets tier', role: 'Vault token store', confidence: 'Low', device: 'Vault audit log watch' },
    titles: ['Quarter-end batch token extended per the long-run policy', 'Vault TTL extension inside the batch calendar (JOB-{n3})', 'Token extended for the reconciliation long-run — policy-backed', 'Scheduled {mins}-hour batch justified the TTL bump'],
    description: 'The TTL extension at {company} matches the quarter-end batch policy JOB-{n3}: the reconciliation long-run holds a namespace token for {mins} hours, the policy explicitly grants the batch role TTL extension for the run, and the extension was performed by the batch service identity (not a human) inside the scheduled window with the job reference on the audit entry.',
    rawLog: 'ts={sha8} vault rule=VAULT-TOKEN-TTL-MAX-EXTEND token="batch-token (JOB-{n3})" ttl_old="1h" ttl_new="{mins}h (policy for long-run)" extended_by="batch service identity" policy="quarter-end long-run grant" job="JOB-{n3}" window="scheduled" human_actor=none site={host}',
    mitreId: 'T1550', mitreName: 'Use Alternate Authentication Material', mitreTactic: 'Lateral Movement',
    triageGuide: 'A TTL bump by the batch service identity inside its scheduled window, with the long-run policy granting exactly that bump, is the quarter-end pattern. Verify JOB-{n3} and the policy grant, then close.',
    why: 'The discriminator: the actor is the service identity, the policy pre-authorises the bump, and the job reference ties the extension to a scheduled run — none of which a hand-extension at 21:xx has.',
    actions: ['Verify job reference JOB-{n3} and its schedule', 'Confirm the long-run policy grants the batch role TTL extension', 'Confirm the extending identity is the batch service account', 'Close with the job reference'],
  },

  // ---------------- 16. Shadow recovery-key mint ----------------
  {
    key: 'p2-vault-shadow-recovery-key', type: 'Recovery Key Mint', source: 'Secrets Vault', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Data Security', rule: 'VAULT-SHADOW-RECOVERY-KEY-MINT', zone: 'Secrets tier', role: 'Vault recovery/DR engine', confidence: 'High', device: 'Vault audit log watch' },
    titles: ['Recovery key minted for a sealed namespace — no DR drill', 'Vault: new recovery key on prod/finance with no incident ref', 'DR engine used at 03:xx with nothing broken', 'Shadow recovery key: minted, unlogged in the DR calendar'],
    description: 'Vault\'s recovery engine at {company} minted a new recovery key for the sealed prod/finance namespace at 03:xx by login {user} — the DR calendar shows no drill, no incident ticket references recovery, and the namespace\'s seal was never reported broken. A recovery key nobody needed is a backdoor: it decrypts the namespace without touching the normal auth path, and nothing alarms when it is used.',
    rawLog: 'ts={sha8} vault rule=VAULT-SHADOW-RECOVERY-KEY-MINT namespace="prod/finance (sealed)" operation="recovery key mint" actor={user} dr_calendar="no drill" incident_ref=none seal_status="intact" mint_window="03:xx" key_scope="namespace-wide decrypt" notify_path="none (silences)" site={host}',
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    triageGuide: 'Recovery is for broken seals and drills — an intact namespace with a fresh recovery key and no incident means someone built a silent way back in. Revoke the key, re-seal the namespace, and treat the minting session as a full compromise of that actor\'s credentials.',
    why: 'The recovery path is deliberately loud in every legitimate use; this mint is the quiet version, which is exactly what persistence looks like in a secrets platform.',
    actions: ['Revoke the recovery key and re-seal prod/finance', 'Suspend {user} and reconstruct the 03:xx session', 'Diff the DR calendar + incident register against the mint window', 'Audit every recovery-path use across all namespaces this quarter', 'Add a mint-requires-incident-reference hard gate'],
  },
  {
    key: 'p1-vault-dr-drill-recovery-mint', type: 'Recovery Key Mint', source: 'Secrets Vault', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Data Security', rule: 'VAULT-SHADOW-RECOVERY-KEY-MINT', zone: 'Secrets tier', role: 'Vault recovery/DR engine', confidence: 'Low', device: 'Vault audit log watch' },
    titles: ['DR drill mint on the scratch namespace (DR-{n3})', 'Recovery-key mint inside the quarterly DR exercise', 'Practice namespace minted a recovery key — drill on record', 'DR exercise DR-{n3}: recovery path exercised on the replica'],
    description: 'The recovery-key mint at {company} is the quarterly DR drill DR-{n3}: it ran on the scratch/replica namespace (not prod), the drill calendar books the slot, the incident register carries the exercise reference, and the drill\'s own checklist requires exactly this mint to prove the recovery path works. The key was revoked at the drill\'s teardown step, logged.',
    rawLog: 'ts={sha8} vault rule=VAULT-SHADOW-RECOVERY-KEY-MINT namespace="scratch/replica (drill target)" operation="recovery key mint" drill_ref="DR-{n3}" calendar="booked slot" incident_register="exercise reference" checklist_step="mint to prove path" key_revoked="yes (teardown, logged)" site={host}',
    mitreId: 'T1098', mitreName: 'Account Manipulation', mitreTactic: 'Persistence',
    triageGuide: 'A mint on the scratch namespace inside a booked drill slot, with the checklist requiring it and the teardown revoking it, is the DR program working. Verify DR-{n3} and the revocation entry, then close.',
    why: 'The discriminator: different namespace, booked slot, and — the decisive detail — the key was revoked at teardown and the log says so.',
    actions: ['Verify drill DR-{n3} in the calendar and register', 'Confirm the mint was on the scratch/replica namespace', 'Confirm the teardown revocation is logged', 'Close with the drill reference'],
  },

  // ---------------- 17. Badge-console password spray ----------------
  {
    key: 'p2-acs-console-spray-crew', type: 'Badge Console Spray', source: 'Physical Security', severity: 'Medium', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'scanner', frequency: 'rare',
    meta: { category: 'Identity Security', rule: 'ACS-CONSOLE-SPRAY-CREW', zone: 'Physical security plane', role: 'Badge admin console', confidence: 'Medium', device: 'OnGuard console auth watch' },
    titles: ['One source trying crew badge-console accounts in sequence', '{n1} console logins across crew accounts from one IP', 'Badge console spray — the legacy client has no MFA', 'Console auth burst: {user} then {n3} crew accounts, one source'],
    description: 'The badge-admin console at {company} saw {n1} failed logins across {n3} different guard/crew accounts from a single source in {mins} minutes — the classic spray shape (one password, many accounts, no lockout on the legacy console). The console predates the SSO estate and carries no MFA, so a single working password opens every door schedule in the building.',
    rawLog: 'ts={sha8} acs rule=ACS-CONSOLE-SPRAY-CREW console="onguard-admin" source={int} attempts={n1} target_accounts={n3} pattern="sequence across crew" lockout="none (legacy client)" mfa="none (pre-SSO)" first_target={user} window_min={mins} site={host}',
    mitreId: 'T1110.003', mitreName: 'Brute Force: Password Spraying', mitreTactic: 'Credential Access',
    triageGuide: 'A spray against the one console without MFA is aiming at door schedules, not data. Block the source, force resets on the crew accounts, and get the console behind SSO + MFA — the spray will simply repeat until it does.',
    why: 'The target choice is the story: the attacker picked the console whose auth model never got the modernisation, because one weak crew password equals building-wide access control.',
    actions: ['Block the source IP at the console and the segment firewall', 'Force credential resets on the {n3} targeted crew accounts', 'Check whether any crew account logged in successfully from that source', 'Hunt for the same pattern against other pre-SSO systems', 'Prioritise the console for the SSO/MFA migration'],
  },
  {
    key: 'p1-acs-console-new-guard-onboarding', type: 'Badge Console Spray', source: 'Physical Security', severity: 'Low', weight: 3,
    levels: ['L1'], truth: 'False Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Identity Security', rule: 'ACS-CONSOLE-SPRAY-CREW', zone: 'Physical security plane', role: 'Badge admin console', confidence: 'Low', device: 'OnGuard console auth watch' },
    titles: ['New-guard onboarding: shared-terminal first logins (OB-{n3})', 'Console login burst from the security training room', 'Onboarding class OB-{n3} hitting the console trainer', 'Guard trainees on the shared terminal — watch the roster'],
    description: 'The {n1} console attempts at {company} came from the security-team training room terminal during onboarding class OB-{n3}: each new guard made first-time logins from the shared machine against the training tenant, the roster lists the {n3} accounts in sequence, and the trainer\'s walkthrough of the console login screen matches the attempt cadence. The training tenant has no production door schedules.',
    rawLog: 'ts={sha8} acs rule=ACS-CONSOLE-SPRAY-CREW console="training tenant (onboarding)" source="training room terminal" attempts={n1} target_accounts={n3} roster="class OB-{n3}" tenant="training (no production doors)" cadence="trainer walkthrough" site={host}',
    mitreId: 'T1110.003', mitreName: 'Brute Force: Password Spraying', mitreTactic: 'Credential Access',
    triageGuide: 'Attempts from the training terminal against the training tenant, in roster order during a booked class, are onboarding noise. Verify the roster and confirm the tenant boundary, then close.',
    why: 'The discriminator: wrong tenant (training, no doors), the right room, and the account order follows the class roster — a spray has no roster.',
    actions: ['Verify class roster OB-{n3} against the attempt sequence', 'Confirm the attempts hit the training tenant only', 'Confirm the source is the training-room terminal', 'Close with the onboarding reference'],
  },

  // ---------------- 18. Clinical-engineering USB staging ----------------
  {
    key: 'p2-med-clineng-usb-staging', type: 'Clinical Workstation USB', source: 'Medical Devices', severity: 'High', weight: 3,
    levels: ['L1', 'L2'], truth: 'True Positive', intel: 'malicious', frequency: 'rare',
    meta: { category: 'Endpoint Security', rule: 'MED-CLINENG-USB-STAGING', zone: 'Clinical VLAN', role: 'Clinical-engineering workstation', confidence: 'High', device: 'Clinical endpoint device-control watch' },
    titles: ['Vendor account wrote a staging tool to USB on the PACS workstation', 'USB write off calibration: svc-{n2} dropped a binary at 03:xx', 'Clinical workstation: unsigned tool on removable media', 'Off-schedule vendor USB write on the imaging bench'],
    description: 'The clinical-engineering workstation at {company} logged a USB write at 03:xx by vendor-support account svc-{n2} — a {n1}-KB unsigned binary written to removable media, outside any calibration slot, from the shared imaging bench that talks to the PACS segment. The account\'s support contract covers business hours; the binary has no code-signing and no ticket.',
    rawLog: 'ts={sha8} meddev rule=MED-CLINENG-USB-STAGING station="clineng-bench-{n3}" actor="svc-{n2} (vendor support)" usb_write="unsigned binary, {n1}KB" dest="removable media" ticket=none calibration_slot=none support_contract="business hours" window="03:xx" signing="none" pacs_adjacent=yes site={host}',
    mitreId: 'T1091', mitreName: 'Replication Through Removable Media', mitreTactic: 'Lateral Movement',
    triageGuide: 'An unsigned binary on removable media from a vendor account working hours it is not contracted for is staging, not support. Quarantine the workstation, bag the media, and check every other bench for the same binary hash.',
    why: 'The USB path is the classic air-gap crossing: the imaging bench is the one clinical host both removable media and the PACS segment touch, and 03:xx with no ticket is when that gets abused.',
    actions: ['Quarantine the clinical workstation and image it', 'Secure the removable media for forensic hashing', 'Suspend svc-{n2} and pull its full activity window', 'Sweep the PACS segment for the binary\'s hash', 'Check the other clinical benches for identical USB writes'],
  },
  {
    key: 'p1-med-clineng-usb-calibration', type: 'Clinical Workstation USB', source: 'Medical Devices', severity: 'Medium', weight: 3,
    levels: ['L1'], truth: 'Benign True Positive', intel: 'clean', frequency: 'uncommon',
    meta: { category: 'Endpoint Security', rule: 'MED-CLINENG-USB-STAGING', zone: 'Clinical VLAN', role: 'Clinical-engineering workstation', confidence: 'Low', device: 'Clinical endpoint device-control watch' },
    titles: ['Vendor calibration package on the sanctioned USB (CAL-{n3})', 'Signed calibration tool written during the scheduled slot', 'Clinical vendor visit CAL-{n3}: sanctioned media, signed binary', 'Bench USB write inside the calibration window — contract hours'],
    description: 'The USB write at {company} is the vendor calibration visit CAL-{n3}: the {n1}-KB binary is code-signed by the device manufacturer, the media serial is on the clinical-engineering sanctioned list, the visit sits inside the contracted business-hours slot, and the calibration record references both the tool version and the media serial. The bench\'s PACS adjacency is exactly why the visit protocol requires the signed-package path.',
    rawLog: 'ts={sha8} meddev rule=MED-CLINENG-USB-STAGING station="clineng-bench-{n3}" actor="vendor (visit CAL-{n3})" usb_write="signed package, {n1}KB (manufacturer)" dest="sanctioned media serial" ticket="CAL-{n3}" calibration_slot="scheduled (business hours)" signing="manufacturer cert" record_refs="tool version + media serial" site={host}',
    mitreId: 'T1091', mitreName: 'Replication Through Removable Media', mitreTactic: 'Lateral Movement',
    triageGuide: 'A manufacturer-signed package on sanctioned media inside a scheduled visit, with the calibration record tying tool and serial together, is the vendor protocol working. Verify CAL-{n3} and the signing chain, then close.',
    why: 'The discriminator: signed, sanctioned, scheduled and recorded — every control the staging story skips is present and cross-referenced.',
    actions: ['Verify calibration visit CAL-{n3} and its slot', 'Confirm the manufacturer signing chain on the package', 'Confirm the media serial is on the sanctioned list', 'Cross-check the calibration record\'s tool version'],
  },
]
