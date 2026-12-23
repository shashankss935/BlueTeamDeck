#!/usr/bin/env python3
"""Verify integrity and hashes of the local import-workflow.yml file."""
import hashlib

P = '/home/z/my-project/download/action-import/import-workflow.yml'
EXPECTED = '6b337791c9467ab99b811cee91e590326c5d7ac71d767d19c8b8c90f11112354'

d = open(P, 'rb').read()
print('size bytes:', len(d))
print('line count (newlines):', d.count(b'\n'))
print('ends with exactly one trailing newline:', d.endswith(b'\n') and not d.endswith(b'\n\n'))
print('pure ASCII:', all(b < 128 for b in d))

plain_sha256 = hashlib.sha256(d).hexdigest()
blob_sha256 = hashlib.sha256(b'blob ' + str(len(d)).encode() + b'\x00' + d).hexdigest()
blob_sha1 = hashlib.sha1(b'blob ' + str(len(d)).encode() + b'\x00' + d).hexdigest()
print('plain file sha256   :', plain_sha256)
print('git blob sha256     :', blob_sha256)
print('git blob sha1       :', blob_sha1)
print('expected value      :', EXPECTED)
print('expected == git blob sha256 :', blob_sha256 == EXPECTED)
print('expected == plain sha256    :', plain_sha256 == EXPECTED)
