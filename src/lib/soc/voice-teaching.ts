// Voice teaching connected to every module + Training Lab fresher lessons.
import { FRESHER_LESSONS } from './training/fresher-path'
export interface VoiceModule { view:string; label:string; blurb:string }
export function teachModule(m:VoiceModule):string{
 return `${m.label}. What: this is where you ${m.blurb}. Why: it turns raw signals into proof you can act on. Where: say "open ${m.label}" and I will take you there, or use the left navigation names. How: start with what fired or what you need, check baseline and business context, pivot on user, host, IP, domain or hash, pin proof for, against and unknown, then verdict with confidence. When: use it during triage, before escalation, and again in closure notes so another analyst can audit your decision. Ask me any part and I will teach it step by step.`
}
export function readLessonWordForWord(query:string):string|null{
 const q=query.toLowerCase()
 const lesson=FRESHER_LESSONS.find(l=>q.includes(l.title.toLowerCase())||q.includes(l.id.replace(/-/g,' ')))
 if(!lesson) return null
 return `${lesson.title}. ${lesson.plain} Why it matters: ${lesson.why} Steps: ${lesson.clickSteps.join('. ')}. Proof to collect: ${lesson.proof.join(', ')}. Common mistakes: ${lesson.mistakes.join('; ')}. ${lesson.voiceScript}`
}
export type VoiceSessionState={active:boolean;last:string;topic:string}
export function voiceSessionStep(s:VoiceSessionState,cmd:string,answer=''):VoiceSessionState{
 const c=cmd.trim().toLowerCase()
 if(/^(stop|pause|quiet)\b/.test(c)) return {...s,active:false}
 if(/^(repeat|say again)\b/.test(c)) return {...s,active:true}
 if(/^(clarify|explain simpler|i don.t understand)\b/.test(c)) return {...s,active:true,last:`Simpler: ${s.last}`}
 return {active:true,last:answer||s.last,topic:cmd}
}
export function guideOffVoiceRefusal(mode:string,activeCase:boolean):string|null{
 const off=['solo','off','guide-off','global-off','certification','cert','exam','review'].includes(mode.trim().toLowerCase())
 return off&&activeCase?'Guide is off for this active case, so I cannot hint, suggest actions, or coach the verdict. I can still teach general SOC topics, navigate modules, repeat, clarify general concepts, or stop. After you submit, I will debrief expert versus your reasoning.':null
}
export function providerLabel(provider?:string,model?:string):string{
 return provider&&model?`${provider} · ${model}`:'Browser speech fallback · Nemotron unavailable or not configured'
}

