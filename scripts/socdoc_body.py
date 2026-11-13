# SOC Detection Engine — Technical Reference (body PDF via ReportLab)
# Cover is rendered separately (Template 07 Crystal Blue) and merged with pypdf.
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT, TA_CENTER
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph,
                                Spacer, Table, TableStyle, Image, PageBreak,
                                CondPageBreak, KeepTogether, Preformatted,
                                HRFlowable)
from reportlab.platypus.tableofcontents import TableOfContents

# ---------------------------------------------------------------- fonts
FD = '/usr/share/fonts/truetype'
pdfmetrics.registerFont(TTFont('NotoSerifSC', f'{FD}/noto-serif-sc/NotoSerifSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSerifSC-Bold', f'{FD}/noto-serif-sc/NotoSerifSC-Bold.ttf'))
registerFontFamily('NotoSerifSC', normal='NotoSerifSC', bold='NotoSerifSC-Bold')
pdfmetrics.registerFont(TTFont('NotoSansSC', f'{FD}/chinese/NotoSansSC-Regular.ttf'))
pdfmetrics.registerFont(TTFont('NotoSansSC-Bold', f'{FD}/chinese/NotoSansSC-Bold.ttf'))
registerFontFamily('NotoSansSC', normal='NotoSansSC', bold='NotoSansSC-Bold')
pdfmetrics.registerFont(TTFont('DejaVuMono', f'{FD}/dejavu/DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuMono-Bold', f'{FD}/dejavu/DejaVuSansMono-Bold.ttf'))
registerFontFamily('DejaVuMono', normal='DejaVuMono', bold='DejaVuMono-Bold')

# ------------------------------------------------- Template 07 body palette
PAGE_BG  = colors.HexColor('#f5f8fc')
CARD     = colors.HexColor('#e4ecf5')
STRIPE   = colors.HexColor('#eef3fa')
DEEP     = colors.HexColor('#1a4a7a')
BORDER   = colors.HexColor('#c0d0e2')
ACCENT   = colors.HexColor('#2d7ab3')
TEXT     = colors.HexColor('#142840')
MUTED    = colors.HexColor('#5a7a96')

ASSETS = '/home/z/my-project/scripts/assets'
OUT    = '/home/z/my-project/scripts/socdoc_body.pdf'

M  = lambda t: f'<font face="DejaVuMono" size="8.6" color="#1a4a7a">{t}</font>'
MB = lambda t: f'<font face="DejaVuMono-Bold" size="8.6" color="#1a4a7a">{t}</font>'

# ---------------------------------------------------------------- styles
S = {}
S['Body'] = ParagraphStyle('Body', fontName='NotoSerifSC', fontSize=10.5, leading=16.6,
                           alignment=TA_JUSTIFY, textColor=TEXT, spaceAfter=7)
S['Bullet'] = ParagraphStyle('Bullet', parent=S['Body'], alignment=TA_LEFT, leftIndent=14,
                             bulletIndent=3, spaceAfter=4)
S['H1'] = ParagraphStyle('H1', fontName='NotoSansSC-Bold', fontSize=21, leading=26,
                         textColor=DEEP, spaceBefore=4, spaceAfter=3, keepWithNext=1)
S['H2'] = ParagraphStyle('H2', fontName='NotoSansSC-Bold', fontSize=14, leading=19,
                         textColor=ACCENT, spaceBefore=13, spaceAfter=5, keepWithNext=1)
S['H3'] = ParagraphStyle('H3', fontName='NotoSansSC-Bold', fontSize=11.3, leading=15,
                         textColor=DEEP, spaceBefore=9, spaceAfter=3, keepWithNext=1)
S['Caption'] = ParagraphStyle('Caption', fontName='NotoSansSC', fontSize=8.6, leading=12,
                              alignment=TA_CENTER, textColor=MUTED, spaceBefore=4, spaceAfter=11)
S['TH'] = ParagraphStyle('TH', fontName='NotoSansSC-Bold', fontSize=8.9, leading=11.8,
                         textColor=colors.white, alignment=TA_LEFT)
S['TD'] = ParagraphStyle('TD', fontName='NotoSerifSC', fontSize=8.9, leading=12.3,
                         textColor=TEXT, alignment=TA_LEFT)
S['TDC'] = ParagraphStyle('TDC', parent=S['TD'], alignment=TA_CENTER)
S['Code'] = ParagraphStyle('Code', fontName='DejaVuMono', fontSize=8.2, leading=11.8,
                           textColor=TEXT, alignment=TA_LEFT)
S['Note'] = ParagraphStyle('Note', fontName='NotoSerifSC', fontSize=9.2, leading=13.6,
                           textColor=MUTED, spaceAfter=6, alignment=TA_LEFT)

# ------------------------------------------------------- derived statistics
def mean_pair(p): return (p[0] + p[1]) / 2.0

TIERS_V59 = {   # key: (alertEvery, noiseShare, campaignChance, burstChance, repeatChance, activityBias)
    'calm':    ([14000, 26000], 0.70, 0.045, 0.030, 0.22, 0.5),
    'normal':  ([7000, 14000],  0.64, 0.060, 0.050, 0.20, 0.6),
    'busy':    ([3500, 7000],   0.56, 0.075, 0.060, 0.18, 0.7),
    'advance': ([2600, 5200],   0.52, 0.045, 0.035, 0.16, 0.8),
    'storm':   ([1600, 3600],   0.40, 0.050, 0.050, 0.14, 0.4),
}
TIERS_V58 = {   # key: (alertEvery, chainChance)
    'calm':    ([14000, 26000], 0.08),
    'normal':  ([7000, 14000],  0.14),
    'busy':    ([3500, 7000],   0.22),
    'advance': ([2600, 5200],   0.42),
    'storm':   ([1600, 3600],   0.30),
}

stats = {}
for k, (iv, ns, cc, bc, rc, ab) in TIERS_V59.items():
    mean_ms = mean_pair(iv)
    stats[k] = {
        'mean_s': mean_ms / 1000.0,
        'camp_s': mean_ms / cc / 1000.0,          # expected time between campaign starts
        'burst_s': mean_ms / bc / 1000.0,         # expected time between bursts
        'single_share': 1 - cc - bc,
        'noise_share_ticks': (1 - cc - bc) * ns,
        'attack_share_ticks': (1 - cc - bc) * (1 - ns),
        'refires_per_single': rc * 2.0,           # E[1+floor(U*3)] = 2
    }
v58_camp = {k: mean_pair(iv) / cc / 1000.0 for k, (iv, cc) in TIERS_V58.items()}
A = stats['advance']
# v60 MEASURED spacing on advance (seeded 100k-tick sim, flat tempo, exclusive
# cooldown bands) — replaces the naive reciprocal the doc previously printed
CAMP_MEAN_S, CAMP_MED_S = 145.1, 117.9
BURST_MEAN_S, BURST_MED_S = 199.5, 164.6
print('== derived stats (verify before trusting) ==')
print('v58 advance campaign every %.1f s; v59 advance campaign every %.1f s (x%.1f slower)' %
      (v58_camp['advance'], A['camp_s'], A['camp_s'] / v58_camp['advance']))
print('v59 advance: burst every %.1f s; singles %.0f%% of ticks; noise %.0f%% of ticks; attack %.0f%% of ticks; refires/single %.2f' %
      (A['burst_s'], A['single_share'] * 100, A['noise_share_ticks'] * 100, A['attack_share_ticks'] * 100, A['refires_per_single']))
h_peak, h_trough = 1 + (1.25 - 1) * 0.8, 1 + (0.28 - 1) * 0.8
print('advance activity factor: peak %.2f, trough %.3f, weekend trough %.3f' % (h_peak, h_trough, h_trough * 0.6))
print('interval swing at advance: %.1f ms (peak) vs %.1f ms (weekend night)' %
      (mean_pair(TIERS_V59['advance'][0]) / h_peak, mean_pair(TIERS_V59['advance'][0]) / (h_trough * 0.6)))

# ---------------------------------------------------------------- document
class Doc(BaseDocTemplate):
    def __init__(self, fn, **kw):
        super().__init__(fn, **kw)
        self._seq = 0
    def afterFlowable(self, fl):
        if isinstance(fl, Paragraph) and fl.style.name in ('H1', 'H2'):
            level = 0 if fl.style.name == 'H1' else 1
            text = fl.getPlainText()
            self._seq += 1
            key = 'toc%d' % self._seq
            self.canv.bookmarkPage(key)
            self.canv.addOutlineEntry(text, key, level, level > 0)
            self.notify('TOCEntry', (level, text, self.page, key))

