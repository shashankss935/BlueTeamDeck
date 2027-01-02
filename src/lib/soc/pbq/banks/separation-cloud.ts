// ============================================================
// PBQ separation bank — cloud (+12 original PBQs, ids 13-24).
// Server-only rubrics. Type order is shifted by one against the
// original bank so each mode half (even/odd slots) holds all 12
// interaction types once the 24-item pool splits disjointly.
// All evidence is synthetic training data authored for this exam.
// ============================================================
import type { PbqBank } from '../types'

export const CLOUD_PBQ_SEPARATION: PbqBank = [
  {
    id: "cloud-pbq-13",
    type: "order-steps",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Order the working sequence for this cloud case from first action to last.",
    steps: [
      {
        id: "s3",
        text: "Audit consent grants, rules and role changes made"
      },
      {
        id: "s1",
        text: "Identify the principal, session and source of the activity"
      },
      {
        id: "s5",
        text: "Remove persistence and rotate exposed credentials"
      },
      {
        id: "s2",
        text: "Revoke sessions and tokens tied to the compromise"
      },
      {
        id: "s6",
        text: "Verify with sign-in and audit logs before closure"
      },
      {
        id: "s4",
        text: "Scope data accessed across mail, files and storage"
      }
    ],
    explain: "The sequence runs intake and evidence first, then scoping and classification, then action inside authority, and finally escalation or verified closure with the full record attached.",
    rubric: {
      order: ["s1", "s2", "s3", "s4", "s5", "s6"]
    }
  },
  {
    id: "cloud-pbq-14",
    type: "ioc-extract",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Extract the indicators from this evidence so they can be blocked and hunted.",
    exhibit: {
      scenario: "Collected artifact summary (synthetic training data).",
      artifacts: [
        {
          label: "Artifact summary",
          kind: "other",
          content: "Host tenant-prod contacted login-verify-secure.example at 198.51.100.97 and wrote export_customers.csv.\nSHA-256: 2c41aa07b39fd5e18c6a04f7b2910d55aa13c9e07b41d5f28c6a04f7b2910d55a\nUser context: ops.cloud"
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
    explain: "The blocking set is 198.51.100.97, login-verify-secure.example and the file hash 2c41aa07b39fd5e1… — hunt all three across the estate before closing.",
    rubric: {
      fields: {
        ip: ["198.51.100.97"],
        domain: ["login-verify-secure.example"],
        hash: ["2c41aa07b39fd5e18c6a04f7b2910d55aa13c9e07b41d5f28c6a04f7b2910d55a"]
      }
    }
  },
  {
    id: "cloud-pbq-15",
    type: "email-headers",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Read the authentication results and answer the verdict fields.",
    exhibit: {
      scenario: "Gateway authentication block (synthetic training data).",
      artifacts: [
        {
          label: "Authentication-Results",
          kind: "email",
          content: "Authentication-Results: mx.example; spf=fail (sender 198.51.100.97 not authorised); dkim=none; dmarc=fail (p=reject)\nFrom: \"Service Desk\" <support@login-verify-secure.example>\nReply-To: collect@login-verify-secure.example"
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
    explain: "SPF fails, DKIM is absent and DMARC fails for login-verify-secure.example: the sender is unauthorised and unsigned, so the reject policy applies and sibling messages must be purged.",
    rubric: {
      fields: {
        spf: ["fail"],
        dkim: ["none"],
        dmarc: ["fail"],
        domain: ["login-verify-secure.example"]
      }
    }
  },
  {
    id: "cloud-pbq-16",
    type: "siem-query",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Complete the hunt query over AuditLogs for repeated failures followed by success.",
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
            label: "operation_name"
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
    id: "cloud-pbq-17",
    type: "packet-read",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Read the flow record and extract the connection facts.",
    exhibit: {
      scenario: "Flow export line (synthetic training data).",
      artifacts: [
        {
          label: "Flow record",
          kind: "other",
          content: "src=10.24.8.31 dst=198.51.100.97 dport=8443 proto=tcp flags=SYN,ACK bytes=48213 dur=61s host=tenant-prod user=ops.cloud"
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
    explain: "The flow leaves tenant-prod for 198.51.100.97 on port 8443 with a full handshake and steady bytes — scope the process and user before blocking.",
    rubric: {
      fields: {
        dst: ["198.51.100.97"],
        port: ["8443"],
        host: ["tenant-prod"]
      }
    }
  },
  {
    id: "cloud-pbq-18",
    type: "timeline-build",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Reconstruct the incident timeline in the order events actually happened.",
    steps: [
      {
        id: "e3",
        text: "Sign-in from 198.51.100.97 with the stolen session"
      },
      {
        id: "e5",
        text: "Analyst escalates with the full evidence package"
      },
      {
        id: "e1",
        text: "Phishing message delivered to ops.cloud"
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
    id: "cloud-pbq-19",
    type: "severity-assign",
    topic: "Entra & Identity Evidence",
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
    id: "cloud-pbq-20",
    type: "contain-decide",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Choose the correct containment set for the compromise of ops.cloud on tenant-prod.",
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
        text: "Block login-verify-secure.example and 198.51.100.97 at mail, web and firewall controls"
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
    id: "cloud-pbq-21",
    type: "rule-match",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Rule: at least 10 failures in 10 minutes followed by a success for the same user. Which events match?",
    events: [
      {
        id: "w1",
        text: "ops.cloud: 41 failures in 8 minutes, then SUCCESS"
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
    id: "cloud-pbq-22",
    type: "config-hardening",
    topic: "Entra & Identity Evidence",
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
            label: "Block device code flow for standard user accounts"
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
            label: "Require compliant devices for privileged role activation"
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
            label: "Alert on diagnostic settings being deleted or altered"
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
    id: "cloud-pbq-23",
    type: "report-fields",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Write the structured incident ticket from the evidence provided.",
    exhibit: {
      scenario: "Evidence summary (synthetic training data).",
      artifacts: [
        {
          label: "Summary",
          kind: "other",
          content: "ops.cloud on tenant-prod signed in from 198.51.100.97, contacted login-verify-secure.example, and a forwarding rule appeared. Sessions revoked; hunt running."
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
          ["ops.cloud"],
          ["login-verify-secure.example"]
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
    id: "cloud-pbq-24",
    type: "triage-matrix",
    topic: "Entra & Identity Evidence",
    points: 15,
    stem: "Classify each alert on tenant-prod — true positive (tp), false positive (fp) or benign — and mark escalation.",
    exhibit: {
      scenario: "Fresh queue items (synthetic training data).",
      artifacts: [
        {
          label: "Queue snapshot",
          kind: "other",
          content: "Q-1 Repeated failures then success for ops.cloud from 198.51.100.97 at 03:12.\nQ-2 Approved scanner traffic from the internal appliance in its window.\nQ-3 Patch tool alert; signer, hash and change ticket all verified.\nQ-4 New external forwarding rule created on an executive mailbox."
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