export const INVESTIGATION_STAGES=[
 {name:'Intake',brief:'Record what fired, when, which user and host, and the exact evidence. Do not judge yet.',more:'Intake means freeze the claim before opinion: alert title, detection rule, time, user, host, source and destination, severity and priority. Write facts only. Then keep proof in three columns: for, against, and unknown. That stops a confident guess becoming a wrong verdict.',example:'Example: impossible-travel alert. Intake records user, both locations, times, IP addresses, device and MFA result before saying account takeover.',quiz:'Quiz: what three facts do you record before forming a verdict? Answer with user, host or device, time, and exact evidence.'},
 {name:'Baseline and business context',brief:'Ask what is normal for this user, host, and business process.',more:'Compare against the user baseline, peer group, host role, working hours, approved tools, change tickets and business need. Normal for a server admin may be abnormal for finance. Baseline turns an alert into a question you can prove.',example:'Example: PowerShell at 2 a.m. is different on a patch server during maintenance than on a finance laptop with no ticket.',quiz:'Quiz: what baseline facts would make this activity normal?'},
 {name:'Evidence pivots',brief:'Pivot identity, host, IP, domain, file, email, and process.',more:'Each pivot must answer one question: who, where, what ran, what connected, who else saw it, and what changed. Follow identity to device, host to process, process to network, domain to other hosts, and hash to other executions.',example:'Example: one phishing click pivots to mailbox scope, URL domain, endpoint process, DNS, proxy, and other recipients.',quiz:'Quiz: which pivot would prove or falsify your current theory fastest?'},
 {name:'Enrichment',brief:'Add intel and asset context, but treat reputation as enrichment, not proof.',more:'Check asset criticality, owner, exposure, vulnerability, threat intel, domain age and file reputation. Enrichment raises or lowers priority; behaviour and timeline decide truth.',example:'Example: a known-bad hash on an isolated test host is urgent to scope, but still needs execution proof.',quiz:'Quiz: which enrichment changes priority, and which evidence changes verdict?'},
 {name:'Scope and blast radius',brief:'Find every user, host, mailbox, and session touched.',more:'Search backwards and forwards in time for the same user, host, IP, domain, hash, rule and behaviour. Scope decides containment size and whether this is one alert or an incident.',example:'Example: one mailbox rule becomes an incident when the same rule appears in five executive mailboxes.',quiz:'Quiz: how will you prove this is only one host?'},
 {name:'Falsification',brief:'Ask what would prove you wrong, then go look for it.',more:'Write the strongest innocent explanation and the strongest malicious explanation. Search for evidence that breaks each one. If you only collect supporting proof, you are decorating a guess.',example:'Example: approved travel, VPN exit, or shared service account can falsify impossible travel.',quiz:'Quiz: what evidence would change your verdict?'},
 {name:'Proof board',brief:'Pin proof for, against, and unknown before verdict.',more:'For means supports malicious or policy-breaking. Against means supports benign. Unknown means missing evidence that matters. A verdict with a big unknown column needs lower confidence or more pivots.',example:'Example: MFA push denied is against success; new device enrolled is for risk; travel record unknown.',quiz:'Quiz: name one for, one against, and one unknown.'},
 {name:'Verdict and confidence',brief:'Choose TP, FP, BTP, FN or TN only with confidence and proof.',more:'True positive means malicious activity happened. Benign true positive means detection fired correctly on allowed activity. False positive means detection logic or data was wrong. Confidence must match proof completeness, not severity.',example:'Example: high severity with weak proof is low-confidence escalation, not a confident true positive.',quiz:'Quiz: what is your verdict, confidence, and strongest proof?'},
 {name:'Containment or escalation',brief:'Use smallest reversible containment, or escalate with evidence and impact.',more:'Contain identity, host, mailbox, domain or session in proportion to proof and impact. Escalate with timeline, scope, proof, business impact, actions taken, and what you ruled out. L1 raises, L2 validates, L3 responds.',example:'Example: revoke sessions and force password reset before wiping a host when identity compromise is proven.',quiz:'Quiz: what is the smallest safe containment here?'},
 {name:'Closure notes',brief:'Write what happened, proof, action, outcome, and detection improvement.',more:'Closure notes must let another analyst audit you: claim, baseline, pivots, proof for and against, verdict, confidence, containment, scope, and tuning idea. No proof, no closure.',example:'Example: closed benign true positive because approved scanner, ticket, source host and schedule all matched.',quiz:'Quiz: can another analyst reproduce your decision from your note?'},
]
export interface VoiceFollowupContext{last?:string;guideMode?:string;alertId?:string;alertLabel?:string;view?:string;stage?:number}
export function voiceFollowupAnswer(raw:string,ctx:VoiceFollowupContext={}):string|null{
 const u=raw.toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim()
 const stage=Math.min(10,Math.max(1,ctx.stage||1)); const s=INVESTIGATION_STAGES[stage-1]!
 const current=/\b(this|current|selected)\s+(incident|alert|case)\b/.test(u)||/\bteach me about (this|the) (incident|alert)\b/.test(u)
 if(current){
  const refusal=guideOffVoiceRefusal(ctx.guideMode||'',true); if(refusal) return refusal
  const label=ctx.alertLabel||ctx.alertId
  return label?`Let us learn from ${label} without jumping to a verdict. Stage one intake: read the title, detection rule, time, user, host, source, destination, severity and priority. Stage two baseline: is this normal for that user, host and business process? Stage three pivots: identity, device, process, IP, domain, file or email headers. Pin proof for, against and unknown, ask what would prove you wrong, then verdict with confidence. Say explain more, briefly, example, quiz, or next and I will continue.`:'I do not see a selected alert or incident yet, so I will teach the method safely: intake what fired, baseline what is normal, pivot identity host network and file, pin proof for against unknown, falsify, then verdict with confidence. Open Alert Triage or Incidents, select one, then say teach me about this alert and I will use that context.'
 }
 if(/\b(brief|briefly|short|shorter|in short|summary|summarize|summarise)\b/.test(u)) return `Briefly, stage ${stage} of 10, ${s.name}: ${s.brief} Say next, example, or quiz.`
 if(/\b(explain me more|explain more|more detail|elaborate|expand|tell me more|go deeper|in detail)\b/.test(u)||u==='more') return `More detail, stage ${stage} of 10, ${s.name}. ${s.more} ${s.example} Say briefly, next, example, or quiz.`
 if(/^(next|continue|go on|keep going|next stage|continue stage)\b/.test(u)){const n=INVESTIGATION_STAGES[Math.min(9,stage)]; return stage>=10?`That was stage 10, ${s.name}. ${s.brief} Say quiz, example, or teach me about this alert.`:`Stage ${stage+1} of 10, ${n!.name}: ${n!.brief} ${n!.quiz} Say explain more, briefly, example, or next.`}
 if(/\b(example|for example|give me an example)\b/.test(u)) return `${s.example} Say next, quiz, briefly, or explain more.`
 if(/\b(quiz|test me|question me)\b/.test(u)) return s.quiz
 if(/\b(i don t understand|explain simpler|simplify|clarify)\b/.test(u)) return `Simpler: ${s.brief} Think of it as collecting proof before judging. Say example or next.`
 return null
}

