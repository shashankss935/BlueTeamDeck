#!/usr/bin/env bash
# Check candidate source URLs for CTI-401 upgrade file (HEAD/status only).
urls=(
  "https://www.microsoft.com/en-us/security/blog/2025/05/21/lumma-stealer-available-as-a-service-disruption-operation-disrupts-the-cybercrime-as-a-service-model/"
  "https://www.europol.europa.eu/media-press/newsroom/news/lumma-malware-disrupted-in-international-cybercrime-operation"
  "https://www.trendmicro.com/en_us/research/25/g/lumma-stealer-resurfaces-post-takedown.html"
  "https://eucrim.eu/news/operation-endgame-strikes-again/"
  "https://operation-endgame.com/"
  "https://www.spamhaus.org/news/article/operation-endgame-data/"
  "https://blog.checkpoint.com/research/q2-2025-global-cyber-attack-report-trends-and-insights/"
  "https://flare.io/learn/resources/blog/stealer-logs-for-sale/"
  "https://flare.io/glossary/stealer-log/"
  "https://cloud.google.com/blog/topics/threat-intelligence/good-generative-ai-multifaceted-threat"
  "https://cloud.google.com/blog/topics/threat-intelligence/adversarial-misuse-generative-ai"
  "https://cloud.google.com/ai-threat-tracker"
  "https://attack.mitre.org/"
  "https://github.com/mitre-attack/attack-stix-data/releases/tag/attack-18.0"
  "https://attack.mitre.org/resources/updates/updates-october-2025/"
)
for u in "${urls[@]}"; do
  code=$(curl -s -o /dev/null -w "%{http_code}" -L --max-time 25 -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126 Safari/537.36" "$u")
  echo "$code  $u"
done
