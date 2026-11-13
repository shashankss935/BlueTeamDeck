# Merge cover + body into the final deliverable, normalized to A4.
from pypdf import PdfReader, PdfWriter, Transformation
from pypdf.generic import RectangleObject

A4_W, A4_H = 595.276, 841.890
COVER = '/home/z/my-project/scripts/socdoc_cover.pdf'
BODY  = '/home/z/my-project/scripts/socdoc_body.pdf'
OUT   = '/home/z/my-project/download/SOC-Engine-Technical-Reference.pdf'

writer = PdfWriter()
for path in (COVER, BODY):
    r = PdfReader(path)
    writer.append(r)
for page in writer.pages:
    box = RectangleObject((0, 0, A4_W, A4_H))
    w, h = float(page.mediabox.width), float(page.mediabox.height)
    if abs(w - A4_W) > 0.5 or abs(h - A4_H) > 0.5:
        page.add_transformation(Transformation().scale(A4_W / w, A4_H / h))
    page.mediabox = box

writer.add_metadata({
    '/Title': 'SOC Detection Engine - Technical Reference',
    '/Author': 'CyberRange SOC',
    '/Subject': 'Engine model, workflow, code and the v58 to v59 upgrade',
    '/Creator': 'CyberRange SOC documentation pipeline',
})
with open(OUT, 'wb') as f:
    writer.write(f)

r = PdfReader(OUT)
print('merged pages:', len(r.pages))
print('outline entries:', len(r.outline))
for i, p in enumerate(r.pages[:3]):
    print('page', i + 1, float(p.mediabox.width), float(p.mediabox.height))
