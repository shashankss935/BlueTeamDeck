#!/usr/bin/env python3
"""v5 web-import kit: re-split the fresh (2026-12-18) payload xz stream into
AES-encrypted parts of <= ~20 MiB each (GitHub web-upload limit is 25 MB/file;
transport-site upload wants comfortable slices too).

Inputs:  download/action-import/btd-payload.partNN.enc + btd-payload-manifest.json
Outputs (under /home/z/my-project/download/web-import/):
  btd-payload.part00..NN.enc   parts (~19-20 MiB each, same key/iv)
  MANIFEST.json                part sha256s + slice sizes (NO key material)

Verification before writing the manifest:
  - source part sha256 vs manifest
  - each new part decrypts back to its exact slice; cat(slices) == xz stream
  - tar unpacked; unpack count == manifest file count
  - all payload files byte-compared against the live workspace
    (small drift expected only for files modified while the build ran,
    e.g. db/custom.db, download/SYNC-LOG.md)
"""
import hashlib, json, os, shutil, subprocess, sys, tempfile

ROOT = "/home/z/my-project"
SRC = os.path.join(ROOT, "download", "action-import")
OUT = os.path.join(ROOT, "download", "web-import")
MAN = json.load(open(os.path.join(SRC, "btd-payload-manifest.json"), encoding="utf-8"))
KEY, IV = MAN["aes_key_hex"], MAN["aes_iv_hex"]
SLICE_MAX = 20 * 1024 * 1024


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, **kw)
    if r.returncode != 0:
        print("CMD FAILED:", " ".join(cmd))
        print(r.stderr.decode(errors="replace")[:1500]); sys.exit(1)
    return r


# 1) verify + reassemble the source xz stream
full = b""
for part in MAN["payload_parts"]:
    p = os.path.join(SRC, part["file"])
    got = sha256_file(p)
    assert got == part["sha256"], "source part sha mismatch: %s" % part["file"]
    r = run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "20000",
             "-K", KEY, "-iv", IV, "-in", p])
    full += r.stdout
    print("source %s: sha256 OK, +%d bytes" % (part["file"], len(r.stdout)))
print("xz stream: %d bytes" % len(full))

# 2) split into NSLICE slices of <= SLICE_MAX and encrypt each
NSLICE = -(-len(full) // SLICE_MAX)
size = -(-len(full) // NSLICE)
assert size <= 25 * 1024 * 1024, "slice too big for web upload"
os.makedirs(OUT, exist_ok=True)
for fn in os.listdir(OUT):
    if fn.endswith(".enc"):
        os.remove(os.path.join(OUT, fn))
parts_meta = []
for i in range(NSLICE):
    slice_i = full[i * size:(i + 1) * size]
    if not slice_i:
        break
    name = "btd-payload.part%02d.enc" % i
    tmp_slice = os.path.join(OUT, ".slice.tmp")
    open(tmp_slice, "wb").write(slice_i)
    dst = os.path.join(OUT, name)
    run(["openssl", "enc", "-aes-256-cbc", "-pbkdf2", "-iter", "20000",
         "-K", KEY, "-iv", IV, "-in", tmp_slice, "-out", dst])
    r = run(["openssl", "enc", "-d", "-aes-256-cbc", "-pbkdf2", "-iter", "20000",
             "-K", KEY, "-iv", IV, "-in", dst])
    assert r.stdout == slice_i, "round-trip mismatch on %s" % name
    parts_meta.append({"file": name, "sha256": sha256_file(dst),
                       "bytes": os.path.getsize(dst), "slice_bytes": len(slice_i)})
    print("built %s: %.2f MiB, round-trip OK" % (name, os.path.getsize(dst) / 1048576.0))
os.remove(tmp_slice)

# 3) unpack the stream and byte-compare ALL files against the workspace
tmp = tempfile.mkdtemp(prefix="btdweb5-")
tar = os.path.join(tmp, "p.tar")
xz_path = os.path.join(tmp, "p.tar.xz")
open(xz_path, "wb").write(full)
open(tar, "wb").write(run(["xz", "-dc", xz_path]).stdout)
tree = os.path.join(tmp, "tree")
os.makedirs(tree)
run(["tar", "-xf", tar, "-C", tree])
nfiles = sum(len(fs) for _, _, fs in os.walk(tree))
print("unpacked: %d files" % nfiles)
assert nfiles == MAN["files"], "unpack count != manifest (%d)" % MAN["files"]

match = drift = missing = 0
drift_list = []
for dirpath, _, fs in os.walk(tree):
    for fn in fs:
        rel = os.path.relpath(os.path.join(dirpath, fn), tree)
        w = os.path.join(ROOT, rel)
        if not os.path.isfile(w):
            missing += 1; drift_list.append(("missing", rel)); continue
        if open(os.path.join(dirpath, fn), "rb").read() == open(w, "rb").read():
            match += 1
        else:
            drift += 1; drift_list.append(("drift", rel))
print("byte-compare vs workspace: %d identical, %d drifted, %d missing" % (match, drift, missing))
for kind, rel in drift_list[:10]:
    print("  %s: %s" % (kind, rel))
assert drift + missing <= 5, "too much drift -- rebuild payload instead"

# 4) manifest (NO key material in this file)
manifest = {
    "note": "fresh 2026-12-18 payload (v5): re-split of the verified v5 xz stream; "
            "same AES key/iv as download/action-import/btd-payload-manifest.json "
            "(key NOT stored here; it is embedded in IMPORT-WORKFLOW-PASTE-ME.yml "
            "which the user pastes into .github/workflows/import.yml)",
    "payload_files": MAN["files"],
    "xz_bytes": len(full),
    "payload_parts": parts_meta,
    "assemble": "decrypt each part (AES-256-CBC, pbkdf2 iter 20000, key/iv in the "
                "workflow yml), concatenate part00..%02d in order -> xz stream -> "
                "xz -dc -> tar" % (NSLICE - 1),
}
with open(os.path.join(OUT, "MANIFEST.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=1)
shutil.rmtree(tmp, ignore_errors=True)
print("VERDICT: PASS -- %d-part v5 web-import kit ready in %s" % (len(parts_meta), OUT))