def on_page(canv, doc):
    if canv.getPageNumber() == 1:
        doc._seq = 0  # reset bookmark keys so multiBuild passes converge
    canv.saveState()
    canv.setFillColor(PAGE_BG)
    canv.rect(0, 0, A4[0], A4[1], fill=1, stroke=0)
    # header
    canv.setFont('NotoSansSC', 7.8)
    canv.setFillColor(MUTED)
    canv.drawString(56, A4[1] - 32, 'SOC DETECTION ENGINE - TECHNICAL REFERENCE')
    canv.drawRightString(A4[0] - 56, A4[1] - 32, 'ENGINE v59')
    canv.setStrokeColor(BORDER); canv.setLineWidth(0.7)
    canv.line(56, A4[1] - 39, A4[0] - 56, A4[1] - 39)
    # footer
    canv.line(56, 34, A4[0] - 56, 34)
    canv.setFont('NotoSerifSC', 8.6)
    canv.drawCentredString(A4[0] / 2, 21, 'Page %d' % canv.getPageNumber())
    canv.restoreState()

doc = Doc(OUT, pagesize=A4, leftMargin=56, rightMargin=56, topMargin=64, bottomMargin=52,
          title='SOC Detection Engine - Technical Reference', author='CyberRange SOC')
frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id='main')
doc.addPageTemplates([PageTemplate(id='page', frames=[frame], onPage=on_page)])

# ---------------------------------------------------------------- helpers
story = []
W = doc.width  # 483 pt

def h1(num, txt):
    story.append(CondPageBreak(150))
    story.append(Paragraph('%d&nbsp;&nbsp;%s' % (num, txt), S['H1']))
    story.append(HRFlowable(width='100%', thickness=1.6, color=ACCENT, spaceBefore=1, spaceAfter=10))

S['H1X'] = ParagraphStyle('H1X', parent=S['H1'])  # unnumbered (Contents) - NOT a TOC entry

def h1x(txt):  # unnumbered H1 (Contents)
    story.append(Paragraph(txt, S['H1X']))
    story.append(HRFlowable(width='100%', thickness=1.6, color=ACCENT, spaceBefore=1, spaceAfter=10))

def h2(num, txt):
    story.append(Paragraph('%s&nbsp;&nbsp;%s' % (num, txt), S['H2']))

def h3(txt):
    story.append(Paragraph(txt, S['H3']))

def p(txt, style='Body'):
    story.append(Paragraph(txt, S[style]))

def bullets(items):
    for it in items:
        story.append(Paragraph(it, S['Bullet'], bulletText='-'))

def note(txt):
    story.append(Paragraph(txt, S['Note']))

def codeblock(lines):
    pre = Preformatted('\n'.join(lines), S['Code'])
    t = Table([[pre]], colWidths=[W])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), CARD),
        ('BOX', (0, 0), (-1, -1), 0.7, BORDER),
        ('LEFTPADDING', (0, 0), (-1, -1), 9),
        ('RIGHTPADDING', (0, 0), (-1, -1), 9),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(t)
    story.append(Spacer(1, 8))

def mk_table(headers, rows, widths, center_cols=(), caption=None):
    data = [[Paragraph(h, S['TH']) for h in headers]]
    for r in rows:
        cells = []
        for ci, c in enumerate(r):
            st = S['TDC'] if ci in center_cols else S['TD']
            cells.append(Paragraph(c, st))
        data.append(cells)
    t = Table(data, colWidths=widths, repeatRows=1, hAlign='CENTER')
    style = [
        ('BACKGROUND', (0, 0), (-1, 0), DEEP),
        ('GRID', (0, 0), (-1, -1), 0.55, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 3.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3.5),
    ]
    for i in range(1, len(data)):
        if i % 2 == 0:
            style.append(('BACKGROUND', (0, i), (-1, i), STRIPE))
    t.setStyle(TableStyle(style))
    if caption:
        story.append(KeepTogether([t, Paragraph(caption, S['Caption'])]))
    else:
        story.append(t)
        story.append(Spacer(1, 10))

def figure(path, width_pt, caption, num):
    from PIL import Image as PILImage
    iw, ih = PILImage.open(path).size
    h = width_pt * ih / iw
    story.append(KeepTogether([
        Image(path, width=width_pt, height=h, hAlign='CENTER'),
        Paragraph('<b>Figure %d.</b> %s' % (num, caption), S['Caption']),
    ]))

# ================================================================ TOC PAGE
h1x('Contents')
toc = TableOfContents()
toc.levelStyles = [
    ParagraphStyle('TOC0', fontName='NotoSansSC-Bold', fontSize=10.6, leading=15.5,
                   textColor=DEEP, leftIndent=2, spaceBefore=3),
    ParagraphStyle('TOC1', fontName='NotoSerifSC', fontSize=9.4, leading=13.6,
                   textColor=TEXT, leftIndent=16),
]
toc.dotsMinLevel = 0
story.append(toc)
story.append(PageBreak())

# ================================================================ CH 1
h1(1, 'Executive Overview')

p('This document is the complete technical reference for the <b>SOC detection engine</b> of the '
  'CyberRange SOC investigation simulator. The engine is the component that manufactures the training '
  'experience: it continuously generates realistic security alerts, streams them to every open browser, '
  'and pushes the same alerts into the Next.js platform where they are persisted, graded and turned into '
  'career progress. The document is written so that another AI agent - or a human engineer taking over the '
  'repository - can understand the engine end to end without reading every file first: what it is, how it '
  'decides what to generate, which code implements each behaviour, how it is configured, tested and '
  'operated, and how the generation model evolved from the previous version (v58 and earlier) to the '
  'current company-realistic queue model (v59).')

p('The project root is <b>/home/z/my-project</b>. The engine itself lives in two places. '
  '%s is the socket.io service (a "mini-service") that runs the generation loops on port 3004, and '
  '%s together with %s is the shared engine library that both the service and the platform import, so the '
  'decision model, the template catalogue and the entity pools are defined exactly once and are directly '
  'unit-testable. The service has a deliberately tiny dependency footprint: its only runtime dependency is '
  '%s, and it runs under the Bun runtime, while the platform around it is a Next.js (App Router, React, '
  'TypeScript) application backed by SQLite through Prisma.' % (
      M('mini-services/soc-engine/index.ts'), M('src/lib/soc/shared/intensity.ts'),
      M('src/lib/soc/shared/templates.ts'), M('socket.io')))

h2('1.1', 'The stack at a glance')
p('Every moving part of the engine, the language and runtime it uses, and the port on which it speaks. '
  'All components run locally; there is no external infrastructure except the ZAI cloud API used by the '
  'AI copilot and voice features.')
mk_table(
    ['Component', 'Language / runtime', 'Port', 'Role'],
    [
        ['Browser client', 'TypeScript / React (Next.js client)', '-',
         'Live alert feed, investigation workspace, AI copilot, Academy, voice interview; consumes the engine over socket.io'],
        ['Next.js platform', 'TypeScript / Node (Next.js App Router)', '3000',
         '26 API routes under %s, Prisma ORM, grading, career progress, AI routes' % M('/api/soc')],
        ['Detection engine', 'TypeScript / <b>Bun</b> (socket.io ^4.8.4)', '3004',
         'Alert generation loops, decision model, campaign chains, burst families, adversary memory, telemetry'],
        ['Database', 'SQLite via Prisma', '-',
         '%s: 12 models (profiles, cold cases, training attempts, ...)' % M('db/custom.db')],
        ['State files', 'JSON on disk', '-',
         '%s (chosen tier) and %s (campaign history) survive restarts' % (M('intensity.json'), M('memory.json'))],
    ],
    [88, 108, 34, 253],
    center_cols=(2,),
    caption='Table 1. Component inventory of the SOC engine and its host platform.')

h2('1.2', 'Version timeline of the engine')
p('The engine has been upgraded in deliberate steps, and the last two steps are the subject of the '
  'model comparison in chapters 6 to 8. Knowing the timeline matters because the repository keeps the '
  'full history: %s documents every version, and the git tags carry the same names.' % M('docs/ROADMAP.md'))
