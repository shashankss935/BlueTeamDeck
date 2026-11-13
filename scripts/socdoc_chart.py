# Activity-curve chart for the SOC engine PDF (v59 business-day rhythm)
# English-only labels; palette = Template 07 Crystal Blue body subset.
import matplotlib.font_manager as fm
fm.fontManager.addfont('/usr/share/fonts/truetype/chinese/NotoSansSC-Regular.ttf')
fm.fontManager.addfont('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

plt.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Noto Sans SC']
plt.rcParams['axes.unicode_minus'] = False

ACCENT = '#2d7ab3'
DEEP = '#1a4a7a'
MUTED = '#5a7a96'
BORDER = '#c0d0e2'
TEXT = '#142840'

HOUR_ACTIVITY = [
    0.35, 0.30, 0.28, 0.28, 0.30, 0.35, 0.45, 0.65, 0.95, 1.20, 1.25, 1.20,
    0.90, 1.20, 1.25, 1.25, 1.20, 1.10, 0.85, 0.75, 0.70, 0.60, 0.48, 0.40,
]
BIAS = 0.8  # advance tier
weekday = [1 + (v - 1) * BIAS for v in HOUR_ACTIVITY]
weekend = [v * 0.6 for v in weekday]

hours = np.arange(24)
fig, ax = plt.subplots(figsize=(7.6, 3.1), dpi=200, constrained_layout=True)
ax.plot(hours, weekday, color=ACCENT, lw=2.2, marker='o', ms=3.5, label='Weekday (bias = 0.8, advance tier)')
ax.plot(hours, weekend, color=MUTED, lw=1.8, ls='--', marker='s', ms=3.0, label='Weekend (same curve x 0.6)')
ax.axhline(1.0, color=BORDER, lw=1.0, ls=':')
ax.fill_between(hours, weekday, 1.0, where=[v > 1 for v in weekday], color=ACCENT, alpha=0.10)

ax.annotate('office-hours peak 1.20x', xy=(10, weekday[10]), xytext=(6.2, 1.30),
            fontsize=8.5, color=DEEP,
            arrowprops=dict(arrowstyle='-', color=MUTED, lw=0.8))
# v60 fix: at bias 0.8 the 03:00 trough (raw 0.28) curbs to 1 + (0.28-1)*0.8
# = 0.42x — the old label said 0.32x (the raw, un-biased number)
ax.annotate('night trough 0.42x -> automation noise only', xy=(2.6, weekday[2]), xytext=(0.3, 0.52),
            fontsize=8.5, color=DEEP,
            arrowprops=dict(arrowstyle='-', color=MUTED, lw=0.8))

ax.set_xticks(range(0, 24, 2))
ax.set_xlabel('Hour of day (local clock)', fontsize=9, color=TEXT)
ax.set_ylabel('Tempo multiplier', fontsize=9, color=TEXT)
ax.set_ylim(0.0, 1.45)
ax.set_xlim(-0.4, 23.4)
ax.tick_params(labelsize=8, colors=MUTED)
for s in ('top', 'right'):
    ax.spines[s].set_visible(False)
for s in ('left', 'bottom'):
    ax.spines[s].set_color(BORDER)
ax.grid(axis='y', color=BORDER, lw=0.6, alpha=0.6)
ax.set_axisbelow(True)
ax.legend(loc='lower left', fontsize=8.5, frameon=False, bbox_to_anchor=(0.36, 0.02))

out = '/home/z/my-project/scripts/assets/activity-curve.png'
fig.savefig(out, facecolor='white')
print('saved', out)
