#!/usr/bin/env bash
# Byte-verify the v220 transport parts from the public site against PINS.md.
set -u
BASE="https://btd-src-overlay-poth.zai-ai.site"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

declare -A EXPECTED=(
  [btd-v220-part-00]=b4c460d75b4dcea6708d205722411a23dbbb9b141dc6fba2980e3ee73c57e03b
  [btd-v220-part-01]=bf3913fe7a56a29f54f44ef66226c37826940d848949d1ab1f72e08a3f5263ed
  [btd-v220-part-02]=b4e9d6cfe60e7a661814210dc3aa143b2d853568d265a52508ee9be58f0876b7
  [btd-v220-part-03]=16619b189580d07e027812024573f5671ab4e36673af6eb9b32784eb89aff127
  [btd-v220-part-04]=2ddd47cff6f68dbb0eb7d9b6ea0afbca08b7ef49e803552006dfcb9614def4a0
  [btd-v220-part-05]=c58dd463d99f364c419c3ca1cda3871e1bf5527039e0b14f788442adf8a82f65
  [btd-v220-part-06]=ec43b1c716f5d377566123caf171e070d9e6fb7ce5bcadd7a2b49c92b0e1d452
  [btd-v219-part-00]=0e99be8d36e61135549741880ad8b2f04abf54ddefa3804e140ca5cd97a3d25d
  [btd-v219-part-01]=420adcffbc65eecbe7d6d60c2d10b10975b00ad8125f32f889b35942b57ea54a
  [btd-v219-part-02]=9c500e37e21d920282b05b98ea94b9172fb48331e9ab8127af82ab1706fb9f9b
  [btd-v219-part-03]=af4a04326340cb3a962f46b3cb0a5ea543cb1d64a4c7a406fc5b8d6720067f7c
  [btd-v219-part-04]=6f9f8fc768077ba63b56f2624445408c14e2dc46c2a21d7295fe3a08e1d970af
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

# Also verify the concatenated v220 tar hash
cat "$TMP"/btd-v220-part-0[0-6] > "$TMP/tar"
targot=$(sha256sum "$TMP/tar" | cut -d' ' -f1)
tarwant=a754ae560139e878436b833a34d4832d3f409ea506fe5f9f16edf0b67d7627cc
if [ "$targot" = "$tarwant" ]; then
  echo "OK   concatenated v220 tar sha256 matches"
else
  echo "FAIL concatenated tar got=$targot want=$tarwant"
  fail=1
fi

# Index generation check
gen=$(curl -s --max-time 30 "$BASE/" | grep -o 'Current generation: v220' | head -1)
if [ -n "$gen" ]; then
  echo "OK   index says v220 current"
else
  echo "FAIL index does not advertise v220"
  fail=1
fi

echo "===RESULT: $([ $fail -eq 0 ] && echo ALL-GREEN || echo FAILURES) ==="
exit $fail