mk_table(
    ['Version', 'Theme', 'What changed in the engine'],
    [
        ['v52', 'Adversary memory',
         'Campaigns record their infrastructure in %s; a returning adversary reuses its extIP + domain, '
         'labels itself with a %s chain id and carries an analyst-visible note' % (M('memory.json'), M('RETURN-xxxx'))],
        ['v57', 'Configuration hardening',
         'Platform-side: %s makes the z-ai SDK config-aware (env vars win over the config file, cached '
         'instance, typed error) so AI and voice work on downloaded copies' % M('src/lib/soc/zai.ts')],
        ['v58', 'The ADVANCE tier',
         '5-tier intensity ladder (calm / normal / busy / <b>advance</b> / storm) with advance as the new '
         'default; tiers carry a single %s parameter; advance-tier adversary behaviours added '
         '(severe-severity bias, double returning-adversary chance, longest-chain preference)' % M('chainChance')],
        ['v59', 'The queue model (current)',
         'The generation model itself is replaced: noise-dominated singles, burst families, near-duplicate '
         'refires, business-day rhythm and cooldown-gated campaigns; every tier now carries a full queue '
         'parameter set instead of a single chain chance'],
    ],
    [46, 92, 345],
    caption='Table 2. Engine version timeline. v58 changed the difficulty ladder; v59 changed the generation model.')
p('A common misunderstanding deserves emphasis, because the names collide: "advance" the tier (added in '
  'v58) is one slot in a five-level intensity ladder, while the "advance upgrade" of v59 is not a new '
  'tier at all but a rewrite of the engine\'s generation model so that the alert queue behaves like the '
  'queue of a real company SOC. Chapters 6 and 7 describe both models precisely; chapter 8 compares them.')

# ================================================================ CH 2
h1(2, 'System Architecture')

p('Figure 1 shows the four cooperating parts and every wire between them. The architecture is '
  'intentionally asymmetric: the engine is the <i>source</i> of alerts and telemetry, the platform is the '
  '<i>system of record</i>, and the browser is a pure consumer that talks to both. Nothing in the engine '
  'reads from the database - it is a stateless generator whose only persistent state is the two JSON '
  'files next to its source code.')

figure(os.path.join(ASSETS, 'architecture.png'), 470,
       'System architecture. The engine (Bun, port 3004) owns generation; the platform (Next.js, port 3000) '
       'owns persistence, grading and AI; the browser consumes both.', 1)

p('The engine connects to the platform in exactly one direction: it POSTs every generated alert to '
  '%s with a 4-second timeout, optionally authenticated by the shared secret header %s. If the platform '
  'is restarting, the push fails silently and the live feed continues - the browser stream never depends '
  'on the platform being up. In the other direction the browser tells the engine about tier changes via '
  'the %s socket event; the engine persists the choice and broadcasts a new %s payload to every client. '
  'The socket.io server is mounted at path %s (not the default %s), which matters when wiring a client '
  'through the platform\'s %s proxy.' % (
      M('/api/soc/ingest'), M('x-soc-ingest-token'), M('intensity:set'), M('engine:status'),
      M("'/'"), M('/socket.io'), M('/engine')))

h2('2.1', 'The shared library is the contract')
p('The most important structural decision is that the engine service and the Next.js platform import the '
  'same TypeScript modules. %s defines the alert and entity types plus the IP / host / user / domain '
  'pools; %s defines the 98 alert templates, the 7 campaign chains and the %s builder; '
  '%s defines the intensity ladder and (since v59) the whole decision model; %s defines the adversary '
  'memory; %s and %s add SIEM-grade dressing such as risk scores, hunt queries and evidence bundles. '
  'Because the modules are pure and side-effect free, the test suite exercises them directly without '
  'booting a socket server, and a behaviour change made in one place is instantly true for the service, '
  'the platform and the tests.' % (
      M('src/lib/soc/shared/ids.ts'), M('templates.ts'), M('buildAlert()'), M('intensity.ts'),
      M('adversary-memory.ts'), M('evidence.ts'), M('siem.ts')))

h2('2.2', 'Two telemetry loops alongside alert generation')
p('Alerts are not the only thing the engine emits. Two independent timers keep the environment alive: '
  '%s fires roughly every second and emits %s - a smoothed random-walk of inbound / outbound Mbps, '
  'packets per second and connection count that jumps into an anomaly regime for 60 seconds whenever a '
  'campaign starts, so the network graph follows the story. %s fires about every 1.1 seconds and emits '
  '%s, one synthetic log line drawn from six sources (firewall, DNS, proxy, Windows event log, EDR, IDS) '
  'kept in a 100-line backlog for late joiners. Both loops and the alert loop itself are wrapped in a '
  '%s guard: a throwing tick degrades to one skipped tick, never to a dead feed.' % (
      M('netTick()'), M('net:tick'), M('logTick()'), M('log:line'), M('guarded()')))

# ================================================================ CH 3
h1(3, 'The Alert Generation Pipeline')

p('Figure 2 traces one full generation cycle. The loop is a self-rescheduling %s timer rather than a '
  'fixed-interval interval, because the wait between ticks is itself modelled: the raw tier interval '
  '(for example 2,600-5,200 ms on advance) is divided by the business-day activity factor, so the same '
  'tier produces a busy queue at 10 a.m. on a Wednesday and a near-silent one at 3 a.m. on a Sunday. '
  'The decision step is a pure function - same inputs, same output distribution - which is what makes '
  'the queue model testable.' % M('setTimeout'))

figure(os.path.join(ASSETS, 'pipeline.png'), 470,
       'The v59 generation pipeline: timer, business-day clock, pure decision, four event kinds, '
       'alert construction and dual-path delivery.', 2)

h2('3.1', 'The decision model, step by step')
p('%s takes the active tier specification plus a state snapshot %s and returns one of four event kinds. '
  'The rules are evaluated in a fixed order, which encodes the priority of the story types:' % (
      M('decideNextAlert()'), M('QueueModelState')))
codeblock([
    "roll = Math.random()",
    "if roll < spec.campaignChance and now - lastCampaignAt > 60_000:",
    "    -> CAMPAIGN   (startChain, cooldown resets)",
    "if roll < spec.campaignChance + spec.burstChance and now - lastBurstAt > 90_000:",
    "    -> BURST      (startBurst with a picked family, cooldown resets)",
    "night = hour >= 22 or hour < 7",
    "if Math.random() < spec.noiseShare:   # noise dominates every tier",
    "    -> NOISE SINGLE (pickNoiseTemplate(prefer = night ? automation : user))",
    "else:",
    "    -> ATTACK SINGLE (weightedTemplate over the full catalogue)",
    "both single kinds may schedule 1..3 near-duplicate refires",
])
p('Three properties of this order are worth internalising. First, campaigns and bursts are '
  '<b>cooldown-gated</b>: even if the dice say campaign, a new one cannot start within 60 seconds of the '
  'previous one (%s) or 90 seconds of the previous burst family (%s), so a storm tier still cannot turn '
  'into an endless chain conveyor. Second, the <b>noise share applies to singles only</b> - campaigns are '
  'always true attacks, which matches reality: the noise is in the routine queue, not in the incident. '
  'Third, night hours flip the noise flavour: the noise that remains at 03:00 is automation (batch jobs, '
  'backups, scheduled tasks), not humans, because the humans are asleep.' % (
      M('CAMPAIGN_MIN_GAP_MS'), M('BURST_MIN_GAP_MS')))

h2('3.2', 'Tier parameters of the current model')
p('The ladder keeps v58\'s five names and its default (%s), but every tier now carries the full queue '
  'parameter set. %s is the share of <i>single</i> alerts that are noise, false positives or benign true '
  'positives; %s and %s are per-tick probabilities subject to their cooldowns; %s is the chance a single '
  'refires as a near-duplicate cluster; %s scales how strongly the business-day curve modulates tempo '
  '(0 = flat, 1 = full day / night swing). The %s column is the tier\'s raw interval between generation '
  'ticks before the activity factor is applied.' % (
      M('advance'), M('noiseShare'), M('campaignChance'), M('burstChance'), M('repeatChance'),
      M('activityBias'), M('alertEvery')))
mk_table(
    ['Tier', 'alertEvery (ms)', 'noiseShare', 'campaign', 'burst', 'repeat', 'bias'],
    [
        ['Calm', '14,000 - 26,000', '0.70', '0.045', '0.030', '0.22', '0.5'],
        ['Normal', '7,000 - 14,000', '0.64', '0.060', '0.050', '0.20', '0.6'],
        ['Busy', '3,500 - 7,000', '0.56', '0.075', '0.060', '0.18', '0.7'],
        ['<b>Advance</b> (default)', '2,600 - 5,200', '0.52', '0.045', '0.035', '0.16', '0.8'],
        ['Storm', '1,600 - 3,600', '0.40', '0.050', '0.050', '0.14', '0.4'],
    ],
    [96, 92, 62, 58, 50, 52, 36],
    center_cols=(1, 2, 3, 4, 5, 6),
    caption='Table 3. The five v59 tiers in %s (src/lib/soc/shared/intensity.ts). '
            'Advance is the default tier for fresh installations.' % M('INTENSITIES'))

