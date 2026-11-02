
/* ---------------- SOC-501 · CAREERS, TOOLS & THE MODERN SOC ---------------- */
{
  code:'SOC-501', name:'Careers, Tools & the Modern SOC', tier:'CAREER', color:'var(--purple)',
  blurb:'The ladder and how to climb it, the tool landscape by layer, the cloud-and-AI SOC taking shape in 2026, and what real-world incident response feels like when regulators, lawyers and the clock are watching.',
  lessons:[

  { id:'501.1', title:'The SOC career ladder and how to climb it', mins:8,
    secs:[
      ['The map', `<p>Classic path: <b>L1 analyst</b> (1-2 yrs) → <b>L2 analyst</b> (2-4 yrs) → then split: <b>L3/threat hunter</b>, <b>DFIR specialist</b>, <b>detection engineer</b>, <b>CTI analyst</b>, or management track (<b>team lead → SOC manager → CISO path</b>). Adjacent exits: cloud security, application security, GRC, security engineering. Every rung trades queue volume for judgment depth — the interviews test process (L1), investigation (L2) and design/hunting (L3).</p>`],
      ['Certifications that actually map', `<p>Entry: <b>CompTIA Security+</b> (HR filter, foundational). L1→L2: <b>CySA+</b>, <b>Blue Team Level 1 (BTL1)</b> (hands-on, well-regarded). L2→L3: <b>GIAC GCIH</b> (incident handling), <b>BTL2</b>. Forensics depth: <b>GCFA/GCFE</b> (disk/memory), <b>GNFA</b> (network forensics), <b>GREM</b> (malware RE). Intel: <b>GCTI</b>. Management/seniority: <b>(ISC)² CISSP</b> (5 yrs experience — the standard senior filter). Vendor layer: Splunk core, Microsoft SC-200. Rule: certs open doors, <b>labs and write-ups open offers</b> — nobody got hired on certs alone in the last decade.</p>`],
      ['The portfolio beats the PDF', `<p>Hiring managers trust evidence: a <b>home lab</b> (even virtualized: SIEM + EDR + attack emulation), TryHackMe/HackTheBox progress, <b>published write-ups</b> (an incident walkthrough, a hunt you designed, detections you tuned), CTF placements, and clean documentation samples. This simulator\u2019s scorecard — accuracy, MTTR, hunts completed, campaigns neutralized — is exactly the kind of artifact to bring: it shows process, not just trivia.</p>`]
    ],
    tips:['Interview prep by tier: L1 = triage walkthrough + phishing analysis; L2 = "mimikatz on a DC" first-15-minutes + SIEM pivots; L3 = design a detection, document a hunt, ATT&CK coverage reasoning.'],
    quiz:[
      {q:'The most common ENTRY certification filter for SOC L1 job postings is…', opts:['CISSP','CompTIA Security+','GREM','CCIE'], a:1, why:'Security+ is the baseline HR filter. CISSP requires 5 years of experience (senior), GREM is malware-RE specialist depth.'},
      {q:'Which evidence most convinces a SOC hiring manager?', opts:['A list of 40 completed video courses','A home lab + documented write-ups: hunts designed, detections tuned, incidents walked through','Certificate PNGs','Reddit karma'], a:1, why:'Process evidence beats consumption evidence. Write-ups demonstrate judgment, documentation skill and curiosity — the actual job.'},
      {q:'The natural pivot for someone who loves memory forensics and reverse engineering is…', opts:['GRC auditor','DFIR / malware analysis specialist','SOC shift scheduler','Help desk'], a:1, why:'Deep technical joy maps to DFIR/RE specialization (GCFA/GREM track) — an L3 role built exactly on those skills.'}
    ]
  },

  { id:'501.2', title:'The tool landscape: what you will actually touch', mins:8,
    secs:[
      ['SIEM — the analytical heart', `<p><b>Splunk</b> (SPL query language, huge ecosystem, expensive at scale), <b>Microsoft Sentinel</b> (cloud-native, KQL, natural for M365 estates), <b>Elastic Security</b> (Lucene/DQL, strong where ELK already exists), <b>IBM QRadar</b> (AQL, enterprise installed base). Fluency in ONE transfers: the concepts — index/source-type, field extraction, stats aggregation, correlation rules — are identical everywhere.</p>`],
      ['EDR/XDR — the endpoint ground truth', `<p><b>CrowdStrike Falcon</b>, <b>Microsoft Defender for Endpoint</b>, <b>SentinelOne</b>: process trees, file/registry/network telemetry, remote containment, live response shells, RTR (real-time response) scripting. The EDR is the L2\u2019s primary instrument — learn its query language (Falcon\u2019s CQL/Splunk-style, Defender\u2019s KQL Advanced Hunting) and its containment actions cold.</p>`],
      ['SOAR, network, DFIR, intel', `<p><b>SOAR</b> (Cortex XSOAR, Splunk SOAR, Tines): automates triage playbooks — enrich, dedupe, contain, ticket — so analysts handle judgment, not copy-paste. <b>Network</b>: Zeek (structured logs), Suricata (IDS), Wireshark (PCAP). <b>DFIR</b>: KAPE (targeted Windows triage), Velociraptor (fleet-scale live response), Volatility (memory). <b>Intel</b>: MISP (sharing), OpenCTI (graph platform), VirusTotal (reputation). You will never master all — master the LAYER concepts, learn the specific product on the job in two weeks.</p>`]
    ],
    tips:['Product-hopping is a trap. Learn: one SIEM query language properly, one EDR deeply, one scripting language (Python) adequately. That trio transfers everywhere for a decade.'],
    quiz:[
      {q:'KQL (Kusto) is the query language of…', opts:['Splunk','Microsoft Sentinel and Defender Advanced Hunting','QRadar','Wireshark'], a:1, why:'KQL powers Sentinel analytics and Defender for Endpoint Advanced Hunting — dominant in M365-heavy estates.'},
      {q:'SOAR platforms exist primarily to…', opts:['Replace analysts','Automate repetitive triage/response steps (enrich, dedupe, contain, ticket) so humans handle judgment','Store packet captures','Generate compliance reports only'], a:1, why:'SOAR removes swivel-chair work. Well-designed automation is force multiplication; poorly designed automation multiplies mistakes.'},
      {q:'Velociraptor and KAPE belong to which tool layer?', opts:['SIEM','DFIR / endpoint triage and live response','Email gateway','Threat intelligence sharing'], a:1, why:'Both are DFIR tooling: KAPE for targeted Windows artifact collection, Velociraptor for fleet-scale remote live forensics.'}
    ]
  },

  { id:'501.3', title:'The modern SOC: cloud, identity, AI and outsourcing', mins:8,
    secs:[
      ['The cloud SOC', `<p>Workloads moved; telemetry followed: <b>AWS CloudTrail</b> (every API call), <b>Azure/Entra ID sign-in and audit logs</b>, GCP audit logs, plus <b>CSPM/CIEM</b> tooling for misconfigurations and entitlements. Cloud changes the physics: no perimeter to monitor, identity and API calls ARE the attack surface, and attackers with valid cloud credentials look like DevOps. Modern SOC: log everything cloud-native, alert on identity anomalies first, know what "normal" Terraform/GitHub activity looks like.</p>`],
      ['Identity is the new perimeter', `<p>With VPNs fading into zero-trust access, the fight moved to <b>identity</b>: credential stuffing, MFA fatigue, AiTM session theft, help-desk social engineering for resets, OAuth consent abuse, token theft. The discipline has a name — <b>ITDR</b> (Identity Threat Detection &amp; Response) — and its telemetry (sign-in risk, conditional access changes, MFA modifications, new consent grants) is the fastest-growing SOC queue. An attacker who owns an identity needs no malware at all.</p>`],
      ['AI in the SOC (2026 reality check)', `<p>Real deployments today: <b>copilots</b> that summarize incidents, draft tickets and suggest queries; <b>agentic triage</b> where AI performs enrichment/first-pass with <b>human-in-the-loop</b> confirmation for actions; ML anomaly detection feeding classic rules. What AI changes: the floor of analyst productivity (less copy-paste, faster context). What it does not change: accountability, judgment on ambiguous cases, and the need for analysts who understand the underlying telemetry — <b>because AI hallucinates, someone must check</b>. Learn the fundamentals; the tools will keep changing under them.</p>`],
      ['In-house vs MDR vs MSSP', `<p><b>MDR</b> (Managed Detection &amp; Response) providers run detection+response as a service — 24/7 coverage without staffing a night shift; <b>MSSP</b> is the older, log-centric variant. Realistic model for most orgs: MDR for nights/weekends + internal team for context and command. Know the tradeoff: outsourced responders lack internal context; internal teams lack scale. The answer is usually both.</p>`]
    ],
    tips:['Zero trust in one line: verify explicitly (auth every request), least privilege (minimal standing access), assume breach (segment, monitor, limit blast radius). Every modern SOC design decision descends from these three.'],
    quiz:[
      {q:'In cloud environments, the closest equivalent to "network perimeter" monitoring is…', opts:['Watching the office WiFi','Identity and API-call telemetry (CloudTrail, Entra sign-ins) with anomaly detection','Physical door badges','Ping sweeps'], a:1, why:'Cloud attacks abuse identities and APIs, not ports. The identity plane is where cloud detection lives.'},
      {q:'"Human-in-the-loop" in AI-assisted triage means…', opts:['The AI acts alone','A human reviews and confirms (or overrides) AI-proposed actions before they execute','Humans type the AI\u2019s prompts','Nobody is accountable'], a:1, why:'AI proposes, humans dispose — accountability and edge-case judgment stay with analysts, which is also how hallucination risk is contained.'},
      {q:'MDR differs from a traditional MSSP mainly by…', opts:['Being cheaper','Providing active detection and response (containment actions), not just log collection and alerts','Requiring no telemetry','Being on-premises only'], a:1, why:'MSSP = monitoring + forwarding alerts. MDR = monitoring + acting on your behalf. The response part is the differentiator.'}
    ]
  },

  { id:'501.4', title:'Real-world incident response: war rooms, clocks and lawyers', mins:7,
    secs:[
      ['The war room', `<p>A major incident runs on a <b>command structure</b>: an incident commander (owns decisions and comms, ideally NOT hands-on-keyboard), technical leads per workstream (identity, endpoint, network, legal liaison), a scribe (timeline is evidence and insurance artifact), and a decision log (who decided what, when, why). Analysts investigate; the IC orchestrates. Skipping the IC role to "save people" guarantees duplicated containment actions and missed stakeholders.</p>`],
      ['Regulatory clocks and who is notified when', `<p>Breaches trigger legal machinery: <b>GDPR</b> — supervisory authority within <b>72 hours</b> of awareness (Article 33), affected individuals when high risk; <b>NIS2</b> (EU, 2024) — <b>24-hour early warning</b>, 72-hour incident notification; US state breach laws (typically "without unreasonable delay"); sector rules (HIPAA, PCI DSS, DORA for EU finance, 2025). The SOC\u2019s duty: <b>accurate timestamps and facts</b> — legal determines who is notified. Never speculate in writing about attribution or scope during an open incident.</p>`],
      ['Ransomware and the hard decisions', `<p>Decision framework: isolate (preserve survivor infrastructure), identify the strain (no wrong decryptors), find patient zero, assess exfiltration (double/triple extortion means encryption is only half the harm), engage IR retainer + insurer + counsel EARLY, never trust attacker-supplied decryptors blindly (corrupt, and "deletion" promises are unverifiable). Backups decide everything: offline/immutable backups turn a catastrophe into a bad weekend. Tabletop this yearly with executives — the first time executives read a ransom note should not be during the real one.</p>`],
      ['Post-incident: blameless and useful', `<p>The review asks three questions: what happened (timeline), why did it happen (root cause — usually process, not a person), what changes (detections, playbooks, architecture, training — with owners and dates). <b>Blameless</b> means: the analyst who clicked is not the story; the phishing filter bypass and MFA gap are. Blame creates silence; silence creates repeat incidents. A post-incident review without assigned, dated actions is a memoir, not a review.</p>`]
    ],
    tips:['Memorize two clocks for interviews and reality: GDPR 72h to the authority, NIS2 24h early warning. And know that "awareness" starts the clock — which is why incident timestamps matter so much.'],
    quiz:[
      {q:'The incident commander (IC) in a major incident primarily…', opts:['Runs the malware analysis personally','Owns decisions, coordination and communication so responders can stay hands-on-keyboard','Writes the SIEM rules','Answers the help desk'], a:1, why:'Separation of orchestration and execution prevents duplicated containment, missed stakeholders and decision chaos under pressure.'},
      {q:'Under GDPR, an organization must notify its supervisory authority within…', opts:['7 days','72 hours of becoming aware of the breach','30 days','Only if the media asks'], a:1, why:'Article 33 sets the 72-hour clock from awareness, and awareness timing is exactly why SOC timestamps and scribe logs matter legally.'},
      {q:'A "blameless" post-incident review exists because…', opts:['Nobody can be fired','Blame silences honest reporting, which hides root causes and guarantees repeat incidents','It is cheaper','Regulators require the word'], a:1, why:'People hide mistakes they will be punished for. Root causes live in systems and process — blamelessness is how you actually learn them.'}
    ]
  }
  ],
  exam:[
    {q:'Correct order of an analyst career path?', opts:['CISSP → L1 → L2','L1 → L2 → L3/specialist (→ lead/manager or DFIR/CTI/DE pivot)','Help desk → CISO','L3 → L1'], a:1, why:'L1 triage → L2 investigation → L3 specialization or management. Certs map onto rungs: Security+ → CySA+/BTL1 → GCIH/GCFA.'},
    {q:'Your estate is Microsoft 365-heavy. The naturalistic SIEM/EDR pairing is…', opts:['Splunk + QRadar','Sentinel (KQL) + Defender for Endpoint (Advanced Hunting)','Elastic + Volatility','MISP + Wireshark'], a:1, why:'Sentinel and Defender share KQL and the Microsoft graph — the lowest-friction stack for M365 estates.'},
    {q:'Zero trust architecture is summarized by which triple?', opts:['Trust but verify; audit annually; encrypt at rest','Verify explicitly; least privilege; assume breach','Deny all; allow some; log none','Patch monthly; scan quarterly; pray daily'], a:1, why:'The three zero-trust tenets from Microsoft/NIST SP 800-207 framing — every modern access design decision descends from them.'},
    {q:'NIS2 (EU) imposes which early-warning clock for significant incidents?', opts:['72 hours','24 hours','7 days','No clock'], a:1, why:'NIS2 adds a 24-hour early warning obligation on top of the 72-hour notification — faster than GDPR alone.'},
    {q:'During active ransomware, the SOC\u2019s first written-communication rule is…', opts:['Post the attacker\u2019s name on social media','Record accurate timestamps and facts; leave attribution/scope speculation out of writing — legal owns notifications','Email the attackers directly','Announce "all clear" to stop panic'], a:1, why:'Facts and timestamps feed legal/regulatory duty; speculation becomes discovery material and misinformation under pressure.'},
    {q:'Immutable, OFFLINE backups change a ransomware incident because they…', opts:['Make encryption impossible anywhere','Restore capability without negotiating — turning catastrophe into recovery work','Speed up the attacker','Replace the need for EDR'], a:1, why:'Attackers target backups precisely because restore capability removes their leverage. Immutability + offline = the decision-maker.'}
  ]
}
],

