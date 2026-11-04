"""Donut chart: ground-truth mix of the 46 alert templates (verified counts).
Follows typesetting/charts.md: donut (hole 0.65), rich legend (strategy C,
zero text on the chart), no spines, muted semantic colors from the book palette.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.font_manager as fm
fm.fontManager.addfont('/usr/share/fonts/truetype/chinese/NotoSansSC-Regular.ttf')
fm.fontManager.addfont('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
import matplotlib.pyplot as plt

plt.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Noto Sans SC']
plt.rcParams['axes.unicode_minus'] = False

# Verified split: 35 True Positive (22 ATTACK + 13 CATALOGUE) / 7 FP / 4 Benign-TP
labels = ['True Positive (22 attack + 13 catalogue)', 'False Positive (7 lookalikes)', 'Benign True Positive (4 authorized)']
sizes = [35, 7, 4]
# Muted semantic variants within the book palette tolerance
colors = ['#2d7ab3', '#b0684c', '#6a9a8a']

fig, ax = plt.subplots(figsize=(7.4, 3.6), constrained_layout=True)
wedges, _ = ax.pie(
    sizes, colors=colors, startangle=90, counterclock=False,
    wedgeprops=dict(width=0.35, edgecolor='white', linewidth=2),
)
ax.text(0, 0.06, '46', ha='center', va='center', fontsize=26, fontweight='bold', color='#142840')
ax.text(0, -0.24, 'templates', ha='center', va='center', fontsize=10, color='#5a7a96')
# Rich legend to the right, no border, small circle markers
leg = ax.legend(
    wedges, [f'{l}  -  {s}' for l, s in zip(labels, sizes)],
    loc='center left', bbox_to_anchor=(1.02, 0.5), frameon=False,
    fontsize=10.5, handlelength=0.9, handleheight=0.9, labelspacing=1.1,
)
for t in leg.get_texts():
    t.set_color('#142840')
ax.set(aspect='equal')
fig.savefig('/home/z/my-project/scripts/book/archetypes_donut.png', dpi=220, facecolor='white')
print('archetypes_donut.png written')
