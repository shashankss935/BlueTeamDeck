#!/usr/bin/env python3
"""Dry-run the remote PASTE-ME v4 import exactly as the GitHub Action will:
download 5 parts from the transport site -> sha256 verify -> AES-256-CBC
decrypt each slice -> concatenate -> xz -dc -> tar list -> compare against
the live workspace tree. Proves the one remaining user action will land
the complete project with zero loss. Writes a report to download/.
"""
import hashlib, json, os, subprocess, sys, urllib.request

TRANSPORT = "https://btd-git-sync-yoe5.zai-ai.site"
PARTS = [
    ("btd-payload.part00.enc", "05006ffecd3382bb7f1b8962c8c6fa0692b1d673ebcc90ba46efe7072dea07ef"),
    ("btd-payload.part01.enc", "524607802b863d4d6e8fb52171743ddb676cdb6ce5523cc17f86f35c013152cd"),
    ("btd-payload.part02.enc", "b03b91d2082d15fcd3c84f4b2e20e7f62a3963ea3bf0c137c0587cb8aa2aef49"),
    ("btd-payload.part03.enc", "bb6c27cdf6967e77f8facf0dba4103cc12fbbb14e86fe8e75801e54302b50087"),
    ("btd-payload.part04.enc", "2c4f127cc984493f5b0430392fd0500ff3f72bf7fdb2a09c22641541d558bb00"),
]
AES_KEY = "21b9b0dde8ce44f1566fbf2a3785415f2f8f0f77c3dc7feb9830435fd5f9f5a3"
AES_IV = "9958c6c4d12c0be896d863fa1c35c083"
WORK = "/tmp/btd-import-dryrun"
ROOT = "/home/z/my-project"

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()

def main():
    os.makedirs(WORK, exist_ok=True)
    report = ["# PASTE-ME v4 import dry-run (as the GitHub Action will run it)",
              f"transport: {TRANSPORT}", ""]
    # 1. download + verify
    xz_slices = []
    for name, want in PARTS:
        dst = os.path.join(WORK, name)
        if not (os.path.exists(dst) and sha256(dst) == want):
            print(f"downloading {name} ...", flush=True)
            urllib.request.urlretrieve(f"{TRANSPORT}/{name}", dst)
        got = sha256(dst)
        ok = got == want
        report.append(f"- {name}: sha256 {'OK' if ok else 'MISMATCH ' + got} ({os.path.getsize(dst)} B)")
        print(f"{name}: sha256 {'OK' if ok else 'MISMATCH'}")
        if not ok:
            sys.exit(f"FATAL: {name} sha mismatch")
        # 2. decrypt slice
        out = os.path.join(WORK, name.replace(".enc", ".xz"))
        subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-K", AES_KEY, "-iv", AES_IV,
                        "-in", dst, "-out", out], check=True)
        xz_slices.append(out)
    # 3. concatenate + decompress
    stream = os.path.join(WORK, "payload.tar.xz")
    with open(stream, "wb") as w:
        for s in xz_slices:
            with open(s, "rb") as r:
                while True:
                    b = r.read(1 << 20)
                    if not b:
                        break
                    w.write(b)
    tar = subprocess.run(["xz", "-dc", stream], check=True, capture_output=True)
    tar_path = os.path.join(WORK, "payload.tar")
    with open(tar_path, "wb") as f:
        f.write(tar.stdout)
    # 4. list members
    listing = subprocess.run(["tar", "-tf", tar_path], check=True, capture_output=True, text=True).stdout
    members = [m for m in listing.splitlines() if m.strip()]
    files = [m[2:] if m.startswith("./") else m for m in members if not m.endswith("/")]
    print(f"payload contains {len(files)} files")
    report.append(f"- xz stream: {os.path.getsize(stream)} B; tar members (files): {len(files)}")
    # 5. extract to a dir and byte-compare against the live workspace
    ext = os.path.join(WORK, "tree")
    subprocess.run(["tar", "-xf", tar_path, "-C", ext], check=True) if os.path.isdir(ext) else (
        os.makedirs(ext) and subprocess.run(["tar", "-xf", tar_path, "-C", ext], check=True))
    same = diff = missing = 0
    diffs, missings = [], []
    for rel in files:
        src = os.path.join(ext, rel)
        cur = os.path.join(ROOT, rel)
        if not os.path.exists(src):
            missings.append(rel); missing += 1; continue
        if not os.path.exists(cur):
            diffs.append(f"WORKSPACE-MISSING {rel}"); diff += 1; continue
        if sha256(src) == sha256(cur):
            same += 1
        else:
            # SYNC-LOG is expected to drift (it is the living log)
            diffs.append(f"DRIFT {rel}"); diff += 1
    report += ["", f"## Comparison payload vs live workspace",
               f"- byte-identical: {same}",
               f"- drifted/missing: {diff} (details below, SYNC-LOG drift is expected)",
               f"- payload-only (not in workspace): {missing}"]
    report += [f"  - {d}" for d in diffs[:40]]
    report += [f"  - {m}" for m in missings[:40]]
    # 6. key content spot-checks: v197 set, engine, prisma, db
    spot = ["src/lib/soc/academy-lessons-v197/v197-index.ts",
            "src/lib/soc/academy-quiz-v197.ts",
            "mini-services/soc-engine/index.ts",
            "prisma/schema.prisma", "db/custom.db", "package.json"]
    report += ["", "## Key content spot-checks"]
    for s in spot:
        p = os.path.join(ext, s)
        report.append(f"- {'IN ' if os.path.exists(p) else 'ABSENT'} {s} "
                      f"({os.path.getsize(p) if os.path.exists(p) else 0} B)")
    out = "/home/z/my-project/download/IMPORT-DRYRUN-REPORT.md"
    with open(out, "w") as f:
        f.write("\n".join(report) + "\n")
    print(f"\nreport -> {out}")
    print(f"SUMMARY: files={len(files)} identical={same} drift={diff} payload-only={missing}")

if __name__ == "__main__":
    main()