h2('3.3', 'Alert construction and dual-path delivery')
p('Whichever branch fires, the alert is assembled by %s from the shared catalogue. The builder fills the '
  'complete alert contract described in chapter 4: it calls the template\'s %s generator for narrative '
  'content, appends a campaign note when the alert belongs to a returning adversary, assembles the '
  'evidence bundle, computes enrichment and risk score, extracts entities, generates SIEM hunt queries '
  'and stamps both an %s (the canonical event time, always at or before the detection instant) and a '
  '%s. %s then increments the per-kind mix counters (noise / attack / campaign) that the status payload '
  'exposes, emits the alert to all socket clients as %s, and fires the platform push. The counters are '
  'the engine\'s self-honesty feature: the sidebar shows analysts what the queue is actually made of, '
  'and the live probe script asserts on the noise / attack balance instead of a bare "generated N" total.' % (
      M('buildAlert()'), M('gen(ctx)'), M('eventTime'), M('createdAt'), M('emitAlert()'), M('alert:new')))

# ================================================================ CH 4
h1(4, 'Alert Templates and the Evidence Contract')

p('The heart of the realism is the template catalogue: %s defines 98 alert templates, each with a key, '
  'a sampling weight, a severity, a ground truth, MITRE mapping and a %s generator that produces the '
  'narrative and network content of one alert from an optional campaign context. The ground truth is the '
  'grading key: %s alerts are real attacks the analyst must catch, %s alerts are wrong detections the '
  'analyst should dismiss, and %s alerts are real but harmless activity (a legitimate admin action that '
  'tripped a rule) that should be classified as benign rather than escalated. The split is heavily '
  'attack-weighted by design of the catalogue - 77 of 98 templates are true positives - but the v59 '
  'decision model controls how often each slice is actually drawn, which is exactly the lever the model '
  'upgrade turned (chapter 7).' % (
      M('templates.ts'), M('gen(ctx)'), M("'True Positive'"), M("'False Positive'"),
      M("'Benign True Positive'")))
mk_table(
    ['Ground truth', 'Templates', 'Who generates it', 'What the analyst should do'],
    [
        ['True Positive', '77', 'attack singles (weighted pick), campaigns, some bursts',
         'Investigate, classify, escalate or contain'],
        ['False Positive', '13', 'noise singles (weighted within the FP / benign slice)',
         'Recognise the tell, dismiss with the right reason'],
        ['Benign True Positive', '8', 'noise singles (same slice as FP)',
         'Confirm the benign cause, classify without escalating'],
    ],
    [86, 52, 160, 185],
    center_cols=(1,),
    caption='Table 4. Ground-truth composition of the 98-template catalogue (counts verified by grep). '
            'The engine never shows groundTruth to the analyst - it is the grading key.')

h2('4.1', 'What one generated alert contains')
p('A generated alert is a single JSON object - the %s interface in %s - and it is deliberately complete '
  'enough to survive journey through three consumers (socket, ingest API, database) without a second '
  'lookup. The fields fall into six groups:' % (M('EngineAlert'), M('ids.ts')))
mk_table(
    ['Group', 'Fields', 'Notes'],
    [
        ['Identity', M('id') + ', ' + M('type') + ', ' + M('source') + ', ' + M('templateKey'),
         '%s like %s; source is the detection product' % ('id', M('AL-4F2K9-3D1'))],
        ['Narrative', M('title') + ', ' + M('description') + ', ' + M('rawLog') + ', ' + M('triageGuide') + ', ' + M('why') + ', ' + M('actions'),
         'analyst-facing story; why and actions teach the reasoning'],
        ['Network 5-tuple', M('srcIP / dstIP / srcPort / dstPort / protocol'),
         'drawn from the shared entity pools; campaigns pin them'],
        ['Classification', M('severity') + ', ' + M('category') + ', ' + M('mitreId / mitreName / mitreTactic') + ', ' + M('riskScore'),
         'severity Critical..Info; risk score computed by %s' % M('riskScoreFor()')],
        ['Detection realism', M('detectionRule') + ', ' + M('detectionConfidence') + ', ' + M('productVendor') + ', ' + M('product') + ', ' + M('eventTime / createdAt / lastUpdated'),
         'v12 SIEM / XDR dressing: rule names, vendor wording, event time before detection'],
        ['Grading (hidden)', M('groundTruth') + ', ' + M('levels'),
         'never rendered in the analyst UI; levels drive XP and career progress'],
        ['Story linkage', M('chainId') + ', ' + M('chainLabel') + ', ' + M('relatedUsers') + ', ' + M('relatedAssets'),
         'chain id groups a campaign; link analysis uses shared entities'],
    ],
    [82, 172, 229],
    caption='Table 5. The EngineAlert contract, grouped. buildAlert() fills optional fields with defaults so '
            'consumers never null-check the investigation model.')
p('The enrichment sub-object adds the SIEM lookups an analyst would expect: geo and ASN of the external '
  'IP, threat-intel hits with per-source verdicts, %s, device info, network zone and the asset role of '
  'the target. The risk score that binds it together is computed by a transparent formula worth quoting '
  'verbatim because analysts see its output: base by severity plus a small jitter, +4 / +1 / -8 for High '
  '/ Medium / Low detection confidence, +5 when a threat-intel verdict matches a malicious pattern, '
  '+6 for belonging to a campaign chain, +5 when the target asset role is critical (domain controller, '
  'file server, database, identity provider, control plane), clamped to 5..99.' % M('enrichment.intelHits'))

h2('4.2', 'The evidence bundle')
p('Since v10 every alert carries an %s object built by %s - the material the analyst actually clicks '
  'through during an investigation. It is what turns a "notification" into a "case".' % (
      M('AlertEvidence'), M('buildEvidence()')))
bullets([
    M('logs') + ' - multi-source raw detection logs (the same event seen by several products);',
    M('events') + ' - related endpoint, directory and OS events (process starts, logons, registry writes);',
    M('attackTimeline') + ' - pre-detection attacker activity in canonical order, the reconstruction the analyst must produce;',
    M('mitre') + ' - the technique entries mapped to this alert;',
    M('response') + ' - the containment / remediation plan the analyst is graded against;',
    M('checklist') + ' - an evidence-collection checklist specific to the alert type;',
    'optional typed slices: ' + M('email / identity / endpoint / network / file / cloud / correlation') +
    ' - e.g. mailbox metadata for phishing, process trees for malware, correlation rows that link the alert to other entities.',
])
p('On top of the evidence, every alert ships preset SIEM queries in three engines (%s) generated by '
  '%s, each with a label and a "what running this teaches" note - so the platform can teach the analyst '
  'not just to click but to hunt. Together with the risk score and the detection rule / confidence '
  'fields this is the "company SOC look and feel": the alert looks like something Splunk or Sentinel '
  'would have raised, with the artefacts a real tier-1 would have at hand.' % (
      M("Splunk SPL | Sentinel KQL | Pivot"), M('huntQueriesFor()')))

# ================================================================ CH 5
h1(5, 'Campaign Chains and Adversary Memory')

p('Campaigns are the engine\'s story mode. A chain is a fixed sequence of template steps with stochastic '
  'delays, executed on one shared context (%s) so every alert in the story shares the same external IP, '
  'target host, target user and malicious domain - which is what lets link analysis cluster the alerts '
  'into one incident. %s currently defines seven chains covering four-step intrusions and two-step '
  'quick hits:' % (M('ChainContext'), M('templates.ts')))
mk_table(
    ['Chain key', 'Storyline', 'Step sequence'],
    [
        [M('recon-to-breach'), 'Recon to brute force to C2', 'port-scan, ssh-bruteforce, impossible-travel, c2-beacon'],
        [M('phish-to-c2'), 'Phishing to malware to C2', 'phishing-attachment, phishing-url-click, malware-dropper, c2-beacon'],
        [M('ransomware-kill-chain'), 'Full ransomware intrusion', 'phishing-url-click, malware-dropper, lateral-psexec, ransomware'],
        [M('insider-departure'), 'Insider exfiltration', 'insider-usb, data-exfil'],
        [M('cloud-key-chain'), 'Leaked CI key to exfil attempt', 'cloud-key, data-exfil'],
        [M('identity-abuse'), 'OAuth abuse exfiltration', 'phishing-url-click, oauth-abuse, data-exfil'],
        [M('cloud-takeover'), 'MFA fatigue to cloud console', 'mfa-fatigue, cloud-suspicious-login, public-storage'],
    ],
    [118, 150, 215],
    caption='Table 6. The seven campaign chains. Steps fire with per-step random delays (first step at t=0).')
