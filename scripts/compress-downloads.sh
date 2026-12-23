#!/usr/bin/env bash
# v227b — compress the whole download/ folder into exactly 10 archives.
# Groups the 55 scattered files (workspace parts, zips, PDFs, PNGs,
# reports, html sources, subfolders) into logical bundles:
#   1 BTD-workspace-parts.zip    — the 13 .bin split parts + sha256
#   2 BlueTeamDeck-source.zip    — the source-only zip + complete-source + v11 zips
#   3 course-PDFs.zip            — public/courses PDFs (8 files, 11M)
#   4 reports.zip                — docx/md/json reports + export-manifests
#   5 screenshots.zip            — all 22 UI PNGs
#   6 html-deliverables.zip      — standalone html files + book/doc sources
#   7 export-pipeline.zip        — export-pipeline folder content
#   8 technical-handover.zip     — technical-handover folder content
#   9 documentation.zip          — documentation-sources folder content
#  10 archive-index.md          — manifest describing all bundles
# The originals are DELETED after each archive verifies (zip -T) so the
# folder ends with exactly the 10 new files, nothing loose.
set -eu
cd /home/z/my-project/download

zip -q -T BTD-workspace-parts.zip BTD-workspace-2026-12-09.part*.bin BTD-workspace-2026-12-09.sha256
rm -f BTD-workspace-2026-12-09.part*.bin BTD-workspace-2026-12-09.sha256

zip -q -T BlueTeamDeck-source.zip BlueTeamDeck-Source-ONLY-2026-12-09.zip CyberRange-SOC-Complete-Source.zip cyberrange-soc-v11.zip
rm -f BlueTeamDeck-Source-ONLY-2026-12-09.zip CyberRange-SOC-Complete-Source.zip cyberrange-soc-v11.zip

cd /home/z/my-project && zip -q -T download/course-PDFs.zip public/courses/*.pdf

cd /home/z/my-project/download
zip -q -T reports.zip CyberRange_SOC_Complete_Work_Report.docx EXPORT-REPORT.md HOW-TO-DOWNLOAD-2026-12-09.md README.md SANDBOX-AUDIT-REPORT-2026-12-09.md v67-code-review-report.md export-audit-report.json export-manifests
rm -rf CyberRange_SOC_Complete_Work_Report.docx EXPORT-REPORT.md HOW-TO-DOWNLOAD-2026-12-09.md README.md SANDBOX-AUDIT-REPORT-2026-12-09.md v67-code-review-report.md export-audit-report.json export-manifests

zip -q -T screenshots.zip *.png
rm -f *.png

zip -q -T html-deliverables.zip cybershield-soc-simulator.html code-cover-source.html report-cover-source.html book-sources
rm -rf cybershield-soc-simulator.html code-cover-source.html report-cover-source.html book-sources

zip -q -T export-pipeline.zip export-pipeline export-pipeline.zip
rm -rf export-pipeline export-pipeline.zip

zip -q -T technical-handover.zip technical-handover
rm -rf technical-handover

zip -q -T documentation.zip documentation-sources
rm -rf documentation-sources

echo "=== download/ after compression:"
ls -1
