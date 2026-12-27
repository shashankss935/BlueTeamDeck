#!/bin/bash
# Compare ours(:2) vs theirs(:3) for each conflicted add/add file.
cd /home/z/my-project
for f in src/components/soc/workflow-board.tsx src/app/workflow/page.tsx src/components/soc/app-shell-loader.tsx; do
  echo "== $f"
  ours_sha=$(git rev-parse -q --verify ":2:$f" 2>/dev/null || echo none)
  theirs_sha=$(git rev-parse -q --verify ":3:$f" 2>/dev/null || echo none)
  echo "  ours=${ours_sha:0:12} ($(git cat-file -s "$ours_sha" 2>/dev/null || echo 0) bytes)  theirs=${theirs_sha:0:12} ($(git cat-file -s "$theirs_sha" 2>/dev/null || echo 0) bytes)"
  ours_only=$(git show ":2:$f" 2>/dev/null | sort -u | grep -vE '^\s*$' | comm -23 - <(git show ":3:$f" 2>/dev/null | sort -u | grep -vE '^\s*$') | wc -l)
  theirs_only=$(git show ":3:$f" 2>/dev/null | sort -u | grep -vE '^\s*$' | comm -13 - <(git show ":2:$f" 2>/dev/null | sort -u | grep -vE '^\s*$') | wc -l)
  echo "  unique-to-ours lines: $ours_only   unique-to-theirs lines: $theirs_only"
done
