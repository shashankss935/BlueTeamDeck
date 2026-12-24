#!/usr/bin/env bash
# Byte-verify the v224 transport parts from the public site against the pins.
# RUN THIS after the v224 parts are uploaded to the transport site.
set -u
BASE="https://btd-src-overlay-poth.zai-ai.site"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

declare -A EXPECTED=(
  [btd-v224-part-00]=2fdaccc0814af319aa9cd269e44596e162698537ada5748eb3d87571494b2ab4
  [btd-v224-part-01]=e98e5c29f6335b08ac3b1b233cdf03daef44919b242199e0b8e80785b0872137
  [btd-v224-part-02]=b02763dd483828937f5a35c26705215849154daefc917e8253d009506cd0ccd3
  [btd-v224-part-03]=564ab48876c2521d47ab518709bad12083a4e42cb40902e420fae883437079ea
  # rollback generation retained: v223 (AUTH WALL)
  [btd-v223-part-00]=4e782c069dfcc96abd0cd251045b81db693462d64a44545061a3cfe6f7237419
  [btd-v223-part-01]=e7e653494c23acd90eead4663dc9139987e45c8414adb5580f6da3d2374d287a
  [btd-v223-part-02]=550a0e72c0c42dd61e1795f71f63aa1a1a107d506692b14ca3dfc0167a0416de
  [btd-v223-part-03]=6293c758bf92fb38f9d21f3995e912adcb416c59a2e3ad80f74ed2b154afc88b
)
V224_TAR=0789a5997796ac18688785f1a6c95ef68b3d0a517c64c4ce55caceb5af148c82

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
  echo "OK   tar lists $n entries (expect 1400)"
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
