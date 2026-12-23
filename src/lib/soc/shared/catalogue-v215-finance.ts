// ============================================================
// v215 BATCH 1 (A5) — CATALOGUE: FINANCE & BANKING (bfsi estate)
//
// 17 templates: payout/loan API velocity + penny-drop without an
// approved record, BOLA/IDOR on statement/beneficiary APIs,
// duplicate-refund race, limit structuring, carding, leaked
// partner-bank token, SWIFT/core-DB privileged query + maker-
// checker bypass, SIM-swap/new-device ATO -> beneficiary add ->
// high-value payout, exposed edge appliance, vendor bank-detail
// BEC — plus five benign twins (EOD settlement with CR, authorised
// VAPT, treasury regulatory export, teller bulk PII under ticket,
// recon batch re-run) that carry high/critical severity the way
// real queues do.
//
// Authoring rules (Batch 1 spec): 4 title variants, raw log +
// 2–3 correlated pivots (the packet layer renders them per
// category), baseline + ticket check (corp-context polarity),
// triage guide, why-it-matters, actions, enrichment, tierBand +
// estates. MITRE IDs follow the v215 canon (T1696 credential
// stuffing, T1685 defense impairment under TA0112).
// ============================================================
import type { AlertTemplate } from './templates'
import type { AlertContent } from './templates'
import type { ChainContext } from './ids'
import { rr, pick, logTs, enrichmentFor } from './catalogue-v601-helpers'

const eport = () => rr(40000, 65000)

interface MkOpts { tierBand: 'L1' | 'L2' | 'L3_BASIC' | 'L3_DEEP'; estates?: string[] }

function mk(
  key: string, type: string, source: string, severity: AlertContent['severity'], weight: number,
  gen: (ctx?: ChainContext) => AlertContent,
  opts: MkOpts,
): AlertTemplate {
  return { key, type, source, severity, weight, gen, tierBand: opts.tierBand, estates: opts.estates }
}

const BFSI = ['bfsi']