export const SOC_KNOWLEDGE:Array<{re:RegExp;name:string;plain:string;why:string;how:string;example:string;proof:string}>=[
 {re:/phish|email|spf|dkim|dmarc|bec|mail/,name:'Phishing and email security',plain:'Phishing tricks a person into clicking, paying, or revealing credentials.',why:'Email is a top initial-access path into identity and endpoints.',how:'Check sender domain, SPF DKIM DMARC, reply-to, links, attachments, urgency, recipient scope, clicks and mailbox rules.',example:'A finance BEC thread hijack changes bank details inside a real conversation.',proof:'Headers, authentication, URL/domain age, detonation, click telemetry and other recipients.'},
 {re:/identity|entra|mfa|login|sign.?in|impossible travel|password|account/,name:'Identity security',plain:'Identity evidence shows who acted, from where, with what device and authentication.',why:'Stolen sessions bypass many endpoint controls.',how:'Pivot person, manager, roles, MFA, risk, device, IP, location, sign-in history, token and recent changes; compare baseline and peers.',example:'Impossible travel plus new device plus mailbox rule suggests session theft.',proof:'Sign-in logs, MFA result, device compliance, token/session, location and peer baseline.'},
 {re:/endpoint|edr|process|powershell|malware|ransomware|hash|file/,name:'Endpoint and malware',plain:'Endpoint evidence shows what ran on a host, by whom, and what it touched.',why:'Execution is where many attacks become real impact.',how:'Build process tree, parent, command line, user, hash, persistence, network, file changes and EDR verdict; isolate proportionately.',example:'Word spawning PowerShell downloading a script is a strong behaviour chain.',proof:'Process tree, hash reputation, command line, network, persistence and host baseline.'},
 {re:/network|dns|beacon|proxy|firewall|flow|pcap|tunnel/,name:'Network security',plain:'Network evidence shows communication patterns between hosts and destinations.',why:'C2, exfiltration and lateral movement leave network traces.',how:'Check source, destination, port, bytes, timing regularity, DNS names, TLS, proxy category and process/user behind flow.',example:'Metronome DNS queries with long subdomains can indicate tunneling.',proof:'Flow, DNS, proxy, firewall, process attribution and baseline rarity.'},
 {re:/cloud|aws|azure|gcp|iam|bucket|kubernetes|container/,name:'Cloud security',plain:'Cloud evidence is control-plane actions, identity, configuration and data access.',why:'One over-privileged key can expose an estate quickly.',how:'Pivot principal, role, source IP, API action, resource, region, policy change, data reads and unusual volume.',example:'New access key plus snapshot sharing is high-risk cloud staging.',proof:'Cloud audit log, IAM policy diff, resource exposure and data-access volume.'},
 {re:/siem|log|query|sigma|ioa|detection|rule|hunt/,name:'SIEM, detection and hunting',plain:'SIEM searching turns logs into evidence; detections encode behaviour; hunting tests hypotheses.',why:'Good detection finds attacks early with manageable false positives.',how:'Fix time window, data source, entity pivots, condition, baseline, false-positive shape, tuning and test cases.',example:'Sigma rule for encoded PowerShell from Office with rare parent process.',proof:'Raw events, query logic, coverage, FP rate, blind spots and validation replay.'},
 {re:/mitre|attack|framework|kill chain|tactic|technique/,name:'Frameworks',plain:'MITRE ATT&CK names attacker behaviour by tactic and technique.',why:'Frameworks create shared language and coverage mapping.',how:'Map observed behaviour, not guesses; check data sources, detection coverage and next likely technique.',example:'Valid Accounts plus MFA fatigue maps to initial access and persistence risk.',proof:'Observed telemetry tied to technique, coverage gaps and hunt queries.'},
 {re:/incident|contain|eradicate|recover|escalat|response|ir\b/,name:'Incident response',plain:'Incident response confirms scope, contains harm, removes attacker access, recovers safely and learns.',why:'Fast reversible containment limits blast radius.',how:'Scope first, contain identity/host/mail/domain proportionately, eradicate persistence, recover, monitor, after-action.',example:'Revoke sessions before rebuild when token theft is proven.',proof:'Timeline, scope, containment actions, eradication checks and recovery validation.'},
 {re:/vulnerab|cve|patch|exploit|asset/,name:'Vulnerability management',plain:'Vulnerability risk is exploitability times exposure times asset value.',why:'Patching everything equally wastes time and leaves exploited paths open.',how:'Prioritize known exploited, internet-facing, privileged, business-critical and reachable findings; verify remediation.',example:'KEV CVE on VPN gateway beats higher CVSS on isolated lab host.',proof:'Asset owner, exposure, exploit evidence, compensating controls and rescan.'},
 {re:/threat intel|ioc|indicator|campaign|actor|ttp/,name:'Threat intelligence',plain:'Intel gives context about actors, campaigns, indicators and techniques.',why:'Intel prioritizes hunts and enriches alerts, but does not prove local compromise.',how:'Check source confidence, freshness, relevance, local sightings, behaviour match and expiry; hunt, do not auto-verdict.',example:'Same domain in intel plus local DNS plus process download is strong combined proof.',proof:'Intel provenance, local telemetry, timing, behaviour and scope.'},
 {re:/appsec|api|owasp|web|sql|xss|ssrf|authz/,name:'Application and API security',plain:'AppSec evidence shows how an application or API was abused.',why:'Business logic and API flaws expose data without malware.',how:'Pivot user, session, endpoint, object IDs, status codes, payload, rate, authorization checks and data returned.',example:'Sequential invoice IDs with 200 responses indicate broken object authorization.',proof:'Request/response logs, authz decision, object ownership, volume and data sensitivity.'},
 {re:/ai|llm|prompt injection|model|agent/,name:'AI security',plain:'AI security covers prompt injection, data leakage, tool misuse and model abuse.',why:'Agents with tools can turn text into actions.',how:'Separate instructions from data, least-privilege tools, validate outputs, log prompts/actions, gate sensitive actions.',example:'A document instructing an agent to email secrets is indirect prompt injection.',proof:'Prompt source, tool calls, data accessed, policy decision and human approval.'},
 {re:/bank|finance|payment|fraud|swift|transaction/,name:'Financial SOC',plain:'Financial SOC protects payments, accounts, trading and customer trust.',why:'Fraud and BEC directly become money loss and regulatory impact.',how:'Pivot beneficiary change, approver, device, session, amount, velocity, sanctions/fraud signals and callback verification.',example:'New beneficiary plus urgent CEO request plus mailbox rule is BEC until falsified.',proof:'Payment trail, approval chain, identity, mailbox rules and out-of-band verification.'},
 {re:/career|job|interview|resume|certification|salary|promotion/,name:'SOC career and interview',plain:'Employers test evidence reasoning, communication and calm prioritization.',why:'A clear investigation story proves job readiness.',how:'Answer with intake, baseline, pivots, proof, verdict, containment, escalation and closure; practise aloud.',example:'Explain phishing triage in two minutes with headers, scope and containment.',proof:'Projects, labs, write-ups, metrics, certifications and mock interview feedback.'},
 {re:/soc|alert|triage|analyst|l1|l2|l3|shift|sla|queue/,name:'SOC operations',plain:'A SOC monitors, investigates and responds to security alerts in shifts.',why:'L1 triages and raises, L2 validates and deepens, L3 leads response and improvement.',how:'Use intake, baseline, pivots, proof board, falsification, verdict confidence, containment/escalation and closure notes.',example:'L1 proves phishing scope and escalates identity compromise to L2 with evidence.',proof:'Queue SLA, evidence quality, handover notes, calibration and closure auditability.'},
]
export function socTeachingAnswer(raw:string,ctx:VoiceFollowupContext&{topic?:string}={}):string{
 const follow=voiceFollowupAnswer(raw,ctx); if(follow) return follow
 const u=raw.toLowerCase()
 const topic=SOC_KNOWLEDGE.find(t=>t.re.test(u))||SOC_KNOWLEDGE.find(t=>ctx.topic&&t.re.test(ctx.topic.toLowerCase()))||SOC_KNOWLEDGE.at(-1)!
 const ask=/\bwhy\b/.test(u)?`Why it matters: ${topic.why}`:/\bhow\b/.test(u)?`How to do it: ${topic.how}`:/\bexample\b/.test(u)?topic.example:/\bproof|evidence\b/.test(u)?`Proof to collect: ${topic.proof}`:`${topic.plain} Why: ${topic.why} How: ${topic.how}`
 return `${topic.name}. ${ask} ${topic.example} Proof: ${topic.proof} Say explain more, briefly, example, quiz, next, or ask why/how about any SOC topic.`
}