/* ---------------- FIELD GLOSSARY (searchable) ---------------- */
glossary:[
  {t:'ADS (Alternate Data Stream)', d:'NTFS file feature that can hide payloads inside an innocent file — "file.txt:malware.exe". Checked with streams tools.'},
  {t:'AiTM', d:'Adversary-in-the-middle phishing: proxy harvests session cookies after real MFA, bypassing OTP-based MFA entirely.'},
  {t:'ATT&CK', d:'MITRE knowledge base of adversary tactics (14, the WHY) and techniques (the HOW). The SOC\u2019s shared language.'},
  {t:'Beaconing', d:'Periodic low-volume C2 callbacks with jitter; detected statistically via inter-arrival time regularity.'},
  {t:'BYOVD', d:'Bring Your Own Vulnerable Driver: attacker installs a legitimately-signed but flawed driver to abuse kernel access.'},
  {t:'ClickFix', d:'2025 pattern: fake CAPTCHA/error pages social-engineer victims into running PowerShell "fixes" themselves.'},
  {t:'DCSync', d:'Abuse of directory replication rights (DRSUAPI) to dump all domain hashes — replication from non-DC sources is the alarm.'},
  {t:'Dwell time', d:'How long an adversary remains undetected in the environment. SOC headline metric; ransomware compresses it to hours.'},
  {t:'EDR', d:'Endpoint Detection & Response: agent-level telemetry (process, file, registry, network) + remote containment and live response.'},
  {t:'EPSS', d:'Exploit Prediction Scoring System: probability a CVE is exploited in the next 30 days — prioritizes patching beyond CVSS.'},
  {t:'FP / TP / BTP', d:'False positive (rule misfired), true positive (malicious), benign true positive (authorized activity, rule worked).'},
  {t:'IAB', d:'Initial Access Broker: criminal selling verified network footholds to ransomware affiliates and other actors.'},
  {t:'IOC / IOA / TTP', d:'Indicator of compromise (what), indicator of attack (behavior in progress), TTP (how they operate — hardest to change).'},
  {t:'JA3', d:'Fingerprint hash of TLS client hello — identifies the client stack (malware kits betray themselves even over HTTPS).'},
  {t:'KEV', d:'CISA Known Exploited Vulnerabilities catalog: flaws with confirmed in-the-wild exploitation — patch these first.'},
  {t:'Kerberoasting', d:'Requesting service-account TGS tickets and cracking them offline (RC4). Bulk RC4 TGS-REQ is the telemetry.'},
  {t:'LOLBins', d:'Living-off-the-land binaries: signed native tools abused for malicious purposes (rundll32, certutil, bitsadmin).'},
  {t:'LSASS dump', d:'Harvesting the Local Security Authority process memory for credentials (T1003.001); protected by Credential Guard.'},
  {t:'MDR', d:'Managed Detection & Response: outsourced 24/7 detection AND response — not just alert forwarding like an MSSP.'},
  {t:'MTTD / MTTR', d:'Mean time to detect / respond. The pair that describes SOC speed; both improve with process, not heroics.'},
  {t:'Pyramid of Pain', d:'Bianco\u2019s ranking: hashes &lt; IPs &lt; domains &lt; artifacts &lt; tools &lt; TTPs. Hunt behavior; hashes rot fastest.'},
  {t:'Sigma', d:'Vendor-neutral YAML detection rule format compiled to SPL/KQL/etc — community library mapped to ATT&CK.'},
  {t:'SOAR', d:'Security Orchestration, Automation & Response: automates triage playbooks (enrich, dedupe, contain, ticket).'},
  {t:'STIX/TAXII', d:'Standard format and transport for exchanging structured threat intelligence between platforms.'},
  {t:'Sysmon', d:'Free Windows telemetry add-on: event 1 process create (full cmdline), 3 network, 11 file, 13 registry.'},
  {t:'Volatility', d:'Memory forensics framework: pslist vs psscan (hidden procs), malfind (injected code), netscan, cmdline.'},
  {t:'YARA', d:'Pattern-matching language for files and memory — the Swiss army knife of malware hunting and classification.'},
  {t:'Zero Trust', d:'Verify explicitly, least privilege, assume breach. No implicit trust by network location.'}
],

