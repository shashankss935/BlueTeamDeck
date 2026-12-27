#!/bin/bash
# Per-file transcription-risk profile: backslash bytes, trailing-space
# lines, tab lines, blank-run seams, non-ASCII glyph counts, trailing bytes.
cd /home/z/my-project
while read -r f; do
  [ -f "$f" ] || continue
  bs=$(python3 -c "print(open('$f','rb').read().count(b'\x5c'))")
  ts=$(grep -cE ' +$' "$f" || true)
  tb=$(python3 -c "print(open('$f','rb').read().count(b'\x09'))")
  ua=$(python3 -c "
import re
d=open('$f',encoding='utf-8',errors='replace').read()
print(len(re.findall(r'[^\x00-\x7f]',d)))")
  sz=$(wc -c < "$f")
  ln=$(wc -l < "$f")
  mx=$(awk '{ if (length($0) > m) m = length($0) } END { print m+0 }' "$f")
  printf "%6s B %5s L max=%-4s bs=%-4s tspace=%-3s tabs=%-3s uni=%-5s  %s\n" "$sz" "$ln" "$mx" "$bs" "$ts" "$tb" "$ua" "$f"
done < <(cat /tmp/delta_modified.txt /tmp/delta_new.txt | cut -f1 | sort)
