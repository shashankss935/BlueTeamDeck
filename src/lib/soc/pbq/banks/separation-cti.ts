// ============================================================
// PBQ separation bank — cti (+12 original PBQs, ids 13-24).
// Server-only rubrics. Type order is shifted by one against the
// original bank so each mode half (even/odd slots) holds all 12
// interaction types once the 24-item pool splits disjointly.
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const CTI_PBQ_SEPARATION: PbqBank = [
  {
    id: "cti-pbq-13",
    type: "order-steps",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Order the working sequence for this cti case from first action to last.",
    steps: [
      {
        id: "s3",
        text: "Analyse with competing hypotheses and assumptions checked"
      },
      {
        id: "s1",
        text: "Frame the priority intelligence requirement and decision"
      },
      {
        id: "s5",
        text: "Produce the audience-fit product leading with the conclusion"
      },
      {
        id: "s2",
        text: "Collect from graded sources mapped to the requirement"
      },
      {
        id: "s6",
        text: "Task retro hunts and detection requirements from findings"
      },
      {
        id: "s4",
        text: "State judgement, confidence and evidence separately"
      }
    ],
    explain: "The sequence runs intake and evidence first, then scoping and classification, then action inside authority, and finally escalation or verified closure with the full record attached.",
    rubric: {
      order: ["s1", "s2", "s3", "s4", "s5", "s6"]
    }
  },
  {
    id: "cti-pbq-14",
    type: "ioc-extract",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Extract the indicators from this evidence so they can be blocked and hunted.",
    exhibit: {
      scenario: "Collected artifact summary (synthetic training data).",
      artifacts: [
        {
          label: "Artifact summary",
          kind: "other",
          content: "Host intel-platform contacted actor-infra-node.example at 203.0.113.55 and wrote campaign_brief.pdf.\nSHA-256: 39f2c41aa07b5e18c6a04f7b2910d55aa13c9e07b41d5f28c6a04f7b2910d55aa1\nUser context: cti.analyst"
        }
      ]
    },
    fields: [
      {
        key: "ip",
        label: "External IP address",
        placeholder: "e.g. 198.51.100.1"
      },
      {
        key: "domain",
        label: "Contacted domain",
        placeholder: "e.g. evil.example"
      },
      {
        key: "hash",
        label: "SHA-256 of the written file"
      }
    ],
    explain: "The blocking set is 203.0.113.55, actor-infra-node.example and the file hash 39f2c41aa07b5e18… — hunt all three across the estate before closing.",
    rubric: {
      fields: {
        ip: ["203.0.113.55"],
        domain: ["actor-infra-node.example"],
        hash: ["39f2c41aa07b5e18c6a04f7b2910d55aa13c9e07b41d5f28c6a04f7b2910d55aa1"]
      }
    }
  },
  {
    id: "cti-pbq-15",
    type: "email-headers",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Read the authentication results and answer the verdict fields.",
    exhibit: {
      scenario: "Gateway authentication block (synthetic training data).",
      artifacts: [
        {
          label: "Authentication-Results",
          kind: "email",
          content: "Authentication-Results: mx.example; spf=fail (sender 203.0.113.55 not authorised); dkim=none; dmarc=fail (p=reject)\nFrom: \"Service Desk\" <support@actor-infra-node.example>\nReply-To: collect@actor-infra-node.example"
        }
      ]
    },
    fields: [
      {
        key: "spf",
        label: "SPF verdict (pass / fail / none)"
      },
      {
        key: "dkim",
        label: "DKIM verdict (pass / fail / none)"
      },
      {
        key: "dmarc",
        label: "DMARC verdict (pass / fail / none)"
      },
      {
        key: "domain",
        label: "The From domain that failed authorisation"
      }
    ],
    explain: "SPF fails, DKIM is absent and DMARC fails for actor-infra-node.example: the sender is unauthorised and unsigned, so the reject policy applies and sibling messages must be purged.",
    rubric: {
      fields: {
        spf: ["fail"],
        dkim: ["none"],
        dmarc: ["fail"],
        domain: ["actor-infra-node.example"]
      }
    }
  },
  {
    id: "cti-pbq-16",
    type: "siem-query",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Complete the hunt query over STIXBundle for repeated failures followed by success.",
    picks: [
      {
        key: "p1",
        label: "Result value for failures",
        options: [
          {
            id: "a",
            label: "\"failure\""
          },
          {
            id: "b",
            label: "\"success\""
          },
          {
            id: "c",
            label: "\"pending\""
          }
        ]
      },
      {
        key: "p2",
        label: "Field that identifies the actor",
        options: [
          {
            id: "a",
            label: "indicator_type"
          },
          {
            id: "b",
            label: "user"
          },
          {
            id: "c",
            label: "bytes_out"
          }
        ]
      },
      {
        key: "p3",
        label: "Aggregation that counts per actor",
        options: [
          {
            id: "a",
            label: "count by user"
          },
          {
            id: "b",
            label: "sort by time"
          },
          {
            id: "c",
            label: "limit 10"
          }
        ]
      }
    ],
    explain: "Filter to failure results, group by the user identity, and count per user so the threshold separates guessing from ordinary typing mistakes.",
    rubric: {
      picks: {
        p1: "a",
        p2: "b",
        p3: "a"
      }
    }
  },
  {
    id: "cti-pbq-17",
    type: "packet-read",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Read the flow record and extract the connection facts.",
    exhibit: {
      scenario: "Flow export line (synthetic training data).",
      artifacts: [
        {
          label: "Flow record",
          kind: "other",
          content: "src=10.24.8.31 dst=203.0.113.55 dport=8443 proto=tcp flags=SYN,ACK bytes=48213 dur=61s host=intel-platform user=cti.analyst"
        }
      ]
    },
    fields: [
      {
        key: "dst",
        label: "Destination IP address"
      },
      {
        key: "port",
        label: "Destination port"
      },
      {
        key: "host",
        label: "Internal host that made the connection"
      }
    ],
    explain: "The flow leaves intel-platform for 203.0.113.55 on port 8443 with a full handshake and steady bytes — scope the process and user before blocking.",
    rubric: {
      fields: {
        dst: ["203.0.113.55"],
        port: ["8443"],
        host: ["intel-platform"]
      }
    }
  },
  {
    id: "cti-pbq-18",
    type: "timeline-build",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Reconstruct the incident timeline in the order events actually happened.",
    steps: [
      {
        id: "e3",
        text: "Sign-in from 203.0.113.55 with the stolen session"
      },
      {
        id: "e5",
        text: "Analyst escalates with the full evidence package"
      },
      {
        id: "e1",
        text: "Phishing message delivered to cti.analyst"
      },
      {
        id: "e4",
        text: "Mailbox rule created to hide replies"
      },
      {
        id: "e2",
        text: "Credentials submitted on the lookalike page"
      }
    ],
    explain: "Delivery precedes credential submission, which enables the hostile sign-in; the hiding rule follows access, and escalation closes the sequence once evidence is assembled.",
    rubric: {
      order: ["e1", "e2", "e3", "e4", "e5"]
    }
  },
  {
    id: "cti-pbq-19",
    type: "severity-assign",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Assign severity and handling for each incident in the queue.",
    rows: [
      {
        id: "c1",
        label: "Ransom note and encryption spreading on a file share"
      },
      {
        id: "c2",
        label: "Single phishing click, credentials reset, no sign-in seen"
      },
      {
        id: "c3",
        label: "Denied port scan against the perimeter, nothing answered"
      },
      {
        id: "c4",
        label: "Unpatched internet-facing VPN with exploit in the wild"
      }
    ],
    explain: "Active encryption is critical and escalates now. The contained click is medium and monitored, the denied scan is low and closed with evidence, and the exposed VPN is high and escalated for emergency patching.",
    rubric: {
      severity: {
        c1: {
          sev: "critical",
          act: "escalate"
        },
        c2: {
          sev: "medium",
          act: "monitor"
        },
        c3: {
          sev: "low",
          act: "close"
        },
        c4: {
          sev: "high",
          act: "escalate"
        }
      }
    }
  },
  {
    id: "cti-pbq-20",
    type: "contain-decide",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Choose the correct containment set for the compromise of cti.analyst on intel-platform.",
    rows: [
      {
        id: "actions",
        label: "The correct containment set"
      }
    ],
    choices: [
      {
        id: "A1",
        text: "Revoke active sessions and reset the affected credentials"
      },
      {
        id: "A2",
        text: "Block actor-infra-node.example and 203.0.113.55 at mail, web and firewall controls"
      },
      {
        id: "A3",
        text: "Power off every workstation in the department immediately"
      },
      {
        id: "A4",
        text: "Hunt the indicators across mailboxes, hosts and sign-in logs"
      },
      {
        id: "A5",
        text: "Wipe the host before collecting any evidence from it"
      },
      {
        id: "A6",
        text: "Warn likely targets and watch for follow-up fraud attempts"
      }
    ],
    explain: "Revoke and reset, block the infrastructure, hunt for siblings and warn targets. Mass shutdown and evidence-free wiping destroy evidence and business operations without containing the identity compromise.",
    rubric: {
      contain: {
        actions: ["A1", "A2", "A4", "A6"]
      }
    }
  },
  {
    id: "cti-pbq-21",
    type: "rule-match",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Rule: at least 10 failures in 10 minutes followed by a success for the same user. Which events match?",
    events: [
      {
        id: "w1",
        text: "cti.analyst: 41 failures in 8 minutes, then SUCCESS"
      },
      {
        id: "w2",
        text: "a.okafor: 2 failures, then SUCCESS"
      },
      {
        id: "w3",
        text: "j.smith: 60 failures in 9 minutes, no SUCCESS"
      },
      {
        id: "w4",
        text: "k.otto: 12 failures in 6 minutes, then SUCCESS"
      },
      {
        id: "w5",
        text: "m.chen: clean SUCCESS with no failures"
      }
    ],
    explain: "Only the sequences with ten or more failures inside the window and a following success match; failures without success and clean logons fall outside the rule as written.",
    rubric: {
      matching: ["w1", "w4"]
    }
  },
  {
    id: "cti-pbq-22",
    type: "config-hardening",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Pick the hardening setting that actually reduces risk in each decision.",
    picks: [
      {
        key: "h1",
        label: "Hardening decision 1",
        options: [
          {
            id: "a",
            label: "Exempt executives from the control to avoid friction"
          },
          {
            id: "b",
            label: "Enforce indicator validity windows in downstream controls"
          },
          {
            id: "c",
            label: "Log violations weekly without blocking or alerting on them"
          }
        ]
      },
      {
        key: "h2",
        label: "Hardening decision 2",
        options: [
          {
            id: "a",
            label: "Log violations weekly without blocking or alerting on them"
          },
          {
            id: "b",
            label: "Mark every product with handling limits before sharing"
          },
          {
            id: "c",
            label: "Apply the control only after an incident has already occurred"
          }
        ]
      },
      {
        key: "h3",
        label: "Hardening decision 3",
        options: [
          {
            id: "a",
            label: "Apply the control only after an incident has already occurred"
          },
          {
            id: "b",
            label: "Grade feeds quarterly on unique actionable indicators"
          },
          {
            id: "c",
            label: "Exempt executives from the control to avoid friction"
          }
        ]
      }
    ],
    explain: "Each correct setting enforces the control before or during attack, with alerting attached; exemptions, passive logging and post-incident application leave the exposure open.",
    rubric: {
      picks: {
        h1: "b",
        h2: "b",
        h3: "b"
      }
    }
  },
  {
    id: "cti-pbq-23",
    type: "report-fields",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Write the structured incident ticket from the evidence provided.",
    exhibit: {
      scenario: "Evidence summary (synthetic training data).",
      artifacts: [
        {
          label: "Summary",
          kind: "other",
          content: "cti.analyst on intel-platform signed in from 203.0.113.55, contacted actor-infra-node.example, and a forwarding rule appeared. Sessions revoked; hunt running."
        }
      ]
    },
    report: [
      {
        key: "summary",
        label: "What happened (one or two sentences)"
      },
      {
        key: "impact",
        label: "Impact and scope so far"
      },
      {
        key: "next",
        label: "Next actions and owner"
      }
    ],
    explain: "A complete ticket names the user, host and hostile infrastructure, states scope honestly, and assigns next actions with owners so the next shift can continue without re-asking.",
    rubric: {
      report: {
        summary: [
          ["cti.analyst"],
          ["actor-infra-node.example"]
        ],
        impact: [
          ["mailbox", "forwarding", "scope", "account"]
        ],
        next: [
          ["revoke", "reset", "hunt"],
          ["owner", "analyst", "shift"]
        ]
      }
    }
  },
  {
    id: "cti-pbq-24",
    type: "triage-matrix",
    topic: "Intel Lifecycle & PIRs",
    points: 15,
    stem: "Classify each alert on intel-platform — true positive (tp), false positive (fp) or benign — and mark escalation.",
    exhibit: {
      scenario: "Fresh queue items (synthetic training data).",
      artifacts: [
        {
          label: "Queue snapshot",
          kind: "other",
          content: "Q-1 Repeated failures then success for cti.analyst from 203.0.113.55 at 03:12.\nQ-2 Approved scanner traffic from the internal appliance in its window.\nQ-3 Patch tool alert; signer, hash and change ticket all verified.\nQ-4 New external forwarding rule created on an executive mailbox."
        }
      ]
    },
    rows: [
      {
        id: "r1",
        label: "Q-1 failures then success from external address"
      },
      {
        id: "r2",
        label: "Q-2 approved scanner in its scheduled window"
      },
      {
        id: "r3",
        label: "Q-3 verified patch tool with change ticket"
      },
      {
        id: "r4",
        label: "Q-4 new external forwarding rule on exec mailbox"
      }
    ],
    explain: "Failures-then-success and a new external forwarding rule are true positives needing escalation. Approved scanning is benign expected activity, and the verified patch tool is a false positive with evidence attached.",
    rubric: {
      triage: {
        r1: {
          cls: "tp",
          escalate: true
        },
        r2: {
          cls: "benign",
          escalate: false
        },
        r3: {
          cls: "fp",
          escalate: false
        },
        r4: {
          cls: "tp",
          escalate: true
        }
      }
    }
  },
]