/* ================= ACADEMY ENGINE ================= */
passedExam:{}, examPicks:{}, examOpen:{}, openTracks:{}, openLessons:{}, wrong:{}, glossQ:''
};

/* ---- state wiring + persistence ---- */
(function(){
  const S = STATE.academy;
  try{
    const saved = JSON.parse(localStorage.getItem('csoc_academy') || '{}');
    ['read','qOK','exams'].forEach(k => { if(Array.isArray(saved[k])) saved[k].forEach(x => S[k].add(x)); });
    // rebuild per-lesson quiz-passed set from per-question keys (self-healing)
    ACADEMY.tracks.forEach(t => t.lessons.forEach(l => {
      if(l.quiz.every((_, i) => S.qOK.has(l.id + ':' + i))) S.quiz.add(l.id);
    }));
  }catch(e){}
})();
function acaSave(){
  try{
    const S = STATE.academy;
    localStorage.setItem('csoc_academy', JSON.stringify({read:[...S.read], qOK:[...S.qOK], exams:[...S.exams]}));
  }catch(e){}
}
function acaUnits(){
  const lessons = ACADEMY.tracks.reduce((n,t)=>n+t.lessons.length,0);
  const read = STATE.academy.read.size, quiz = STATE.academy.quiz.size, ex = STATE.academy.exams.size;
  return {read, quiz, ex, total: lessons*2 + ACADEMY.tracks.length, lessons};
}

