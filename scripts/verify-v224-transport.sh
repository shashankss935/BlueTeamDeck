#!/usr/bin/env bash
# Byte-verify the v224 transport parts from the public site against the pins.
# RUN THIS after the v224 parts are uploaded to the transport site.
set -u
BASE="https://btd-src-overlay-poth.zai-ai.site"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

declare -A EXPECTED=(
  [btd-v224-part-00]=7db2756ed71f3ccfad3d345bc03c6c4ad01cc13fe68873a27a10d52bf3421ec1
  [btd-v224-part-01]=d1621dace1e18f651f6891f42caf50a2530e420d64a07a1f29765404545b429d
  [btd-v224-part-02]=1cb5b46c03e4c53802463fe5ffc1a26b928ea834774f447189c865e62a4eeb74
  [btd-v224-part-03]=21028441252e206518b361ba785733fd491d60a8426259feb2f1b6b7cf6c7729
  # rollback generation retained: v223 (AUTH WALL)
  [btd-v223-part-00]=4e782c069dfcc96abd0cd251045b81db693462d64a44545061a3cfe6f7237419
  [btd-v223-part-01]=e7e653494c23acd90eead4663dc9139987e45c8414adb5580f6da3d2374d287a
  [btd-v223-part-02]=550a0e72c0c42dd61e1795f71f63aa1a1a107d506692b14ca3dfc0167a0416de
  [btd-v223-part-03]=6293c758bf92fb38f9d21f3995e912adcb416c59a2e3ad80f74ed2b154afc88b
)
V224_TAR=832569f0b6f94ffb88301a06425c588361a4eaf003f42d920c34ae14b6307080

fail=0
for name in $(echo "${!EXPECTED[@]}" | tr ' ' '\n' | sort); do
  url="$BASE/$name"
  code=$(curl -sL -o "$TMP/$name" -w "%{http_code}" --max-time 120 "$url")
  if [ "$code" != "200" ]; then
    echo "FAIL $name HTTP=$code"
    fail=1
    continue
  fi
  got=$(sha256sum "$TMP/$name" | cut -d' ' -f1)
  want=${EXPECTED[$name]}
  size=$(stat -c%s "$TMP/$name")
  if [ "$got" = "$want" ]; then
    echo "OK   $name $size B"
  else
    echo "FAIL $name sha256 got=$got want=$want"
    fail=1
  fi
done

# concatenated v224 tar check
cat "$TMP"/btd-v224-part-* > "$TMP/v224.tar.gz"
gottar=$(sha256sum "$TMP/v224.tar.gz" | cut -d' ' -f1)
if [ "$gottar" = "$V224_TAR" ]; then
  echo "OK   concatenated v224 tar sha256 ($V224_TAR)"
  n=$(tar -tzf "$TMP/v224.tar.gz" | wc -l)
  echo "OK   tar lists $n entries (expect 1396)"
else
  echo "FAIL concatenated tar sha256 got=$gottar want=$V224_TAR"
  fail=1
fi

if [ "$fail" = "0" ]; then
  echo "ALL-GREEN: v224 transport byte-verified; v223 rollback retained."
else
  echo "FAILURES PRESENT — do not push the repin."
fi
exit $fail