export const BATCH215_FINANCE_TEMPLATES: AlertTemplate[] = [
  // ---------------- FINANCE / BFSI — ATTACK ----------------
  mk('payout-api-velocity-nocturne', 'Payment Fraud', 'API Gateway', 'Critical', 3, (ctx) => {
    const victimUser = ctx?.user ?? pick(['svc_pennydrop', 'a.rao', 'nbfc.ops1'])
    const extIp = ctx?.extIP ?? pick(['203.0.113.45', '198.51.100.22'])
    const payouts = rr(40, 180)
    return {
    type: 'Payment Fraud', source: 'API Gateway', severity: 'Critical',
    title: pick([`Payout API velocity: ${payouts} transfers outside the settlement window`, 'Night-time payout burst bypassing the velocity profile', 'High-value transfer storm on the whitelisted payout path', 'API payout velocity profile breached at 02:00', `Whitelisted server pushing ${payouts} payouts with no settlement record`]),
    description: `The payout API registered ${payouts} outbound transfers between 01:40 and 03:10 from the whitelisted partner-server path — a window where the velocity profile expects zero. The calling credential is the partner integration token; no settlement instruction or CR references this burst.`,
    srcIP: extIp, dstIP: '10.0.1.22', srcPort: eport(), dstPort: 8443, protocol: 'HTTPS',
    hostname: 'pay-switch-01', username: victimUser,
    rawLog: `${logTs(-4200)} pay-api route=/v2/payouts method=POST src=${extIp} authz=partner_token count=${payouts} window=90m velocity_breach=true settlement_ref=none\n${logTs(-4100)} pay-api route=/v2/payouts method=POST src=${extIp} authz=partner_token amount=INR ${rr(90, 400) * 2500} dest=beneficiary/${rr(800, 999)} maker_checker=false`,
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'Pull the settlement instruction for this burst — genuine partner payouts always carry one. Compare the calling token\'s normal window (partner batch 18:00–19:30). Check the beneficiary pool for new payees added minutes before the burst.',
    why: 'A whitelisted server path is the perfect laundering lane: perimeter controls trust it by design. Velocity at the wrong hour with no settlement record is the fraud signature that volume alone never shows.',
    actions: ['Freeze the partner token at the API gateway (reversible)', 'Match each payout against the settlement file — enumerate the unmatched set', 'List beneficiaries added in the 2 hours before the burst', 'Escalate to fraud desk + partner manager with the unmatched list'],
    enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: BFSI }),
  mk('penny-drop-weekend', 'Penny-drop Testing', 'Core Banking', 'High', 3, (ctx) => {
    const victimUser = ctx?.user ?? 'svc_coreswitch'
    const drops = rr(25, 90)
    return {
    type: 'Penny-drop Testing', source: 'Core Banking', severity: 'High',
    title: pick([`${drops} one-rupee verification drops with no approved record`, 'Weekend penny-drop sweep across dormant beneficiaries', 'Penny-drop probing burst on the verification service', 'Micro-transfer probe pattern on the payment switch', 'Beneficiary validation storm outside the change window']),
    description: `${drops} penny-drop verifications executed against distinct beneficiaries during the weekend — the verification service is idle on weekends by design (batch runs weekdays 09:00–11:00). Each drop is ₹1; the pattern reads as beneficiary-pool validation before a larger campaign.`,
    srcIP: '10.0.2.55', dstIP: '10.0.1.22', srcPort: eport(), dstPort: 8443, protocol: 'HTTPS',
    hostname: 'pay-switch-01', username: victimUser,
    rawLog: `${logTs(-9000)} core-pay event=penny_drop count=${drops} window=weekend batch_ref=none approver=none\n${logTs(-8800)} core-pay event=penny_drop beneficiary=BBB-${rr(1000, 9999)} amount=INR 1 result=verified queue=manual`,
    mitreId: 'T1595.002', mitreName: 'Active Scanning: Vulnerability Scanning', mitreTactic: 'Reconnaissance',
    groundTruth: 'True Positive',
    triageGuide: 'Penny-drops validate a beneficiary pool before the real transfer. Confirm the batch schedule says weekends are idle. List the beneficiaries probed — new payees + dormant accounts together is the classic precursor set.',
    why: 'Micro-transfers are how fraud probes the rail: the value is irrelevant, the VERIFICATION result is the payload. An off-schedule sweep means someone is measuring which beneficiaries are live.',
    actions: ['Suspend the manual verification queue', 'Export the probed beneficiary list to the fraud desk', 'Check whether any probed beneficiary received a large transfer in the last 72h', 'Require maker-checker on all verification batches until closed'],
    enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: BFSI }),
  mk('bola-statement-api', 'BOLA / IDOR', 'API Gateway', 'Critical', 3, (ctx) => {
    const victimUser = ctx?.user ?? pick(['s.iyer', 'm.fernandes', 'k.menon'])
    const objId = rr(120000, 990000)
    const hits = rr(300, 2100)
    return {
    type: 'BOLA / IDOR', source: 'API Gateway', severity: 'Critical',
    title: pick([`${hits} cross-account statement reads via object ID enumeration`, 'Statement API serving other customers\' accounts', 'Broken object-level authorization on the statement endpoint', 'IDOR sweep harvesting account statements at scale', `Sequential object-ID harvesting: ${objId}±${hits}`]),
    description: `The statement-download API served ${hits} requests where the JWT subject (${victimUser}) does not match the account owner. Object IDs run sequentially around ${objId}; the gateway logged a 2.1% error rate (IDs that don\'t exist) — the signature of enumeration, not browsing.`,
    srcIP: ctx?.extIP ?? '45.155.205.99', dstIP: '10.0.2.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'nbfc-portal-01', username: victimUser,
    rawLog: `${logTs(-2400)} api-gw route=/v2/accounts/{id}/statement method=GET sub=${victimUser} owner=mismatch status=200 id=${objId}\n${logTs(-2398)} api-gw route=/v2/accounts/{id}/statement method=GET sub=${victimUser} owner=mismatch status=200 id=${objId + 1}\n... (${hits} sequential reads, ${rr(1, 3)}% 404s, jwt_aud=nbfc-portal)`,
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'BOLA means authorization checked the token but not the object. Sample three IDs from the log and confirm owner≠subject. Check whether statements carry PII/PAN data class — that turns an API bug into a reportable breach.',
    why: 'This is the #1 API vulnerability for a reason: the API works exactly as coded — it just never asks whose object it is serving. Sequential reads with a low 404 rate mean the enumeration is succeeding.',
    actions: ['Revoke the JWT + kill the session family', 'Patch the object-level authorization check (owner binding) before anything else', 'Quantify exposure: distinct accounts read, PII data class touched', 'Trigger the breach-notification workflow if the scope confirms PII'],
    enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: BFSI }),
  mk('duplicate-refund-race', 'Payment Fraud', 'Core Banking', 'High', 3, () => {
    const txn = `TXN-${rr(400000, 900000)}`
    const tries = rr(6, 22)
    return {
    type: 'Payment Fraud', source: 'Core Banking', severity: 'High',
    title: pick([`${tries} refund attempts racing one ${txn}`, 'Concurrent refund replay against a settled transaction', 'Idempotency gap exploited on the refund rail', 'Duplicate refund race detected by the reconciler', 'Refund endpoint double-spend attempt in flight']),
    description: `${tries} near-simultaneous refund requests targeted the same settled transaction (${txn}) from three client fingerprints. The rail processed ${rr(2, 3)} before the idempotency key engaged — the reconciler flagged the double credit. ${'Issuer chargeback for the same transaction is also open.'}`,
    srcIP: '185.220.101.34', dstIP: '10.0.1.22', srcPort: eport(), dstPort: 8443, protocol: 'HTTPS',
    hostname: 'pay-switch-01', username: 'svc_refunds',
    rawLog: `${logTs(-7200)} core-pay event=refund txn=${txn} attempt=${rr(1, 3)} idem_key=null src=mobile-web result=credited\n${logTs(-7198)} core-pay event=refund txn=${txn} attempt=${rr(4, 8)} idem_key=null src=api-client result=credited\n${logTs(-7195)} recon flag=double_credit txn=${txn} credits=${rr(2, 3)} delta=INR ${rr(2, 40) * 1500}`,
    mitreId: 'T1565.001', mitreName: 'Manipulate Data', mitreTactic: 'Impact',
    groundTruth: 'True Positive',
    triageGuide: 'A refund rail must be idempotent — a second credit on one transaction is either a race exploit or a broken client. Pull the reconciler delta, confirm the duplicate credit, then check the client fingerprints: three different sources for one card is attacker tooling, not a retry loop.',
    why: 'Race-window abuse is invisible to per-request logs; only the reconciler sees the double credit. That makes the reconciler line the primary evidence, and the fingerprint spread the intent indicator.',
    actions: ['Halt the refund endpoint for this txn family (kill switch)', 'Reverse the duplicate credit through the reconciler', 'Preserve the three client fingerprints for the fraud case', 'Add a mandatory idempotency key + unique constraint as the permanent fix'],
    enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: BFSI }),
  mk('limit-structuring-ach', 'Payment Fraud', 'Core Banking', 'Medium', 3, () => {
    const count = rr(8, 26)
    return {
    type: 'Payment Fraud', source: 'Core Banking', severity: 'Medium',
    title: pick([`${count} transfers just under the ₹1L review threshold`, 'Structured ACH transfers skimming the review line', 'Threshold-evasion transfer ladder on the ACH rail', 'Smurfing pattern: same beneficiary, sub-limit amounts', 'ACH amounts deliberately below monitoring rules']),
    description: `${count} ACH transfers to one beneficiary over ${rr(3, 6)} hours, each ₹95,000–₹99,000 — every single one under the ₹1,00,000 review threshold. The beneficiary account is ${rr(2, 8)} days old. Cumulative value: ₹${count * 97000}.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.22', srcPort: eport(), dstPort: 8443, protocol: 'HTTPS',
    hostname: 'pay-switch-01', username: 'r.das',
    rawLog: `${logTs(-10800)} ach file=ACH-${rr(100, 999)} beneficiary=BBB-${rr(1000, 9999)} amount=INR ${rr(95000, 99000)} threshold=100000 flagged=false\n... (${count} entries, cumulative INR ${count * 97000})\n${logTs(-3600)} beneficiary-service age_days=${rr(2, 8)} kyc=individual`,
    mitreId: 'T1565.001', mitreName: 'Manipulate Data', mitreTactic: 'Impact',
    groundTruth: 'True Positive',
    triageGuide: `One transfer under the threshold is nothing; ${count} to a brand-new beneficiary is the definition of structuring. Pull the beneficiary KYC record and the account age — the answer is in the age.`,
    why: 'Monitoring rules are threshold mathematics. Structuring wins the maths with volume; the tell is that NO single transfer trips a rule while the SUM should have tripped a velocity rule that was never written.',
    actions: ['Freeze the beneficiary account pending review', 'Compute the cumulative value + beneficiary age for the case file', 'Check the same initiator for other structured ladders', 'Propose a rolling-sum velocity rule at 90% of the threshold'],
    enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: BFSI }),
  mk('carding-cnp-testing', 'Carding', 'Core Banking', 'High', 3, () => {
    const attempts = rr(60, 300)
    return {
    type: 'Carding', source: 'Core Banking', severity: 'High',
    title: pick([`${attempts} card-not-present authorizations from one merchant`, 'Card-testing burst: low-value CNP approvals', 'Stolen-card validation sweep on the gateway', 'Bin-attack pattern on the card rail', 'CNP gateway registering a carding fingerprint']),
    description: `${attempts} card-not-present authorizations in ${rr(20, 50)} minutes, each ₹10–₹40, same merchant descriptor, approval rate 4%. Successes cluster on bins from two issuers — the classic card-testing pattern: a fraudster measuring which stolen cards are still live before the resale batch.`,
    srcIP: '91.219.238.7', dstIP: '10.0.1.22', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'pay-switch-01', username: `merchant-${rr(100, 999)}`,
    rawLog: `${logTs(-3000)} cnp-gw auth amount=INR ${rr(10, 40)} bin=528912 status=decline cvv_match=false attempts=${attempts} window=35m\n${logTs(-2995)} cnp-gw auth amount=INR ${rr(10, 40)} bin=528912 status=approve card=4*** approval_rate=4% merchant=mstr-${rr(100, 999)}`,
    mitreId: 'T1595.002', mitreName: 'Active Scanning: Vulnerability Scanning', mitreTactic: 'Reconnaissance',
    groundTruth: 'True Positive',
    triageGuide: 'Carding is volume + tiny amounts + low approval rate. Confirm the approval rate and the bin clustering, then check the merchant descriptor history — a compromised merchant account or a fake descriptor both fit.',
    why: 'Small-authorization sweeps are the credit-card equivalent of port scanning: the fraudster only needs to know which cards answer. The 4% approval rate IS the payload — those are the live cards.',
    actions: ['Suspend the merchant descriptor pending review', 'Block the BIN range at the gateway temporarily', 'Export the approved card list to the fraud desk for issuer notification', 'Rate-limit CNP authorizations per merchant descriptor'],
    enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L1', estates: BFSI }),
  mk('partner-bank-token-leak', 'Credential Leak', 'API Gateway', 'Critical', 3, (ctx) => {
    const extIp = ctx?.extIP ?? '162.247.74.201'
    return {
    type: 'Credential Leak', source: 'API Gateway', severity: 'Critical',
    title: pick(['Partner-bank integration token replayed from new infrastructure', 'Leaked partner token calling the payout rail', 'Integration credential used outside the partner egress range', 'Whitelisted partner token from a bulletproof ASN', 'Partner token replay from an unregistered network']),
    description: `The partner-bank integration token (issued to the correspondence-bank lane) authenticated from ${extIp} — outside the partner's registered egress range and inside a hosting ASN with abuse history. The calls target the whitelisted payout path.`,
    srcIP: extIp, dstIP: '10.0.1.22', srcPort: eport(), dstPort: 8443, protocol: 'HTTPS',
    hostname: 'pay-switch-01', username: 'svc_partner_api',
    rawLog: `${logTs(-1500)} api-gw authz=partner_token partner=corresp-bank src=${extIp} egress_registered=false asn=AS20473\n${logTs(-1490)} api-gw route=/v2/payouts method=POST authz=partner_token token_age=214d mfa=n/a scope=payout:write`,
    mitreId: 'T1552.001', mitreName: 'Unsecured Credentials: Credentials In Files', mitreTactic: 'Credential Access',
    groundTruth: 'True Positive',
    triageGuide: `The token's value is its scope (payout:write) and its trust lane (whitelisted). Compare the calling ASN with the partner registration record — one mismatch is conclusive. Check token last-use before this burst.`,
    why: `Long-lived integration credentials never rotate themselves. A payout-scoped token from the wrong ASN is not "maybe travel" — server-to-server tokens do not travel. This is the exposed-API chain's middle hop.`,
    actions: ['Revoke the partner token immediately (payout scope = crown jewel)', 'Rotate the partner credential pair through the bank contact', 'Hunt for payouts authorized by this token in the last 7 days', 'Notify the correspondence bank through the fraud-lane channel'],
    enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: BFSI }),
  mk('swift-priv-query', 'SWIFT Anomaly', 'Core Banking', 'Critical', 3, (ctx) => {
    const victimUser = ctx?.user ?? pick(['p.bhatt', 'teller.sup'])
    return {
    type: 'SWIFT Anomaly', source: 'Core Banking', severity: 'Critical',
    title: pick(['Privileged SWIFT query bypassing maker-checker', 'Core-DB privileged query outside the four-eyes rule', 'SWIFT operator query with no counter-authorisation', 'Direct core-DB read on the payment message store', 'Maker-checker bypass on the SWIFT audit lane']),
    description: `A SWIFT-lane operator account (${victimUser}) ran a privileged query against the core-DB payment message store at ${pick(['01:12', '02:47', '23:38'])} — the maker-checker counter-signature is absent for the whole session, and the query pattern matches message-content harvesting (SELECT on MT103 bodies) rather than status checks.`,
    srcIP: '10.0.3.100', dstIP: '10.0.1.15', srcPort: eport(), dstPort: 1433, protocol: 'MSSQL',
    hostname: 'core-app-01', username: victimUser,
    rawLog: `${logTs(-5400)} core-db audit op=SELECT tbl=swift_mt103_columns by=${victimUser} session=maker_checker_absent rows=${rr(400, 5000)}\n${logTs(-5395)} core-db audit op=SELECT tbl=beneficiary_master by=${victimUser} session=maker_checker_absent cols=name,iban,branch`,
    mitreId: 'T1005', mitreName: 'Data from Local System', mitreTactic: 'Collection',
    groundTruth: 'True Positive',
    triageGuide: `The four-eyes rule is a CONTROL, not a logging nicety — its absence on a privileged session is the violation itself. Pull the operator's shift record: night access by a teller supervisor is role-inconsistent. MT103 content + beneficiary master in one session reads as payment-harvest reconnaissance.`,
    why: `Compromising an operator lane is the bank's nightmare: the credentials are real, the access is authorised-looking, and the only tell is the missing counter-signature plus the query SHAPE.`,
    actions: ['Freeze the operator account + kill the DB session', 'Preserve the query log for the SWIFT security officer', 'Diff the harvested row counts against exfil windows (proxy volume)', 'Re-run maker-checker enforcement on the SWIFT lane as a hard control'],
    enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L3_DEEP', estates: BFSI }),
  mk('sim-swap-ato-beneficiary', 'Account Takeover', 'SIEM', 'Critical', 3, (ctx) => {
    const victimUser = ctx?.user ?? pick(['a.rao', 's.iyer', 'k.menon'])
    const amount = rr(8, 42) * 25000
    return {
    type: 'Account Takeover', source: 'SIEM', severity: 'Critical',
    title: pick([`SIM-swap chain: new device → beneficiary add → ₹${amount} payout`, 'New-device ATO completes with high-value payout', 'SIM-swap pattern ended in a beneficiary swap', 'Mobile-number port + payout in one session window', 'ATO chain closed inside 34 minutes']),
    description: `Correlation rule: ${victimUser}'s mobile number failed delivery 40 minutes ago (SIM re-registration), a new device enrolled, a beneficiary was added, and ₹${amount} left the account — all within 34 minutes. The customer did not initiate any of it.`,
    srcIP: '45.83.66.201', dstIP: '10.0.2.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'nbfc-portal-01', username: victimUser,
    rawLog: `${logTs(-2400)} sms-gw event=delivery_failure msisdn=+91-***-${rr(10000, 99999)} cause=sim_re_registered\n${logTs(-2100)} idp event=new_device_enrolled user=${victimUser} device=iPhone-15 geo=${pick(['Patna', 'Nagpur', 'Vizag'])}\n${logTs(-1800)} core-pay event=beneficiary_add user=${victimUser} name=${pick(['R. Shenoy', 'V. Pillai', 'M. Dsouza'])} ifsc=ICIC***\n${logTs(-1500)} core-pay event=payout amount=INR ${amount} beneficiary=new rail=IMPS completed=true`,
    mitreId: 'T1078', mitreName: 'Valid Accounts', mitreTactic: 'Defense Impairment',
    groundTruth: 'True Positive',
    triageGuide: `SIM-swap ATOs chain four tells: SMS delivery death, new device, beneficiary add, payout. Reverse the order — the payout is the last hop, the beneficiary add is the control point you could have caught. Confirm with the telco's SIM-change timestamp.`,
    why: 'The attacker owns the phone number, so OTPs become their OTPs. The only telemetry that survives the swap is the DEVICE change and the beneficiary registry — the two records a money-mule hunt needs.',
    actions: ['Reverse/pause the payout on the rail (contact treasury ops NOW)', 'Freeze the login session + block the new device', 'Get the telco SIM-change record for the case file', 'Freeze the added beneficiary bank-wide'],
    enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: BFSI }),
  mk('whitelisted-payout-fraud', 'Payment Fraud', 'Core Banking', 'Critical', 3, (ctx) => {
    const extIp = ctx?.extIP ?? '162.247.74.201'
    const amount = rr(12, 60) * 50000
    return {
    type: 'Payment Fraud', source: 'Core Banking', severity: 'Critical',
    title: pick([`Whitelisted server pushed ₹${amount} to a ghost beneficiary`, 'Trusted-lane payout with no settlement instruction', 'Whitelisted path abused for a high-value transfer', 'Payment switch executed from the trusted lane without a record', 'Ghost beneficiary paid through the partner lane']),
    description: `The whitelisted partner-server lane executed a ₹${amount} payout to a beneficiary account created ${rr(10, 50)} minutes earlier (ghost account, KYC: individual, no transaction history). No settlement file, maker-checker approval, or CR covers the transfer. The lane's last legitimate activity was the ${pick(['18:40 settlement', 'morning batch'])} run.`,
    srcIP: extIp, dstIP: '10.0.1.22', srcPort: eport(), dstPort: 8443, protocol: 'HTTPS',
    hostname: 'pay-switch-01', username: 'svc_partner_api',
    rawLog: `${logTs(-600)} core-pay event=payout lane=partner_whitelist src=${extIp} amount=INR ${amount} beneficiary=BBB-${rr(1000, 9999)} settlement_ref=none maker_checker=false\n${logTs(-1800)} beneficiary-service event=create id=BBB-${rr(1000, 9999)} kyc=individual age_minutes=${rr(10, 50)}`,
    mitreId: 'T1078.004', mitreName: 'Valid Accounts: Cloud Accounts', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: `Trusted-lane abuse is found by subtracting: settlement file minus executed payouts. The ghost beneficiary's age is the second subtraction — new payee + high value + trusted lane = the fraud triangle. Quantify the full lane activity since yesterday's settlement.`,
    why: 'The lane is whitelisted because the partner earns trust — which makes it the single highest-value target in the estate. Perimeter defenses see nothing; only the payment-vs-settlement reconcile does.',
    actions: ['Recall the transfer on the rail (recall window is minutes — act now)', 'Freeze the ghost beneficiary account', 'Revoke the partner credential pair that authorized the lane', 'Open the fraud case with the settlement-diff attached'],
    enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: BFSI }),
  mk('exposed-edge-citrix', 'Exposed Service', 'WAF', 'Critical', 3, () => {
    return {
    type: 'Exposed Service', source: 'WAF', severity: 'Critical',
    title: pick(['Internet-facing Ivanti/Citrix portal with the pre-auth path open', 'Exposed edge appliance: no MFA on the VPN portal', 'Unpatched Citrix gateway reachable from any ASN', 'Edge appliance management plane exposed', 'Pre-auth exploitation path observed on the VPN portal']),
    description: `The internet-facing VPN/remote-access appliance (edge fleet) is running a build with a known pre-auth exploitation chain, and the management plane is reachable from any ASN. Exploitation attempts from ${rr(3, 9)} hostile networks are already in the WAF log with the vulnerable path signature.`,
    srcIP: '104.248.12.66', dstIP: '192.0.2.77', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'vpn-eu-01', username: 'n/a',
    rawLog: `${logTs(-7200)} waf path=/remote/login hdrs="user-agent: python" src=104.248.12.66 block=false note="pre-auth path reachable"\n${logTs(-6500)} waf path=/remote/login src=${pick(['185.220.101.34', '91.219.238.7'])} pattern=exploit-attempt block=true\n${logTs(-6100)} vpn auth event=pre_auth_session src=104.248.12.66 outcome=granted mfa=disabled`,
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'An exposed edge appliance with a pre-auth chain is a WHEN, not an IF. Check the appliance build against the vendor advisory, confirm MFA posture on the portal, and read the pre_auth_session outcome — "granted" means the session table is already dirty.',
    why: 'Edge appliances sit in front of every control you own. The pre-auth path means the adversary skips credentials entirely; the exploit attempts in the WAF log are the reconnaissance that says you are being selected.',
    actions: ['Patch/isolate the appliance behind the WAF full-block profile now', 'Purge all pre-auth sessions from the session store', 'Hunt lateral movement from the appliance subnet for the last 72h', 'Enable MFA on the portal before reopening'],
    enrichment: enrichmentFor('malicious'),
    }
  }, { tierBand: 'L2', estates: BFSI }),
  mk('bec-vendor-bank-detail', 'BEC', 'Email Gateway', 'High', 3, () => {
    const amount = rr(4, 18) * 50000
    return {
    type: 'BEC', source: 'Email Gateway', severity: 'High',
    title: pick([`Vendor bank-detail change + ₹${amount} invoice approval`, 'BEC: reply-chain email redirecting the payroll lane', 'Vendor master change request from a lookalike domain', 'Bank-detail swap followed by an urgent invoice', 'Finance mailbox thread hijacked for a vendor payment']),
    description: `A reply-chain email from a lookalike domain (two characters changed) requested an urgent vendor bank-detail change and an invoice approval of ₹${amount}. The vendor master was updated ${rr(20, 90)} minutes later and the invoice approved the same day. The real vendor's reply in the thread came from the registered domain, the change request did not.`,
    srcIP: '159.89.40.15', dstIP: '10.0.1.15', srcPort: eport(), dstPort: 25, protocol: 'SMTP',
    hostname: 'mail-gateway', username: 'r.das',
    rawLog: `${logTs(-28800)} egw from="ap.support@vend0r-services.example" domain_age=6d spf=fail dkim=none dmarc=fail reply_in_thread=true subject="RE: Q3 invoice — bank update" verdict=delivered\n${logTs(-28600)} finance-erp event=vendor_master_update vendor=VND-${rr(200, 899)} field=bank_details approver=r.das source=email_request\n${logTs(-14400)} finance-erp event=invoice_approved amount=INR ${amount} vendor=VND-${rr(200, 899)} note=urgent`,
    mitreId: 'T1566.002', mitreName: 'Phishing: Spearphishing Link', mitreTactic: 'Initial Access',
    groundTruth: 'True Positive',
    triageGuide: 'BEC lives in the business process, not the payload. Compare the requesting domain with the vendor registration (age 6 days vs a 4-year relationship). Pull the vendor master change trail: email-sourced bank changes must require callback verification — did anyone call the registered number?',
    why: 'The email is only the trigger; the payment process completed the fraud. Domain age 6 days against a long vendor relationship is the discriminator that never lies.',
    actions: ['Freeze the invoice + recall the payment on the rail', 'Revert the vendor bank details to the registered record', 'Block the lookalike domain tenant-wide', 'Enforce callback verification for every email-sourced bank-detail change'],
    enrichment: enrichmentFor('phishing'),
    }
  }, { tierBand: 'L1', estates: BFSI }),

  // ---------------- FINANCE / BFSI — BENIGN TWINS ----------------
  mk('ben-eod-settlement-cr', 'Batch Processing', 'Core Banking', 'High', 3, (ctx) => {
    const count = rr(2000, 9000)
    return {
    type: 'Batch Processing', source: 'Core Banking', severity: 'High',
    title: pick([`EOD settlement batch: ${count} payouts inside the approved window`, 'End-of-day settlement burst on the payout rail', 'Batch settlement run with CR coverage', 'High-volume payout wave matching the settlement file', 'Scheduled settlement sweep on the partner lane']),
    description: `${count} outbound payouts in 45 minutes from the partner lane — the EOD settlement sweep. CR-${rr(4000, 9000)} approves the 18:00–19:30 window, the settlement file matches the executed payouts row-for-row, and the counter-signature (maker-checker) is present on the batch header.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.22', srcPort: eport(), dstPort: 8443, protocol: 'HTTPS',
    hostname: 'pay-switch-01', username: ctx?.user ?? 'svc_coreswitch',
    rawLog: `${logTs(-5400)} core-pay event=settlement_batch count=${count} window=18:00-19:30 cr=CR-${rr(4000, 9000)} maker_checker=true\n${logTs(-5380)} recon compare=settlement_file vs executed result=match delta=0 entries=${count}`,
    mitreId: 'T1560.001', mitreName: 'Archive Collected Data', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: `High-volume payouts are the settlement batch's whole job. Verify the three anchors before anything else: CR window covers the burst, settlement file matches executed payouts, maker-checker present. All three = close as BTP with the CR reference.`,
    why: `The busiest moment of a bank's day looks exactly like fraud to a naive rule. The CR + settlement-file match is what separates the daily heartbeat from a crime.`,
    actions: ['Confirm CR window + settlement-file match (one reconciler query)', 'Close as benign-true-positive with the CR reference in the note', 'Stamp the reconciler delta-zero output into the closure evidence'],
    enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: BFSI }),
  mk('ben-vapt-bola-whitelisted', 'Authorized Testing', 'WAF', 'High', 3, () => {
    return {
    type: 'Authorized Testing', source: 'WAF', severity: 'High',
    title: pick(['Authorised VAPT burst on the statement API from the vendor range', 'BOLA-style enumeration from the bank-approved tester', 'Whitelisted pen-test hitting the API in the agreed window', 'IDOR testing pattern from the registered VAPT vendor', 'Approved API abuse testing inside the change window']),
    description: `Sequential object-ID reads on the statement API at ${rr(40, 160)} req/min — the exact BOLA fingerprint — but the source range is the bank-approved VAPT vendor (whitelisted in the WAF), the test sits inside the agreed window (CR on file), and the engagement letter lists the statement API in scope.`,
    srcIP: '203.0.113.88', dstIP: '10.0.2.10', srcPort: eport(), dstPort: 443, protocol: 'HTTPS',
    hostname: 'nbfc-portal-01', username: 'vapt.vendor1',
    rawLog: `${logTs(-3600)} waf src=203.0.113.88 allowlist=vapt_vendor range=registered test_id=VAPT-${rr(100, 999)} window=10:00-13:00 in_scope=statement-api\n${logTs(-3590)} api-gw route=/v2/accounts/{id}/statement method=GET src=203.0.113.88 rate=${rr(40, 160)}/min test_account_pool=true owner=mismatch(by-design)`,
    mitreId: 'T1190', mitreName: 'Exploit Public-Facing Application', mitreTactic: 'Initial Access',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Test traffic that LOOKS like an attack is the VAPT vendor doing their job. Verify three things: the source range is registered, the window matches the CR, and the accounts read are test accounts (owner mismatch by design). Confirm with the engagement letter, not with the pattern.',
    why: 'An authorized BOLA test is indistinguishable from a real BOLA at the pattern level — only the registration + scope + window separate them. That is exactly why those records exist.',
    actions: ['Verify the vendor range + CR window + test-account pool', 'Close as benign-true-positive citing the engagement letter', 'Confirm the vendor range stays on the WAF allowlist until the window ends'],
    enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: BFSI }),
  mk('ben-treasury-regexport', 'Data Transfer', 'DLP', 'High', 3, () => {
    const rows = rr(50, 400) * 1000
    return {
    type: 'Data Transfer', source: 'DLP', severity: 'High',
    title: pick([`${rows} customer rows exported to the regulatory SFTP endpoint`, 'Treasury regulatory export on schedule', 'Large PII transfer to the RBI reporting endpoint', 'Regulatory submission burst from the treasury lane', 'Scheduled compliance export matching the filing calendar']),
    description: `${rows} rows of customer data (PAN + account class) left for the external regulatory SFTP endpoint — the fortnightly statutory filing. The job runs under svc_regreport, the DLP policy has an allow rule for exactly this endpoint, and the filing calendar confirms today is a submission date.`,
    srcIP: '10.0.1.15', dstIP: '198.51.100.22', srcPort: eport(), dstPort: 22, protocol: 'SFTP',
    hostname: 'recon-batch-01', username: 'svc_regreport',
    rawLog: `${logTs(-7200)} dlp policy=PII-Outbound verdict=allowed endpoint=reg-reporting.example channel=sftp rows=${rows} initiated_by=svc_regreport calendar=fortnightly-filing\n${logTs(-7180)} sftp session=open user=svc_regreport dst=reg-reporting.example files=${rr(4, 18)} bytes=${rr(120, 900)}MB outcome=success`,
    mitreId: 'T1567.002', mitreName: 'Exfiltration Over Alternative Protocol: Exfiltration to Cloud Storage', mitreTactic: 'Exfiltration',
    groundTruth: 'Benign True Positive',
    triageGuide: 'A huge PII export is either a breach or the law demanding it. Check the DLP allow rule (endpoint-specific, not a wildcard), the service account (svc_regreport, not a human), and the filing calendar. Three matches = statutory export.',
    why: `Compliance exports are the biggest "exfiltration" in any bank's weekly log. The allow-rule specificity + the calendar is the discriminator a real analyst checks in the first five minutes.`,
    actions: ['Confirm the DLP allow rule scope + the filing calendar entry', 'Close as benign-true-positive with the submission reference', 'Keep the allow-rule id + calendar id in the closure note for the regulator'],
    enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: BFSI }),
  mk('ben-teller-bulk-pii-cr', 'Data Transfer', 'DLP', 'High', 3, () => {
    return {
    type: 'Data Transfer', source: 'DLP', severity: 'High',
    title: pick(['Teller bulk statement pull under the audit CR', 'Branch PII export inside the audit window', 'Bulk customer-statement access from the teller lane', 'Branch audit export with counter-signature', 'Whitelisted bulk query under branch audit']),
    description: `A teller workstation pulled ${rr(300, 3000)} customer statements in bulk — the quarterly branch audit sample. CR-${rr(4000, 9000)} covers the audit window with the branch manager as counter-signer, and the sampled accounts match the audit's random-selection seed.`,
    srcIP: '10.0.2.55', dstIP: '10.0.1.15', srcPort: eport(), dstPort: 1433, protocol: 'MSSQL',
    hostname: 'teller-wks-14', username: 's.iyer',
    rawLog: `${logTs(-9000)} dlp policy=Bulk-Statement-Access verdict=allowed cr=CR-${rr(4000, 9000)} sample=random-seed-${rr(1000, 9999)} counter_signer=branch.mgr\n${logTs(-8980)} core-db audit op=SELECT tbl=statements by=s.iyer rows=${rr(300, 3000)} session=audit_window scope=branch-044`,
    mitreId: 'T1005', mitreName: 'Data from Local System', mitreTactic: 'Collection',
    groundTruth: 'Benign True Positive',
    triageGuide: 'Bulk PII by a teller should stop your heart for one second — then you find the CR. Verify the counter-signer is the branch manager and the account sample is seed-random, not hand-picked. Hand-picked + no counter-signer would flip this to TP.',
    why: 'The difference between audit access and insider harvesting is the CR + the RANDOM sample. Same volume, same account, opposite verdict — controls decide, not volume.',
    actions: ['Verify CR + counter-signature + random sample seed', 'Close as benign-true-positive citing the audit reference', 'Spot-check two sampled accounts against the random seed for honesty'],
    enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: BFSI }),
  mk('ben-recon-batch-rerun', 'Batch Processing', 'Core Banking', 'Medium', 3, () => {
    return {
    type: 'Batch Processing', source: 'Core Banking', severity: 'Medium',
    title: pick(['Reconciliation batch re-run after the failed settlement window', 'Duplicate recon sweep on schedule', 'Second reconciliation pass matching the retry policy', 'Batch rerun inside the retry window', 'Recon service retry after a partial settlement']),
    description: `The reconciliation service re-ran 40 minutes after its scheduled pass — the settlement window partially failed (timeout on leg 2) and the retry policy re-queues automatically. The rerun touched the same ledger slice as the failed pass with delta zero.`,
    srcIP: '10.0.2.30', dstIP: '10.0.1.22', srcPort: eport(), dstPort: 8443, protocol: 'HTTPS',
    hostname: 'recon-batch-01', username: 'svc_reconbatch',
    rawLog: `${logTs(-6000)} core-pay event=settlement_leg status=timeout leg=2\n${logTs(-5600)} recon event=rerun trigger=policy_retry window=same-slice delta=0 entries=${rr(900, 5000)}\n${logTs(-5590)} recon event=complete status=clean ledger_drift=false`,
    mitreId: 'T1565.001', mitreName: 'Manipulate Data', mitreTactic: 'Impact',
    groundTruth: 'Benign True Positive',
    triageGuide: 'A second batch pass is suspicious only when the first one succeeded. Find the failure record (leg-2 timeout), confirm the rerun slice matches, and confirm delta zero. The failure record is the evidence.',
    why: 'Retry automation produces the "why is this running again" pattern every week. The upstream failure + zero delta converts it to routine.',
    actions: ['Attach the leg-2 timeout + delta-zero output to the close note', 'Close as benign-true-positive (automation retry)', 'Watch the next scheduled pass confirm delta zero before retiring the alert'],
    enrichment: enrichmentFor('clean'),
    }
  }, { tierBand: 'L1', estates: BFSI }),
]
