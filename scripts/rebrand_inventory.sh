#!/usr/bin/env bash
# v87 rebrand inventory — every user-visible brand string, grouped by surface.
# Pure read-only reporting: counts per file for each brand variant.
set -u
cd /home/z/my-project

echo "=== A. UI string variants (src/) ==="
for pat in 'TRACERION' 'TRACERION' 'Cyber Shield' 'TRACERION' 'Cyber Range' 'cyber range' 'tracerion'; do
  n=$(grep -rniF "$pat" src --include='*.ts' --include='*.tsx' -l 2>/dev/null | wc -l)
  c=$(grep -rniF "$pat" src --include='*.ts' --include='*.tsx' 2>/dev/null | wc -l)
  echo "  $pat: $c hits / $n files"
done

echo
echo "=== B. exact case variants in src/ ==="
grep -rhoiE "cyber[ _-]?range( SOC)?|cyber[ _-]?shield" src --include='*.ts' --include='*.tsx' 2>/dev/null | sort | uniq -c | sort -rn

echo
echo "=== C. localStorage / sessionStorage / cookie / DB keys using brand ==="
grep -rniE "local[Ss]torage|session[Ss]torage|document\.cookie" src --include='*.ts' --include='*.tsx' -l 2>/dev/null | while read -r f; do
  grep -nH -iE "cyber(range|shield)" "$f" | grep -iE "storage|cookie" && echo "  ^^ in $f"
done
echo "(done keys)"

echo
echo "=== D. engine / mini-services / scripts / tests ==="
for d in mini-services scripts tests prisma db; do
  c=$(grep -rniE "cyber(range|shield)" "$d" 2>/dev/null | wc -l)
  echo "  $d: $c hits"
done

echo
echo "=== E. public/ legacy html + docs ==="
grep -c "TRACERION" public/tracerion-soc-simulator.html 2>/dev/null
ls docs/ 2>/dev/null | head -20
grep -rliE "cyber(range|shield)" docs README* RUN-LOCALLY.md 2>/dev/null
echo
echo "=== F. metadata / OG in layout ==="
grep -n "title\|siteName\|icon" src/app/layout.tsx | head -10
