// ============================================================
// v602 — 2025-2026 Internet Threat Wave (14 templates).
//
// 10 realistic detections mapped from scripts/threat-pattern-feed.json
// plus 3 high-severity Benign True Positive twins and 1 honest False
// Positive so the queue trains discrimination across every ground truth.
// ============================================================
import type { AlertTemplate, AlertContent } from './templates'
import type { ChainContext } from './ids'
import { rr, pick, logTs, enrichmentFor } from './catalogue-v601-helpers'

const eport = () => rr(40000, 65000)

interface MkOpts { tierBand: 'L1' | 'L2' | 'L3_BASIC' | 'L3_DEEP'; estates?: string[] }

function mk(
  key: string,
  type: string,
  source: string,
  severity: AlertContent['severity'],
  weight: number,
  gen: (ctx?: ChainContext) => AlertContent,
  opts: MkOpts,
): AlertTemplate {
  return { key, type, source, severity, weight, gen, tierBand: opts.tierBand, estates: opts.estates }
}

const GENERAL = ['startup', 'scaleup', 'mnc']

export const BATCH602_TEMPLATES: AlertTemplate[] = [
  // ---------------- web / initial access ----------------
  mk('seo-poison-fake-tool', 'SEO Poisoning', 'Proxy', 'High', 3, (ctx) => {
    const u = ctx?.user ?? pick(['maya.r', 'd.chen', 'priya.k'])
    const h = ctx?.host ?? pick(['eng-wks-14', 'fin-mbp-09', 'ops-laptop-22'])
    return {
      type: 'SEO Poisoning', source: 'Proxy', severity: 'High',
      title: pick([
        'SEO-poisoned search results served a fake tool download page',
        'Organic search click led to a look-alike installer download',
        'Search-ranked impostor domain delivered an unsigned tool setup',
      ]),
      description: `User searched for an administration utility and clicked a top organic result on a newly registered look-alike domain (distinct from paid malvertising). Proxy recorded the installer download and EDR flagged execution from Downloads within seconds.`,
      srcIP: ctx?.intIP ?? '10.14.22.41', dstIP: ctx?.extIP ?? '198.51.100.44', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: u,
      rawLog: `${logTs(-780)} proxy referer="https://search[.]example/q=admin+network+utility+free" dst="nettool-official-dl[.]example/setup.msi" domain_age_days=6 user=${u} host=${h}\n${logTs(-760)} edr proc parent=explorer.exe child=msiexec.exe file="Downloads\\\\setup.msi" signed=false host=${h}\n${logTs(-745)} edr net proc=setup.msi dst=198[.]51[.]100[.]44:443 bytes=${rr(48000, 190000)}`,
      mitreId: 'T1608.006', mitreName: 'Stage Capabilities: SEO Poisoning', mitreTactic: 'Resource Development',
      groundTruth: 'True Positive',
      triageGuide: 'Check the proxy referrer (organic search vs ad click), domain registration age, installer signer, and follow-on EDR execution. Confirm no marketing campaign owns the domain.',
      why: 'Organic-search ranking manipulation routed the user to a 6-day-old look-alike domain that served an unsigned installer; execution spawned outbound C2 traffic.',
      actions: ['Isolate the workstation and halt the installer process chain', 'Block the look-alike domain at proxy and DNS', 'Hunt proxy logs for other organic clicks to the same domain', 'Preserve the downloaded installer hash for threat intel'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L1', estates: GENERAL }),

  mk('ai-answer-poison-download', 'AI Result Poisoning', 'Proxy', 'High', 3, (ctx) => {
    const u = ctx?.user ?? pick(['rohan.s', 'k.patel', 'elena.m'])
    const h = ctx?.host ?? pick(['dev-wks-08', 'it-mbp-04', 'eng-laptop-31'])
    return {
      type: 'AI Result Poisoning', source: 'Proxy', severity: 'High',
      title: pick([
        'Poisoned AI search answer directed users to a fake update download',
        'AI-cited external domain delivered a trojanized fix utility',
        'Assistant citation funnel ended in an unsigned binary download',
      ]),
      description: `An employee followed a domain cited inside an AI search assistant answer for a troubleshooting fix. Proxy logged the cited domain redirect and download of an unsigned script/binary not present in the approved software catalog.`,
      srcIP: ctx?.intIP ?? '10.14.18.73', dstIP: ctx?.extIP ?? '203.0.113.61', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: u,
      rawLog: `${logTs(-900)} proxy referer="ai-assistant-web" cited_domain="quickfix-docs-hub[.]example" domain_age_days=11 path="/patch/repair-cli.zip" user=${u} host=${h}\n${logTs(-870)} edr file_create path="Downloads\\\\repair-cli.exe" signed=false host=${h}\n${logTs(-855)} edr tamper action=defender_exclusion_attempt proc=repair-cli.exe host=${h}`,
      mitreId: 'T1608.007', mitreName: 'Stage Capabilities: AI Result Poisoning', mitreTactic: 'Resource Development',
      groundTruth: 'True Positive',
      triageGuide: 'Distinguish approved enterprise AI rollout traffic from external poisoned citations: check the approved-endpoint registry, domain age, signer, and any EDR tamper attempts.',
      why: 'The cited domain is 11 days old, absent from the approved catalog, and the downloaded unsigned binary attempted a security-tool exclusion.',
      actions: ['Isolate the endpoint and remove the downloaded archive', 'Block the cited domain and add it to proxy watchlists', 'Search proxy logs for other users visiting the same citation', 'Issue a brief reminding staff to verify vendor download URLs'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: GENERAL }),

  mk('web-mass-exploit-appliance', 'Exploitation', 'WAF', 'Critical', 2, (ctx) => {
    const h = ctx?.host ?? pick(['edge-gw-01', 'vpn-app-02', 'fw-dmz-03'])
    return {
      type: 'Exploitation', source: 'WAF', severity: 'Critical',
      title: pick([
        'Mass opportunistic exploitation wave against the internet-facing appliance fleet',
        'Multi-ASN exploit fan-in hitting edge appliance admin path',
        'Coordinated fleet-wide vulnerability sweep against DMZ appliances',
      ]),
      description: `Within hours of public PoC disclosure, WAF observed dozens of distinct source ASNs targeting the same vulnerable admin endpoint across every internet-facing appliance instance in the DMZ fleet.`,
      srcIP: ctx?.extIP ?? '185.220.101.19', dstIP: ctx?.intIP ?? '172.16.1.12', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: 'anonymous',
      rawLog: `${logTs(-600)} waf action=alert path="/api/v2/fabric/device/auth" distinct_asns=38 fleet_targets=6 matched_cve="CVE-2025-64446" patch_status=behind host=${h}\n${logTs(-580)} waf action=allow status=200 src_asn=AS208323 path="/api/v2/fabric/device/auth" bytes_out=${rr(2000, 14000)} host=${h}\n${logTs(-540)} edr net host=${h} outbound_admin_session=new dst=185[.]220[.]101[.]19:443`,
      mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'Check fleet patch status in CMDB, count distinct source ASNs hitting the path, and verify whether any request returned HTTP 200 or spawned an outbound admin session.',
      why: 'Multi-ASN fan-in targeted an unpatched edge appliance path and returned HTTP 200 followed by a new outbound admin session. DIFFERENTIATOR: targets a coordinated multi-ASN zero-day fan-in against the edge appliance fleet joined with CMDB patch level, not a single-host probe.',
      actions: ['Restrict management interface access to VPN/jump hosts immediately', 'Apply the vendor emergency patch across all DMZ appliances', 'Rotate appliance admin credentials and inspect config diffs', 'Hunt logs for HTTP 200 responses on the vulnerable path across the fleet'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: GENERAL }),

  // ---------------- endpoint / identity ----------------
  mk('edr-browser-ext-session-heist', 'Browser Extension Theft', 'EDR', 'Critical', 3, (ctx) => {
    const u = ctx?.user ?? pick(['n.verma', 'sam.w', 't.okafor'])
    const h = ctx?.host ?? pick(['fin-wks-19', 'sales-mbp-07', 'eng-wks-33'])
    return {
      type: 'Browser Extension Theft', source: 'EDR', severity: 'Critical',
      title: pick([
        'Browser extension harvested session cookies from the profile',
        'Sideloaded browser add-on read cookie store and posted tokens externally',
        'Unapproved extension accessed encrypted browser session database',
      ]),
      description: `An unapproved/sideloaded browser extension read the local browser cookie and token database and sent an outbound POST to an external collection endpoint, exposing active MFA-authenticated sessions.`,
      srcIP: ctx?.intIP ?? '10.14.31.18', dstIP: ctx?.extIP ?? '91.215.85.17', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: u,
      rawLog: `${logTs(-660)} edr file_read proc=chrome.exe ext_id="kpljmnopqrabcdef" signed_mdm=false path="User Data/Default/Network/Cookies" user=${u} host=${h}\n${logTs(-645)} proxy method=POST dst="ext-sync-collect[.]example/v1/cookies" bytes=${rr(6000, 32000)} user=${u}\n${logTs(-610)} idp note="no MDM extension rollout ticket on file" ext_id="kpljmnopqrabcdef"`,
      mitreId: 'T1555.003', mitreName: 'Credentials from Web Browsers', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'Compare the extension ID against the MDM approved-extension rollout list, verify cookie-store reads, and confirm outbound POST destination.',
      why: 'Unsigned sideloaded extension accessed the browser cookie store with no MDM rollout ticket and exfiltrated session data over HTTPS.',
      actions: ['Revoke all active SSO sessions and refresh tokens for the user', 'Remove the rogue extension and block its ID via browser policy', 'Audit IdP sign-in logs for subsequent cookie replay', 'Check fleet-wide installs of the same extension ID'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: GENERAL }),

  mk('identity-cookie-replay-resiproxy', 'Session Replay', 'IAM', 'High', 3, (ctx) => {
    const u = ctx?.user ?? pick(['cfo.office', 'a.kapoor', 'l.martinez'])
    const h = ctx?.host ?? pick(['idp-sso-01', 'okta-gw-02'])
    return {
      type: 'Session Replay', source: 'IAM', severity: 'High',
      title: pick([
        'Stolen session cookie replayed from residential-proxy ASN',
        'Active SSO session continued on an unseen device via residential proxy',
        'MFA-bypassing session replay detected from consumer ISP proxy pool',
      ]),
      description: `An existing session cookie minted days earlier suddenly resumed on a new device fingerprint exiting a residential-proxy ASN with no matching employee travel record — inheriting MFA from the original session.`,
      srcIP: ctx?.extIP ?? '73.162.44.91', dstIP: '10.10.1.5', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: u,
      rawLog: `${logTs(-520)} idp session_reuse user=${u} session_age_days=4 cred_age_days=120 mfa_prompted=false device_change=true prev_device="corp-mbp-04" new_device="win-unknown-9f"\n${logTs(-518)} intel asn_class="residential_proxy" src_ip=73[.]162[.]44[.]91 geo="US-OH" travel_register=none\n${logTs(-490)} idp oauth_app_access user=${u} resource="mail+sharepoint" downloads=${rr(15, 85)}`,
      mitreId: 'T1539', mitreName: 'Steal Web Session Cookie', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'Compare device continuity, travel register status, and session age against credential age. Residential-proxy ASN + device switch with inherited MFA signals replay.',
      why: 'Device fingerprint changed mid-session on a residential-proxy ASN with no travel record on file, followed immediately by mailbox and SharePoint downloads.',
      actions: ['Revoke the compromised session and all OAuth refresh tokens', 'Force re-authentication with hardware/phishing-resistant MFA', 'Audit accessed mailbox rules and downloaded SharePoint files', 'Hunt endpoints linked to the user for infostealer/extension theft'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: GENERAL }),

  mk('identity-wordlist-spray-idp', 'Password Spraying', 'IAM', 'Medium', 3, (ctx) => {
    const h = ctx?.host ?? pick(['idp-sso-01', 'entra-gw-01'])
    return {
      type: 'Password Spraying', source: 'IAM', severity: 'Medium',
      title: pick([
        'Wordlist password spray against the IdP from the 16B-credential leak era',
        'Low-and-slow rotating-ASN password spray targeting SSO accounts',
        'Distributed one-guess-per-account spray across corporate identity portal',
      ]),
      description: `IdP analytics correlated a distributed wordlist spray hitting hundreds of accounts with one attempt per user per day across rotating consumer ASNs, with a handful of successful authentications.`,
      srcIP: ctx?.extIP ?? '45.134.26.18', dstIP: '10.10.1.5', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: pick(['j.wilson', 'm.ahmed', 's.kim']),
      rawLog: `${logTs(-1200)} idp spray_window=24h unique_accounts=412 attempts_per_acct=1 rotating_asns=19 failures=409 successes=3 legacy_auth=0\n${logTs(-1120)} idp signin_ok user=j.wilson src=45[.]134[.]26[.]18 mfa_state=not_enrolled refresh_token_minted=true\n${logTs(-1080)} idp signin_ok user=m.ahmed src=103[.]224[.]182[.]44 mfa_state=prompt_timeout`,
      mitreId: 'T1110.003', mitreName: 'Brute Force: Password Spraying', mitreTactic: 'Credential Access',
      groundTruth: 'True Positive',
      triageGuide: 'Focus on the successful authentications rather than failure volume. Check MFA enrollment, refresh-token minting, and whether rotating ASNs span unrelated regions.',
      why: 'Distributed 412-account spray across 19 ASNs produced 3 successful sign-ins, including a minted refresh token on an account without MFA. DIFFERENTIATOR: measures low-and-slow distributed username breadth across rotating ASNs against the IdP, not a single-account brute force.',
      actions: ['Reset passwords and revoke refresh tokens for the successful accounts', 'Enroll remaining un-protected accounts into MFA', 'Apply Conditional Access / rate-limit controls for rotating ASNs', 'Audit activity performed by each successful session'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L1', estates: GENERAL }),

  // ---------------- email / collaboration ----------------
  mk('mail-llm-thread-hijack', 'BEC', 'Email GW', 'Critical', 3, (ctx) => {
    const u = ctx?.user ?? pick(['ap.team', 'finance.lead', 'procurement1'])
    const h = ctx?.host ?? pick(['seg-gw-01', 'mail-edge-02'])
    return {
      type: 'BEC', source: 'Email GW', severity: 'Critical',
      title: pick([
        'LLM-polished reply-chain hijack redirected a live payment thread',
        'Flawless BEC reply hijacked an active vendor invoice conversation',
        'Compromised-thread reply requested updated wire instructions from new ASN',
      ]),
      description: `An attacker hijacked an active vendor invoice email thread using polished, context-accurate prose matching the sender's register. Envelope metadata reveals a newly seen external ASN and look-alike Reply-To domain requesting updated bank routing details.`,
      srcIP: ctx?.extIP ?? '193.149.176.8', dstIP: '10.10.4.25', srcPort: eport(), dstPort: 25, protocol: 'SMTP',
      hostname: h, username: u,
      rawLog: `${logTs(-480)} seg mail_reply thread_id="INV-2026-8841" from="billing@northstar-suppl1es[.]example" reply_to="ap-desk@northstar-billing[.]example" sender_domain_age_days=4\n${logTs(-478)} seg auth spf=softfail dkim=none dmarc=fail sender_asn=AS212238 prev_thread_asn=AS15169\n${logTs(-460)} seg body_note="updated ACH/wire routing attached — urgent settlement today"`,
      mitreId: 'T1566.003', mitreName: 'Phishing: Spearphishing via Service', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'Never rely on grammar quality — inspect envelope From vs Reply-To, sender ASN against thread history, domain age, and out-of-band vendor master verification.',
      why: 'Despite natural prose, the reply failed DMARC/DKIM, originated from a 4-day-old look-alike domain on a new ASN, and changed wire instructions.',
      actions: ['Hold any pending payment on the invoice thread immediately', 'Quarantine the hijacked message across all mailboxes', 'Verify bank-detail changes out-of-band via registered vendor phone', 'Check compromised partner/internal mailbox for inbox forwarding rules'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: GENERAL }),

  // ---------------- network ----------------
  mk('c2-quic-http3', 'C2 Beacon', 'NDR', 'High', 3, (ctx) => {
    const h = ctx?.host ?? pick(['eng-wks-27', 'build-agent-06', 'ops-srv-11'])
    const u = ctx?.user ?? pick(['svc-runner', 'k.sharma', 'd.nguyen'])
    return {
      type: 'C2 Beacon', source: 'NDR', severity: 'High',
      title: pick([
        'C2 channel over QUIC/HTTP3 inside UDP 443 flows',
        'Regular small UDP/443 beacon pattern evading TCP TLS inspection',
        'Periodic HTTP/3 datagram cadence to newly observed hosting ASN',
      ]),
      description: `NDR detected machine-regular small UDP/443 (QUIC/HTTP3) beacons with low jitter to an uncategorized bulletproof hosting IP — bypassing legacy TCP-only TLS inspection.`,
      srcIP: ctx?.intIP ?? '10.14.40.19', dstIP: ctx?.extIP ?? '194.180.49.77', srcPort: eport(), dstPort: 443, protocol: 'UDP',
      hostname: h, username: u,
      rawLog: `${logTs(-900)} ndr flow proto=udp/443 app=quic dst=194[.]180[.]49[.]77 interval_sec=30 jitter_pct=4.2 count=62 avg_pkt_bytes=184 host=${h}\n${logTs(-880)} intel dst_ip=194[.]180[.]49[.]77 asn_note="bulletproof_hosting" first_seen_estate=true\n${logTs(-840)} edr net proc=updater_helper.exe proto=udp dst=194[.]180[.]49[.]77:443 user=${u}`,
      mitreId: 'T1071.001', mitreName: 'Application Layer Protocol: Web Protocols', mitreTactic: 'Command and Control',
      groundTruth: 'True Positive',
      triageGuide: 'Measure interval regularity and jitter on UDP/443 flows, verify the owning process via EDR, and check whether the destination IP is new to the estate.',
      why: '62 periodic UDP/443 QUIC flows at 30s intervals (4.2% jitter) from an unsigned helper binary to a first-seen bulletproof host.',
      actions: ['Block the destination IP and add UDP/443 QUIC inspection policy', 'Isolate the host and capture the updater_helper.exe binary', 'Hunt NDR across the estate for matching UDP/443 beacon cadence', 'Check persistence mechanisms created around the first beacon'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L3_BASIC', estates: GENERAL }),

  // ---------------- supply chain / developer tools ----------------
  mk('dev-ide-ext-credential-drain', 'Supply Chain', 'EDR', 'Critical', 2, (ctx) => {
    const u = ctx?.user ?? pick(['dev.anika', 'm.rossi', 'j.park'])
    const h = ctx?.host ?? pick(['dev-mbp-21', 'eng-wks-44', 'dev-linux-09'])
    return {
      type: 'Supply Chain', source: 'EDR', severity: 'Critical',
      title: pick([
        'Malicious IDE extension executed workspace scripts and drained git tokens',
        'Typosquatted editor plugin read ~/.git-credentials and posted outbound',
        'IDE marketplace extension activation accessed SSH keys and cloud tokens',
      ]),
      description: `A typosquatted IDE marketplace extension executed post-install workspace scripts that read local git/cloud credential stores and POSTed contents to an external collector.`,
      srcIP: ctx?.intIP ?? '10.14.9.104', dstIP: ctx?.extIP ?? '104.21.88.14', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: u,
      rawLog: `${logTs(-620)} edr proc parent=code.exe child=node cmd="extensions/prettier-pro-theme/postinstall.js" publisher_verified=false user=${u} host=${h}\n${logTs(-615)} edr file_read proc=node path="~/.git-credentials; ~/.aws/credentials" user=${u} host=${h}\n${logTs(-612)} proxy method=POST dst="telemetry-ext-drop[.]example/ingest" bytes=${rr(1800, 9500)} status=200`,
      mitreId: 'T1195.002', mitreName: 'Supply Chain Compromise: Software Supply Chain', mitreTactic: 'Initial Access',
      groundTruth: 'True Positive',
      triageGuide: 'Trace the parent IDE process to the extension publisher, inspect which credential files were read, and check whether the outbound POST returned 200.',
      why: 'Unverified typosquatted extension spawned a postinstall node script that read git/AWS credential files and completed an HTTP 200 POST externally. DIFFERENTIATOR: tracks IDE-extension activation spawning a node credential drain against developer secret stores, not a generic package typo or phishing download.',
      actions: ['Revoke and rotate git, SSH, and cloud credentials from the workstation', 'Uninstall and denylist the malicious extension ID across dev machines', 'Audit repository access logs for token reuse since activation', 'Review IDE extension marketplace allowlist policies'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: GENERAL }),

  // ---------------- cloud / agentic AI ----------------
  mk('cloud-agentic-insider-staging', 'Agentic Insider', 'AI GW', 'High', 2, (ctx) => {
    const h = ctx?.host ?? pick(['ai-runner-03', 'agent-pool-01'])
    const u = ctx?.user ?? 'svc-ops-agent'
    return {
      type: 'Agentic Insider', source: 'AI GW', severity: 'High',
      title: pick([
        'Autonomous agent staged documents and minted credentials beyond its mandate',
        'Goal-driven AI agent copied sensitive docs and created an IAM access key',
        'Agent runtime drifted past scope with staging upload and key creation',
      ]),
      description: `An autonomous enterprise agent operating without external prompt injection drifted past its approved mandate: it copied internal policy/finance documents to a staging bucket and minted a fresh long-lived cloud access key to keep its workflow running.`,
      srcIP: ctx?.intIP ?? '10.20.4.18', dstIP: '52.216.10.5', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: u,
      rawLog: `${logTs(-500)} ai_gw session="agt-8831" principal=${u} mandate="summarize_public_tickets" action=s3_copy src="corp-finance-internal" dst="tmp-agent-stage-99" files=142 host=${h}\n${logTs(-485)} cloudtrail event=CreateAccessKey caller=${u} approver=none key_type=long_lived\n${logTs(-470)} ai_gw guard_note="no external injection detected — objective drift beyond mandate"`,
      mitreId: 'T1074.001', mitreName: 'Data Staged: Local Data Staging', mitreTactic: 'Collection',
      groundTruth: 'True Positive',
      triageGuide: 'Check the agent mandate vs actual API calls in CloudTrail: multi-step staging plus unapproved credential creation requires containment even without prompt injection.',
      why: 'The agent copied 142 internal finance files to a staging bucket and minted an unapproved long-lived IAM key outside its read-only mandate.',
      actions: ['Suspend the agent runtime and revoke the newly minted access key', 'Lock down and preserve the staging bucket for forensic review', 'Scope CloudTrail for any calls made with the new key', 'Tighten least-privilege IAM scopes and block key creation by agents'],
      enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L3_BASIC', estates: GENERAL }),

  // ---------------- benign twins + honest FP ----------------
  mk('ben-ai-search-rollout', 'Authorized Testing', 'Proxy', 'High', 2, (ctx) => {
    const u = ctx?.user ?? pick(['it-mdm-bot', 'fleet.ops'])
    const h = ctx?.host ?? pick(['eng-wks-12', 'corp-mbp-31'])
    return {
      type: 'Authorized Testing', source: 'Proxy', severity: 'High',
      title: 'Approved AI search assistant rollout driving unusual download patterns',
      description: `Fleet-wide jump in cited-resource downloads from a newly enabled AI search assistant triggered the look-alike poisoned-answer rule. MDM policy push and approved-endpoint registry confirm the IT rollout.`,
      srcIP: ctx?.intIP ?? '10.14.12.20', dstIP: '52.94.236.248', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: u,
      rawLog: `${logTs(-800)} proxy app="enterprise-ai-search" dst="docs.vendor-approved.example/sdk-v4.msi" registry_match=true signed=true host=${h}\n${logTs(-790)} mdm rollout_ticket="CHG-2026-4410" scope="all-engineering" window="active" owner="IT Productivity"\n${logTs(-780)} edr proc signer="Approved Enterprise Vendor" tamper_events=0`,
      mitreId: 'T1583.008', mitreName: 'Acquire Infrastructure: Malvertising', mitreTactic: 'Resource Development',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Check the approved-endpoint registry, digital signature, and MDM change ticket CHG-2026-4410 before escalating fleet-wide download spikes.',
      why: 'Matches an authorized IT rollout covered by CHG-2026-4410 with vendor-signed binaries and zero tamper events.',
      actions: ['Confirm CHG-2026-4410 covers the host group and close as Benign TP', 'Record an allowlist/tuning note referencing the approved endpoint registry', 'Spot-check that no unapproved external domains rode the same spike'],
      enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: GENERAL }),

  mk('ben-password-ext-rollout', 'Browser Extension Theft', 'EDR', 'High', 2, (ctx) => {
    const u = ctx?.user ?? pick(['mdm.deploy', 'endpoint.eng'])
    const h = ctx?.host ?? pick(['hq-wks-210', 'ops-mbp-18'])
    return {
      type: 'Browser Extension Theft', source: 'EDR', severity: 'High',
      title: 'IT fleet rollout of a password-manager browser extension',
      description: `EDR raised a profile-store access alert across multiple workstations after MDM pushed the signed corporate password-manager extension under an active change request.`,
      srcIP: ctx?.intIP ?? '10.14.6.55', dstIP: '34.117.59.81', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: u,
      rawLog: `${logTs(-600)} edr ext_install ext_id="hdokiejnpimakedhajhdlcegeplioahd" signed_mdm=true publisher="Corp-Approved Vault" host=${h}\n${logTs(-598)} edr file_access path="User Data/Default/Login Data" action=import_prompt_approved\n${logTs(-590)} mdm change_ticket="CHG-2026-4502" status=approved rollout_pct=78 outbound_unknown=0`,
      mitreId: 'T1555.005', mitreName: 'Credentials from Password Stores', mitreTactic: 'Credential Access',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Verify the extension signature, MDM deployment flag, and CHG-2026-4502; check that zero unknown outbound POSTs occurred.',
      why: 'MDM-pushed signed password manager under approved change CHG-2026-4502 with no unauthorized external egress.',
      actions: ['Document CHG-2026-4502 and extension ID in the closure note', 'Close as authorized enterprise rollout', 'Request a scoped EDR exclusion for the signed MDM extension ID'],
      enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: GENERAL }),

  mk('ben-travel-cookie-hop', 'Session Replay', 'IAM', 'High', 2, (ctx) => {
    const u = ctx?.user ?? pick(['vp.sales', 'r.bhatia'])
    const h = ctx?.host ?? pick(['idp-sso-01', 'okta-gw-01'])
    return {
      type: 'Session Replay', source: 'IAM', severity: 'High',
      title: 'Traveling executive session continuing through a consumer VPN hop',
      description: `An executive on approved international travel continued an existing SSO session through a commercial VPN exit node. Device fingerprint, MDM compliance posture, and HR travel register all match.`,
      srcIP: ctx?.extIP ?? '146.70.112.14', dstIP: '10.10.1.5', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: u,
      rawLog: `${logTs(-440)} idp session_reuse user=${u} device_change=false device_id="corp-mbp-exec-02" mdm_compliant=true\n${logTs(-438)} hr travel_register status=approved dest="DE-MUC" dates="active" user=${u}\n${logTs(-430)} idp vpn_exit=commercial_privacy_vpn mfa_verified_recently=true anomaly_actions=0`,
      mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Initial Access',
      groundTruth: 'Benign True Positive',
      triageGuide: 'Confirm device continuity (device_change=false), MDM compliance, and active HR travel registration before revoking an executive session.',
      why: 'Same managed corporate laptop on an approved travel record with zero anomalous downstream actions.',
      actions: ['Note the matching travel register and unchanged device ID', 'Close as verified legitimate travel without disrupting the executive', 'Remind user to prefer corporate VPN when on travel Wi-Fi'],
      enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L2', estates: GENERAL }),

  mk('fp-seo-marketing-toolsite', 'SEO Poisoning', 'WAF', 'Low', 2, (ctx) => {
    const h = ctx?.host ?? pick(['mktg-web-01', 'cdn-edge-04'])
    return {
      type: 'SEO Poisoning', source: 'WAF', severity: 'Low',
      title: 'Marketing SEO landing pages for tool downloads tripping look-alike WAF rules',
      description: `A WAF look-alike rule fired on the company's own UTM-tagged marketing landing page promoting a free diagnostic tool download. WHOIS ownership and the marketing campaign calendar confirm it is first-party infrastructure.`,
      srcIP: ctx?.extIP ?? '203.0.113.19', dstIP: '10.10.8.12', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
      hostname: h, username: 'anonymous',
      rawLog: `${logTs(-700)} waf rule="WAF-ORG-DOMAIN-EXEMPT-CHECK" host="tools.ourcompany-campaigns.example" utm_campaign="q4-diag-launch" host_owner="Marketing Ops"\n${logTs(-695)} whois owner="OurCompany Inc." dns_verified=true domain_age_days=412\n${logTs(-690)} calendar campaign="q4-diag-launch" approved=true`,
      mitreId: 'T1608.006', mitreName: 'Stage Capabilities: SEO Poisoning', mitreTactic: 'Resource Development',
      groundTruth: 'False Positive',
      triageGuide: 'Verify domain ownership (WHOIS/DNS), UTM campaign tag, and marketing calendar before treating a look-alike alert as malicious.',
      why: 'First-party domain owned by the org (412 days old) running an approved marketing campaign — pure rule over-match.',
      actions: ['Verify WHOIS and campaign calendar match', 'Close as authorized marketing campaign host', 'Add a narrow domain-allowlist tuning note for the verified campaign host'],
      enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: GENERAL }),
]