/* ---- rendering ---- */
function renderAcademy(){
  const u = acaUnits();
  const doneU = u.read + u.quiz + u.ex;
  const pct = u.total ? Math.round(doneU / u.total * 100) : 0;
  let h = `
  <div class="view-title"><i class="fa-solid fa-graduation-cap"></i>SOC Academy <span class="sub">— professional curriculum: Foundation → L1 → L2 → L3 → Careers · everything inline, zero popups</span></div>
  <div class="aca-prog-bar">
    <div class="aca-prog-top">
      <span><i class="fa-solid fa-chart-simple"></i> Curriculum progress: <b>${pct}%</b></span>
      <span class="aca-chips">
        <span class="aca-chip"><i class="fa-solid fa-book-open"></i> ${u.read}/${u.lessons} lessons read</span>
        <span class="aca-chip"><i class="fa-solid fa-circle-question"></i> ${u.quiz}/${u.lessons} quizzes passed</span>
        <span class="aca-chip"><i class="fa-solid fa-certificate"></i> ${u.ex}/${ACADEMY.tracks.length} exams</span>
      </span>
    </div>
    <div class="aca-track-prog"><div style="width:${pct}%"></div></div>
  </div>
  <div class="aca-path">`;

  ACADEMY.tracks.forEach(tr => {
    const r = tr.lessons.filter(l=>STATE.academy.read.has(l.id)).length;
    const q = tr.lessons.filter(l=>STATE.academy.qOK.has(l.id)).length;
    const ex = STATE.academy.exams.has(tr.code);
    const open = !!ACADEMY.openTracks[tr.code];
    h += `
    <div class="aca-track">
      <div class="aca-track-head" onclick="acaToggleTrack('${tr.code}')">
        <div class="aca-track-l">
          <span class="aca-code" style="color:${tr.color};border-color:${tr.color}">${tr.code}</span>
          <div>
            <div class="aca-track-name">${esc(tr.name)}</div>
            <div class="aca-track-blurb">${esc(tr.blurb)}</div>
          </div>
        </div>
        <div class="aca-track-r">
          <span class="aca-tier" style="background:${tr.color}">${tr.tier}</span>
          <div class="aca-mini">${r}/${tr.lessons.length} read · ${q}/${tr.lessons.length} quizzes ${ex?'· <span style="color:var(--ok)"><i class="fa-solid fa-circle-check"></i> CERTIFIED</span>':''}</div>
          <i class="fa-solid fa-chevron-${open?'up':'down'}"></i>
        </div>
      </div>`;

    if(open){
      h += `<div class="aca-lessons">`;
      tr.lessons.forEach((l,li) => {
        const isRead = STATE.academy.read.has(l.id), isQuiz = STATE.academy.qOK.has(l.id);
        const lopen = !!ACADEMY.openLessons[l.id];
        h += `
        <div class="aca-lesson ${lopen?'open':''}">
          <div class="aca-lesson-head" onclick="acaToggleLesson('${l.id}')">
            <span class="aca-num" style="${isRead?'color:var(--ok)':''}">${isRead?'<i class="fa-solid fa-circle-check"></i>':li+1}</span>
            <span class="aca-lesson-t">${esc(l.title)}</span>
            <span class="aca-mins"><i class="fa-regular fa-clock"></i> ${l.mins} min</span>
            ${isQuiz?'<span class="aca-quizdone"><i class="fa-solid fa-circle-check"></i> quiz</span>':''}
            <i class="fa-solid fa-chevron-${lopen?'up':'down'} aca-car"></i>
          </div>`;
        if(lopen){
          h += `<div class="aca-body">`;
          l.secs.forEach(s => { h += `<h5>${s[0]}</h5>${s[1]}`; });
          if(l.tips && l.tips.length) l.tips.forEach(t => { h += `<div class="aca-tip"><i class="fa-solid fa-lightbulb"></i><div>${esc(t)}</div></div>`; });
          if(!isRead) h += `<button class="btn aca-readbtn" onclick="event.stopPropagation();acaRead('${l.id}')"><i class="fa-solid fa-check"></i> Mark lesson as read (+2)</button>`;
          h += `<div class="aca-quiz"><div class="aca-quiz-h"><i class="fa-solid fa-circle-question"></i> Lesson quiz — 3 questions, +2 per correct answer</div>`;
          l.quiz.forEach((qq,qi) => {
            h += `<div class="aca-q"><div class="aca-q-t"><b>Q${qi+1}.</b> ${qq.q}</div><div class="aca-opts">`;
            const okQ = STATE.academy.qOK.has(l.id + ':' + qi);
            qq.opts.forEach((o,oi) => {
              const key = l.id + ':' + qi + ':' + oi;
              const correct = okQ && oi === qq.a;
              const wrongPick = ACADEMY.wrong[key];
              h += `<button class="aca-opt ${correct?'correct':''} ${wrongPick?'wrongPick':''}" ${correct||wrongPick?'disabled':''} onclick="acaAnswer('${l.id}',${qi},${oi},this)">${String.fromCharCode(65+oi)}. ${o}</button>`;
            });
            h += `</div><div class="aca-why ${okQ?'ok':''}" id="acaWhy-${l.id}-${qi}" style="display:${okQ?'block':'none'}">${okQ?'<i class="fa-solid fa-circle-check"></i> Correct. ' + qq.why : ''}</div></div>`;
          });
          h += `</div></div>`;
        }
        h += `</div>`;
      });

      const eo = !!ACADEMY.examOpen[tr.code];
      h += `
      <div class="aca-exam-sec">
        <div class="aca-exam-head" onclick="acaToggleExam('${tr.code}')">
          <i class="fa-solid fa-certificate"></i>
          <b>${tr.code} Certification Exam</b>
          <span class="sub">— 6 questions · pass ≥ 5 · +30 pts · ${ex?'<span style="color:var(--ok)">PASSED</span>':'not yet passed'}</span>
          <i class="fa-solid fa-chevron-${eo?'up':'down'} aca-car"></i>
        </div>`;
      if(eo) h += acaExamHTML(tr);
      h += `</div></div>`;
    }
    h += `</div>`;
  });

  const g = ACADEMY.glossary.filter(x => !ACADEMY.glossQ || (x.t + ' ' + x.d).toLowerCase().includes(ACADEMY.glossQ));
  h += `
  <div class="aca-gloss">
    <div class="aca-gloss-head">
      <h4><i class="fa-solid fa-book"></i> Field Glossary</h4>
      <input id="acaGlossIn" placeholder="search terms…" value="${esc(ACADEMY.glossQ)}" oninput="acaGlossSearch(this.value)">
    </div>
    <div class="aca-gloss-grid">${g.map(x => `<div class="aca-gterm"><b>${esc(x.t)}</b><span>${x.d}</span></div>`).join('') || '<div class="empty-state"><i class="fa-solid fa-magnifying-glass"></i>No term matches</div>'}</div>
  </div></div>`;
  $('acaRoot').innerHTML = h;
  const gi = $('acaGlossIn');
  if(gi && ACADEMY.glossQ){ gi.focus(); gi.setSelectionRange(gi.value.length, gi.value.length); }
}
function acaExamHTML(tr){
  const picks = ACADEMY.examPicks[tr.code] || {};
  const res = ACADEMY.passedExam[tr.code];
  let h = `<div class="aca-exam">`;
  tr.exam.forEach((q,qi) => {
    h += `<div class="aca-q"><div class="aca-q-t"><b>Q${qi+1}.</b> ${q.q}</div><div class="aca-opts">`;
    q.opts.forEach((o,oi) => {
      let cls = '';
      if(res){ if(oi === q.a) cls = 'correct'; else if(picks[qi] === oi) cls = 'wrongPick'; }
      else if(picks[qi] === oi) cls = 'picked';
      h += `<button class="aca-opt ${cls}" onclick="acaExamPick('${tr.code}',${qi},${oi})">${String.fromCharCode(65+oi)}. ${o}</button>`;
    });
    h += `</div></div>`;
  });
  h += res
    ? `<div class="aca-exam-res ${res.passed?'pass':'fail'}"><i class="fa-solid fa-${res.passed?'circle-check':'circle-xmark'}"></i> Score: ${res.score}/${tr.exam.length} — ${res.passed?'CERTIFIED. +30 pts awarded. Re-open any lesson to review; retake any time for practice.':'Not passed (need 5+). Review the flagged questions above and retake — the exam re-grades fresh.'}</div>`
    : `<button class="btn" onclick="acaExamSubmit('${tr.code}')"><i class="fa-solid fa-file-signature"></i> Submit Exam</button>
       <span class="sub" style="margin-left:10px">answer all questions first — unanswered counts as wrong</span>`;
  return h + `</div>`;
}

