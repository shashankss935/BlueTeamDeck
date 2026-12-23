#!/usr/bin/env python3
"""v222 P1-10 chart palette sweep — unify every chart series to the Signal
Desk token system (severity series carry severity tokens; evidence/volume
series carry cobalt; risk bars carry signal orange; verified carries mint).
Exact-substring replacements only; prints per-file counts; fails loudly if
any expected pattern is missing (idempotence check)."""
import sys

ROOT = "/home/z/my-project"

# (file, [(old, new), ...]) — all must exist at run time (first pass) or zero (second pass)
EDITS = {
    f"{ROOT}/src/components/soc/dashboard-view.tsx": [
        # canonical severity palette for the pie + legend
        ("Critical: '#F87171', High: '#FB923C', Medium: '#FBBF24', Low: '#3B82F6', Info: '#7E93A8',",
         "Critical: 'var(--sev-critical)', High: 'var(--sev-high)', Medium: 'var(--sev-medium)', Low: 'var(--sev-low)', Info: 'var(--chart-tick)',"),
        # KPI sparks follow the same semantics
        ('sparkColor="#f87171"', 'sparkColor="var(--sev-critical)"'),
        ('sparkColor="#818cf8"', 'sparkColor="var(--color-sd-cobalt-mid)"'),
        ('sparkColor="#fb923c"', 'sparkColor="var(--sev-high)"'),
        ('sparkColor="#34d399"', 'sparkColor="var(--sev-verified)"'),
        # alerts-per-min + trend open/accuracy series: cobalt = evidence
        ('stopColor="#4D9FFF"', 'stopColor="var(--color-sd-cobalt-deep)"'),
        ('stroke="#4D9FFF"', 'stroke="var(--color-sd-cobalt-deep)"'),
        ('fill="#4D9FFF"', 'fill="var(--color-sd-cobalt-deep)"'),
        # open criticals
        ('stroke="#F87171"', 'stroke="var(--sev-critical)"'),
        ('fill="#F87171"', 'fill="var(--sev-critical)"'),
        # active incidents
        ('stroke="#fb923c"', 'stroke="var(--sev-high)"'),
        ('fill="#fb923c"', 'fill="var(--sev-high)"'),
        # MTTD/MTTR + accuracy-positive sparks
        ('stroke="#34d399"', 'stroke="var(--sev-verified)"'),
        ('stroke="#34D399"', 'stroke="var(--sev-verified)"'),
        ('fill="#34d399"', 'fill="var(--sev-verified)"'),
        ('fill="#34D399"', 'fill="var(--sev-verified)"'),
        # pool size + top-entities bar: secondary cobalt
        ('stroke="#8A7CF6"', 'stroke="var(--color-sd-cobalt-mid)"'),
        ('fill="#8A7CF6"', 'fill="var(--color-sd-cobalt-mid)"'),
        # XP total: signal orange (the reward/brand metric)
        ('stroke="#fbbf24"', 'stroke="var(--color-sd-orange-btn)"'),
        ('fill="#fbbf24"', 'fill="var(--color-sd-orange-btn)"'),
    ],
    f"{ROOT}/src/components/soc/vulns-view.tsx": [
        ("Critical: '#EF4444', High: '#F97316', Medium: '#F59E0B', Low: '#3B82F6', Info: 'var(--chart-tick)',",
         "Critical: 'var(--sev-critical)', High: 'var(--sev-high)', Medium: 'var(--sev-medium)', Low: 'var(--sev-low)', Info: 'var(--chart-tick)',"),
        # 30-day trend: open = cobalt evidence volume; critical/high = severity lines
        ('stopColor="#fbbf24"', 'stopColor="var(--color-sd-cobalt-deep)"'),
        ('stroke="#fbbf24"', 'stroke="var(--color-sd-cobalt-deep)"'),
        ('stroke="#ef4444"', 'stroke="var(--sev-critical)"'),
        ('stroke="#f97316"', 'stroke="var(--sev-high)"'),
        # Σ VPR risky-assets bar: signal orange (risk wants action)
        ('fill="#f59e0b"', 'fill="var(--color-sd-orange-btn)"'),
    ],
    f"{ROOT}/src/components/soc/network-view.tsx": [
        ('stopColor="#4D9FFF"', 'stopColor="var(--color-sd-cobalt-deep)"'),
        ('stroke="#4D9FFF"', 'stroke="var(--color-sd-cobalt-deep)"'),
        ('stopColor="#8A7CF6"', 'stopColor="var(--color-sd-cobalt-mid)"'),
        ('stroke="#8A7CF6"', 'stroke="var(--color-sd-cobalt-mid)"'),
        ('fill="#fbbf24"', 'fill="var(--color-sd-orange-btn)"'),
    ],
    f"{ROOT}/src/components/soc/detections-view.tsx": [
        # IOA open trend = cobalt evidence volume; confirmed = verified mint
        ('stopColor="#f59e0b"', 'stopColor="var(--color-sd-cobalt-deep)"'),
        ('stroke="#f59e0b"', 'stroke="var(--color-sd-cobalt-deep)"'),
        ('stopColor="#10b981"', 'stopColor="var(--sev-verified)"'),
        ('stroke="#10b981"', 'stroke="var(--sev-verified)"'),
    ],
}


def main():
    check_only = "--check" in sys.argv
    total = 0
    for path, pairs in EDITS.items():
        with open(path, encoding="utf-8") as fh:
            src = fh.read()
        for old, new in pairs:
            n = src.count(old)
            if n == 0:
                # idempotence: replacement already applied?
                if new in src:
                    continue
                print(f"MISSING in {path}: {old[:60]!r}")
                sys.exit(1)
            if not check_only:
                src = src.replace(old, new)
                total += n
        if not check_only:
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(src)
    print("sweep applied" if not check_only else "check: all replacements available")
    print(f"total replacements: {total}")


main()
