#!/usr/bin/env bash
# Final verification of the 12 chosen source URLs for cti-401.ts.
urls=(
  "https://www.microsoft.com/en-us/security/blog/2025/05/21/lumma-stealer-breaking-down-the-delivery-techniques-and-capabilities-of-a-prolific-infostealer"
  "https://blogs.microsoft.com/on-the-issues/2025/05/21/microsoft-leads-global-action-against-favored-cybercrime-tool"
  "https://www.europol.europa.eu/media-press/newsroom/news/europol-and-microsoft-disrupt-world%E2%80%99s-largest-infostealer-lumma"
  "https://www.trendmicro.com/en/research/25/g/lumma-stealer-returns.html"
  "https://eucrim.eu/news/operation-endgame-targets-initial-access-malware"
  "https://www.europol.europa.eu/media-press/newsroom/news/operation-endgame-strikes-again-ransomware-kill-chain-broken-its-source"
  "https://www.spamhaus.org/endgame-3"
  "https://operation-endgame.com/"
  "https://research.checkpoint.com/2025/the-state-of-ransomware-q2-2025"
  "https://flare.io/glossary/stealer-logs"
  "https://cloud.google.com/blog/topics/threat-intelligence/adversarial-misuse-generative-ai"
  "https://attack.mitre.org/resources/updates/updates-october-2025/"
)
for u in "${urls[@]}"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" -L --max-time 25 -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126 Safari/537.36" "$u")
  echo "$code  $u"
done
