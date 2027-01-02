// Batch B content-depth lessons for CTI-401 — original synthetic training content.
import type { TrackLesson } from '../academy-types'

export const DEPTH_CTI401_LESSONS: TrackLesson[] = [
 {
  "id": "dcti-01",
  "title": "MISP Product Lab: Events, Attributes and Sharing",
  "mins": 24,
  "sections": [
   {
    "h": "Event anatomy",
    "md": "A MISP event groups attributes (IP, domain, hash, URL), objects (file, email, network connection templates), tags, galaxies (threat actor, ATT&CK, malware) and analyst notes. Good events carry context: first/last seen, confidence, source, and why each attribute matters. Indicator dumps without context pollute every consumer downstream."
   },
   {
    "h": "Correlation and sightings",
    "md": "MISP correlates attributes across events, surfacing shared infrastructure between campaigns. Sightings record where indicators were observed, with false-positive sightings teaching decay. Correlation is a lead, not attribution: shared hosting and public resolvers correlate innocents too. Review correlated events before merging clusters."
   },
   {
    "h": "Sharing discipline",
    "md": "Distribution levels and sharing groups control who sees an event; TLP tags state handling. Sanitise before sharing: remove victim identifiers, internal hostnames, and detection logic you do not intend to reveal. Check attribute-level distribution \u2014 one sensitive attribute can leak through an otherwise shareable event."
   },
   {
    "h": "Operational feed",
    "md": "Export indicators to SIEM watchlists, firewall and proxy blocklists with expiry based on indicator type: IPs decay in days, domains weeks, hashes persist. Feedback loop: sightings and blocks return as event updates. Measure feed value by actioned indicators, not volume pushed."
   },
   {
    "h": "Quality gate",
    "md": "Before publishing: attributes defanged correctly in notes, types correct, duplicates merged, confidence and TLP set, context written for a stranger. The artifact pack gives a case to structure; grading checks fields, tags and sharing choice."
   }
  ],
  "tips": [
   "Type every attribute",
   "Tag TLP and confidence",
   "Expire IPs fast",
   "Request sightings"
  ],
  "objectives": [
   "Structure a MISP event: attributes, objects, galaxies, tags",
   "Use correlation and sightings without over-claiming",
   "Apply TLP and sharing groups to distribution decisions",
   "Feed indicators to detection with decay and expiry",
   "Quality-check events before publishing to a community"
  ],
  "worked": {
   "scenario": "FIN-8841 case closes; sector peers need warning. Evidence is synthetic training data.",
   "steps": [
    {
     "action": "Build event",
     "detail": "Attributes typed, email and file objects attached, ATT&CK galaxy tagged."
    },
    {
     "action": "Sanitise",
     "detail": "Victim hostnames removed, TLP:AMBER, ISAC sharing group selected."
    },
    {
     "action": "Feed",
     "detail": "Domains and IP exported with 30-day expiry; hash permanent; sightings requested."
    }
   ],
   "verdict": "Peers block infrastructure same day; two sightings return, strengthening cluster confidence."
  },
  "mistakes": [
   "Publishing indicator dumps without context",
   "Sharing victim identifiers inside notes",
   "Feeding IPs forever without decay"
  ],
  "practice": {
   "guided": "Structure the pack case into a MISP event with tags and sharing decision.",
   "challenge": "Set expiry per indicator type and justify. Defend the verdict with evidence."
  },
  "takeaway": "Build events strangers can act on, share them without leaking victims. That habit is what separates a defensible verdict from a guess.",
  "intro": "MISP is where indicators become shared, correlated intelligence. This product lab builds an event from case evidence, tags it correctly, and shares without leaking.",
  "prereqs": [],
  "baseline": [
   {
    "context": "Event quality",
    "normal": "Context, confidence, TLP, typed attributes",
    "suspicious": "Bare indicator dump",
    "note": "Quality gate before publish"
   },
   {
    "context": "Sharing",
    "normal": "Sanitised, sharing group scoped",
    "suspicious": "Victim identifiers in notes",
    "note": "Attribute-level distribution check"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Indicators do not attribute the actor; galaxies need confidence labels."
   }
  ],
  "evidence": [
   {
    "label": "Case indicators for MISP event construction",
    "source": "CTI case extract (SIMULATED training data) \u2014 synthetic training data",
    "kind": "other",
    "content": "campaign=FIN-8841 domains=cdn-files.example, payroll-verify.example ip=203.0.113.66\nsha256=9f2c\u2026a41b mutex=Global\\Mtx_8841 beacon_path=/api/v2/beacon\nvictim_context=finance sector, payroll lure, 2 hosts, no confirmed data loss\nsharing_intent=sector ISAC, TLP:AMBER, remove victim identifiers",
    "proves": "Campaign indicators with context ready for structured event and controlled sharing.",
    "doesNotProve": "Indicators do not attribute the actor; galaxies need confidence labels."
   }
  ],
  "interview": [
   "Attribute versus object versus galaxy?",
   "How do sightings improve decay decisions?",
   "What must sanitisation remove before sharing?"
  ],
  "refs": [
   {
    "label": "MISP documentation",
    "note": "Events, sharing and correlation"
   },
   {
    "label": "TLP 2.0 standard",
    "note": "Handling labels"
   }
  ],
  "summary": {
   "keyPoints": [
    "Context turns indicators into intelligence",
    "Correlation leads, attribution needs more",
    "Sanitise and scope sharing deliberately",
    "Decay by indicator type"
   ],
   "next": "Next, OpenCTI knowledge-graph lab."
  }
 },
 {
  "id": "dcti-02",
  "title": "OpenCTI Product Lab: Knowledge Graph and Intel Products",
  "mins": 24,
  "sections": [
   {
    "h": "Graph model",
    "md": "OpenCTI stores STIX 2.1 objects: threat actors, intrusion sets, malware, tools, campaigns, attack patterns, observables and indicators, linked by typed relationships (uses, targets, indicates, attributed-to). Each relationship carries confidence, first/last seen and provenance. The graph answers pivot questions flat indicator lists cannot."
   },
   {
    "h": "Ingestion and extraction",
    "md": "Connectors feed feeds, reports and platform data; analysts extract observables from report text, verify types, and link to entities. Automation proposes, analyst disposes: extracted IPs include examples and benign infrastructure. Provenance per object \u2014 source report, author, date \u2014 lets consumers judge trust."
   },
   {
    "h": "Pivoting",
    "md": "From a domain observable to related indicators, malware family, campaign and actor hypotheses, with relationship confidence visible. Graph exploration exposes infrastructure reuse across campaigns and targeting patterns by sector. Weak relationships stay labelled weak; graph proximity is not attribution."
   },
   {
    "h": "Governance",
    "md": "Marking definitions (TLP), confidence scoring, decay rules for observables, and deduplication keep the graph trustworthy. Stale indicators decay out of operational feeds while remaining in historical graph. Access control by marking protects sensitive sources."
   },
   {
    "h": "Products from graph",
    "md": "Tactical bulletin (indicators, expiry), operational report (campaign, TTPs, detection guidance), strategic brief (actor intent, sector risk) \u2014 each generated from the same graph evidence at different altitude. Cite objects and confidence so consumers can drill down. Pack exercise: model the FIN-8841 case and draft the bulletin."
   }
  ],
  "tips": [
   "Score every relationship",
   "Verify extracted observables",
   "Label attribution uncertainty",
   "Cite objects in products"
  ],
  "objectives": [
   "Model entities and relationships in STIX terms via OpenCTI",
   "Ingest a report and extract observables with provenance",
   "Query graph pivots: actor to malware to infrastructure",
   "Manage confidence, marking definitions and decay",
   "Produce audience-fit intel products from graph evidence"
  ],
  "worked": {
   "scenario": "Leadership asks whether payroll lure is isolated or a campaign.",
   "steps": [
    {
     "action": "Graph pivot",
     "detail": "Domain links to LoaderX, prior campaign and finance targeting pattern."
    },
    {
     "action": "Confidence",
     "detail": "Relationships scored; actor attribution left as intrusion set, not named group."
    },
    {
     "action": "Product",
     "detail": "Operational report with TTPs, indicators, expiry and detection guidance issued."
    }
   ],
   "verdict": "Campaign answer evidenced by graph, uncertainty labelled, peers warned via bulletin."
  },
  "mistakes": [
   "Treating graph proximity as attribution",
   "Auto-extracting observables without verification",
   "Deleting stale observables instead of decaying feeds"
  ],
  "practice": {
   "guided": "Model the pack case as entities and relationships with confidence.",
   "challenge": "Draft tactical bulletin and strategic summary from same graph."
  },
  "takeaway": "Model relationships with provenance, then answer campaign questions from the graph. That habit is what separates a defensible verdict from a guess.",
  "intro": "OpenCTI turns reports and indicators into a queryable knowledge graph: actors, malware, campaigns, observables and relationships with confidence and provenance.",
  "prereqs": [
   "dcti-01"
  ],
  "baseline": [
   {
    "context": "Relationship quality",
    "normal": "Typed, confidence-scored, provenance attached",
    "suspicious": "Unlabelled links from extraction",
    "note": "Analyst verifies automated extraction"
   },
   {
    "context": "Observable decay",
    "normal": "Operational feed expires stale IPs",
    "suspicious": "Graph history retained",
    "note": "Decay feeds, keep history"
   },
   {
    "context": "Evidence standard",
    "normal": "Corroborated across independent sources",
    "suspicious": "Single-source claim treated as proof",
    "note": "Graph links do not prove actor identity behind the intrusion set."
   }
  ],
  "evidence": [
   {
    "label": "OpenCTI graph extract for campaign modelling",
    "source": "OpenCTI export (SIMULATED training data) \u2014 synthetic training data",
    "kind": "other",
    "content": "intrusion-set=FIN-8841 --uses--> malware=LoaderX v2.4 --indicates--> domain cdn-files.example\ncampaign=Payroll Lure Jan --targets--> sector Finance --uses--> attack-pattern T1566.001\nobservable ip 203.0.113.66 confidence=75 marking=TLP:AMBER provenance=internal case XDR-8812",
    "proves": "Typed relationships with confidence and provenance model the campaign.",
    "doesNotProve": "Graph links do not prove actor identity behind the intrusion set."
   }
  ],
  "interview": [
   "Intrusion set versus threat actor in STIX?",
   "Why keep decayed observables in graph history?",
   "What provenance does each object need?"
  ],
  "refs": [
   {
    "label": "OpenCTI documentation",
    "note": "Graph model and connectors"
   },
   {
    "label": "STIX 2.1 specification",
    "note": "Object and relationship types"
   }
  ],
  "summary": {
   "keyPoints": [
    "Typed relationships with confidence make pivots trustworthy",
    "Automation proposes, analyst verifies",
    "Decay feeds, retain history",
    "One graph, products at every altitude"
   ],
   "next": "Depth track complete; return to capstones and certification."
  }
 }
]
