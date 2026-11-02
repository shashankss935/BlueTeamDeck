#!/usr/bin/env python3
"""Report charts — CyberRange SOC project report.
Follows pdf-skill typesetting/charts.md: donut (hole 0.65) + rich legend,
no top/right spines, dashed grid 20% opacity, legend outside plot,
same-hue color family only."""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import os

OUT = os.path.dirname(os.path.abspath(__file__))

# ── Chart 1: codebase composition donut ─────────────────────────
areas = [
    ('UI components (src/components)', 10038),
    ('Domain libraries (src/lib)', 5017),
    ('Dev & audit scripts (scripts)', 674),
    ('Client store (src/store)', 379),
    ('API routes (src/app)', 331),
    ('Detection engine (mini-services)', 225),
]
total = sum(v for _, v in areas)
# same-hue lightness ladder (blue family 210deg)
blues = ['#1a4a7a', '#2d7ab3', '#4da8da', '#7ab8d9', '#a3c8e0', '#c9dcee']

fig, ax = plt.subplots(figsize=(7.4, 3.6), constrained_layout=True)
wedges, _ = ax.pie(
    [v for _, v in areas],
    colors=blues, startangle=90, counterclock=False,
    wedgeprops=dict(width=0.35, edgecolor='white', linewidth=1.5),
)
ax.text(0, 0.04, f'{total/1000:.1f}K', ha='center', va='center',
        fontsize=21, fontweight='bold', color='#142840')
ax.text(0, -0.22, 'lines of TypeScript', ha='center', va='center',
        fontsize=8.5, color='#5a7a96')
# rich legend to the right (Strategy C — zero text on the chart)
labels = [f'{n}  —  {v:,} lines ({v/total*100:.0f}%)' for n, v in areas]
ax.legend(wedges, labels, loc='center left', bbox_to_anchor=(1.02, 0.5),
          frameon=False, fontsize=9, handlelength=0.9, handleheight=0.9,
          labelspacing=0.9)
ax.set_aspect('equal')
fig.savefig(os.path.join(OUT, 'chart-loc.png'), dpi=200,
            facecolor='white')
plt.close(fig)

# ── Chart 2: exam answer-key distribution (grouped bars) ────────
exams = ['Easy exam', 'Medium exam', 'Hard exam']
dist = {
    'A': [28, 26, 25],
    'B': [23, 19, 30],
    'C': [21, 28, 21],
    'D': [28, 27, 24],
}
series_colors = {'A': '#1a4a7a', 'B': '#2d7ab3', 'C': '#4da8da', 'D': '#a3c8e0'}

fig, ax = plt.subplots(figsize=(7.4, 3.9), constrained_layout=True)
import numpy as np
x = np.arange(len(exams))
w = 0.19
for i, letter in enumerate('ABCD'):
    bars = ax.bar(x + (i - 1.5) * w, dist[letter], width=w,
                  color=series_colors[letter], label=letter,
                  edgecolor='none', zorder=3)
    for b in bars:
        ax.text(b.get_x() + b.get_width() / 2, b.get_height() + 0.6,
                str(int(b.get_height())), ha='center', va='bottom',
                fontsize=9, color='#142840', zorder=4)
# perfect-balance reference line
ax.axhline(25, color='#5a7a96', linestyle='--', linewidth=1.1,
           alpha=0.65, zorder=2)
ax.text(2.42, 25.7, 'perfect balance = 25', fontsize=8.5,
        color='#5a7a96', ha='right')
ax.set_xticks(x)
ax.set_xticklabels(exams, fontsize=10.5, color='#142840')
ax.set_ylabel('Questions with this correct option', fontsize=10, color='#142840')
ax.set_ylim(0, 36)
ax.spines['top'].set_visible(False)
ax.spines['right'].set_visible(False)
ax.spines['left'].set_color('#c0d0e2')
ax.spines['bottom'].set_color('#c0d0e2')
ax.tick_params(colors='#5a7a96', labelsize=9.5)
ax.grid(axis='y', linestyle='--', linewidth=0.5, alpha=0.2, zorder=0)
ax.legend(loc='upper left', bbox_to_anchor=(0, 1.14), ncol=4, frameon=False,
          fontsize=10, handlelength=1.1, columnspacing=1.6)
fig.savefig(os.path.join(OUT, 'chart-exams.png'), dpi=200,
            facecolor='white')
plt.close(fig)

print('charts written:',
      os.path.join(OUT, 'chart-loc.png'),
      os.path.join(OUT, 'chart-exams.png'))
