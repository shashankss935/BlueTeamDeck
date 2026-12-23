#!/bin/bash
# Check that the gofile-hosted payload parts are still alive, using the same
# flow the workflow runner will use (wt.obf.js website token + contents API).
set -uo pipefail
GOFILE_API="https://api.gofile.io"
declare -A F=( [P0_FOLDER]="80f78f87-0479-4772-ab35-9b3837b9994d" [P0_TOKEN]="wiZ4p7NN4bYCVELTZ0D31wItFZ5u3ow7" [P1_FOLDER]="eb350c8b-8bf7-4c04-a280-e8c319337943" [P1_TOKEN]="hiZGl0fCOmHEDSMFuHynypvSFnNuIF9N" )
cd /tmp || exit 1
curl -fsSL --max-time 30 "https://gofile.io/js/wt.obf.js" -o wt.obf.js || { echo "GOFAIL: cannot fetch wt.obf.js"; exit 1; }
cat > genwt.js <<'EOF'
const fs = require('fs');
let src = fs.readFileSync('wt.obf.js', 'utf8');
const fn = new Function('process', src + `
try { if (typeof generateWT === 'function') {
  process.stdout.write(String(generateWT(process.argv[1] || '')));
} } catch (e) { process.stderr.write(e.message); process.exit(1); }`);
fn(process);
EOF
for P in P0 P1; do
  DIR="${F[${P}_FOLDER]}"; TOKEN="${F[${P}_TOKEN]}"
  WT=$(node genwt.js "$TOKEN") || { echo "GOFAIL: wt gen $P"; exit 1; }
  RESP=$(curl -fsSL --max-time 30 -H "Authorization: Bearer $TOKEN" -H "X-Website-Token: $WT" -H "X-BL: en-US" -H "Origin: https://gofile.io" "$GOFILE_API/contents/$DIR?page=1&pageSize=100&sortField=name&sortDirection=1&wt=$WT" 2>/dev/null) || { echo "GOFAIL: api listing $P (curl)"; continue; }
  echo "$RESP" > "gf-${P}.json"
  node -e '
    const d = JSON.parse(require("fs").readFileSync("gf-'"$P"'.json","utf8"));
    const files = [];
    (function walk(o){ if(!o||typeof o!=="object") return; for (const k of Object.keys(o)) {
      if (o[k] && typeof o[k] === "object") { if (o[k].name && o[k].size) files.push(o[k].name+" "+o[k].size); walk(o[k]); }
    }})(d);
    console.log("'"$P"' status=" + (d.status||"?") + " files=[" + files.join(", ") + "]");' || echo "$P: parse failed (status field: $(head -c 200 gf-$P.json))"
done