p('Execution lives in %s in the engine service. It picks a chain - on the advance tier always a long one '
  'via %s, which prefers 4+ step chains and falls back to 3-step, then any - flips the network telemetry '
  'into anomaly mode for 60 seconds, and schedules each step with a %s timer whose delay accumulates '
  'over the step\'s %s range. Each step is individually guarded: a throwing template generator suppresses '
  'one alert, not the campaign.' % (
      M('startChain()'), M('advanceChainPick()'), M('setTimeout'), M('delaySec[min, max]')))

h2('5.1', 'The adversary remembers (v52 memory)')
p('Campaign memory is what turns isolated simulations into a persistent world. Before the first alert of '
  'a campaign lands, %s records the encounter - external IP, domain, chain id, label and MITRE ids - '
  'into %s next to the service, and the file survives restarts because the campaign is meant to span '
  'days, not process lifetimes. When a new campaign starts, with chance %s on non-advance tiers and %s '
  'on advance, the engine calls %s to look up an actor that has been quiet for at least %s; if found, '
  'that actor <b>reuses its recorded infrastructure</b>, so every alert links back to the earlier '
  'encounter through shared entities. The chain id is prefixed %s instead of %s and the label carries '
  '"returning adversary (encounter N)"; a short campaign note is appended to each alert description so '
  'the analyst can see the link in-world. A dev hook %s forces the next campaign to return for demos '
  'and tests.' % (
      M('rememberEncounter()'), M('memory.json'), M('0.3 (RETURN_CHANCE)'), M('0.6 (ADVANCE_RETURN_CHANCE)'),
      M('pickReturningAdversary()'), M('8 min'), M('RETURN-xxxx'), M('CHAIN-xxxx'), M('adversary:force-return')))

h2('5.2', 'Burst families (v59)')
p('Alert storms are how real queues punish the unprepared, and v59 models them explicitly. A burst '
  'picks one of five families, draws a count and a time window, and scatters that many alerts across '
  'the window. Families with %s pin one external IP and one domain across the whole storm so link '
  'analysis clusters it like a single campaign; the others deliberately mix entities, because a patch '
  'wave or a marketing blast is infrastructure-agnostic noise.' % M('sharedInfrastructure: true'))
mk_table(
    ['Family', 'Templates drawn from', 'Count', 'Window (s)', 'Shared infra'],
    [
        ['Mass phishing wave', 'phishing-attachment, phishing-url-click', '6 - 14', '40 - 120', 'yes'],
        ['Patch-Tuesday change storm', 'software-update-powershell, patch-wave-fleet', '8 - 16', '60 - 240', 'no'],
        ['External scanner sweep', 'port-scan, authorized-scan', '4 - 10', '25 - 70', 'yes'],
        ['Commodity malware cluster', 'malware-dropper', '3 - 8', '30 - 90', 'yes'],
        ['Bulk mail storm', 'marketing-blast, mail-autoresponder-links', '5 - 10', '30 - 80', 'no'],
    ],
    [108, 168, 52, 60, 55],
    center_cols=(2, 3, 4),
    caption='Table 7. The five burst families in %s (src/lib/soc/shared/intensity.ts).' % M('BURST_FAMILIES'))
p('Near-duplicate refires complete the picture of a real queue: any single alert (noise or attack) may '
  'schedule 1 to 3 extra copies of itself on the same entity, spaced 8 to 30 seconds apart '
  '(%s; chance %s per tier). The copies are true duplicates - same rule, same entity, fresh ids - and '
  'they exercise exactly the analyst skill of recognising that five alerts about one event are one '
  'event. This is the most recognisable trait of a production alert queue and it did not exist before '
  'v59.' % (M('REPEAT_EVERY_MS'), M('repeatChance')))

# ================================================================ CH 6
h1(6, 'The Previous Model: v58 and Earlier')

p('To understand why v59 exists, it helps to state the previous model precisely - the easier it is to '
  'reason about, the clearer its failure mode becomes. From the original engine through v58, generation '
  'was governed by exactly two numbers per tier. %s set the raw delay between generation ticks, and a '
  'single %s was the probability that a tick starts an attack chain instead of one standalone alert. '
  'That is the whole model: every tick either rolled a chain (with probability chainChance) or produced '
  'one standalone alert drawn from the full weighted catalogue. The v58 definition looked like this:' % (
      M('alertEvery'), M('chainChance')))
codeblock([
    "// v58 semantics (src/lib/soc/shared/intensity.ts @ tag 550f240)",
    "calm:    { alertEvery: [14000, 26000], chainChance: 0.08 }",
    "normal:  { alertEvery: [7000, 14000],  chainChance: 0.14 }",
    "busy:    { alertEvery: [3500, 7000],   chainChance: 0.22 }",
    "advance: { alertEvery: [2600, 5200],   chainChance: 0.42 }",
    "storm:   { alertEvery: [1600, 3600],   chainChance: 0.30 }",
])
p('On top of the ladder, v58 added three advance-tier behaviours that v59 keeps verbatim: '
  '%s biased standalone alerts toward the Critical / High subset of the catalogue, '
  '%s doubled the returning-adversary chance to 0.6, and %s made campaigns prefer the longest chains. '
  'The default tier became advance, and it has stayed the default since.' % (
      M('advanceSevereTemplate()'), M('ADVANCE_RETURN_CHANCE = 0.6'), M('advanceChainPick()')))

h2('6.1', 'What the v58 queue actually looked like')
p('The consequence of the two-number model is easy to compute. On the advance tier the mean base '
  'interval is 3.9 seconds and the chain chance is 0.42, so a campaign started every '
  '%.1f seconds on average - and since a four-step chain plays out over roughly 15 to 20 seconds, '
  'several campaigns were always running concurrently. The queue was, in effect, an attack firehose: '
  'the engine\'s own v59 header comment records that the v58-and-earlier model was about <b>85 percent '
  'attack weight by template</b>, because standalone draws came from a catalogue in which 77 of 98 '
  'templates are true positives. A tier-1 analyst in that queue saw essentially no noise to triage '
  'away - the opposite of a real company SOC, where the daily grind is exactly the noise and the attack '
  'is the exception hiding inside it.' % v58_camp['advance'])
bullets([
    '<b>No noise dominance.</b> There was no concept of a false-positive share; dismissing junk was not a trained skill because there was almost no junk.',
    '<b>No alert storms.</b> Nothing produced the phishing wave or patch-storm experience of a bad Tuesday; volume was smooth and homogeneous.',
    '<b>No near-duplicates.</b> The same rule never re-fired on the same entity, so duplicate-suppression judgement was never exercised.',
    '<b>No business-day rhythm.</b> Alert tempo was flat around the clock - 3 a.m. Sunday felt identical to 10 a.m. Wednesday.',
    '<b>Unrealistic severity mix.</b> The v58 severe-bias made too many alerts Critical / High; real queues are mostly Low / Medium detections.',
])

h2('6.2', 'Where the previous model still applies')
p('One part of the previous model survives unchanged and should not be "upgraded away" by a future '
  'maintainer: the tier ladder itself, the advance default, and the three adversary behaviours of '
  'section 6 are all still in force. On the severity question the history is: v58 carried a severe-bias '
  'function that weighted attack singles toward Critical / High; v59 removed it and returned attack '
  'singles to the full weighted catalogue (real attackers do not only land Critical alerts - the '
  'measured v60 distribution at advance is roughly Low 28%% / Medium 37%% / High 27%% / Critical 8%%). '
  'The v58 code remains reachable in git history at tag %s, which is the reference for any '
  'behavioural regression question about the old model.' % M('550f240'))

# ================================================================ CH 7
h1(7, 'The New Model: the v59 Queue Engine')

p('v59 keeps the ladder and replaces the generator. The design goal is stated in the code header and is '
  'worth quoting because every parameter below serves it: <i>"the queue looks like a company SOC '
  'environment"</i>. That decomposes into four mechanisms - noise-dominated singles, burst families, '
  'near-duplicate refires and the business-day rhythm - plus a cooldown discipline on campaigns. '
  'Mechanically, the one-number %s was replaced by a five-number %s per tier '
  '(Table 3), and a pure decision function %s turns those numbers into four event kinds '
  '(Figure 2). The v59 tier spec interface makes the contract explicit:' % (
      M('chainChance'), M('IntensitySpec'), M('decideNextAlert()')))
codeblock([
    "export interface IntensitySpec {",
    "  key: string; label: string; desc: string",
    "  alertEvery: [number, number]      // ms between ticks, before activity factor",
    "  noiseShare: number                // share of SINGLES that are noise / FP / benign",
    "  campaignChance: number            // chance a tick starts a chain (cooldown 60 s)",
    "  burstChance: number               // chance a tick starts a burst (cooldown 90 s)",
    "  repeatChance: number              // chance a single refires 1..3 times",
    "  activityBias: number              // 0..1 strength of the business-day rhythm",
    "}",
])

