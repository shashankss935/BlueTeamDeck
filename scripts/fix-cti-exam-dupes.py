#!/usr/bin/env python3
"""Reword duplicated exam questions in academy-exam-cti.ts (quiz-vs-exam text uniqueness)."""
import io

path = "/home/z/my-project/src/lib/soc/academy-exam-cti.ts"
with io.open(path, encoding="utf-8") as f:
    lines = f.readlines()

repl = {
    16: "  { topic: 'Intel Lifecycle', q: 'Which stage turns the intelligence cycle into a loop rather than a content calendar?', options: ['Collection — more sources feeding the pipeline', 'Feedback — the consumer reporting whether the product changed the decision', 'Processing — normalization and dedup', 'Dissemination — the delivery cadence'], answer: 1, explain: 'Feedback closes the loop and is the stage failing programs skip. Without it, products ship on schedule and nobody can name a decision they changed.' },\n",
    46: "  { topic: 'Platforms & Standards', q: 'What can a STIX graph traversal answer that an indicator list cannot?', options: ['Which indicators are freshest', 'Which actor families use a tool and what else they use — relationship context', 'Which indicators are hashes versus domains', 'How many indicators a feed published'], answer: 1, explain: 'The graph answers relationship questions — intrusion-set uses malware, indicator indicates malware. Buy the context, get the indicators free.' },\n",
    47: "  { topic: 'Platforms & Standards', q: 'A vendor offers a TAXII collection. What does that guarantee about its content?', options: ['That it is scored against your PIRs', 'Nothing about quality — TAXII is transport only; evaluate content on the four axes', 'That it is deduplicated', 'That it is safe to auto-block'], answer: 1, explain: 'TAXII moves STIX punctually; a punctual collection of garbage is still garbage. Discovery, collections and streams are the \"how\" — never the \"what\".' },\n",
    54: "  { topic: 'Operationalization', q: 'An intel item lands. What are the three operational routes it can take?', options: ['SIEM, EDR and firewall deployment', 'Hunt (no coverage yet), detection (standing rule) and block/watch (infrastructure decisions)', 'Tactical, operational and strategic products', 'Collection, processing and analysis'], answer: 1, explain: 'Routing is explicit and recorded: hunting what should be a rule re-searches weekly; standing rules for one-shot sweeps fill the registry with dead content.' },\n",
    58: "  { topic: 'Reporting', q: 'Which audience receives the operational intelligence report?', options: ['The board of directors', 'SOC/IR leads and detection engineering — the hunt, detection and control decision-makers', 'The general staff', 'External sharing partners'], answer: 1, explain: 'Three products, three consumers: tactical bulletin (SOC floor), operational report (leads/IR/DE), strategic brief (CISO/board). Each names its decision on page one.' },\n",
    59: "  { topic: 'Reporting', q: 'Why lead an intelligence product with the BLUF?', options: ['It shortens the writing time', 'Every reader finds their decision in the first screen, and the skeptic can audit evidence without leaving the page', 'It satisfies TLP requirements', 'It hides the confidence level'], answer: 1, explain: 'Executives and analysts share skim-reading behavior: judgment plus confidence up front, evidence quality inline, implications for THIS reader, watchpoints with owners.' },\n",
    62: "  { topic: 'Reporting', q: 'Which metric shows an intelligence product is actually used?', options: ['Open rate and distribution size', 'Decisions influenced and actions taken per product', 'Word count and publication cadence', 'Number of indicators attached'], answer: 1, explain: 'Measure use, not opens. The 4%-open-rate lesson generalized: decisions influenced and actions taken are the currency — the worked case logged one roadmap decision and two detections.' },\n",
}

# sanity: verify each target line contains the expected old fragment
expect = {
    16: "lifecycle stage do failing programs",
    46: "STIX relationship bundle",
    47: "TAXII provide",
    54: "three destinations",
    58: "Match the product",
    59: "BLUF-first",
    62: "open-rates",
}
for ln, frag in expect.items():
    if frag not in lines[ln - 1]:
        raise SystemExit(f"line {ln} does not contain expected fragment '{frag}': {lines[ln - 1][:90]}")

for ln, new in repl.items():
    lines[ln - 1] = new

with io.open(path, "w", encoding="utf-8") as f:
    f.writelines(lines)

print(f"replaced {len(repl)} lines in {path}")