/* ---- interactions ---- */
function acaToggleTrack(code){ ACADEMY.openTracks[code] = !ACADEMY.openTracks[code]; renderAcademy(); }
function acaToggleLesson(lid){ ACADEMY.openLessons[lid] = !ACADEMY.openLessons[lid]; renderAcademy(); }
function acaToggleExam(code){ ACADEMY.examOpen[code] = !ACADEMY.examOpen[code]; renderAcademy(); }
function acaGlossSearch(v){ ACADEMY.glossQ = v.toLowerCase(); renderAcademy(); }

function acaRead(lid){
  if(STATE.academy.read.has(lid)) return;
  STATE.academy.read.add(lid);
  STATE.score += 2; ENGINE.updateTopbar();
  unlock('student');
  NOTIF.push('ok', 'Lesson read: ' + lid, '+2 pts — quiz is open below it when you are ready.');
  acaSave(); renderAcademy();
}
function acaAnswer(lid, qi, oi, btn){
  const tr = ACADEMY.tracks.find(t => t.lessons.some(l => l.id === lid));
  const l = tr.lessons.find(x => x.id === lid);
  const q = l.quiz[qi];
  if(STATE.academy.qOK.has(lid + ':' + qi)) return;
  if(oi === q.a){
    STATE.academy.qOK.add(lid + ':' + qi);
    STATE.score += 2; ENGINE.updateTopbar();
    NOTIF.push('ok', 'Quiz correct — ' + lid + ' Q' + (qi+1), '+2 pts · ' + q.why.slice(0,80) + (q.why.length>80?'…':''));
    const done = l.quiz.every((_,i) => STATE.academy.qOK.has(lid + ':' + i));
    if(done){
      STATE.academy.quiz.add(lid);
      const track = ACADEMY.tracks.find(t => t.lessons.some(x => x.id === lid));
      if(track && track.lessons.every(x => STATE.academy.quiz.has(x.id))) unlock('scholar');
    }
    acaSave(); renderAcademy();
  } else {
    ACADEMY.wrong[lid + ':' + qi + ':' + oi] = true;
    btn.classList.add('wrongPick'); btn.disabled = true;
    const why = $('acaWhy-' + lid + '-' + qi);
    why.style.display = 'block';
    why.innerHTML = '<i class="fa-solid fa-circle-xmark"></i> Not quite — try again. Hint: ' + q.why;
  }
}
function acaExamPick(code, qi, oi){
  (ACADEMY.examPicks[code] = ACADEMY.examPicks[code] || {})[qi] = oi;
  renderAcademy();
}
function acaExamSubmit(code){
  const tr = ACADEMY.tracks.find(t => t.code === code);
  const picks = ACADEMY.examPicks[code] || {};
  const score = tr.exam.reduce((n,q,i) => n + (picks[i] === q.a ? 1 : 0), 0);
  const passed = score >= tr.exam.length - 1;
  ACADEMY.passedExam[code] = {score, passed};
  if(passed && !STATE.academy.exams.has(code)){
    STATE.academy.exams.add(code);
    STATE.score += 30; ENGINE.updateTopbar();
    unlock('graduate');
    if(ACADEMY.tracks.every(t => STATE.academy.exams.has(t.code))) unlock('valedictorian');
    NOTIF.push('purple', 'Certification passed: ' + code, score + '/' + tr.exam.length + ' — +30 pts. Curriculum updated in your record.');
  } else {
    NOTIF.push('med', 'Exam attempt recorded: ' + code, score + '/' + tr.exam.length + (passed?'':' — review the flagged answers and retake.'));
  }
  acaSave(); renderAcademy();
}
