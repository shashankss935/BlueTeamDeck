#!/usr/bin/env bash
# Byte-verify the v223 transport parts from the public site against the pins.
set -u
BASE="https://btd-src-overlay-poth.zai-ai.site"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

declare -A EXPECTED=(
  [btd-v223-part-00]=4e782c069dfcc96abd0cd251045b81db693462d64a44545061a3cfe6f7237419
  [btd-v223-part-01]=e7e653494c23acd90eead4663dc9139987e45c8414adb5580f6da3d2374d287a
  [btd-v223-part-02]=550a0e72c0c42dd61e1795f71f63aa1a1a107d506692b14ca3dfc0167a0416de
  [btd-v223-part-03]=6293c758bf92fb38f9d21f3995e912adcb416c59a2e3ad80f74ed2b154afc88b
  [btd-v222-part-00]=f45e95de3eb50ee7fe2fba1c696ce8d0c30afbaf28e25bd6d883175a5a969e45
  [btd-v222-part-01]=8d565b08716733ef832d9758a9d22d5dfeb99a13e156e52d1bad63c78442721d
  [btd-v222-part-02]=42b61598f6ae3523460d8e44dd1a19580be1afd9c510ba1fa04e040211f2fee7
  [btd-v222-part-03]=37618a81f65e95e94dfb8c1b60b5252ce0f6b22906b43507bb1845abefdd0b49
)
V223_TAR=01812308da37e26a3d4c23950932b9bae1191e77cd4d75110e959884d00b8295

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

# concatenated v223 tar check
cat "$TMP"/btd-v223-part-* > "$TMP/v223.tar.gz"
tar_got=$(sha256sum "$TMP/v223.tar.gz" | cut -d' ' -f1)
if [ "$tar_got" = "$V223_TAR" ]; then
  echo "OK   concatenated v223 tar $(stat -c%s "$TMP/v223.tar.gz") B"
else
  echo "FAIL concatenated v223 tar got=$tar_got want=$V223_TAR"
  fail=1
fi

# index names the current generation
if curl -sL --max-time 30 "$BASE/" | grep -q "Current generation: v223"; then
  echo "OK   index names v223 as current generation"
else
  echo "FAIL index does not name v223"
  fail=1
fi

# the retired generation is gone (v221 dropped this generation; pins remain in-repo)
if [ "$(curl -sL -o /dev/null -w "%{http_code}" --max-time 30 "$BASE/btd-v221-part-00")" = "404" ]; then
  echo "OK   v221 parts dropped from the site (pins preserved in scripts/verify-v221-transport.sh)"
else
  echo "WARN v221 still served (not fatal)"
fi

[ "$fail" = "0" ] && echo "ALL-GREEN" || echo "FAILURES PRESENT"
exit $fail
