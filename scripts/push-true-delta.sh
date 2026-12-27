#!/bin/bash
# Clean true-content delta: local blob SHA vs origin/main blob SHA per file.
cd /home/z/my-project
: > /tmp/delta_modified.txt   # exists on remote, content differs
: > /tmp/delta_new.txt        # does not exist on remote at all
: > /tmp/delta_synced.txt     # content identical (mode-only or synced)
while read -r f; do
  [ -n "$f" ] || continue
  [ -f "$f" ] || { echo "LOCALLY-MISSING: $f"; continue; }
  local_sha=$(git hash-object "$f")
  remote_sha=$(git rev-parse -q --verify "origin/main:$f" 2>/dev/null)
  if [ -z "$remote_sha" ]; then
    echo "$f    $(du -k "$f" | cut -f1)" >> /tmp/delta_new.txt
  elif [ "$local_sha" != "$remote_sha" ]; then
    echo "$f    $(du -k "$f" | cut -f1)" >> /tmp/delta_modified.txt
  else
    echo "$f" >> /tmp/delta_synced.txt
  fi
done < /tmp/unpushed-files.txt
echo "MODIFIED=$(wc -l < /tmp/delta_modified.txt)  NEW=$(wc -l < /tmp/delta_new.txt)  SYNCED=$(wc -l < /tmp/delta_synced.txt)"
echo "=== NEW ON REMOTE ==="
cat /tmp/delta_new.txt
