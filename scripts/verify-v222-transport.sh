#!/usr/bin/env bash
# Byte-verify the v222 transport parts from the public site against PINS.md.
set -u
BASE="https://btd-src-overlay-poth.zai-ai.site"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

declare -A EXPECTED=(
  [btd-v222-part-00]=f45e95de3eb50ee7fe2fba1c696ce8d0c30afbaf28e25bd6d883175a5a969e45
  [btd-v222-part-01]=8d565b08716733ef832d9758a9d22d5dfeb99a13e156e52d1bad63c78442721d
  [btd-v222-part-02]=42b61598f6ae3523460d8e44dd1a19580be1afd9c510ba1fa04e040211f2fee7
  [btd-v222-part-03]=37618a81f65e95e94dfb8c1b60b5252ce0f6b22906b43507bb1845abefdd0b49
  [btd-v221-part-00]=00680d31dbda43ecf522b4f72c33115879d8a9da3253edfef1e3edb932358a2d
  [btd-v221-part-01]=ec631429f5fa0e9c4331322824f03ad97bbefa339e007eb7cc9764a34f19622d
  [btd-v221-part-02]=e30ded82afa9942865abfebe3b909772cb0f38afe141f798e0ad66b1687d204c
  [btd-v221-part-03]=1c70a4ed78b4f8fce09c1a31b28bba1abf699c32bcca6052da0618bd019aa9af
)
V222_TAR=3996e711f13eaa8bc7875c97bc634ee4a3fbfc673860318644d9d1ce0c3ddc27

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

# concatenated v222 tar check
cat "$TMP"/btd-v222-part-* > "$TMP/v222.tar.gz"
tar_got=$(sha256sum "$TMP/v222.tar.gz" | cut -d' ' -f1)
if [ "$tar_got" = "$V222_TAR" ]; then
  echo "OK   concatenated v222 tar $(stat -c%s "$TMP/v222.tar.gz") B"
else
  echo "FAIL concatenated v222 tar got=$tar_got want=$V222_TAR"
  fail=1
fi

# index names the current generation
if curl -sL --max-time 30 "$BASE/" | grep -q "Current generation: v222"; then
  echo "OK   index names v222 as current generation"
else
  echo "FAIL index does not name v222"
  fail=1
fi

[ "$fail" = "0" ] && echo "ALL-GREEN" || echo "FAILURES PRESENT"
exit $fail
