#!/usr/bin/env python3
"""Verify the cert topic-map keys match the catalog's slugified domain names."""
import re

catalog = open('/home/z/my-project/src/lib/soc/academy-cert-catalog.ts').read()
readiness = open('/home/z/my-project/src/lib/soc/academy-cert-readiness.ts').read()

# extract per-cert: readiness source + domains
certs = re.findall(r"\{\s*slug: '([^']+)'[\s\S]*?readiness: \{ source: '([^']+)', level: '[^']*' \}", catalog)
# domain names per cert block
blocks = re.findall(r"slug: '([^']+)'[\s\S]*?domains: \[(.*?)\]\s*,\s*\n\s*readiness", catalog, re.S)
# topic-map keys per source
map_blocks = dict(re.findall(r"(easy|medium|hard|wire|cloud|det|cti): \{(.*?)\n  \},", readiness, re.S))
keys_by_source = {}
for src, body in map_blocks.items():
    keys_by_source[src] = set(re.findall(r"'([a-z0-9-]+)':", body))

total_missing = 0
for slug, src in certs:
    # find this cert's domains
    m = re.search(r"slug: '" + slug + r"'[\s\S]*?domains: \[(.*?)\]\s*,\s*\n\s*readiness", catalog, re.S)
    domains = re.findall(r"name: '([^']+)'", m.group(1))
    missing = []
    for d in domains:
        key = re.sub(r'[^a-z0-9]+', '-', d.lower()).strip('-')
        if key not in keys_by_source.get(src, set()):
            missing.append((d, key))
    if missing:
        total_missing += len(missing)
        print(f"{slug} ({src}): {len(missing)} domain keys unmatched:")
        for d, k in missing:
            print(f"   '{d}' -> '{k}'")

print(f"\nTOTAL unmatched domain keys: {total_missing}")
