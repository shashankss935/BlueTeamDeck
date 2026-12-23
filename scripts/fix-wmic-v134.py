#!/usr/bin/env python3
"""Restore the WMIC-legacy correction in academy-curriculum-l1.ts."""
p = '/home/z/my-project/src/lib/soc/academy-curriculum-l1.ts'
src = open(p).read()

old = "wmic process get name,parentprocessid,commandline\nGet-WinEvent -LogName Security -MaxEvents 50"
new = ("Get-CimInstance Win32_Process | Select Name,ProcessId,CommandLine   # primary (wmic is deprecated legacy tooling)\n"
       "wmic process get name,parentprocessid,commandline                   # legacy — reads still work, writes removed\n"
       "Get-WinEvent -LogName Security -MaxEvents 50")

assert old in src, 'triage command block not found'
src = src.replace(old, new, 1)

# also extend the trailing sentence about read-only safety
old2 = "These are read-only and safe on any endpoint you have access to."
new2 = ("These are read-only and safe on any endpoint you have access to. "
        "Prefer Get-CimInstance Win32_Process over wmic — wmic is deprecated legacy tooling "
        "and newer Windows builds remove it outright.")
assert old2 in src
src = src.replace(old2, new2, 1)

open(p, 'w').write(src)
print('WMIC legacy correction restored')
