#!/usr/bin/env bash
# Re-stage the SHA-256-verified v209 payload from the transport site.
set -euo pipefail

BASE="https://btd-src-overlay-poth.zai-ai.site"
WORK="/home/z/my-project/overlay-v209"
STAGE="$WORK/stage"

mkdir -p "$WORK" "$STAGE"

declare -A PARTS=(
  [btd-v209-part-00]="1769f2192b4a927691102d5b1ff1aa466f22d11369e8f8730a1e01a992763b2a"
  [btd-v209-part-01]="4dc26f96a0cd175f44d755917cc2e13624dd2979c01a3b3491c5059e47caae51"
  [btd-v209-part-02]="8bed5e288f63a7ab1beedd7c578835a939c348b33169d819204d3a890f4e0695"
  [btd-v209-part-03]="9e9bbc84fe4f0d17fd54c90fc54e573def7fc9c45e29fff2e8bc4899f20fbbe4"
)
TAR_SHA="49e997a3557ee0a0fdd32e2f73e1672faaa81cb17b4e5e4232ebe22d4d7c93c3"

# Skip if already staged and verified
if [ -f "$WORK/.verified" ]; then
  echo "[restage] already verified at $STAGE"
  exit 0
fi

cd "$WORK"
for name in btd-v209-part-00 btd-v209-part-01 btd-v209-part-02 btd-v209-part-03; do
  if [ ! -f "$name" ]; then
    echo "[restage] downloading $name ..."
    curl -fsSL --retry 3 -o "$name" "$BASE/$name"
  fi
  got=$(sha256sum "$name" | awk '{print $1}')
  want="${PARTS[$name]}"
  if [ "$got" != "$want" ]; then
    echo "[restage] FATAL: $name sha mismatch: got=$got want=$want" >&2
    exit 1
  fi
  echo "[restage] $name sha256 OK"
done

cat btd-v209-part-00 btd-v209-part-01 btd-v209-part-02 btd-v209-part-03 > overlay-v209.tar.gz
got=$(sha256sum overlay-v209.tar.gz | awk '{print $1}')
if [ "$got" != "$TAR_SHA" ]; then
  echo "[restage] FATAL: tar sha mismatch: got=$got want=$TAR_SHA" >&2
  exit 1
fi
echo "[restage] tar sha256 OK ($(stat -c%s overlay-v209.tar.gz) bytes)"

tar -xzf overlay-v209.tar.gz -C "$STAGE"
touch "$WORK/.verified"
echo "[restage] extracted to $STAGE"
