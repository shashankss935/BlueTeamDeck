// ============================================================
// U3 (v211.2) — SERVER-ONLY comprehension checks for the guided
// walkthroughs (v138).
//
// These checks carry the answer indices and explanations. Before U3
// they lived in walkthrough.ts, which the CLIENT imports (voice-hub
// pulls the step builders from there) — so every check answer shipped
// in the client JS bundle. Now they are served exclusively through
// the professor AI task (action 'walk-check' strips answers;
// action 'grade' grades server-side and reveals only after the
// learner has answered).
//
// NEVER import this file from a client component:
// tests/upgrade-quiz-bundle-leak-u3.test.ts scans both the sources
// and the built client chunks for these strings.
// ============================================================
/** v138 COMPREHENSION CHECKS — the teacher verifies understanding mid-walk.
 *  One check after the second step, generated from the topic itself:
 *  the question asks the learner to APPLY the step just taught, with
 *  plausible distractors and a spoken explanation for both outcomes. */
export interface ComprehensionCheck {
  question: string
  options: string[]
  answer: number
  explain: string
}

export function walkthroughCheck(topicId: string, stepIdx: number, evidenceLabel: string): ComprehensionCheck {
  const checks: Record<string, ComprehensionCheck> = {
    'alert-triage': {
      question: `You are mid-triage on an alert like the one open on screen. What is the FIRST thing you read before touching any tool?`,
      options: ['The destination IP reputation', 'What the detection claims — title, severity, type', 'The raw log lines', 'The alert ID'],
      answer: 1,
      explain: `The claim first: title, severity and type say what fired and how bad — everything after that tests whether the claim holds. Jumping to reputation or raw logs before reading the claim is how analysts investigate the wrong thing fast.`,
    },
    'phishing': {
      question: `A message in your queue fails DMARC. What does that failure actually tell you?`,
      options: ['The message is definitely malicious', 'The sender is not who they claim to be — the first strong signal', 'The attachment is infected', 'Nothing — DMARC failures are routine noise'],
      answer: 1,
      explain: `A DMARC fail breaks the alignment chain between the visible From: domain and the real sender — the sender is not who they claim to be. It does not by itself prove maliciousness, but it is the first strong signal that the message deserves the full read.`,
    },
    'malware': {
      question: `Reading the process tree of a detonation case — what shape is the classic execution story?`,
      options: ['Random unrelated processes', 'Office software spawning a script interpreter', 'Only signed system binaries', 'Nothing at all — trees are empty'],
      answer: 1,
      explain: `The classic shape is document software (a word processor, a PDF reader) spawning a script interpreter — the document's macro or script reached code execution. That parent-child mismatch is what you scan the tree for first.`,
    },
    'threat-intel': {
      question: `A single feed flags your indicator. What is the honest next move?`,
      options: ['Block it immediately — one flag is enough', 'Treat it as a lead, then corroborate with a second source', 'Ignore it — single flags are always false', 'Escalate to management'],
      answer: 1,
      explain: `One source flagging is a lead, not a verdict: corroborate. Several agreeing sources is a signal; all silent means your verdict must come from context. That discipline is what separates intel-driven ops from rumor-driven ones.`,
    },
    // v160: checks for the module-coverage walks — same shape, each
    // asking the learner to APPLY the step just taught.
    network: {
      question: `One external address appears in the top-talkers table, hitting many different ports. What is that shape?`,
      options: ['Beaconing — scheduled check-ins', 'A port scan — one address sweeping many ports', 'Normal updates', 'A DNS tunnel'],
      answer: 1,
      explain: `One address across MANY ports is a scan. Beaconing is the other classic: the SAME address returning on a schedule. Two shapes, two stories — the talkers table hands you both, and reading the shape comes before running any tool.`,
    },
    siem: {
      question: `Your SIEM query returns zero results over a bounded time window. What does that mean?`,
      options: ['The query failed — rewrite it', 'The terminal is broken', 'A finding: that event did not occur in that window', 'You need more permissions'],
      answer: 2,
      explain: `Zero results is a FINDING — the thing you searched for did not happen in that window — not a failure. Analysts who treat empty as broken re-query forever; analysts who treat it as evidence move the investigation forward.`,
    },
    telemetry: {
      question: `An alert claims a suspicious process ran on a host. Which log family carries that evidence?`,
      options: ['Firewall and proxy logs', 'Endpoint sources — EDR, Sysmon, Windows event logs', 'DNS logs', 'Email security logs'],
      answer: 1,
      explain: `Process execution lives on the ENDPOINT: EDR, Sysmon and the Windows event log carry what ran, with what command line, under which parent. Firewall logs would only show its traffic — one piece of the story.`,
    },
    coldcase: {
      question: `A log that would answer your cold-case question is missing from the archive. What is the honest handling?`,
      options: ['Invent what it likely said and proceed', 'State what you would expect it to show, and note its absence', 'Close the case as unresolvable', 'Blame the analyst who collected it'],
      answer: 1,
      explain: `Bound the gap: say what the missing log would have shown and record that it is absent. That is analysis. Inventing its contents is fiction — the line cold-case work must never cross.`,
    },
    vulns: {
      question: `A medium-scored CVE is on the known-exploited list. A critical-scored CVE is not. Which do you patch first?`,
      options: ['The critical one — score always wins', 'The KEV one — attackers are using it today', 'Neither — wait for the vendor advisory', 'Both are equal priority'],
      answer: 1,
      explain: `KEV beats raw score: the medium bug is being exploited TODAY while the critical one sits untouched. Severity describes the bug; priority describes your context — and active exploitation is the loudest context there is.`,
    },
    ioa: {
      question: `What is the difference between an IOC and an IOA?`,
      options: ['Nothing — two names for one thing', 'IOC is a known-bad indicator; IOA is a behavioral pattern of attack', 'IOC is internal, IOA is external', 'IOA is older terminology'],
      answer: 1,
      explain: `An IOC is a fingerprint — a known-bad address, hash or domain. An IOA is a move — the behavior sequence an attack performs regardless of infrastructure. IOC catches the attacker who reuses infrastructure; IOA catches the one with fresh everything.`,
    },
    playbooks: {
      question: `In a response playbook, what comes FIRST when you reach the containment step?`,
      options: ['Contain immediately — speed is everything', 'Collect volatile evidence BEFORE you change anything', 'Notify the user', 'Write the report'],
      answer: 1,
      explain: `Evidence before containment: volatile things — memory, connections, running processes — vanish when you isolate or reboot. The playbook orders collection before containment precisely because post-containment you can no longer prove what was there.`,
    },
    incidents: {
      question: `Two alerts share the same external IP and land five minutes apart. What is the strongest read?`,
      options: ['Coincidence — close the alerts separately', 'Likely one actor\u2019s footprint — correlate into one incident', 'A scanning tool, always benign', 'Duplicate alerts — close one'],
      answer: 1,
      explain: `Shared attacker-controlled infrastructure plus time compression is the strongest correlation signal there is. Shared internal hosts alone would be weak evidence; shared external addresses, minutes apart, is one intrusion showing itself twice.`,
    },
  }
  // one check mid-walk: after step 2 (index 1); topic default covers
  // unmapped topics with the alert-triage method question
  return checks[topicId] ?? checks['alert-triage']!
}
