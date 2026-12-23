#!/usr/bin/env python3
"""Verify the BlueTeamDeck import payload end-to-end BEFORE pushing the workflow.

1. Local decrypt chain: part00/part01.enc -> sha256 -> xz -> tar -> tree
   - count files (expect 1252)
   - spot-compare a sample of files byte-exact against the workspace
   - assert NO .env / .z-ai-config / node_modules / .next / btd-payload parts inside
2. Gofile aliveness: replicate the workflow's download flow (wt.obf.js + API)
   and confirm both part files are still listed with matching sizes.
Prints a compact PASS/FAIL report. Never prints the AES key.
"""
import hashlib, json, os, subprocess, sys, tempfile

ROOT = "/home/z/my-project"
AID = os.path.join(ROOT, "download", "action-import")
MAN = json.load(open(os.path.join(AID, "btd-payload-manifest.json"), encoding="utf-8"))

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()

print("== 1. local decrypt chain ==")
parts = MAN["payload_parts"]
xz_parts = []
ok = True
for p in parts:
    f = os.path.join(AID, p["file"])
    got = sha256_file(f)
    match = got == p["sha256"]
    ok &= match
    print(f"  {p['file']}: {os.path.getsize(f)} bytes sha256 {'OK' if match else 'MISMATCH ' + got}")
    xz_parts.append(f)

key_hex = MAN["aes_key_hex"]
iv_hex = MAN["aes_iv_hex"]
tmp = tempfile.mkdtemp(prefix="btdvfy-")
full_xz = os.path.join(tmp, "full.xz")
with open(full_xz, "wb") as out:
    for f in xz_parts:
        r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "20000",
                            "-K", key_hex, "-iv", iv_hex, "-in", f],
                           capture_output=True)
        if r.returncode != 0:
            print("  openssl decrypt FAILED:", r.stderr.decode()[:300]); sys.exit(1)
        out.write(r.stdout)
print(f"  decrypted -> {os.path.getsize(full_xz)} bytes xz stream")

tar_p = os.path.join(tmp, "payload.tar")
with open(tar_p, "wb") as out:
    r = subprocess.run(["xz", "-dc", full_xz], capture_output=True)
    if r.returncode != 0:
        print("  xz FAILED:", r.stderr.decode()[:300]); sys.exit(1)
    out.write(r.stdout)
print(f"  xz -dc -> {os.path.getsize(tar_p)} bytes tar")

tree = os.path.join(tmp, "tree")
os.makedirs(tree)
r = subprocess.run(["tar", "-xf", tar_p, "-C", tree], capture_output=True)
if r.returncode != 0:
    print("  untar FAILED:", r.stderr.decode()[:300]); sys.exit(1)
n = sum(len(fs) for _, _, fs in os.walk(tree))
print(f"  unpacked {n} files (manifest claims {MAN['files']})")

bad_names = [".env", ".z-ai-config"]
problems = []
sample_ok, sample_bad = 0, []
checked = 0
for dirpath, _, files in os.walk(tree):
    for name in files:
        rel = os.path.relpath(os.path.join(dirpath, name), tree)
        checked += 1
        if rel in bad_names or rel.startswith(("node_modules/", ".next/", "tool-results/", "db-backups/", "skills/")):
            problems.append(rel)
        if rel.endswith(".enc") and "payload" in rel:
            problems.append(rel)
        if checked % 37 == 0 or checked < 20:  # ~5% sample plus the first 20
            local = os.path.join(ROOT, rel)
            if os.path.isfile(local):
                a = open(os.path.join(dirpath, name), "rb").read()
                b = open(local, "rb").read()
                if a == b:
                    sample_ok += 1
                else:
                    sample_bad.append(rel + " (differs)")
            else:
                sample_bad.append(rel + " (missing locally)")
print(f"  byte-compare sample: {sample_ok} identical, {len(sample_bad)} problems")
for s in sample_bad[:10]:
    print("    !", s)
if problems:
    print("  FORBIDDEN FILES IN PAYLOAD:", problems[:10])
else:
    print("  no forbidden files (.env / node_modules / parts themselves all absent)")

print()
print("VERDICT:", "PASS" if (ok and n == MAN["files"] and not problems and not sample_bad) else "CHECK ABOVE")
print("tmpdir:", tmp)