h2('7.1', 'Noise-dominated singles')
p('At every tier, most single alerts are noise: false positives and benign true positives drawn by '
  '%s from the 21-template FP / benign slice of the catalogue, weighted within the slice. The share '
  'ranges from 70 percent on calm to 40 percent on storm, and sits at 52 percent on advance - so on the '
  'default tier, more than half of the routine queue is junk an analyst must recognise and dismiss. '
  'The noise is also <b>clock-aware</b>: two key sets steer the weighted pick. At night (22:00 - 07:00) '
  'the preferred pool is %s, noise whose drivers run unattended - batch logins, backup-volume '
  'look-alikes, scheduled egress look-alikes, fleet patch waves, a legacy scanner bug. In office hours '
  'the preferred pool is %s - marketing blasts, new-hire anomalies, VPN geo changes, approved OAuth '
  'apps, developer API testing, USB charge mounts, onboarding lockouts, quarter-end CRM exports, '
  'autoresponder mail links, flaky VPN MFA, and scheduled pentests. When the preferred pool yields '
  'nothing the picker falls back to the whole noise slice, so the distribution never collapses.' % (
      M('pickNoiseTemplate()'), M('NOISE_AUTOMATION_KEYS (5 templates)'), M('NOISE_USER_KEYS (11 templates)')))

h2('7.2', 'The business-day rhythm (optional since v60, off by default)')
p('%s maps the hour of day to a tempo multiplier (1.0 = average): nights trough at 0.28, office hours '
  'peak at 1.25 with a lunch dip, and the whole curve is dampened by the tier\'s %s before the engine '
  'divides its base interval by it. Weekends multiply the result by 0.6. On advance (bias 0.8) the '
  'computed swing is from %.2f at the office peak down to %.2f on weekday nights and %.2f on weekend '
  'nights - meaning the effective tick interval stretches from about %.1f seconds to %.1f seconds '
  'across a week, without changing the tier. Figure 3 plots the curve. The training effect is subtle '
  'but important: analysts feel the shift change through the queue, learn to expect batch-job noise at '
  'night, and the "quiet Sunday night shift" becomes a real experience instead of a description.' % (
      M('activityFactor()'), M('activityBias'), h_peak, h_trough, h_trough * 0.6,
      mean_pair(TIERS_V59['advance'][0]) / h_peak / 1000.0,
      mean_pair(TIERS_V59['advance'][0]) / (h_trough * 0.6) / 1000.0))
p('<b>v60 change:</b> the rhythm is now <b>optional and off by default</b> (%s=on to enable). With it '
  'off the tempo is flat - the factor is exactly 1.0, tier intervals apply as written in Table 3, and '
  'noise draws from the whole FP/benign slice with no night-automation preference. The curve, its '
  'helpers and the tests are kept for deployments that want the shift-change experience.' % M('SOC_ACTIVITY_RHYTHM'))
figure(os.path.join(ASSETS, 'activity-curve.png'), 440,
       'The business-day activity curve at advance (bias 0.8): weekday tempo (solid) and its weekend '
       'dampening (dashed). Optional since v60 (SOC_ACTIVITY_RHYTHM, off by default).', 3)

h2('7.3', 'Cooldown-gated campaigns and bursts')
p('Campaigns still start stochastically, but the dice are re-weighted and gated: on advance the '
  'campaign chance is 0.045 per tick, and a new campaign cannot start within 60 seconds of the previous '
  'one. A naive reciprocal (mean interval divided by the chance) puts the spacing at about %.0f seconds, '
  'but that arithmetic ignores cooldown blocking: campaign-band rolls that arrive inside the 60-second '
  'gate are wasted, so the <b>measured</b> mean spacing (v60 seeded simulation, 100k ticks, flat tempo) '
  'is <b>%.0f seconds</b> (median %.0f s) - the figure this reference previously quoted as about 87 s '
  'was the naive number, and v59 code additionally let a campaign-band roll blocked by the cooldown '
  'fall through to the burst band, which v60 made explicit and exclusive. Either way the result is '
  'roughly a <b>nine-fold slowdown</b> of the v58 conveyor (%.1f seconds), which is precisely the '
  'difference between "adversaries exist" and "a chain every nine seconds". Bursts follow the same '
  'pattern with a 90-second cooldown and a measured mean spacing of <b>%.0f seconds</b> on advance '
  '(median %.0f s; the previously quoted about-111 s figure was again the naive reciprocal). Both '
  'cooldowns are part of the decision state (%s and %s), and because the decision function is pure, '
  'the spacing behaviour is directly unit-testable with synthetic clocks.' % (
      A['camp_s'], CAMP_MEAN_S, CAMP_MED_S, v58_camp['advance'], BURST_MEAN_S, BURST_MED_S,
      M('lastCampaignAt'), M('lastBurstAt')))

h2('7.4', 'Queue-mix telemetry: the model checks itself')
p('A model this shape would be easy to get wrong silently, so v59 added self-observability. %s counts '
  'every emitted alert into one of three buckets - noise (no chain id, ground truth not True Positive), '
  'attack (true-positive single) or campaign (has a chain id) - and the %s payload exposes the running '
  'mix next to the total. The companion probe script %s connects as a socket client, generates a queue '
  'sample at a given tier, and asserts on the observed noise / attack balance, which is how the '
  'noise-dominance property is verified live rather than assumed. If a future change accidentally '
  're-introduces an attack firehose, the mix telemetry is where it will show first.' % (
      M('emitAlert()'), M('engine:status'), M('scripts/engine-queue-probe.ts')))

h2('7.5', 'What a shift looks like now')
p('Putting the mechanisms together, an advance-tier day now reads like this: the morning fills with '
  'user noise and the odd true positive; mid-morning a phishing wave bursts 6 to 14 alerts over a '
  'minute and a half, all on one attacker IP and domain; while the analyst works it, a lone '
  '%s single refires twice more and a four-step %s chain quietly starts on another entity; after '
  'lunch a patch storm floods the queue with benign change alerts; the evening thins out, and by 23:00 '
  'only automation noise and the rare beacon remain. The queue rewards prioritisation exactly the way '
  'a real one does - find the chain and the wave inside the noise, dismiss the rest fast.' % (
      M('vpn-mfa-flaky'), M('recon-to-breach')))

# ================================================================ CH 8
h1(8, 'v58 vs v59: What Changed and Why')

p('This chapter is the condensed comparison - the two models side by side at the parameter level and at '
  'the behavioural level. Use it as the quick reference; chapters 6 and 7 hold the detail.')

h2('8.1', 'Parameter-level diff')
p('The table below shows both models for the same five tiers. The alertEvery intervals are identical in '
  'both versions - the tempo change comes from the activity factor, not from re-tuned intervals. What '
  'changed is the meaning of a tick: v58 tick = "chain or one alert", v59 tick = one of four event kinds.')
mk_table(
    ['Tier', 'v58: chainChance', 'v59: campaign / burst', 'v59: noiseShare', 'v59: repeat', 'v59: bias'],
    [
        ['Calm', '0.08', '0.045 / 0.030', '0.70', '0.22', '0.5'],
        ['Normal', '0.14', '0.060 / 0.050', '0.64', '0.20', '0.6'],
        ['Busy', '0.22', '0.075 / 0.060', '0.56', '0.18', '0.7'],
        ['Advance', '<b>0.42</b>', '0.045 / 0.035', '0.52', '0.16', '0.8'],
        ['Storm', '0.30', '0.050 / 0.050', '0.40', '0.14', '0.4'],
    ],
    [76, 90, 108, 86, 60, 63],
    center_cols=(1, 2, 3, 4, 5),
    caption='Table 8. Same tiers, two models. v58 had one generation parameter per tier; v59 has five.')