// ---------- Guide Mode v2: the Socratic ladder with help decay ----------
// Three escalating rungs per investigation stage: a question first, a stronger
// hint second, a near-answer with a falsification check third. The caller
// passes how many times the learner has asked (help decays UP the ladder as
// they struggle; a fresh question starts back at rung 0).
export const SOCRATIC_LADDER: Record<string,string[]> = {
 intake:['What exactly fired, when, and on whom? Name the entities before you search.','List the user, host, IP and time from the alert, then say the claim in one sentence.','Rung three: the claim sentence is your search key. If you cannot write it, re-read the rule text, not the title.'],
 baseline:['Is this normal for THIS user, host and business process?','Compare the user own history, then two peers in the same role, then the change calendar.','Rung three: like with like — same role, same hours, same tool. A patch server at 2am with a ticket is normal; a finance laptop is not.'],
 pivots:['What single clue can you follow next — user, host, IP, domain or hash?','Follow ONE entity into the SIEM, write what it proved, then choose the next.','Rung three: identity to device, host to process, process to network. Do not pivot twice on the same guess.'],
 enrichment:['Would asset criticality or intel change how fast you act, or what is true?','Check asset owner, exposure and intel freshness — enrichment reprioritizes, behaviour decides truth.','Rung three: reputation says look here; timeline and behaviour say guilty or not. Never let a feed decide the verdict.'],
 scope:['Where ELSE does the proven indicator appear? Count the affected users, hosts and sessions.','Search each proven hash, domain and IP across mail, proxy and SIEM, and extend the window backwards.','Rung three: the firing alert is often the second act. Scope backwards before sizing containment.'],
 falsification:['What evidence would prove you WRONG, and where would it live?','Write the strongest innocent explanation and search for evidence that breaks it.','Rung three: approved travel, VPN exit, shared service account — hunt the one fact that flips you before you commit.'],
 proof:['What is FOR, what is AGAINST, what is UNKNOWN on your board?','Pin at least one honest AGAINST fact before you look at FOR again.','Rung three: a big UNKNOWN column caps your confidence. Say the unknowns out loud with the verdict.'],
 verdict:['Which label does the proof board actually support, and how confident is that proof?','Choose TP, FP, BTP, TN or FN from the board, attach confidence from completeness, and state the flip condition.','Rung three: confidence prices your proof, never your severity. High severity with weak proof is low-confidence escalation.'],
 containment:['What is the smallest reversible action that stops the harm?','Contain identity, host, mailbox or session in proportion to proof; escalate with impact, timeline and exact ask.','Rung three: revoke sessions before wiping hosts when identity compromise is proven — smaller, faster, reversible.'],
 closure:['Could another analyst reproduce your decision from your note alone?','Write claim, baseline, pivots, proof for and against, verdict, confidence, scope, action, residual risk and one tuning idea.','Rung three: no proof, no closure. If they cannot audit it, you did not finish it.'],
}
export function ladderHint(stage:string,tries:number):string{
 const key=stage.trim().toLowerCase()
 const rungs=SOCRATIC_LADDER[key]??SOCRATIC_LADDER[Object.keys(SOCRATIC_LADDER).find(k=>key.includes(k))??'intake']!
 return rungs[Math.max(0,Math.min(tries,rungs.length-1))]
}
/** Worked example for a named investigation stage (Guide Mode v2 teaching aid). */
export function workedExample(stage:string):string{
 const key=stage.trim().toLowerCase()
 const s=INVESTIGATION_STAGES.find(x=>x.name.toLowerCase().includes(key))??INVESTIGATION_STAGES[0]
 return `${s.example} That is a worked example for ${s.name}: say quiz to check yourself, or next to continue.`
}
/** The expert mindset vs the classic fresher trap, per domain. */
export const EXPERT_VS_FRESHER: Array<{re:RegExp;expert:string;fresher:string}> = [
 {re:/identity|entra|mfa|sign.?in|impossible travel|account/,expert:'Check other recipients, session age and device compliance before naming takeover.',fresher:'Trusts the map dot and escalates impossible travel without the MFA result.'},
 {re:/phish|email|spf|dkim|dmarc|bec|mail/,expert:'Read headers and the OTHER mailboxes before the polished prose.',fresher:'Reads the body first and replies in the same thread to verify.'},
 {re:/endpoint|edr|process|malware|hash/,expert:'Rebuild the full chain: parent, command line, persistence, network — then decide.',fresher:'Deletes the file and loses the story the timeline was telling.'},
 {re:/network|dns|beacon|proxy|flow/,expert:'Measures rhythm and byte counts; a metronome with small payloads is a signature.',fresher:'Treats any unknown external IP as proof of compromise.'},
 {re:/cloud|aws|azure|iam|bucket/,expert:'Replays the API call order; key creation before mass read is staging.',fresher:'Reads the console alarm and never opens the raw audit trail.'},
 {re:/siem|hunt|sigma|ioa|detection|tuning/,expert:'Hunts with a written hypothesis and replays old data after every rule change.',fresher:'Searches at random and ships rules that only look quieter.'},
 {re:/incident|contain|eradicate|recover|ir\b/,expert:'Contains identity before hosts, sizes action to proof, writes the after-action.',fresher:'Rebuilds machines first and ends incidents with no notes.'},
 {re:/career|interview|soc l1|resume/,expert:'Tells a two-minute investigation story: intake, pivots, proof, verdict, containment.',fresher:'Lists tools instead of proving evidence reasoning.'},
]
export function expertVsFresher(topic:string):string{
 const u=topic.toLowerCase()
 const e=EXPERT_VS_FRESHER.find(x=>x.re.test(u))??EXPERT_VS_FRESHER[2]
 return `Expert: ${e.expert} Fresher trap: ${e.fresher} Ask: how do I apply this to my current alert?`
}
