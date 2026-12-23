#!/usr/bin/env bash
# Byte-verify the v221 transport parts from the public site against PINS.md.
set -u
BASE="https://btd-src-overlay-poth.zai-ai.site"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

declare -A EXPECTED=(
  [btd-v221-part-00]=00680d31dbda43ecf522b4f72c33115879d8a9da3253edfef1e3edb932358a2d
  [btd-v221-part-01]=ec631429f5fa0e9c4331322824f03ad97bbefa339e007eb7cc9764a34f19622d
  [btd-v221-part-02]=e30ded82afa9942865abfebe3b909772cb0f38afe141f798e0ad66b1687d204c
  [btd-v221-part-03]=1c70a4ed78b4f8fce09c1a31b28bba1abf699c32bcca6052da0618bd019aa9af
  [btd-v220-part-00]=b4c460d75b4dcea6708d205722411a23dbbb9b141dc6fba2980e3ee73c57e03b
  [btd-v220-part-01]=bf3913fe7a56a29f54f44ef66226c37826940d848949d1ab1f72e08a3f5263ed
  [btd-v220-part-02]=b4e9d6cfe60e7a661814210dc3aa143b2d853568d265a52508ee9be58f0876b7
  [btd-v220-part-03]=16619b189580d07e027812024573f5671ab4e36673af6eb9b32784eb89aff127
  [btd-v220-part-04]=2ddd47cff6f68dbb0eb7d9b6ea0afbca08b7ef49e803552006dfcb9614def4a0
  [btd-v220-part-05]=c58dd463d99f364c419c3ca1cda3871e1bf5527039e0b14f788442adf8a82f65
  [btd-v220-part-06]=ec43b1c716f5d377566123caf171e070d9e6fb7ce5bcadd7a2b49c92b0e1d452
)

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

# Also verify the concatenated v221 tar hash
cat "$TMP"/btd-v221-part-0[0-3] > "$TMP/tar"
targot=$(sha256sum "$TMP/tar" | cut -d' ' -f1)
tarwant=96ad9be3d63af291ae78463e261dfba36f91f346b0386028eefc9b70b3566d7a
if [ "$targot" = "$tarwant" ]; then
  echo "OK   concatenated v221 tar sha256 matches"
else
  echo "FAIL concatenated tar got=$targot want=$tarwant"
  fail=1
fi

# Index generation check
gen=$(curl -s --max-time 30 "$BASE/" | grep -o 'Current generation: v221' | head -1)
if [ -n "$gen" ]; then
  echo "OK   index says v221 current"
else
  echo "FAIL index does not advertise v221"
  fail=1
fi

echo "===RESULT: $([ $fail -eq 0 ] && echo ALL-GREEN || echo FAILURES) ==="
exit $fail