h2('8.2', 'Behaviour-level diff')
mk_table(
    ['Aspect', 'v58 and earlier', 'v59 (current)'],
    [
        ['Queue composition', 'attack firehose: ~85% attack weight by template; no noise concept',
         'noise-dominated singles: 40-70% of singles are FP / benign, clock-flavoured'],
        ['Campaign pacing', 'chain every %.1f s at advance - overlapping campaigns' % v58_camp['advance'],
         'measured %.0f s mean at advance, 60 s cooldown floor (v60 sim; the ~%.0f s naive figure is cooldown-blind)' % (CAMP_MEAN_S, A['camp_s'])],
        ['Alert storms', 'none - volume was smooth', '5 burst families, 3-16 alerts over 25-240 s, 90 s cooldown'],
        ['Duplicates', 'never re-fired', 'singles refire 1-3x at 8-30 s spacing (repeatChance)'],
        ['Tempo over time', 'flat 24/7', 'v59: business-day curve x bias, weekends x0.6; v60: flat by default, curve opt-in (SOC_ACTIVITY_RHYTHM=on)'],
        ['Severity mix', 'advance biased singles to Critical / High (removed in v59)',
         'singles from the full weighted catalogue; severity follows the template'],
        ['Self-observability', 'a generated counter only', 'mix counters (noise / attack / campaign) in engine:status + live probe'],
        ['Kept from v58', 'tier ladder, advance default, returning adversary 0.6, long-chain preference',
         'same - plus intensity persistence, memory, evidence contract'],
    ],
    [96, 180, 207],
    caption='Table 9. Behavioural comparison of the previous and current generation models.')

h2('8.3', 'Why the new shape is the right training shape')
p('The v58 model optimised for excitement: the trainee was never bored. The cost was that the '
  'fundamental SOC skill - separating the signal from the noise floor - was never trained, and the '
  'queue taught wrong priors (every alert matters, every campaign overlaps, every detection is Critical). '
  'The v59 model optimises for realism and lets the difficulty come from where it comes in real shops: '
  'volume (tier intervals), clutter (noiseShare), surprise (bursts), tedium (refires) and time pressure '
  '(the business-day rhythm). The interesting observation is that advance in v59 is <i>harder in the '
  'relevant way</i> than advance in v58 despite the nine-fold campaign slowdown: the trainee now faces '
  'more alerts per incident, and finding the incident is the job.')

# ================================================================ CH 9
h1(9, 'Runtime Operations and Configuration')

h2('9.1', 'Starting and running the engine')
p('The engine runs under Bun and is started directly: %s from the project root (the platform dev server '
  'on port 3000 runs alongside it). It listens on port 3004 with socket.io mounted at path %s and '
  'begins generating immediately - the first alert lands within one base interval. The platform proxies '
  'socket traffic under %s, so a browser page never talks to :3004 directly.' % (
      M('bun mini-services/soc-engine/index.ts'), M("'/'"), M('/engine')))
codeblock([
    "# terminal 1 - platform            # terminal 2 - engine",
    "bun run dev                        bun mini-services/soc-engine/index.ts",
    "# -> localhost:3000                # -> [engine] listening on :3004",
])

h2('9.2', 'Intensity resolution and persistence')
p('The active tier is resolved once at boot and on every %s event, with a strict precedence: the '
  '%s environment variable wins if it names a valid tier (invalid values log a warning and are '
  'ignored); otherwise %s next to the service is read; otherwise the default %s applies. A corrupt or '
  'unknown file value degrades to the default, never to a crash. When the tier is changed at runtime '
  'the choice is written back to the file with a timestamp, which is what "advance from now" means: '
  'the selection survives restarts.' % (
      M('intensity:set'), M('SOC_ENGINE_INTENSITY'), M('intensity.json'), M('advance')))
mk_table(
    ['File / variable', 'Written by', 'Purpose and behaviour'],
    [
        [M('intensity.json'), 'engine on tier change',
         '{ key, at } - restored at boot; unknown key or corrupt JSON falls back to default'],
        [M('memory.json'), 'engine before each campaign',
         'encounter list (extIP, domain, chain id, label, MITRE ids); enables returning adversaries across restarts'],
        [M('SOC_ENGINE_INTENSITY'), 'operator / shell',
         'boot-time tier override; validated against the ladder, invalid values ignored with a warning'],
        [M('SOC_INGEST_TOKEN'), 'operator / shell',
         'shared secret; must equal the platform env of the same name to authenticate ingest POSTs'],
        [M('ZAI_API_KEY / ZAI_BASE_URL'), 'operator / .env',
         'AI configuration consumed by zai.ts (see chapter 10); env beats the .z-ai-config file'],
    ],
    [128, 96, 259],
    caption='Table 10. Everything the engine reads or writes outside its code.')

h2('9.3', 'Socket API and status payload')
p('The engine speaks a small, stable socket protocol. Server-to-client events carry the live world; '
  'client-to-server events control it. On connect every client immediately receives %s and the last 40 '
  'log lines (%s) so the UI is never empty.' % (M('engine:status'), M('log:backlog')))
mk_table(
    ['Event', 'Direction', 'Purpose'],
    [
        [M('alert:new'), 'engine to clients', 'one generated alert, full EngineAlert JSON'],
        [M('net:tick'), 'engine to clients, ~1 s', 'network telemetry random walk; anomaly flag while a campaign runs'],
        [M('log:line'), 'engine to clients, ~1.1 s', 'one synthetic log line from 6 sources; 100-line ring buffer'],
        [M('log:backlog'), 'engine to clients, on connect', 'last 40 log lines for late joiners'],
        [M('engine:status'), 'engine to clients', 'tier, ladder, generated count, mix, uptime, client count'],
        [M('intensity:set'), 'client to engine', 'switch tier by key; persisted to intensity.json'],
        [M('status:req'), 'client to engine', 'request a fresh engine:status'],
        [M('adversary:force-return'), 'client to engine', 'dev hook: next campaign becomes a returning adversary'],
    ],
    [130, 103, 250],
    caption='Table 11. The socket protocol at path / on port 3004.')
p('The status payload deserves a precise listing because probes and dashboards assert on it: %s where '
  'each entry carries %s; %s; %s with the v59 counters; %s; and %s. The mix counters are monotonic '
  'within a process lifetime and reset on restart - treat them as rates, not absolutes.' % (
      M('{ intensity, intensityLabel, intensities[], generated, mix, uptimeSec, clients }'),
      M('{ key, label, desc }'), M('intensities[]'), M('mix: { noise, attack, campaign }'),
      M('uptimeSec'), M('clients')))

h2('9.4', 'Failure behaviour')
p('Reliability of the live feed outranks correctness of any single tick. Four guards encode that '
  'priority. The alert loop re-arms in a %s block, so a throw in decision or construction skips one '
  'alert but never stops the loop. Both telemetry ticks are wrapped in the %s helper. Each scheduled '
  'chain step and burst alert catches its own generation errors and logs them suppressed. And the '
  'platform push is fire-and-forget with a 4-second %s - a restarting Next.js server can never block '
  'or crash the generator.' % (
      M('finally'), M('guarded()'), M('AbortSignal.timeout(4000)')))

# ================================================================ CH 10
h1(10, 'Platform Integration: API, Data and AI')

h2('10.1', 'The ingest path')
p('%s is the one platform endpoint the engine calls. It accepts the full EngineAlert JSON, validates it, '
  'optionally checks the %s shared-secret header (enable it by setting %s on both sides - the engine '
  'sends the header whenever the env var is present), and hands the alert to the same store the browser '
  'feed writes to, so generated alerts and manual inserts converge on one grading path. There is no '
  'other engine-to-platform coupling: everything else flows through the socket for humans.' % (
      M('POST /api/soc/ingest'), M('x-soc-ingest-token'), M('SOC_INGEST_TOKEN')))

h2('10.2', 'Platform API surface around the engine')
p('The platform exposes 26 routes under %s (plus a root health route). The engine-relevant ones are '
  'listed below; the full route map with request / response shapes lives in %s.' % (
      M('/api/soc'), M('docs/API_AND_DATA_MODELS.md')))
mk_table(
    ['Route group', 'Routes', 'Purpose'],
    [
        ['Ingest / state', M('/ingest') + ', ' + M('/state'),
         'engine push and the analyst-state read/write the UI hydrates from'],
        ['Alert actions', M('/alert/[id]') + ', ' + M('/action'),
         'per-alert detail, status transitions, contain / escalate actions (grading applies here)'],
        ['AI', M('/ai') + ', ' + M('/ai-assist') + ', ' + M('/insights'),
         'copilot chat, guided assistance and post-shift insights, all through zai.ts'],
        ['Voice / interview', M('/interview') + ' (+ /room, /voice, /transcribe)' + ', ' + M('/transcript'),
         'oral-board interview simulation with ASR / TTS'],
        ['Training / academy', M('/training') + ', ' + M('/academy/exam') + ', ' + M('/academy/quiz'),
         'exercise attempts, exams and quizzes feeding career progress'],
        ['Hunt / intel', M('/hunt') + ', ' + M('/intel/lookup') + ', ' + M('/intel/keys'),
         'threat-hunt runner and TI lookups used by enrichment views'],
        ['Ops simulation', M('/daily') + ', ' + M('/coldcase') + ', ' + M('/world-watch') + ', ' + M('/mail'),
         'daily briefing, cold-case reopen, global feed, mailbox'],
        ['Vuln / VM', M('/vuln/[id]') + ', ' + M('/vuln/export') + ', ' + M('/vm/tick'),
         'vulnerability assignments, export, VM lifecycle tick'],
        ['Reporting', M('/aar'),
         'after-action report generation for a completed shift'],
    ],
    [92, 150, 241],
    caption='Table 12. Platform API groups around the engine (26 routes under /api/soc).')

