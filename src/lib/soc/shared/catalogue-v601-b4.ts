// ============================================================
// v60.1 P1B.2 — CATALOGUE BATCH 4: Ransomware/Destructive,
// Supply Chain, Exposure, IoT & Physical
// (17 attack templates + 14 noise templates = 31)
// Quote convention: single-quoted fields contain NO apostrophes.
// ============================================================
import type { AlertTemplate, AlertContent } from './templates'
import { rr, pick, hex, logTs, intHost, intUser, wsHost, extPick, intIp, domPick, enrichmentFor } from './catalogue-v601-helpers'
import type { ChainContext } from './ids'

const eport = () => rr(40000, 65000)

function mk(
  key: string, type: string, source: string, severity: AlertContent['severity'], weight: number,
  gen: (ctx?: ChainContext) => AlertContent,
): AlertTemplate {
  return { key, type, source, severity, weight, gen }
}

export const BATCH4_TEMPLATES: AlertTemplate[] = [
  // ---------------- RANSOMWARE / DESTRUCTIVE — ATTACK ----------------
  mk('rw-mass-rename', 'Impact', 'EDR', 'Critical', 5, (ctx) => {
    const victimHost = intHost(ctx)
    const eventCount = rr(2000,40000)
    const hitCount = rr(50,400)
    const smallCount = rr(3,12)
    return {
    type: 'Impact', source: 'EDR', severity: 'Critical',
    title: 'Mass file rename/encryption across shares (ransomware live)',
    description: `${victimHost} renamed ${eventCount} files in ${rr(3, 15)} minutes with a new extension (.lockd) — write rate ${hitCount}/s across ${smallCount} network shares, ransom note README-RESTORE.txt dropped in every directory. Canaries tripped; shadow copies already gone (see prior alert).`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(2)}","host":"${victimHost}","event":"mass_rename","extension":"*.lockd","files":${eventCount},"rate_per_s":${hitCount},"shares":${smallCount},"ransom_note":"README-RESTORE.txt (every dir)","canaries":"tripped","prior_event":"shadow copy deletion ${rr(2, 20)}m earlier","note_contact":"tor-onion id ${hex(16)}"}`,
    mitreId: 'T1486', mitreName: 'Data Encrypted for Impact', mitreTactic: 'Impact',
    groundTruth: 'True Positive',
    triageGuide: 'Ransomware live: isolate the writing host NOW, protect the backup tier (take it offline), and do NOT delete the encrypted files — they ARE the negotiators evidence and sometimes recoverable with seized keys. Start the IR retainer clock.',
    why: 'The rename storm plus ransom notes is unambiguous: this is the encryption event. The shadow-copy deletion minutes earlier was the warning the queue already showed; the response race is now about the backup tier.',
    actions: ['Isolate the writing host; sever its share access', 'Take backup infrastructure offline / immutable', 'Preserve encrypted files and notes (evidence)', 'Activate IR retainer and executive crisis channel'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('rw-backup-server-access', 'Impact', 'EDR', 'Critical', 4, (ctx) => {
    const victimUser = intUser(ctx)
    return {
    type: 'Impact', source: 'EDR', severity: 'Critical',
    title: 'Anomalous access to the backup server by a user account',
    description: `${victimUser} (finance role) authenticated to bkpmaster-01 via SSH — the backup server accepts only the backup service accounts. The session listed /backup, checked the immutability flag, and installed a package. Classic pre-ransomware recon of the recovery tier.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 22, protocol: 'SSH',
    hostname: 'bkpmaster-01', username: victimUser,
    rawLog: `{"ts":"${logTs(30)}","dst":"bkpmaster-01:22","user":"${victimUser} (finance)","allowed_users":"backup service accounts only","session":["ls /backup","stat immutability flag","apt install (one package)"],"source_host":"${intHost(ctx)}","business_reason":"none","mfa":"key-based (credential reuse suspected)"}`,
    mitreId: 'T1490', mitreName: 'Inhibit System Recovery', mitreTactic: 'Impact',
    groundTruth: 'True Positive',
    triageGuide: 'Assume the ransomware timeline has started: this is the recovery-tier recon step. Block the account, snapshot the backup server state, verify immutability configuration NOW, and hunt the credential-reuse path (the finance user is compromised).',
    why: 'Ransomware crews hit backups first — destroying recovery doubles leverage. A finance user key-authenticating to a backup server they have no business on is either stolen credentials or account misuse, and both lead to the same response.',
    actions: ['Disable the account; kill the session', 'Verify backup immutability and offline copies NOW', 'Triage the source host for the credential theft', 'Hunt for the same access pattern across the estate'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('rw-hypervisor-encrypt', 'Impact', 'SIEM', 'Critical', 3, (ctx) => {
    const count = rr(10,60)
    const hitCount = rr(40,300)
    return {
    type: 'Impact', source: 'SIEM', severity: 'Critical',
    title: 'Hypervisor datastore encrypted (VM fleet frozen)',
    description: `The ESXi/vCenter host virt-03 stopped responding; console shows a ransom lock screen. The datastore encryption ran from a root session authenticated ${count} minutes ago via a compromised vCenter service account — ${hitCount} VMs frozen, including the domain controllers.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'virt-03', username: 'svc-vcenter-ops',
    rawLog: `{"ts":"${logTs(5)}","host":"virt-03 (hypervisor)","state":"locked datastore","vms_frozen":${hitCount},"includes":"domain controllers","root_session":"via svc-vcenter-ops (compromised ${count}m prior)","attack_path":"vCenter CVE or credential theft (investigating)","lock_screen":"ransom note with onion contact"}`,
    mitreId: 'T1486', mitreName: 'Data Encrypted for Impact', mitreTactic: 'Impact',
    groundTruth: 'True Positive',
    triageGuide: 'Hypervisor-level encryption is the maximal ransomware event: DCs included means domain auth may fail. Fail over to the isolated recovery domain if one exists; otherwise rebuild from immutable backups with network segmented from the compromised vCenter.',
    why: 'Encrypting the hypervisor freezes every VM in one move — the highest leverage point in a modern estate. The compromised service account is the entry; the response priority is the recovery domain and the backups.',
    actions: ['Isolate vCenter and hosts from the network', 'Bring up the recovery domain (isolated segment)', 'Verify immutable backups BEFORE any restore', 'Engage IR retainer and cyber-insurance hotline'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('rw-wiper', 'Impact', 'EDR', 'Critical', 3, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = intHost(ctx)
    const eventCount = rr(5000,60000)
    return {
    type: 'Impact', source: 'EDR', severity: 'Critical',
    title: 'Wiper behavior: files overwritten without ransom',
    description: `${victimHost} overwrote ${eventCount} files with random data — no extension change, no ransom note, no encryption key. MBR rewrite attempted on boot volume. This is a WIPER: destruction, not extortion. Timing correlates with an ongoing geopolitical event affecting the sector.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: 'SYSTEM',
    rawLog: `{"ts":"${logTs(2)}","host":"${victimHost}","event":"mass_overwrite","files":${eventCount},"pattern":"random data (no key, no extension)","ransom_note":"none","mbr":"rewrite attempted","destruction":"irrecoverable (not encryption)","context":"sector-targeted event window"}`,
    mitreId: 'T1485', mitreName: 'Data Destruction', mitreTactic: 'Impact',
    groundTruth: 'True Positive',
    triageGuide: 'No negotiation is possible — the goal is destruction. Stop the spread (isolate, kill the wiper process tree), protect remaining hosts, and rebuild. Assume the actor has other objectives besides money: check for parallel espionage activity.',
    why: 'Wipers delete the extortion option deliberately: the damage IS the objective. The absence of any recoverable structure (no keys, no notes) plus MBR targeting distinguishes it from ransomware instantly.',
    actions: ['Isolate immediately; kill the overwrite process tree', 'Protect remaining hosts (block the wiper hash)', 'Restore only from verified immutable backups', 'Hunt for parallel access/espionage activity'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('rw-malicious-gpo', 'Impact', 'SIEM', 'Critical', 4, (ctx) => {
    const count = rr(15,90)
    return {
    type: 'Impact', source: 'SIEM', severity: 'Critical',
    title: 'Group policy modified to push a destructive script fleet-wide',
    description: `A new GPO "WSUS-Maintenance" was linked to the domain root on dc-01 by ${intUser(ctx, 'second')} — it runs a startup script from a SYSVOL path that drops a loader. GPO propagation means every domain machine executes it at next boot/refresh (${count} minutes).`,
    srcIP: intIp(ctx), dstIP: '10.0.1.5', srcPort: eport(), dstPort: 389, protocol: 'LDAP',
    hostname: 'dc-01', username: intUser(ctx, 'second'),
    rawLog: `{"ts":"${logTs(8)}","event":"gpo_create_link","gpo":"WSUS-Maintenance","linked_to":"domain root","startup_script":"SYSVOL path (drops loader)","creator":"${intUser(ctx, 'second')} (admin)","approvals":"none","propagation":"all machines at next refresh","mitigation_window":"${count} min"}`,
    mitreId: 'T1484.001', mitreName: 'Domain Policy Modification', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'Unlink and delete the GPO NOW — you are inside the propagation window. Then hunt machines that already refreshed (the loader ran there), and treat the creator account as compromised: GPO creation is how domain dominance becomes fleet-wide execution.',
    why: 'A malicious GPO is domain-scope distribution: one change, every machine. The mitigation window is the refresh interval — minutes matter more than in any other technique.',
    actions: ['Unlink and delete the GPO immediately', 'Identify machines that already refreshed; triage them', 'Disable and investigate the creator account', 'Alert on ALL domain-root GPO links forever'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('rw-staging-exfil-pre-encrypt', 'Impact', 'NDR', 'Critical', 4, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = intHost(ctx)
    const hitCount = rr(20,200)
    const smallCount = rr(2,8)
    return {
    type: 'Impact', source: 'NDR', severity: 'Critical',
    title: 'Staging and exfiltration before encryption (double extortion prep)',
    description: `${victimHost} compressed ${hitCount} GB of finance and legal shares into staged archives, then uploaded them to ${extIp} over ${smallCount} hours — encryption has NOT started yet. This is the steal-before-lock phase: the window to prevent double extortion is NOW.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(20)}","host":"${victimHost}","phase":"staging+exfil pre-encryption","gb_staged":${hitCount},"sources":["finance share","legal share"],"exfil_to":"${extIp} (Mega-style provider)","window_h":${smallCount},"encryption":"not started","posture":"double-extortion prep"}`,
    mitreId: 'T1567.002', mitreName: 'Exfiltration Over Web Service: Exfiltration to Cloud Storage', mitreTactic: 'Exfiltration',
    groundTruth: 'True Positive',
    triageGuide: 'You are between the steal and the lock. Isolate the host (stops exfil AND delays encryption), kill the exfil stream, and preserve the staged archives as evidence. Breach notification analysis starts regardless — the data is leaving.',
    why: 'Modern ransomware is steal-then-lock: the data leaves before the files encrypt, so paying does not undo disclosure. Catching this phase is the only point where containment limits the damage to the encryption alone.',
    actions: ['Isolate the host NOW (stop exfil, delay lock)', 'Block the exfil destination; preserve archives', 'Begin data-breach scoping (what left)', 'Prepare for the encryption event that follows'],
    enrichment: enrichmentFor('malicious'),
    }
  }),

  // ---------------- RANSOMWARE — NOISE ----------------
  mk('noise-backup-rotation', 'Operations', 'EDR', 'Low', 6, (ctx) => {
    const pickVal = pick(['30', '60', '90'])
    const eventCount = rr(50,2000)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'Backup rotation deleted old snapshots (retention policy)',
    description: `The backup server deleted ${eventCount} snapshots past the ${pickVal}-day retention on schedule — grandfather-father-son rotation, immutability window respected (nothing inside the immutable period was touched), job log clean.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: 'bkpmaster-01', username: 'svc-backup',
    rawLog: `{"ts":"${logTs(100)}","host":"bkpmaster-01","event":"retention_delete","snapshots":${eventCount},"policy":"GFS ${pickVal}d","immutability":"respected (0 inside window touched)","job_log":"clean","schedule":"nightly"}`,
    mitreId: 'T1490', mitreName: 'Inhibit System Recovery', mitreTactic: 'Impact',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Mass snapshot deletion looks like backup sabotage — the discriminator is the retention policy: only snapshots PAST the window, none inside the immutable period, scheduled job. Verify the job log and close.',
    why: 'Retention deletes are the routine destruction event of every backup system. The policy boundary (outside window only) and the immutability respect are what separate hygiene from sabotage.',
    actions: ['Verify deletions are all past retention', 'Confirm immutability window untouched', 'Close citing the GFS policy'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-disk-encryption-rollout', 'Operations', 'EDR', 'Medium', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const hitCount = rr(100,900)
    const ticketNo = rr(1000,9999)
    return {
    type: 'Operations', source: 'EDR', severity: 'Medium',
    title: 'Full-disk encryption rollout wave (IT project)',
    description: `${hitCount} laptops began BitLocker/FileVault encryption this week — IT endpoint project ENC-${ticketNo}, announced rollout, IT-signed agent does the work, no user data changes beyond encryption metadata. The mass-crypto pattern that is actually compliance.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: wsHost(ctx), username: 'SYSTEM',
    rawLog: `{"ts":"${logTs(400)}","hosts":"${hitCount} laptops","event":"enable_fde","project":"ENC-${ticketNo} (announced)","agent":"IT-signed endpoint agent","user_files":"unchanged (metadata only)","keys":"escrowed to the corporate recovery portal","rate":"staged cohorts"}`,
    mitreId: 'T1486', mitreName: 'Data Encrypted for Impact', mitreTactic: 'Impact',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Mass encryption telemetry is ransomware-shaped — the discriminators: IT-signed agent (not a user process), keys escrowed, no ransom artifacts, announced project. Verify the project id and the escrow.',
    why: 'Compliance encryption is the benign twin of ransomware: same crypto, opposite key custody. The escrow existence and the signed agent are the anchors.',
    actions: ['Verify the ENC project and rollout schedule', 'Confirm keys escrowed to the corporate portal', 'Close citing the project id'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-migration-rename', 'Operations', 'EDR', 'Low', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = intHost(ctx)
    const eventCount = rr(2000,30000)
    const hitCount = rr(100,999)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'File-migration tool mass-renamed project files',
    description: `The sanctioned migration tool renamed ${eventCount} files on ${victimHost} — restructuring to the new taxonomy, change ticket MIG-${hitCount}, mapping file published, originals preserved in the old-names tree until validation passes.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: 'svc-migration',
    rawLog: `{"ts":"${logTs(200)}","host":"${victimHost}","event":"mass_rename","tool":"sanctioned migration agent","files":${eventCount},"ticket":"MIG-${hitCount}","mapping":"published taxonomy","originals":"preserved (validation pending)","ransom_artifacts":"none"}`,
    mitreId: 'T1486', mitreName: 'Data Encrypted for Impact', mitreTactic: 'Impact',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Rename storms are ransomware-shaped until the tool is identified: sanctioned agent, published mapping, preserved originals, ticket trail. Verify the mapping document and close.',
    why: 'Migration renames mimic encryption rename patterns in volume — the tool signature, the mapping file, and the preserved originals distinguish restructuring from destruction.',
    actions: ['Verify the sanctioned tool and MIG ticket', 'Check the mapping file and preserved originals', 'Close citing the change ticket'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-archive-compress', 'Operations', 'EDR', 'Low', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = intHost(ctx)
    const eventCount = rr(500,8000)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'Scheduled archive compression on the file server',
    description: `The archival service compressed ${eventCount} old project folders on ${victimHost} — scheduled policy, CPU spike from compression work, files become .zip in place (content-preserving), sizes verified post-compression.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: 'svc-retention',
    rawLog: `{"ts":"${logTs(300)}","host":"${victimHost}","event":"mass_compress","service":"svc-retention (scheduled)","folders":${eventCount},"output":"in-place .zip (content-preserving)","verification":"sizes checked","cpu_spike":"compression workload","ransom_artifacts":"none"}`,
    mitreId: 'T1560.001', mitreName: 'Archive via Utility', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Compression storms look like staging — the content-preserving format (recoverable zip, not random data), the scheduled service, and size verification make it retention hygiene.',
    why: 'Archival is legitimate mass-compression; ransomware staging is its malicious twin. The archive format (recoverable) and the service identity are the discriminators.',
    actions: ['Verify the scheduled retention service ran', 'Confirm recoverable archive format + size checks', 'Close citing the retention policy'],
    enrichment: enrichmentFor('clean'),
    }
  }),

  // ---------------- SUPPLY CHAIN — ATTACK ----------------
  mk('sc-malicious-package', 'Supply Chain', 'SIEM', 'Critical', 5, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = intHost(ctx)
    const smallCount = rr(1,9)
    const tinyCount = rr(0,9)
    const tinyCount2 = rr(1,5)
    return {
    type: 'Supply Chain', source: 'SIEM', severity: 'Critical',
    title: 'Malicious package installed from the registry',
    description: `Build host ${victimHost} installed package "${pick(['colors-lib-pro', 'request-promise-extra', 'fs-helpers-plus'])}@${smallCount}.${tinyCount}.${tinyCount}" — published ${tinyCount2} days ago by a brand-new maintainer, with a postinstall script that reads ~/.npmrc, process.env, and /etc/ssh and POSTs them to ${extIp}. Dependency confusion or typosquat on an internal package name.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: victimHost, username: 'svc-ci',
    rawLog: `{"ts":"${logTs(4)}","host":"${victimHost}","event":"package_install","package":"${pick(['colors-lib-pro', 'fs-helpers-plus'])}@${smallCount}.0.${tinyCount}","registry":"public npm","maintainer":"account created ${tinyCount2}d ago","postinstall":"reads ~/.npmrc, env, /etc/ssh then POST ${extIp}","internal_name_collision":"yes (dependency confusion)","downloads":"${rr(40, 900)} this week"}`,
    mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'The postinstall already ran — assume every credential in the build environment is stolen (npm tokens, CI env, SSH keys). Rotate ALL of them, block the exfil domain, then remove the package and pin the internal name to the private registry.',
    why: 'Dependency confusion works because registries prefer public packages with higher versions: the internal name becomes a weapon pointed at your own build. The postinstall exfil is the payload; the new-maintainer account is the tell.',
    actions: ['Rotate npm tokens, CI secrets, SSH keys NOW', 'Block the exfil domain; remove the package', 'Pin internal package names to the private registry', 'Audit what the postinstall accessed on every host'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('sc-typosquat', 'Supply Chain', 'SIEM', 'High', 4, (ctx) => {
    const victimUser = intUser(ctx)
    const smallCount = rr(2,30)
    const hitCount = rr(60,600)
    return {
    type: 'Supply Chain', source: 'SIEM', severity: 'High',
    title: 'Typosquatted dependency pulled into the build',
    description: `A developer PR (branch feature/new-export) added "${pick(['reqeusts', 'lodash-utils', 'axois'])}" — a typosquat of the real package, published ${smallCount} days ago. Static analysis: identical API surface, plus a background thread that beacons every ${hitCount} seconds. Caught at CI scan before production deploy.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'ci-runner', username: victimUser,
    rawLog: `{"ts":"${logTs(6)}","event":"dependency_scan_hit","package":"${pick(['reqeusts', 'axois'])}","real":"${pick(['requests', 'axios'])}","added_by":"PR feature/new-export (developer ${victimUser})","diff":"api-identical + background beacon thread","age_days":${smallCount},"stage":"caught in CI (pre-deploy)","beacon":"every ${hitCount}s"}`,
    mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'The scan caught it pre-deploy — verify no other branch ever merged it, block the package name estate-wide, and check whether the developer PR was social engineering (issues asking to "fix the import typo").',
    why: 'Typosquats ride on fat-finger muscle memory: the API works, so nothing breaks, and the beacon thread runs quietly. The CI dependency-scan gate is the control that exists exactly for this.',
    actions: ['Reject the PR; block the package name', 'Search all repos for the typosquat', 'Check the issue/report trail that suggested it', 'Add typosquat detection to the registry proxy'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('sc-vendor-update-compromised', 'Supply Chain', 'EDR', 'Critical', 4, (ctx) => {
    const extIp = extPick(ctx)
    const smallCount = rr(3,9)
    const smallCount2 = rr(1,9)
    const hitCount = rr(50,800)
    return {
    type: 'Supply Chain', source: 'EDR', severity: 'Critical',
    title: 'Compromised vendor update delivered a signed backdoor',
    description: `The fleet-management agent auto-updated to version ${smallCount}.${smallCount2}.5 on ${hitCount} workstations — the vendor build pipeline was compromised (their advisory pending), and this build carries a valid vendor signature over a backdoor that beacons to ${extIp}. Deployed via the vendor CDN; our update policy trusts the signature.`,
    srcIP: extIp, dstIP: intIp(ctx), srcPort: 443, dstPort: eport(), protocol: 'HTTPS',
    hostname: wsHost(ctx), username: 'SYSTEM',
    rawLog: `{"ts":"${logTs(10)}","event":"agent_update","software":"fleet-management agent v${smallCount}.${smallCount2}.5","signature":"valid (vendor cert — pipeline compromised)","hosts_updated":${hitCount},"delta":"+beacon module (calls ${extIp} every 10m)","source":"vendor CDN (trusted)","detection":"third-party advisory correlation"}`,
    mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Signature trust cannot save you here — the vendor WAS compromised. Freeze the update channel, block the beacon destination estate-wide, and await the vendor clean build; treat every updated host as having a backdoor until then.',
    why: 'A compromised vendor pipeline defeats code-signing root and branch: the signature is valid, the payload is hostile. Only the beacon behavior (third-party advisory) reveals it — endpoint trust hierarchies need behavioral backstops.',
    actions: ['Freeze the vendor update channel immediately', 'Block the beacon destination estate-wide', 'Inventory updated hosts; await clean vendor build', 'Egress-allowlist the agent to its documented endpoints'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('sc-vendor-vpn-odd-hours', 'Supply Chain', 'IAM', 'High', 4, (ctx) => {
    const extIp = extPick(ctx)
    const count = rr(10,60)
    return {
    type: 'Supply Chain', source: 'IAM', severity: 'High',
    title: 'Vendor access session at unusual hours with new destinations',
    description: `The contracted maintenance vendor account vendor-hvac logged into the jump host at 03:12 from ${extIp} — outside the contracted window (Mon-Fri 09:00-17:00), from an ASN never used by them, and enumerated ${count} hosts beyond the HVAC segment scope. Either their credentials are stolen or their network is.`,
    srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'jump-vendor', username: 'vendor-hvac',
    rawLog: `{"ts":"${logTs(15)}","account":"vendor-hvac","login":"03:12 (contract: Mon-Fri 09-17)","source":"${extIp} (new ASN)","session":["jump host","enumerated ${count} hosts beyond HVAC scope"],"mfa":"vendor-managed (outside our control)","contract_scope":"HVAC segment only"}`,
    mitreId: 'T1199', mitreName: 'Trusted Relationship', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Treat it as a third-party breach until proven otherwise: disable the vendor account, kill the session, and call the vendor contact (not the number in the ticket — that may be the attacker). Scope every action the session took.',
    why: 'Trusted relationships are pre-authorized entry: the jump host exists for them, and their MFA is not ours. Off-hours plus new ASN plus scope creep is the classic stolen-vendor-credential shape.',
    actions: ['Disable the vendor account; terminate the session', 'Call the vendor via contract contact details', 'Scope every action of the session', 'Enforce time-boxed, scoped vendor access going forward'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('sc-oauth-scope-creep', 'Supply Chain', 'IAM', 'High', 5, (ctx) => {
    const count = rr(3,40)
    const tinyCount = rr(1,6)
    return {
    type: 'Supply Chain', source: 'IAM', severity: 'High',
    title: 'Third-party OAuth app granted new high-risk scopes',
    description: `The installed app "${pick(['DocuMetrics Pro', 'SheetBoost', 'CalendarAI'])}" (installed by ${count} users) just added scopes mail.readwrite and files.readwrite.all — its original grant was calendar.read only. The publisher domain changed hands ${tinyCount} months ago per WHOIS. Consent phishing escalating in place.`,
    srcIP: extPick(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: `${count} users`,
    rawLog: `{"ts":"${logTs(30)}","app":"${pick(['DocuMetrics Pro', 'SheetBoost'])}","installed_by":${count},"original_scopes":["calendar.read"],"new_scopes":["mail.readwrite","files.readwrite.all"],"publisher_domain_change":"whois ${tinyCount} months ago","consent_type":"user (no admin review)","data_access":"mail + all files begins now"}`,
    mitreId: 'T1528', mitreName: 'Steal Application Access Token', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'Revoke the app tenant-wide NOW — the scope creep converts a calendar toy into a mail-and-files god. Then notify the users, check what data was already pulled under the new scopes, and require admin consent for high-risk scopes.',
    why: 'OAuth apps hold standing tokens: no password, no MFA prompt, just consent. A publisher domain changing hands and then requesting full mailbox access is the modern app-store attack — the grant itself is the credential theft.',
    actions: ['Revoke the app tenant-wide; disable user consent', 'Audit data accessed under the new scopes', 'Notify affected users', 'Require admin consent for high-risk scopes'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('sc-repo-secret-commit', 'Supply Chain', 'SIEM', 'High', 5, (ctx) => {
    const victimUser = intUser(ctx)
    const smallCount = rr(2,30)
    return {
    type: 'Supply Chain', source: 'SIEM', severity: 'High',
    title: 'Live credential committed to a repository',
    description: `A commit to ${pick(['platform/api', 'infra/terraform', 'web/checkout'])} by ${victimUser} contains a live cloud secret key (pattern AKIA...) in source — pushed 40 minutes ago, already public if the repo is mirrored. Secret-scanning caught it; automated harvesters typically find exposed keys in ${smallCount} minutes.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'git-server', username: victimUser,
    rawLog: `{"ts":"${logTs(40)}","repo":"${pick(['platform/api', 'infra/terraform'])}","committer":"${victimUser}","finding":"live cloud key (AKIA pattern) in source","branch":"main (pushed 40m ago)","mirror_status":"checking (public mirrors exist)","scanner":"secret-scanning pre-receive + post-push","typical_harvest_time":"${smallCount} min for exposed keys"}`,
    mitreId: 'T1552.001', mitreName: 'Unsecured Credentials: Credentials In Files', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'Rotate the key FIRST (faster than the harvest), then clean history (the secret lives in every clone), then check cloud logs for its use from anywhere. The commit was probably an accident — the response cannot be one.',
    why: 'Committed secrets are harvested by bots continuously scanning public and mirrored repos: the exposure clock starts at push. Rotation speed is the whole game; history cleanup comes after.',
    actions: ['Rotate the credential immediately', 'Purge from history and all mirrors', 'Check cloud logs for use of the key', 'Enforce secret-scanning as a pre-receive hook'],
    enrichment: enrichmentFor('malicious'),
    }
  }),

  // ---------------- SUPPLY CHAIN — NOISE ----------------
  mk('noise-dep-update-bot', 'Operations', 'SIEM', 'Low', 6, (ctx) => {
    const smallCount = rr(3,30)
    return {
    type: 'Operations', source: 'SIEM', severity: 'Low',
    title: 'Dependency-update bot PRs (Renovate bot, expected)',
    description: `${pick(['Renovate', 'Dependabot'])} opened ${smallCount} PRs across repos today — lockfile-only updates from the official bot account, semver-compatible ranges, CI green, no new maintainers or install scripts. The automation doing precisely its job.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'git-server', username: 'renovate-bot',
    rawLog: `{"ts":"${logTs(60)}","bot":"${pick(['renovate', 'dependabot'])} (official account)","prs":${smallCount},"changes":"lockfile only","semver":"compatible ranges","new_maintainers":"none","install_scripts":"none changed","ci":"green","config":"repo renovate.json (reviewed)"}`,
    mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Compromise Software Supply Chain', mitreTactic: 'Initial Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Dependency-change rules must watch bot PRs too — the benign shape: official bot account, lockfile-only diffs, no maintainer or script changes. Verify the bot config and close.',
    why: 'Update bots ARE the legitimate dependency changer; the rule discriminates on WHAT changed (versions only) and WHO (official bot), not on volume.',
    actions: ['Verify the official bot account made the PRs', 'Confirm lockfile-only diffs, no script changes', 'Close as expected automation'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-vendor-maintenance-ticket', 'Operations', 'IAM', 'Low', 5, (ctx) => {
    const ticketNo = rr(1000,9999)
    return {
    type: 'Operations', source: 'IAM', severity: 'Low',
    title: 'Vendor maintenance access inside the contracted window',
    description: `Vendor account vendor-hvac connected for the quarterly maintenance — inside the Mon-Fri 09:00-17:00 contract window, from their usual ASN, MFA satisfied, actions scoped to the HVAC segment, ticket VND-${ticketNo} on file with the site contact named.`,
    srcIP: extPick(ctx), dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'jump-vendor', username: 'vendor-hvac',
    rawLog: `{"ts":"${logTs(90)}","account":"vendor-hvac","window":"inside contract (Mon-Fri 09-17)","source":"usual vendor ASN","mfa":"satisfied","scope":"HVAC segment only","ticket":"VND-${ticketNo}","site_contact":"named in ticket"}`,
    mitreId: 'T1199', mitreName: 'Trusted Relationship', mitreTactic: 'Initial Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The benign twin of the odd-hours alert: every anchor aligns — window, ASN, scope, ticket, contact. Verify the ticket and close; note the pattern for the anomaly rule.',
    why: 'Vendor access rules compare sessions against the contract; a full alignment (window, source, scope, ticket) is the desired state. Only deviation from ANY anchor escalates.',
    actions: ['Verify ticket and site contact', 'Confirm scope stayed on the HVAC segment', 'Close citing the ticket'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-saas-integration-approved', 'Operations', 'IAM', 'Low', 5, (ctx) => {
    const hitCount = rr(100,999)
    return {
    type: 'Operations', source: 'IAM', severity: 'Low',
    title: 'Approved SaaS integration granted OAuth scopes (admin-reviewed)',
    description: `The SaaS app "${pick(['Salesforce connector', 'HR sync', 'Notion workspace'])}" was granted scopes by the ADMIN consent flow — security review SR-${hitCount} on file, publisher verified tenant, scopes match the documented integration purpose, logging enabled for the connector.`,
    srcIP: intIp(ctx), dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: 'it-admin',
    rawLog: `{"ts":"${logTs(200)}","app":"${pick(['Salesforce connector', 'HR sync'])}","consent":"admin flow","review":"SR-${hitCount} (security review on file)","publisher":"verified tenant","scopes":"match documented purpose","logging":"connector audit enabled"}`,
    mitreId: 'T1528', mitreName: 'Steal Application Access Token', mitreTactic: 'Credential Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The scope-creep alert twin: admin consent with a security review and matching scopes is the sanctioned path. Verify SR id and close.',
    why: 'OAuth grants are high-risk by default; the admin flow plus review plus purpose-matched scopes is what legitimacy looks like. The user-consent path with scope creep is the malicious mirror.',
    actions: ['Verify the security review record', 'Confirm scopes match the documented purpose', 'Close citing the SR id'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-package-mirror-sync', 'Operations', 'SIEM', 'Low', 5, (ctx) => {
    const eventCount = rr(200,4000)
    return {
    type: 'Operations', source: 'SIEM', severity: 'Low',
    title: 'Internal package mirror synced upstream (scheduled)',
    description: `The internal registry mirror pulled ${eventCount} package versions from upstream — the nightly sync job, proxied egress to the documented registries, manifest checksums verified, no new packages with install scripts beyond the upstream baseline.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'registry-mirror', username: 'svc-registry-sync',
    rawLog: `{"ts":"${logTs(300)}","job":"nightly mirror sync","versions_pulled":${eventCount},"egress":"documented registries only","checksums":"verified per manifest","new_install_scripts":"baseline only","service":"svc-registry-sync (scheduled)"}`,
    mitreId: 'T1105', mitreName: 'Ingress Tool Transfer', mitreTactic: 'Command and Control',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Mass package pulls look like supply-chain staging — the scheduled sync service, documented registry endpoints, and verified checksums make it infrastructure. The scan of WHAT arrived happens downstream.',
    why: 'The mirror is the sanctioned bulk importer of code; its identity and endpoints are the anchors. Malicious package detection applies to contents, not to the sync job itself.',
    actions: ['Verify the sync schedule and service', 'Confirm egress limited to documented registries', 'Close citing the mirror policy'],
    enrichment: enrichmentFor('clean'),
    }
  }),

  // ---------------- EXPOSURE — ATTACK ----------------
  mk('ex-cve-exploit-attempt', 'Initial Access', 'WAF', 'Critical', 6, (ctx) => {
    const extIp = extPick(ctx)
    const count = rr(3,40)
    const ticketNo = rr(10000,99999)
    const smallCount = rr(2,30)
    return {
    type: 'Initial Access', source: 'WAF', severity: 'Critical',
    title: 'Active exploitation of a known CVE on the public service',
    description: `${count} requests to the public API match the public exploit for CVE-2025-${ticketNo} (the ${pick(['deserialization', 'SSRF-to-RCE', 'auth bypass'])} in the gateway) — one request chain returned markers of SUCCESS (error page contains stack trace + file paths). The vendor patch shipped ${smallCount} days ago; the service is unpatched.`,
    srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'api-gw-prod', username: 'anonymous',
    rawLog: `{"ts":"${logTs(5)}","src":"${extIp}","dst":"api-gw-prod","cve":"CVE-2025-${ticketNo}","attempts":${count},"one_success_marker":"stack trace + file paths in response","patch_age_days":${smallCount},"service_state":"unpatched","exploit_source":"public PoC (published)"}`,
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'A success marker means code ran. Take the service down or WAF-block the pattern NOW, then treat the host as compromised: memory capture before reboot, and diff the app tree against the deploy artifact.',
    why: 'Public CVE plus public PoC equals hours-to-compromise for unpatched internet services. The success marker in the response separates this from the thousands of scans that merely knock.',
    actions: ['WAF-block the exploit pattern or take the service down', 'Memory capture; diff app tree vs deploy artifact', 'Patch (emergency change window)', 'Hunt for persistence planted via the RCE'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('ex-default-creds', 'Initial Access', 'SIEM', 'Critical', 5, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = intHost(ctx)
    return {
    type: 'Initial Access', source: 'SIEM', severity: 'Critical',
    title: 'Successful login with default credentials on an exposed device',
    description: `Login to ${victimHost} (internet-facing ${pick(['IP camera interface', 'printer admin panel', 'NAS management'])}) as admin/admin SUCCEEDED from ${extIp} — the device shipped with defaults, was exposed during a network restructure, and the session downloaded the config backup (contains internal credentials).`,
    srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: victimHost, username: 'admin',
    rawLog: `{"ts":"${logTs(8)}","dst":"${victimHost} (exposed admin interface)","auth":"admin/admin SUCCESS","source":"${extIp}","session_actions":["downloaded config backup (internal creds inside)","created secondary user 'svc'"],"exposure_cause":"network restructure (firewall rule error)"}`,
    mitreId: 'T1078.001', mitreName: 'Valid Accounts: Default Accounts', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'The config backup is out — treat every credential inside as compromised. Isolate the device, remove the planted secondary user, and rotate everything the config contained. Then fix the exposure that allowed it.',
    why: 'Default credentials on exposed devices are free footholds: automated scanners find them within hours. The secondary-user creation is the persistence tell; the config download is the lateral-movement ammunition.',
    actions: ['Isolate the device; delete the planted user', 'Rotate every credential in the exported config', 'Fix the firewall exposure (restructure review)', 'Disable default accounts fleet-wide'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('ex-admin-panel-hit', 'Initial Access', 'WAF', 'High', 5, (ctx) => {
    const extIp = extPick(ctx)
    const hitCount = rr(10,200)
    return {
    type: 'Initial Access', source: 'WAF', severity: 'High',
    title: 'Exposed admin panel discovered and probed',
    description: `An external scanner found /admin on the marketing site (should never be internet-reachable) and is testing ${hitCount} credential pairs — currently failing, but the panel has no rate limit and no MFA. The exposure is a misconfigured ingress rule from last weeks site migration.`,
    srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'mktg-site', username: 'admin',
    rawLog: `{"ts":"${logTs(12)}","src":"${extIp}","path":"/admin (exposed via ingress misconfig)","attempts":${hitCount},"success":"none yet","rate_limit":"none on the panel","mfa":"none on the panel","exposure_age":"since site migration (last week)"}`,
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Close the exposure NOW (ingress rule), then verify no success slipped through before the fix. The panel lacking rate limits and MFA turns a misconfig into a credential-stuffing inevitability.',
    why: 'Exposed admin panels are compromise clocks: no rate limit means unlimited guesses, no MFA means one good password. The scanner found it within a week of the misconfiguration — that is the real threat model.',
    actions: ['Remove the ingress exposure immediately', 'Verify zero successful logins from the source', 'Add rate limiting and MFA to the panel', 'Audit the migration ingress rules'],
    enrichment: enrichmentFor('malicious'),
    }
  }),

  // ---------------- EXPOSURE — NOISE ----------------
  mk('noise-scanner-lab-host', 'Vulnerability', 'SIEM', 'Low', 5, (ctx) => {
    const victimHost = intHost(ctx)
    const smallCount = rr(3,30)
    return {
    type: 'Vulnerability', source: 'SIEM', severity: 'Low',
    title: 'Scanner findings on an isolated lab host (no exposure)',
    description: `The vuln scanner reports ${smallCount} critical findings on ${victimHost} — but the host is in the LAB VLAN, firewalled from production and the internet (ingress AND egress denied), decommissioned from the asset register. The CVEs are real; the reachability is zero.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: 'svc-vulnscan',
    rawLog: `{"ts":"${logTs(500)}","host":"${victimHost}","findings":"${smallCount} critical","vlan":"LAB (isolated)","firewall":"ingress+egress denied to prod and internet","asset_register":"decommissioned pending image rebuild","risk":"notionally critical, practically unreachable"}`,
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    groundTruth: 'False Positive',
    triageGuide: 'The scanner measures CVE presence, not reachability — check the network path before escalating. An isolated lab host with no route to prod or internet is a rebuild ticket, not an incident.',
    why: 'Scanner severity assumes exposure; the VLAN boundary is the fact that overrides it. The triage step is always: can anything REACH this finding?',
    actions: ['Verify the LAB VLAN isolation (both directions)', 'Queue the rebuild image refresh', 'Close as unreachable (document the isolation)'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-expired-cert', 'Vulnerability', 'SIEM', 'Low', 6, (ctx) => {
    const smallCount = rr(1,30)
    return {
    type: 'Vulnerability', source: 'SIEM', severity: 'Low',
    title: 'Expired certificate warning on an internal service',
    description: `The certificate on ${pick(['intranet-search', 'wiki-internal', 'git-internal'])}.corp.example expired ${smallCount} days ago — internal-only service, auto-renewal failed silently (ACME DNS challenge broken by the DNS migration). Users see browser warnings; no security impact, an operational debt item.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'wiki-internal', username: 'n/a',
    rawLog: `{"ts":"${logTs(700)}","host":"${pick(['wiki-internal', 'git-internal'])}.corp.example","cert":"expired ${smallCount}d ago","renewal":"ACME DNS challenge broken (DNS migration)","scope":"internal only","impact":"browser warnings, no MITM path (internal segment)","ticket":"OPS-${rr(1000, 9999)} open"}`,
    mitreId: 'T1557', mitreName: 'Adversary-in-the-Middle', mitreTactic: 'Collection',
    groundTruth: 'False Positive',
    triageGuide: 'Expired internal certs are hygiene debt, not attack telemetry — verify the service is internal-only and the renewal path is being fixed, then route to ops. External expired certs ARE exposure and escalate instead.',
    why: 'Cert-expiry rules cannot see scope: internal with no MITM path is a warning, external is a vulnerability. The segment check is the triage.',
    actions: ['Verify the service is internal-only', 'Confirm the ACME fix ticket exists', 'Route to operations (hygiene debt)'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-unpatched-isolated', 'Vulnerability', 'SIEM', 'Low', 5, (ctx) => {
    const victimHost = intHost(ctx)
    const smallCount = rr(2,12)
    return {
    type: 'Vulnerability', source: 'SIEM', severity: 'Low',
    title: 'Unpatched asset in a no-route segment (patch window pending)',
    description: `${victimHost} is ${smallCount} patch cycles behind — it is in the OT segment with NO route to the internet or corporate LAN (data diode for telemetry out only). The patch deferral is documented (vendor validation window); risk is contained by the architecture.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: 'svc-vulnscan',
    rawLog: `{"ts":"${logTs(900)}","host":"${victimHost}","patch_cycles_behind":${smallCount},"segment":"OT (no route to internet/corp)","telemetry":"data diode (out only)","deferral":"documented vendor validation window","exposure":"architecturally contained"}`,
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Unpatched plus unreachable is a scheduled patch item, not an incident — verify the segment has no route and the deferral is documented. The alert is correct (it IS unpatched); the verdict is contained.',
    why: 'Patch-backlog rules count versions, not paths. The OT diode architecture makes exposure architectural zero; the documented deferral makes it governance, not negligence.',
    actions: ['Verify the no-route segmentation (diode out only)', 'Confirm the documented deferral window', 'Close as contained; track the patch date'],
    enrichment: enrichmentFor('clean'),
    }
  }),

  // ---------------- IOT & PHYSICAL — ATTACK ----------------
  mk('iot-beacon-unknown', 'Command and Control', 'NDR', 'High', 5, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = intHost(ctx)
    const smallCount = rr(2,30)
    const smallCount2 = rr(3,30)
    return {
    type: 'Command and Control', source: 'NDR', severity: 'High',
    title: 'IoT device beaconing to an unknown external host',
    description: `The conference-room display ${victimHost} sends ${smallCount} DNS queries per hour to a DGA-shaped domain set and a nightly HTTPS session to ${extIp} — none of these destinations are in the vendor documentation, and the pattern started ${smallCount2} days ago. Compromised smart-device firmware.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: victimHost, username: 'n/a',
    rawLog: `{"ts":"${logTs(10)}","device":"${victimHost} (smart display)","behavior":["DGA-shaped DNS ${smallCount}/h","nightly HTTPS to ${extIp}"],"vendor_doc":"no such destinations","started":"${smallCount2}d ago","firmware":"v${rr(1, 4)}.${rr(0, 9)} (known vulnerable to auth bypass)","segment":"IoT VLAN (internet-allowed by policy)"}`,
    mitreId: 'T1071.004', mitreName: 'Application Layer Protocol: DNS', mitreTactic: 'Command and Control',
    groundTruth: 'True Positive',
    triageGuide: 'Quarantine the device at the switch (it cannot be cleaned remotely), check what VLAN it can reach (the lateral risk), and pull its firmware version against the vendor advisories. Assume its microphone/camera was accessible to the operator.',
    why: 'Compromised IoT beacons from inside the perimeter: the device holds a legit IP, and its traffic hides in the guest/IoT allowance. DGA DNS plus an undocumented nightly session is the C2 shape no display vendor ships.',
    actions: ['Quarantine the device at the switch port', 'Check reachable VLANs from the IoT segment', 'Match firmware against vendor advisories', 'Reset/replace; block the C2 destinations'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('iot-rogue-device', 'Initial Access', 'NDR', 'High', 5, (ctx) => {
    const hitCount = rr(20,300)
    return {
    type: 'Initial Access', source: 'NDR', severity: 'High',
    title: 'Rogue device on the office network (unmanaged AP)',
    description: `A new access point appeared on the office VLAN: MAC ${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}, no NAC registration, broadcasting an SSID mimicking the corporate one (evil-twin shape). It answered ${hitCount} association attempts from corporate laptops. Physical placement: meeting room 4B (switch port identified).`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: 0, dstPort: 0, protocol: '802.11',
    hostname: 'rogue-ap-4b', username: 'n/a',
    rawLog: `{"ts":"${logTs(30)}","event":"rogue_ap","mac":"${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}","nac":"no registration","ssid":"corp-guest (evil-twin mimic)","associations":"${hitCount} from corporate laptops","switch_port":"meeting room 4B","dhcp":"requested via office VLAN"}`,
    mitreId: 'T1557', mitreName: 'Adversary-in-the-Middle', mitreTactic: 'Collection',
    groundTruth: 'True Positive',
    triageGuide: 'Disable the switch port NOW, physically retrieve the device (who planted it? cleaning crew? visitor?), and check every laptop that associated for credential-theft indicators. Corporate devices auto-joining an evil twin is the whole attack.',
    why: 'An evil-twin AP inside the perimeter harvests corporate credentials at the wireless layer, below every host control. The NAC gap is the systemic failure; the physical placement is the human one.',
    actions: ['Disable the switch port immediately', 'Physically secure and examine the device', 'Triage all associating laptops for credential theft', 'Enforce NAC on every office port'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('iot-badge-mismatch', 'Insider Threat', 'SIEM', 'Medium', 5, (ctx) => {
    const victimUser = intUser(ctx)
    return {
    type: 'Insider Threat', source: 'SIEM', severity: 'Medium',
    title: 'Badge access and system login mismatch (suspected tailgating or misuse)',
    description: `${victimUser} authenticated to the finance workstation at 22:40, but the badge system shows them exiting the building at 19:05 — no re-entry. Someone used their unlocked session (or their credentials) inside an office they had left. Three similar mismatches for the same user this month.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 3389, protocol: 'RDP',
    hostname: 'fin-ws-14', username: victimUser,
    rawLog: `{"ts":"${logTs(120)}","user":"${victimUser}","system_login":"22:40 (fin-ws-14, RDP)","badge_exit":"19:05","badge_reentry":"none","pattern":"3 similar mismatches this month","session_state":"workstation unlocked (no lock policy on RDP origin)","interpretation":"session misuse or credential theft"}`,
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'Correlate the badge and login timelines, check camera coverage for the finance floor that night, and interview the user (they may be the victim — credentials misused by a colleague or cleaner). Reset the credentials regardless.',
    why: 'Physical-logical joins catch what neither system sees alone: a session running while the owner is provably elsewhere. Repeated mismatches mean a systematic misuse pattern, not a one-off glitch.',
    actions: ['Pull badge and camera records for the window', 'Reset the user credentials immediately', 'Interview the user (potential victim)', 'Enforce session lock on RDP origins'],
    enrichment: enrichmentFor('malicious'),
    }
  }),

  // ---------------- IOT — NOISE ----------------
  mk('noise-printer-firmware-check', 'Operations', 'NDR', 'Low', 6, (ctx) => {
    const smallCount = rr(3,30)
    return {
    type: 'Operations', source: 'NDR', severity: 'Low',
    title: 'Printer fleet firmware check-in traffic (expected)',
    description: `${smallCount} printers contacted ${pick(['the vendor cloud', 'firmware-update vendors'])} — weekly check-in cadence, vendor-documented endpoints, small payloads (version queries), matching the fleet-management documentation.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: intHost(ctx), username: 'n/a',
    rawLog: `{"ts":"${logTs(200)}","devices":"${smallCount} printers","dst":"vendor-documented endpoints","cadence":"weekly check-in","payload":"version query (small)","doc":"fleet-management documentation §updates","firmware":"current (no update pulled)"}`,
    mitreId: 'T1071.004', mitreName: 'Application Layer Protocol: DNS', mitreTactic: 'Command and Control',
    groundTruth: 'Benign True Positive',
    triageGuide: 'IoT egress rules must watch printers too — the benign shape: vendor-documented endpoints, fixed cadence, version-only payloads. Match against the fleet documentation and close.',
    why: 'Printers are managed IoT that legitimately phones home; the discriminator is the destination documentation and the payload shape. Undocumented DGA destinations are the malicious mirror.',
    actions: ['Match destinations against the fleet documentation', 'Confirm the weekly cadence and small payloads', 'Close citing the vendor documentation'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-smart-display-dns', 'Operations', 'NDR', 'Low', 5, (ctx) => {
    const eventCount = rr(500,5000)
    return {
    type: 'Operations', source: 'NDR', severity: 'Low',
    title: 'Smart-display DNS noise (telemetry churn)',
    description: `The meeting-room displays generate ${eventCount} DNS queries daily for telemetry and ad domains — hard-coded vendor churn, blocked at the resolver (returns 0.0.0.0), devices retry on schedule. Noisy by design, harmless by policy.`,
    srcIP: intIp(ctx), dstIP: '10.0.1.53', srcPort: eport(), dstPort: 53, protocol: 'UDP',
    hostname: intHost(ctx), username: 'n/a',
    rawLog: `{"ts":"${logTs(100)}","src":"meeting-room displays (3)","qnames":"telemetry + ad domains (hard-coded)","volume":"${eventCount}/day","resolver_action":"blocked (returns 0.0.0.0)","retry":"on schedule (churn)","impact":"dns log noise only"}`,
    mitreId: 'T1071.004', mitreName: 'Application Layer Protocol: DNS', mitreTactic: 'Command and Control',
    groundTruth: 'False Positive',
    triageGuide: 'Consumer IoT DNS churn trips volume rules — verify the qnames are the known vendor telemetry set and the resolver blocks them. The volume is by design; the policy already contains it.',
    why: 'Smart displays ship with ad/telemetry SDKs that query forever regardless of answers. The block-then-retry loop IS the noise; the rule needs the vendor domain set as context.',
    actions: ['Verify qnames against the vendor telemetry set', 'Confirm the resolver block is in place', 'Tune the rule volume threshold for the IoT VLAN'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-conference-room-update', 'Operations', 'NDR', 'Low', 5, (ctx) => {
    const hitCount = rr(50,800)
    return {
    type: 'Operations', source: 'NDR', severity: 'Low',
    title: 'Conference-room device update downloads (scheduled window)',
    description: `The conference-room systems downloaded firmware updates (${hitCount} MB each) at 03:00 — the vendor update window, signed firmware images, from the vendor CDN, matching the fleet-management schedule.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: intHost(ctx), username: 'n/a',
    rawLog: `{"ts":"${logTs(400)}","devices":"conference-room systems","event":"firmware update","window":"03:00 vendor maintenance","images":"signed (vendor cert)","source":"vendor CDN (documented)","schedule":"fleet-management calendar","size_mb":${hitCount}}`,
    mitreId: 'T1105', mitreName: 'Ingress Tool Transfer', mitreTactic: 'Command and Control',
    groundTruth: 'Benign True Positive',
    triageGuide: 'IoT download bursts look like payload staging — the signed images, vendor CDN, and scheduled window close it. Verify the signature chain if the vendor had a recent advisory.',
    why: 'Update windows are the sanctioned mass-download for IoT fleets. Signature validity plus the documented CDN is the anchor; unsigned images or odd-hour pulls would escalate.',
    actions: ['Verify signed firmware from the vendor CDN', 'Match the 03:00 maintenance window', 'Close citing the fleet schedule'],
    enrichment: enrichmentFor('clean'),
    }
  }),

  // ---------------- SPEC-CLOSING NOISE (total -> 251, noise -> 85) ----------------
  mk('noise-new-employee-first-day', 'Identity Operations', 'IAM', 'Low', 6, (ctx) => {
    const victimUser = intUser(ctx)
    const hitCount = rr(30,200)
    const smallCount = rr(2,8)
    return {
    type: 'Identity Operations', source: 'IAM', severity: 'Low',
    title: 'New-hire first-day activity burst (expected pattern)',
    description: `Employee ${victimUser} (start date today) generated ${hitCount} sign-ins, MFA enrollments, and device registrations in their first ${smallCount} hours — the onboarding wave: every system met for the first time, from the corporate network, with the HR onboarding ticket attached.`,
    srcIP: '10.0.2.10', dstIP: '10.0.1.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'sso-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(20)}","user":"${victimUser} (start date today)","events":["${hitCount} first-time sign-ins","MFA enrollment","device registration"],"window_h":${smallCount},"source":"corporate network","hr_ticket":"ONB-${rr(1000, 9999)}","pattern":"known first-day shape"}`,
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'Benign True Positive',
    triageGuide: 'First-day bursts look like account takeover until the HR context loads — the start date, the corporate network source, and the onboarding ticket close it.',
    why: 'A new account touching everything at once is the anomaly-shape of a stolen credential; the HR feed is the fact that makes it expected. This is why identity alerts need the employment join.',
    actions: ['Verify the HR start date and onboarding ticket', 'Confirm the source is the corporate network', 'Close citing the onboarding record'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-it-bulk-gpo', 'Operations', 'SIEM', 'Low', 5, (ctx) => {
    const tinyCount = rr(1,4)
    // v68 fact-hoist: one automation-host draw — srcIP field and story agree
    const automationIp = intIp(ctx)
    return {
    type: 'Operations', source: 'SIEM', severity: 'Low',
    title: 'Bulk GPO change pushed fleet-wide (change ticket referenced)',
    description: `GPO Endpoint-Baseline Q${tinyCount} was edited and linked by the IT automation principal — change ticket approved, diff shows only baseline settings (password policy, lockout thresholds), staged rollout to the pilot OU first.`,
    srcIP: automationIp, dstIP: '10.0.1.5', srcPort: eport(), dstPort: 389, protocol: 'LDAP',
    hostname: 'dc-01', username: 'svc-gpo-automation',
    rawLog: `{"ts":"${logTs(60)}","gpo":"Endpoint-Baseline-Q${tinyCount}","editor":"svc-gpo-automation","editor_host":"${automationIp}","ticket":"CHG-${rr(10000, 99999)} (approved)","diff":"baseline settings only (password, lockout)","rollout":"pilot OU first then staged","approvals":"change board minutes on file"}`,
    mitreId: 'T1484.001', mitreName: 'Domain Policy Modification', mitreTactic: 'Defense Impairment',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The malicious-GPO alert twin: automation principal, approved ticket, baseline-only diff, staged rollout. Verify the diff and the pilot OU; a domain-root link by a human account is what escalates.',
    why: 'GPO changes are the highest-privilege routine operation in AD — the rule must watch all of them, and the automation identity plus reviewed diff is what closes the routine ones.',
    actions: ['Verify the automation principal and change ticket', 'Review the diff for baseline-only settings', 'Close citing the staged rollout'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-iot-dhcp-snooping', 'Operations', 'NDR', 'Low', 5, (ctx) => ({
    type: 'Operations', source: 'NDR', severity: 'Low',
    title: 'Port security tripped by a desk phone move (MAC on new port)',
    description: `Switch port security flagged a MAC on a new port — an employee moved desks; NAC shows the same device profile re-registering, helpdesk ticket for the move on file.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: 0, dstPort: 0, protocol: 'ARP',
    hostname: intHost(ctx), username: 'n/a',
    rawLog: `{"ts":"${logTs(90)}","event":"port_security_mac_move","mac":"${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}","device_profile":"IP desk phone (same)","nac":"re-registered same profile","helpdesk":"move ticket SD-${rr(10000, 99999)}","vlan":"unchanged (voice)"}`,
    mitreId: 'T1557', mitreName: 'Adversary-in-the-Middle', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'MAC moves look like rogue-device insertion until the device profile matches and the move ticket appears — verify both, then close. A NEW MAC or a profile mismatch would escalate.',
    why: 'Port security sees relocation as reinsertion; the NAC profile continuity (same phone, new port) plus the ticket is the benign fingerprint.',
    actions: ['Verify the device profile is unchanged', 'Match the helpdesk move ticket', 'Close citing the NAC re-registration'],
    enrichment: enrichmentFor('clean'),
  })),
  mk('noise-mailbox-full-autoresponder', 'Email Operations', 'Email Gateway', 'Low', 5, (ctx) => {
    const victimUser = intUser(ctx)
    const eventCount = rr(200,2000)
    return {
    type: 'Email Operations', source: 'Email Gateway', severity: 'Low',
    title: 'Autoresponder burst from a full mailbox (OOF cascade)',
    description: `Mailbox ${victimUser} hit its quota and the autoresponder fired ${eventCount} out-of-office replies to a mailing-list thread — the loop breaker (precedence header) eventually caught it. Volume looks like a mail storm; content is one repeated OOF message.`,
    srcIP: '10.0.1.5', dstIP: extPick(ctx), srcPort: 25, dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: victimUser,
    rawLog: `{"ts":"${logTs(45)}","mailbox":"${victimUser} (quota full)","event":"autoresponder_burst","replies":${eventCount},"trigger":"mailing-list thread","loop_breaker":"precedence header (working)","content":"single repeated OOF message","recipients":"list members"}`,
    mitreId: 'T1566', mitreName: 'Phishing', mitreTactic: 'Initial Access',
    groundTruth: 'False Positive',
    triageGuide: 'Volume-based mail rules catch OOF cascades — the discriminator is content monotony: one repeated message, list-triggered, stopped by the loop breaker. Raise the quota and close.',
    why: 'Autoresponder loops are the classic self-inflicted mail storm: the volume shape resembles a campaign, the content proves otherwise. The precedence-header stop is the system working.',
    actions: ['Verify content is a single repeated OOF message', 'Raise the mailbox quota; confirm the loop stopped', 'Close citing the loop-breaker log'],
    enrichment: enrichmentFor('clean'),
    }
  }),
]