h2('10.3', 'Persistence model')
p('Prisma maps 12 models onto the SQLite file %s. The engine itself touches none of them directly; '
  'the platform writes alert and grading data through its own routes. The models relevant to engine '
  'output are the analyst profile (XP, ranks, streaks) fed by %s levels, %s for per-alert progress, '
  'and the shift / training records (%s) that turn graded alerts into career progression. The full '
  'schema is in %s.' % (
      M('db/custom.db'), M('EngineAlert.levels'), M('PlaybookStep'),
      M('ShiftSnapshot / DailyRun / TrainingAttempt'), M('prisma/schema.prisma')))

h2('10.4', 'The AI layer (zai.ts)')
p('AI features are deliberately isolated behind %s, a config-aware accessor created in v57 after a '
  'downloaded-copy failure mode: the underlying SDK reads only a %s file (gitignored, carrying the key), '
  'so a fresh clone booted with zero AI configuration and every route threw. The accessor fixes this '
  'with a clear precedence - %s and %s environment variables win over the file; the file remains the '
  'fallback for platform-hosted copies; the created instance is cached per process (the SDK re-reads '
  'its config on every call otherwise); and a typed %s lets routes answer with an actionable message '
  'instead of a generic 502. An AI agent touching copilot or voice code should go through this '
  'accessor and never call the SDK directly.' % (
      M('src/lib/soc/zai.ts'), M('.z-ai-config'), M('ZAI_API_KEY'), M('ZAI_BASE_URL'), M('ZaiNotConfiguredError')))

# ================================================================ CH 11
h1(11, 'Testing and Verification')

p('The engine is under continuous test: the bun suite runs <b>445 tests across 26 files</b> (green at '
  'v59), and most of them exercise the shared library directly because the decision model and builders '
  'are pure. The engine-specific files worth knowing first:')
mk_table(
    ['File', 'What it covers'],
    [
        [M('tests/engine-intensity-v58.test.ts'), 'ladder resolution, default tier, advance behaviours (chain pick, return chance), v59 decision model incl. cooldowns and refire distribution'],
        [M('tests/zai-config.test.ts'), 'zai.ts precedence: env over file, caching, typed not-configured error'],
        [M('scripts/engine-intensity-probe.ts'), 'boots / connects to a live engine and asserts tier behaviour over the socket'],
        [M('scripts/engine-queue-probe.ts'), 'samples a live queue at a tier and asserts the observed noise / attack mix (v59 self-check)'],
        [M('scripts/v58-ui-roundtrip.mjs') + ', ' + M('scripts/v58-visual-check.mjs'), 'browser round-trip and visual regression of the UI against the live engine'],
    ],
    [176, 307],
    caption='Table 13. Engine test and probe inventory (see also tests/ for the platform suites).')
p('The verification pattern to imitate when extending the engine: keep new behaviour as a pure, exported '
  'function in %s or a sibling module; write table-driven bun tests around it with a synthetic clock '
  'and seeded rolls where feasible; add or extend a probe script only when the property is inherently '
  'live (like the queue mix); and run %s plus the probe before declaring the change done. The git '
  'history is disciplined - each engine version is one commit with a message that names the changed '
  'behaviour and the verified counts.' % (M('src/lib/soc/shared/'), M('bun test')))

# ================================================================ CH 12
h1(12, 'Orientation Guide for AI Agents')

p('This final chapter is the practical entry script: where to look first, which invariants must never '
  'break, and the recipes for the most likely changes. It assumes you have read chapters 2 to 8.')

h2('12.1', 'Recommended reading order')
bullets([
    M('src/lib/soc/shared/intensity.ts') + ' - the ladder, the decision model, burst families, noise sets, activity curve (232 lines, the whole brain);',
    M('src/lib/soc/shared/templates.ts') + ' - template catalogue structure, the 7 chains, ' + M('buildAlert()') + ' assembly;',
    M('mini-services/soc-engine/index.ts') + ' - 400 lines: loops, guards, memory, socket wiring, delivery;',
    M('src/lib/soc/shared/ids.ts') + ' + ' + M('evidence.ts') + ' + ' + M('siem.ts') + ' - the alert contract and its dressing;',
    M('src/app/api/soc/ingest/route.ts') + ' - how the platform receives and stores what the engine sends;',
    M('docs/TRAINING_ENGINE.md') + ' and ' + M('docs/ROADMAP.md') + ' - intent and history; RUN-LOCALLY.md for operations.',
])

h2('12.2', 'Invariants - do not break these')
bullets([
    'The decision model stays <b>pure</b>: no clock reads, no I/O in ' + M('decideNextAlert()') + ' - the caller passes now; tests depend on it.',
    'The live feed <b>never dies from one throw</b>: keep the finally re-arm, the guarded() ticks and the per-step try / catch.',
    'The template catalogue is <b>shared</b> between engine and platform - never fork it; extend it in templates.ts with a weight and, when appropriate, a noise key-set membership.',
    M('groundTruth') + ' and ' + M('levels') + ' are <b>grading data</b>: never render them in analyst-facing UI.',
    M('eventTime') + ' must never be after ' + M('createdAt') + ' (chain steps carry their canonical stage time; singles subtract 20-90 s).',
    'Alert ids are unique per emission: refires must mint new ids (they do today) or duplicate-suppression grading breaks.',
    'The default tier stays ' + M('advance') + '; unknown intensity keys resolve to the default, never throw.',
    'Socket path is ' + M("'/'") + ' on :3004 and the client connects through the /engine proxy - change both together or not at all.',
])

h2('12.3', 'Common change recipes')
p('<b>Add an alert template.</b> Append an entry to %s in templates.ts with key, weight, severity, '
  'groundTruth and a gen(ctx) that returns the narrative + 5-tuple + MITRE + enrichment; the meta '
  'lookup (category, rule, confidence, role, zone) is keyed by template key in evidence.ts. If it is '
  'noise, add its key to the automation or user set in intensity.ts so the clock can favour it. '
  'If it should appear in a storm, reference it from a burst family\'s %s.' % (
      M('ALERT_TEMPLATES'), M('templateKeys')))
p('<b>Add a campaign chain.</b> Add a %s entry with 2-4 steps referencing existing template keys and '
  'per-step %s ranges. Long chains automatically enter the advance-tier preference order. The chain '
  'inherits adversary memory with no extra code.' % (M('CHAINS'), M('delaySec')))
p('<b>Add a burst family.</b> Append to %s with count and window ranges and decide on shared '
  'infrastructure: true for attacker-driven storms that should cluster, false for noise waves.' % M('BURST_FAMILIES'))
p('<b>Retune difficulty.</b> Change the per-tier numbers in %s - the five parameters are documented in '
  'Table 3 - then run %s to verify the resulting queue mix live, and extend '
  'engine-intensity-v58.test.ts with the new expectations. Do not retune by editing the engine service; '
  'the ladder in the shared module is the single source of truth.' % (
      M('INTENSITIES'), M('scripts/engine-queue-probe.ts')))

h2('12.4', 'Gotchas observed in practice')
bullets([
    'Both JSON state files live <b>next to the service source</b> (path from ' + M('import.meta.url') + '); deleting them resets tier and adversary history, which is occasionally exactly what you want for a clean demo.',
    'The engine targets %s - if you move the platform port, the push silently stops (socket clients keep working). Fix the constant or set it from env.' % M('http://localhost:3000/api/soc/ingest'),
    'Campaign/burst cooldown state is in-memory only; a restart resets it (tier and memory do not reset).',
    'The activity factor uses the <b>host clock</b>: a machine on UTC will shift the business-day curve accordingly - fine for demos, worth remembering when asserting on live probes.',
    'Templates are guarded but not exception-proof by magic: a bad gen() still logs suppressed errors every time its branch fires - check engine stderr when alerts look stale.',
    'The SDK config file %s is gitignored by design; never commit keys, and prefer the env-var path in zai.ts for anything reproducible.' % M('.z-ai-config'),
])

# ---------------------------------------------------------------- build
doc.multiBuild(story)
print('body built:', OUT)

from pypdf import PdfReader
r = PdfReader(OUT)
print('pages:', len(r.pages))
